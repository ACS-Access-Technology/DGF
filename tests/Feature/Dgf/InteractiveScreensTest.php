<?php

namespace Tests\Feature\Dgf;

use App\Models\AuditLog;
use App\Models\Exemption;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Owner request of 28/11/2026: every management screen offers the actions of the profile, the expenditure steps say who does what. */
class InteractiveScreensTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function as(string $email): self
    {
        return $this->actingAs(User::query()->where('email', $email)->firstOrFail())->withSession(['two_factor_passed' => true]);
    }

    public function test_the_ugp_creates_constitutes_and_transmits_its_exemption_file(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $this->as('ugp@dgf.demo')->post('/exonerations', ['project_id' => $project->id, 'nature' => 'fiscale', 'administration' => 'DGI', 'amount_xof' => '125000000'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $file = Exemption::query()->where('project_id', $project->id)->latest('id')->firstOrFail();
        $this->assertSame('constitution', $file->status);
        $this->assertCount(count(config('dgf.exemption_pieces')), $file->checklist);
        $this->assertMatchesRegularExpression('/^EXO-\d{4}-\d{4}$/', $file->reference);

        // the transmission waits for every piece
        $this->as('ugp@dgf.demo')->post("/exonerations/{$file->id}/transmettre")->assertSessionHasErrors('checklist');
        foreach (array_keys($file->checklist) as $i) {
            $this->as('ugp@dgf.demo')->post("/exonerations/{$file->id}/piece", ['index' => $i])->assertRedirect();
        }
        $this->as('ugp@dgf.demo')->post("/exonerations/{$file->id}/transmettre")->assertRedirect();
        $this->assertSame('instruction', $file->fresh()->status);
        $this->assertCount(count(config('dgf.exemption_administrations')), $file->reviews()->get(), 'the administrations visa the same file');

        // outside its scope or without the right: refused
        $other = Project::query()->where('code', 'PRJ-02')->firstOrFail();
        $this->as('ugp@dgf.demo')->post('/exonerations', ['project_id' => $other->id, 'nature' => 'fiscale', 'administration' => 'DGI', 'amount_xof' => '1'])->assertNotFound();
        $this->as('ptf@dgf.demo')->post('/exonerations', ['project_id' => $project->id, 'nature' => 'fiscale', 'administration' => 'DGI', 'amount_xof' => '1'])->assertForbidden();
        // the screens are tabs of « Projets »: every profile that reads projects opens them, without gaining the right to write
        foreach (['ptf@dgf.demo', 'ministere@dgf.demo', 'depense@dgf.demo', 'dgmp@dgf.demo', 'assistant@dgf.demo'] as $email) {
            $this->as($email)->get('/exonerations')->assertOk();
            $this->as($email)->get('/exonerations/contrepartie')->assertOk();
        }
    }

    public function test_the_dseppp_reminds_the_actors_of_a_project_short_of_counterpart(): void
    {
        $year = now()->year;
        $line = \App\Models\CounterpartLine::query()->where('year', $year)->whereHas('project', fn ($q) => $q->where('code', 'PRJ-02'))->firstOrFail();
        $line->update(['budgeted_xof' => (string) round((float) $line->need_xof * 0.8, 2)]);
        $row = collect($this->as('directeur@dgf.demo')->get("/exonerations/contrepartie?annee={$year}")
            ->assertInertia(fn (Assert $page) => $page->where('canRemind', true))->viewData('page')['props']['rows'])->firstWhere('gap', '>', 0);
        $this->assertNotNull($row, 'a project in gap exists in the sample data');

        $this->as('directeur@dgf.demo')->post("/exonerations/contrepartie/{$row['id']}/relance", ['year' => $year])->assertRedirect();
        $this->assertTrue(AuditLog::query()->where('action', 'counterpart.remind')->where('auditable_id', $row['id'])->exists());
        $this->as('ugp@dgf.demo')->post("/exonerations/contrepartie/{$row['id']}/relance", ['year' => $year])->assertForbidden();
    }

    public function test_screens_say_who_acts_at_each_step_and_who_may_edit(): void
    {
        $this->as('directeur@dgf.demo')->get('/projets/financement')->assertInertia(fn (Assert $page) => $page
            ->where('files', fn ($files) => collect($files)->every(fn ($f) => collect($f['stages'])->every(fn ($s) => $s['actor'] !== '' && $s['action'] !== ''))));
        $this->as('chef.projet@dgf.demo')->get('/projets/preparation')->assertInertia(fn (Assert $page) => $page->where('editable', fn ($keys) => count($keys) === 7));
        $this->as('ministere@dgf.demo')->get('/projets/preparation')->assertInertia(fn (Assert $page) => $page->where('editable', ['eies', 'terrains']));
    }
}
