<?php

namespace Tests\Feature\Dgf;

use App\Models\Alert;
use App\Models\Project;
use App\Models\ProjectStep;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ProjectRules;
use App\Services\Steps;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Follow-up of the seven life-cycle steps, advance notice and reminders to the actor in charge (owner request of 30/11/2026). */
class StepFollowUpTest extends TestCase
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

    private function openStep(string $actor): ProjectStep
    {
        return ProjectStep::query()->whereHas('project', fn ($q) => $q->where('code', 'PRJ-01'))->where('actor', $actor)->firstOrFail();
    }

    public function test_every_project_carries_the_activities_of_the_seven_steps_and_the_sheet_shows_them(): void
    {
        $project = Project::query()->where('code', 'PRJ-09')->firstOrFail();
        $this->assertSame(collect(config('dgf.phases'))->sum(fn ($p) => count($p['steps'])), $project->steps()->count());
        $this->assertSame(7, $project->steps()->distinct()->count('phase'));

        $project->steps()->where('phase', 4)->whereNull('done_on')->first()->update(['due_on' => now()->subDays(5)->toDateString()]);
        $this->as('directeur@dgf.demo')->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->where('steps', fn ($steps) => collect($steps)->contains(fn ($s) => $s['phase'] === 4 && $s['state'] === 'retard'))
            ->where('canRemind', true));
    }

    public function test_a_step_due_within_the_notice_or_late_raises_a22_and_it_closes_once_done(): void
    {
        $step = $this->openStep('bailleur');
        $step->update(['status' => 'en_cours', 'due_on' => now()->addDays(5)->toDateString(), 'done_on' => null]);
        Alerts::refresh();
        $alert = Alert::query()->where('code', "A22-etape-{$step->id}")->firstOrFail();
        $this->assertSame('moyenne', $alert->severity);
        $this->assertStringContainsString('Bailleur', $alert->responsible);

        $step->update(['due_on' => now()->subDays(3)->toDateString()]);
        Alerts::refresh();
        $this->assertSame('haute', $alert->fresh()->severity);

        // Q38/Q40: no status is chosen; the completion date and its supporting document make the activity done
        $file = fn () => UploadedFile::fake()->create('compte-rendu.pdf', 20, 'application/pdf');
        $this->as('directeur@dgf.demo')->post("/etapes/{$step->id}/realisation", ['done_on' => now()->addDay()->toDateString(), 'file' => $file()])->assertSessionHasErrors('done_on');
        $this->as('directeur@dgf.demo')->post("/etapes/{$step->id}/realisation", ['done_on' => now()->toDateString()])->assertSessionHasErrors('file');
        $this->as('directeur@dgf.demo')->post("/etapes/{$step->id}/realisation", ['done_on' => now()->toDateString(), 'file' => $file()])->assertSessionHasNoErrors();
        $this->assertSame('fait', $step->fresh()->status);
        Alerts::refresh();
        $this->assertSame('traitee', $alert->fresh()->status);
    }

    public function test_a_reminder_reaches_the_actor_accounts_of_the_project_and_is_counted(): void
    {
        $step = $this->openStep('ugp');
        $step->update(['status' => 'en_cours', 'due_on' => now()->subDays(4)->toDateString(), 'done_on' => null]);

        $this->as('directeur@dgf.demo')->post("/etapes/{$step->id}/relance")->assertSessionHas('success');
        $this->assertSame(1, $step->fresh()->reminders);
        $ugp = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $this->assertStringContainsString($step->label, $ugp->notifications()->latest()->first()->data['title'] ?? '');
        $this->assertDatabaseHas('audit_logs', ['action' => 'step.remind', 'auditable_id' => $step->id]);

        // the reminder is the DSEPPP / DGF action: an external account cannot send it, a done step cannot be reminded
        $this->as('ugp@dgf.demo')->post("/etapes/{$step->id}/relance")->assertForbidden();
        $step->update(['status' => 'fait', 'done_on' => now()->toDateString()]);
        $this->as('directeur@dgf.demo')->post("/etapes/{$step->id}/relance")->assertStatus(422);
    }

    /** Owner request of 01/12/2026: a step already validated or past can no longer be modified. */
    public function test_a_validated_step_is_locked_and_can_no_longer_be_modified(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $done = $project->steps()->where('status', 'fait')->firstOrFail();
        $open = $project->steps()->whereNotIn('status', ['fait', 'non_applicable'])->firstOrFail();

        // a validated step is locked: no update, no declaration, no reminder
        $this->as('directeur@dgf.demo')->post("/etapes/{$done->id}", ['due_on' => now()->addDays(5)->toDateString()])->assertStatus(422);
        $this->as('directeur@dgf.demo')->post("/etapes/{$done->id}", ['not_applicable' => true])->assertStatus(422);
        $this->as('directeur@dgf.demo')->post("/etapes/{$done->id}/relance")->assertStatus(422);
        $this->as('directeur@dgf.demo')->post("/etapes/{$done->id}/realisation", ['done_on' => now()->toDateString(), 'file' => UploadedFile::fake()->create('x.pdf', 5)])->assertStatus(403);

        // a passed step (phase already left behind) is validated and locked
        $this->assertTrue(Steps::isLocked($done));

        // an open step can still be updated
        $this->as('directeur@dgf.demo')->post("/etapes/{$open->id}", ['due_on' => now()->addDays(9)->toDateString()])->assertSessionHasNoErrors();
    }

    /** A step after the current phase stays closed until the previous one is validated. */
    public function test_a_later_step_stays_closed_until_the_current_phase_is_validated(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $later = $project->steps()->where('phase', '>', ProjectRules::phaseIndex($project))->whereNotIn('status', ['fait', 'non_applicable'])->firstOrFail();

        $this->assertTrue(Steps::isGated($later));
        $this->as('directeur@dgf.demo')->post("/etapes/{$later->id}", ['due_on' => now()->addDays(4)->toDateString()])->assertStatus(422);
        $this->as('directeur@dgf.demo')->post("/etapes/{$later->id}/relance")->assertStatus(422);
        $this->as('directeur@dgf.demo')->post("/etapes/{$later->id}/realisation", [
            'done_on' => now()->toDateString(),
            'file' => UploadedFile::fake()->create('preuve.pdf', 8, 'application/pdf'),
        ])->assertStatus(422);

        $this->as('directeur@dgf.demo')->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->where('steps', fn ($steps) => collect($steps)->contains(fn ($s) => $s['id'] === $later->id && $s['gated'] === true)
                && collect($steps)->contains(fn ($s) => $s['phase'] === ProjectRules::phaseIndex($project) && $s['gated'] === false)));
    }

    public function test_the_portfolio_follow_up_lists_late_activities_first_and_only_editors_update(): void
    {
        $this->openStep('ugp')->update(['due_on' => now()->subDays(6)->toDateString(), 'done_on' => null, 'status' => 'en_cours']);
        $this->as('directeur@dgf.demo')->get('/projets/etapes')->assertInertia(fn (Assert $page) => $page
            ->component('projets/modules/etapes')
            ->has('phases', 7)
            ->where('projects', fn ($projects) => collect($projects)->every(fn ($p) => count($p['cells']) === 7))
            ->where('open.0.state', 'retard'));

        $step = ProjectStep::query()->firstOrFail();
        $this->as('archiviste@dgf.demo')->post("/etapes/{$step->id}", ['done_on' => now()->toDateString()])->assertForbidden();
    }
}
