<?php

namespace Tests\Feature\Dgf;

use App\Models\CadreEvaluation;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Scoring each point and attaching a file are optional. The final score and a named member are not. */
class CadreEvaluationRulesTest extends TestCase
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

    public function test_a_finalized_evaluation_can_omit_the_file_and_most_scores(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();

        $this->as('directeur@dgf.demo')->get('/reporting/evaluation')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('reporting/evaluation')
                ->where('projects', fn ($projects) => collect($projects)->contains(
                    fn ($row) => $row['code'] === 'PRJ-01' && collect($row['members'])->pluck('name')->contains('Ibrahim Touré'),
                )));

        $this->as('directeur@dgf.demo')->post('/reporting/evaluation', [
            'project_id' => $project->id,
            'period' => '2026-10',
            'members' => ['Ibrahim Touré'],
            'final_score' => 'tres_satisfaisant',
            'finalize' => true,
            'lines' => [['criterion' => 'delais', 'score' => 'satisfaisant', 'comment' => null]],
        ])->assertSessionHasNoErrors();

        $row = CadreEvaluation::query()->where('project_id', $project->id)->where('period', '2026-10')->firstOrFail();
        $this->assertSame('finalisee', $row->status);
        $this->assertNull($row->document_id);
        $this->assertSame('tres_satisfaisant', $row->final_score);
        $this->assertSame(1, $row->lines()->count());
    }

    public function test_finalizing_without_a_score_or_a_member_is_refused(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $base = [
            'project_id' => $project->id,
            'period' => '2026-09',
            'finalize' => true,
            'lines' => [['criterion' => 'delais', 'score' => null, 'comment' => null]],
        ];

        $this->as('directeur@dgf.demo')->post('/reporting/evaluation', $base)->assertSessionHasErrors('final_score');
        $this->as('directeur@dgf.demo')->post('/reporting/evaluation', $base + ['final_score' => 'satisfaisant', 'members' => ['Inconnu']])
            ->assertSessionHasErrors('members');
        $this->assertNull(CadreEvaluation::query()->where('period', '2026-09')->first());
    }
}
