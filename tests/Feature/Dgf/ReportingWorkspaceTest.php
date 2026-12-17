<?php

namespace Tests\Feature\Dgf;

use App\Models\Declaration;
use App\Models\MonthlyReportRecipient;
use App\Models\Project;
use App\Models\Recommendation;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

/** Owner request of 01/12/2026: recipients, declarations, cadre evaluation, timeline and the two simulated years. */
class ReportingWorkspaceTest extends TestCase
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

    public function test_an_ugp_sends_a_report_only_to_people_related_to_its_project(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $activity = $project->ptbas()->firstOrFail()->activities()->firstOrFail();
        $directeur = User::query()->where('email', 'directeur@dgf.demo')->firstOrFail();
        $stranger = User::query()->where('email', 'admin@dgf.demo')->firstOrFail();
        $payload = ['project_id' => $project->id, 'period' => '2026-11', 'activities' => [['id' => $activity->id, 'physical_rate' => 12]]];

        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', $payload)->assertSessionHasErrors('recipients');
        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', $payload + ['recipients' => [['user_id' => $stranger->id, 'kind' => 'principal']]])->assertSessionHasErrors('recipients');
        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', $payload + ['recipients' => [['user_id' => $directeur->id, 'kind' => 'principal']]])
            ->assertSessionHasNoErrors()->assertRedirect();

        $this->assertTrue(MonthlyReportRecipient::query()->where('user_id', $directeur->id)->where('kind', 'principal')->exists());
        $this->assertTrue($directeur->notifications()->where('data', 'like', '%principal%')->exists());
    }

    public function test_a_declaration_is_submitted_and_reviewed_rather_than_approved_on_arrival(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $file = UploadedFile::fake()->create('declaration.pdf', 20, 'application/pdf');
        $this->as('ugp@dgf.demo')->post('/reporting/declarations', [
            'project_id' => $project->id, 'type' => 'avancement', 'title' => 'Avancement du trimestre', 'period' => '2026-11',
            'body' => 'Les travaux du lot 1 avancent.', 'status' => 'soumise', 'file' => $file,
        ])->assertSessionHasNoErrors();
        $row = Declaration::query()->where('title', 'Avancement du trimestre')->firstOrFail();
        $this->assertSame('soumise', $row->status);

        $this->as('ugp@dgf.demo')->post("/reporting/declarations/{$row->id}", [
            'status' => 'validee', 'file' => UploadedFile::fake()->create('refus.pdf', 20, 'application/pdf'),
        ])->assertStatus(422);
        $this->as('directeur@dgf.demo')->post("/reporting/declarations/{$row->id}", [
            'status' => 'validee', 'comment' => 'Pièces complètes.', 'file' => UploadedFile::fake()->create('visa.pdf', 20, 'application/pdf'),
        ])->assertRedirect();
        $this->assertSame('validee', $row->fresh()->status);
    }

    public function test_only_an_evaluator_finalizes_a_cadre_assessment_and_its_recommendation_is_tracked(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $lines = collect(array_keys(config('dgf.cadre_criteria')))->map(fn ($key) => ['criterion' => $key, 'score' => 'satisfaisant', 'comment' => 'Suivi tenu'])->all();
        $payload = [
            'project_id' => $project->id, 'period' => '2026-11', 'members' => ['Ibrahim Touré'], 'final_score' => 'satisfaisant', 'finalize' => true,
            'lines' => [$lines[0]], 'recommendations' => [['label' => 'Transmettre le PTBA révisé', 'priority' => 'haute']],
        ];
        $this->as('ugp@dgf.demo')->post('/reporting/evaluation', $payload)->assertForbidden();
        $this->as('directeur@dgf.demo')->post('/reporting/evaluation', $payload)->assertSessionHasNoErrors();
        $this->assertTrue(Recommendation::query()->where('project_id', $project->id)->where('label', 'Transmettre le PTBA révisé')->exists());

        $this->assertSame(['Ibrahim Touré'], \App\Models\CadreEvaluation::query()->where('project_id', $project->id)->value('members'));
        $this->as('ugp@dgf.demo')->get('/reporting/evaluation')->assertForbidden();
        $this->as('ptf@dgf.demo')->get('/reporting/evaluation')->assertForbidden();
        $this->as('directeur@dgf.demo')->get('/reporting/evaluation')->assertOk()->assertInertia(fn ($page) => $page
            ->where('rows.0.final_score', 'satisfaisant')->where('canEvaluate', true));
        $this->as('ugp@dgf.demo')->get('/projets/timeline')->assertOk()->assertSee('PRJ-01')->assertDontSee('PRJ-02');
        $this->as('directeur@dgf.demo')->get('/indicateurs?period=2025')->assertOk()->assertInertia(fn ($page) => $page->where('simulated', true)->where('period', '2025'));
        $this->as('directeur@dgf.demo')->get('/indicateurs?period=2026')->assertOk()->assertInertia(fn ($page) => $page->where('simulated', true)->where('compare.period', '2025'));
        $this->as('directeur@dgf.demo')->get('/marches')->assertOk()->assertDontSee("Goulots d’étranglement");
    }
}
