<?php

namespace Tests\Feature\Dgf;

use App\Models\Activity;
use App\Models\Alert;
use App\Models\Project;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ProjectRules;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Start-up cases, named owners and external contributors (requests of 26/11/2026). */
class StartupAndActorsTest extends TestCase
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

    public function test_a_project_in_maturation_shows_its_check_list_and_an_old_study_raises_a14(): void
    {
        $project = Project::query()->where('code', 'PRJ-12')->firstOrFail();
        $this->assertSame('en_maturation', $project->status);
        $alert = Alert::query()->where('project_id', $project->id)->where('code', 'like', 'A14%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->firstOrFail();
        $this->assertSame('haute', $alert->severity);
        $this->assertStringContainsString('15/03/2022', $alert->message);

        $this->as('directeur@dgf.demo')->get('/projets/preparation')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->contains(fn ($r) => $r['code'] === 'PRJ-12'
                && $r['outdated'] && $r['maturity']['apd']['done'] && ! $r['maturity']['dao']['done']
                && $r['maturity']['eies']['note'] === 'En attente de validation à l’ANDE')));

        // once signed, a project no longer raises A14 (catalogue: « projet non encore signé »)
        $project->update(['status' => 'signe']);
        Alerts::refresh();
        $this->assertFalse(Alert::query()->where('project_id', $project->id)->where('code', 'like', 'A14%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());
    }

    public function test_a_signed_project_shows_three_of_six_conditions_and_the_blocking_one(): void
    {
        $project = Project::query()->where('code', 'PRJ-09')->firstOrFail();
        $this->assertSame('signe', $project->status);
        $this->as('directeur@dgf.demo')->get('/projets/preparation/mise-en-vigueur')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->contains(fn ($r) => $r['project']['code'] === 'PRJ-09'
                && $r['effectiveOn'] === null && count($r['conditions']) === 6 && $r['satisfied'] === 3
                && collect($r['conditions'])->where('late', true)->pluck('category')->all() === [1])));
        $this->assertTrue(Alert::query()->where('project_id', $project->id)->where('code', 'like', 'A01%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());
    }

    public function test_a_reminder_reaches_the_ugp_profile_of_the_named_owner(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $owner = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $alert = Alert::query()->create([
            'code' => 'A13-test', 'subject' => 'Recommandation en retard', 'message' => 'Échéance dépassée.', 'status' => 'nouvelle', 'severity' => 'haute',
            'project_id' => $project->id, 'responsible' => 'Responsable passation des marchés – UGP Pistes rurales (Aminata Diabaté)', 'module' => 'Recommandations et acteurs',
        ]);

        // an internal user of the same project who is not the owner named is not reminded
        $other = User::query()->where('email', 'suivi@dgf.demo')->firstOrFail();
        $count = fn (User $u) => $u->notifications()->where('data->title', 'like', 'Relance%')->count();
        [$ownerBefore, $officerBefore, $otherBefore] = [$count($owner), $count($project->responsible), $count($other)];

        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}/relance")->assertRedirect();
        $this->assertSame($ownerBefore + 1, $count($owner));
        $this->assertSame($officerBefore + 1, $count($project->responsible)); // the portfolio officer is still reminded
        $this->assertSame($otherBefore, $count($other)); // a person of another unit is not
    }

    public function test_recommendations_and_ptba_activities_name_a_person_of_the_project_unit(): void
    {
        $project = Project::query()->where('code', 'PRJ-02')->with(['recommendations', 'ptbas.activities'])->firstOrFail();
        foreach ([...$project->recommendations, ...$project->ptbas->flatMap->activities] as $row) {
            $this->assertMatchesRegularExpression('/^.+ – UGP Santé de proximité \(.+\)$/u', $row->responsible);
        }
    }

    public function test_the_ptba_physical_rate_is_the_mean_weighted_by_planned_amounts(): void
    {
        $activities = [
            new Activity(['physical_rate' => 100, 'forecast_amount' => 300]),
            new Activity(['physical_rate' => 0, 'forecast_amount' => 100]),
            new Activity(['physical_rate' => null, 'forecast_amount' => 600]), // not rated: left out
        ];
        $this->assertSame(75.0, ProjectRules::weightedPhysical($activities));
        $this->assertNull(ProjectRules::weightedPhysical([]));

        $this->as('directeur@dgf.demo')->get('/indicateurs')->assertInertia(fn (Assert $page) => $page
            ->where('portfolio.IND-06', fn ($v) => $v !== null && (float) $v >= 0 && (float) $v <= 100)
            ->where('portfolio.IND-10', null));
    }

    public function test_the_technical_provider_reads_its_project_and_files_documents_only(): void
    {
        // the role stays available without a demo account (DT-27): an account is assigned here
        $provider = User::factory()->create(['status' => 'active']);
        $provider->assignments()->create(['role_code' => 'prestataire', 'scope_type' => 'project', 'scope_id' => Project::query()->where('code', 'PRJ-01')->value('id')]);
        $access = Access::for($provider);
        $this->assertTrue($access->isExternal());
        $this->assertSame(['PRJ-01'], $access->projects()->pluck('code')->all());
        $this->assertTrue($access->allows('projets', 'L'));
        $this->assertFalse($access->allows('projets', 'M'));
        $this->assertTrue($access->allows('ged', 'C'));
        $this->assertFalse($access->allows('indicateurs', 'L'));

        $other = Project::query()->where('code', 'PRJ-02')->firstOrFail();
        $this->actingAs($provider)->withSession(['two_factor_passed' => true])->get("/projets/{$other->id}")->assertNotFound();
    }

    public function test_quick_access_lists_the_external_contributors_with_their_function(): void
    {
        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            ->where('accounts', fn ($accounts) => collect($accounts)->contains(fn ($a) => $a['email'] === 'ugp@dgf.demo' && $a['external']
                && $a['role'] === 'Équipe de projet' && $a['name'] === 'UGP Pistes rurales · PRJ-01')
                // a single UGP profile (DT-27): the other UGP accounts are gone from quick access
                && collect($accounts)->where('external', true)->pluck('email')->all() === ['ugp@dgf.demo']
                && collect($accounts)->contains(fn ($a) => $a['email'] === 'directeur@dgf.demo' && ! $a['external'])));
    }
}
