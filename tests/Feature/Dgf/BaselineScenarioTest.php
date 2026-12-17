<?php

namespace Tests\Feature\Dgf;

use App\Models\Activity;
use App\Models\Alert;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\ProjectBlocker;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * PROJECT_BASELINE § 9: the mandatory three-switch scenario UGP → PTF → DSEPPP, through the real routes only
 * (no direct database change, no administrator shortcut), and the context rule of § 2.
 */
class BaselineScenarioTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function login(string $email, string $context): void
    {
        $this->post('/logout');
        $this->post('/login', ['email' => $email, 'password' => config('dgf.demo_password'), 'context' => $context])->assertSessionHasNoErrors();
        $this->assertAuthenticatedAs(User::query()->where('email', $email)->firstOrFail());
        // validation profiles pass their second factor; the scenario is about the business flow
        session(['two_factor_passed' => true]);
    }

    public function test_the_context_selector_never_grants_a_right(): void
    {
        $this->post('/login', ['email' => 'ugp@dgf.demo', 'password' => config('dgf.demo_password'), 'context' => 'ptf'])
            ->assertSessionHasErrors('context');
        $this->assertGuest();

        $this->login('ugp@dgf.demo', 'ugp');
        $this->post('/contexte', ['context' => 'dseppp'])->assertSessionHasErrors('context');
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('activeContext', 'ugp')->where('contexts', ['ugp' => 'UGP']));
    }

    public function test_an_account_holding_two_contexts_only_uses_the_rights_of_the_active_one(): void
    {
        $user = User::query()->where('email', 'ptf@dgf.demo')->firstOrFail();
        $user->assignments()->create(['role_code' => 'directeur', 'scope_type' => 'global']);
        $this->login('ptf@dgf.demo', 'ptf');
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('profile', 'ptf')->where('totals.projects', 2));
        $this->post('/contexte', ['context' => 'dseppp'])->assertRedirect('/dashboard');
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('profile', 'directeur')->where('totals.projects', Project::query()->count()));
    }

    public function test_ugp_then_ptf_then_dseppp_share_one_project_record(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $ano = NoObjection::query()->whereNull('answered_on')->where('authority', 'PTF')->whereHas('market', fn ($q) => $q->where('project_id', $project->id))->firstOrFail();
        $activity = Activity::query()->whereHas('ptba', fn ($q) => $q->where('project_id', $project->id))->orderBy('id')->firstOrFail();

        // 1. UGP: its own project only, then the monthly report with a blocker on the pending ANO
        $this->login('ugp@dgf.demo', 'ugp');
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('context', 'UGP – Désenclavement des pistes rurales du Nord')
            ->where('portfolio', fn ($rows) => collect($rows)->pluck('code')->all() === ['PRJ-01']));
        $this->post('/reporting/mensuel', [
            'project_id' => $project->id, 'period' => now()->format('Y-m'),
            'recipients' => [['user_id' => User::query()->where('email', 'directeur@dgf.demo')->value('id'), 'kind' => 'principal']],
            'activities' => [['id' => $activity->id, 'physical_rate' => 88, 'actual_amount' => 2000000000]],
            'difficulties' => 'Saison des pluies : chantier ralenti sur le lot 1.',
            'blocker_kind' => 'ano', 'blocker_target' => $ano->id, 'blocker_description' => 'Sans ANO sur l’évaluation, le marché de contrôle ne peut pas être attribué.',
        ])->assertSessionHasNoErrors()->assertRedirect();
        $blocker = ProjectBlocker::query()->where('no_objection_id', $ano->id)->firstOrFail();
        $this->assertSame('ouvert', $blocker->status);
        $alert = Alert::query()->where('code', "A20-blocage-{$blocker->id}")->firstOrFail();
        $this->assertSame('Banque Atlantique de Développement', $alert->responsible);
        $ptf = User::query()->where('email', 'ptf@dgf.demo')->firstOrFail();
        $this->assertTrue($ptf->notifications()->where('data', 'like', '%PRJ-01%')->exists(), 'the PTF is notified');

        // 2. PTF: sees the alert and the ANO awaiting it, opens the same record, answers
        $this->login('ptf@dgf.demo', 'ptf');
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('focus.anoPending', fn ($n) => $n >= 1));
        $this->get('/alertes')->assertInertia(fn (Assert $page) => $page->where('alerts', fn ($alerts) => collect($alerts)->contains('id', $alert->id)));
        $this->get("/projets/{$project->id}")->assertOk();
        $this->post("/ano/{$ano->id}/reponse", ['decision' => 'favorable'])->assertRedirect();
        $this->assertSame('favorable', $ano->fresh()->decision);
        $this->assertSame('leve', $blocker->fresh()->status);
        $this->assertSame('traitee', $alert->fresh()->status);
        $this->assertFalse(Alert::query()->where('code', "A07-ano-{$ano->id}")->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());

        // 3. DSEPPP: the portfolio, the record, the map and the consolidated report carry the UGP and PTF updates
        $this->login('directeur@dgf.demo', 'dseppp');
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('context', 'DSEPPP – Vue portefeuille'));
        $this->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->where('markets', fn ($markets) => collect($markets)->flatMap(fn ($m) => $m['no_objections'])->firstWhere('id', $ano->id)['decision'] === 'favorable'));
        $this->get('/cartographie')->assertInertia(fn (Assert $page) => $page->where('projects', fn ($rows) => collect($rows)->contains('code', 'PRJ-01')));
        $csv = $this->get('/reporting/dseppp?type=csv')->assertOk()->streamedContent();
        $this->assertStringContainsString('PRJ-01', $csv);
        $this->assertStringNotContainsString('ANO du bailleur en retard', $csv);
        $this->assertSame('88.00', $activity->fresh()->physical_rate);
    }
}
