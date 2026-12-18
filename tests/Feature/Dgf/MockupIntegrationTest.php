<?php

namespace Tests\Feature\Dgf;

use App\Models\Alert;
use App\Models\Document;
use App\Models\ExpenditureStep;
use App\Models\FinancingAgreement;
use App\Models\Parameter;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\StatusRequest;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ExpenditureCircuit;
use App\Services\ProjectRules;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Features taken from the static DSEPPP mock-up (30/11/2026): settings, escalation, prorogation opinion, declarations. */
class MockupIntegrationTest extends TestCase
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

    public function test_the_administrator_sets_a_parameter_and_a_circuit_delay(): void
    {
        $this->as('admin@dgf.demo')->post('/administration/parametres/ano_ptf_jours', ['value' => '30'])->assertRedirect();
        $this->assertSame('30', Parameter::query()->where('key', 'ano_ptf_jours')->value('value'));
        $this->as('admin@dgf.demo')->post('/administration/parametres/ano_ptf_jours', ['value' => 'abc'])->assertSessionHasErrors('value');
        $this->as('admin@dgf.demo')->post('/administration/parametres/inconnu', ['value' => '1'])->assertNotFound();

        $step = ExpenditureStep::query()->where('circuit', 'national')->where('code', '3')->firstOrFail();
        $this->as('admin@dgf.demo')->post("/administration/circuits/{$step->id}", ['target_days' => 7])->assertRedirect();
        $this->assertSame(7, $step->fresh()->target_days);
        $this->assertDatabaseHas('audit_logs', ['action' => 'circuit.step', 'auditable_id' => $step->id]);

        // business profiles have no administration right
        $this->as('directeur@dgf.demo')->post("/administration/circuits/{$step->id}", ['target_days' => 9])->assertForbidden();
        $this->as('admin@dgf.demo')->get('/administration')->assertInertia(fn (Assert $page) => $page->has('parameters')->has('circuitSteps'));
    }

    public function test_an_officer_escalates_an_alert_and_the_hierarchy_gives_a_follow_up(): void
    {
        Alerts::refresh();
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $alert = Alert::query()->whereNotNull('severity')->where('status', '!=', 'traitee')
            ->whereIn('project_id', Access::for($chef)->projects()->select('id'))->firstOrFail();

        // a reason is mandatory, and the hierarchy does not escalate to itself
        $this->as('chef.projet@dgf.demo')->post("/alertes/{$alert->id}/escalade", [])->assertSessionHasErrors('note');
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}/escalade", ['note' => 'x'])->assertForbidden();

        $this->as('chef.projet@dgf.demo')->post("/alertes/{$alert->id}/escalade", ['note' => 'Deux relances sans réponse'])->assertRedirect();
        $this->assertNotNull($alert->fresh()->escalated_at);
        $this->assertGreaterThan(0, User::query()->where('email', 'directeur@dgf.demo')->firstOrFail()->notifications()->count());
        $this->as('chef.projet@dgf.demo')->post("/alertes/{$alert->id}/escalade", ['note' => 'encore'])->assertSessionHasErrors('note');

        // the officer cannot answer; the DSEPPP management does, once
        $this->as('chef.projet@dgf.demo')->post("/alertes/{$alert->id}/suite", ['answer' => 'x'])->assertForbidden();
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}/suite", ['answer' => 'Le ministère est saisi'])->assertRedirect();
        $this->assertSame('Le ministère est saisi', $alert->fresh()->escalation_answer);
        $this->assertDatabaseHas('audit_logs', ['action' => 'alert.escalation', 'auditable_id' => $alert->id]);
    }

    public function test_a_prorogation_needs_a_reasoned_opinion_before_the_decision(): void
    {
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $project = Access::for($chef)->projects()->where('status', 'en_execution')->firstOrFail();
        $request = StatusRequest::query()->create([
            'project_id' => $project->id, 'kind' => 'prorogation', 'reason' => 'Marché attribué tard', 'effective_on' => now()->toDateString(),
            'new_deadline' => now()->addYear()->toDateString(), 'requested_by' => $chef->id,
        ]);

        // no decision without the opinion
        $this->as('directeur@dgf.demo')->post("/demandes-statut/{$request->id}", ['decision' => 'validee'])->assertSessionHasErrors('decision');
        // the requester has no validation right
        $this->as('chef.projet@dgf.demo')->post("/demandes-statut/{$request->id}/avis", ['opinion' => 'favorable', 'note' => 'x'])->assertForbidden();
        $this->as('sous.directeur@dgf.demo')->post("/demandes-statut/{$request->id}/avis", ['opinion' => 'favorable'])->assertSessionHasErrors('note');
        $this->as('sous.directeur@dgf.demo')->post("/demandes-statut/{$request->id}/avis", ['opinion' => 'favorable', 'note' => 'Plan réaliste'])->assertRedirect();
        $this->assertSame('favorable', $request->fresh()->opinion);

        // whoever gave the opinion does not decide; the DG decides prorogations
        $this->as('sous.directeur@dgf.demo')->post("/demandes-statut/{$request->id}", ['decision' => 'validee'])->assertSessionHasErrors('decision');
        $this->as('dg@dgf.demo')->post("/demandes-statut/{$request->id}", ['decision' => 'validee'])->assertRedirect();
        $this->assertSame('validee', $request->fresh()->decision);
        $this->assertSame('proroge', $project->fresh()->status);
    }

    public function test_the_platform_keeps_one_currency_the_fcfa(): void
    {
        $this->assertSame(0, FinancingAgreement::query()->where('currency_code', '!=', 'XOF')->count());
        $project = Project::query()->where('code', 'PRJ-02')->firstOrFail();
        $donor = ReferentialItem::query()->where('type', 'bailleur')->value('id');
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/conventions", ['donor_id' => $donor, 'reference' => 'CONV-EUR', 'currency_code' => 'EUR', 'amount_original' => '1000'])
            ->assertSessionHasErrors('currency_code');
    }

    public function test_the_expenditure_circuit_step_is_recorded_by_its_actor_only(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        ExpenditureCircuit::open($project->id, 'DEP-TEST-1', 'Décompte de test', '1000000', 'national', now()->subDays(3)->toDateString(), User::query()->firstOrFail()->id);
        // step 1 is the programme manager's (a spending agent): the DSEPPP officer cannot record it, the spending agent can
        $this->as('chef.projet@dgf.demo')->post('/projets/financement/dossiers/etape', ['project_id' => $project->id, 'reference' => 'DEP-TEST-1', 'date' => now()->toDateString(), 'outcome' => 'franchie'])
            ->assertSessionHasErrors('reference');
        $this->as('depense@dgf.demo')->post('/projets/financement/dossiers/etape', ['project_id' => $project->id, 'reference' => 'DEP-TEST-1', 'date' => now()->toDateString(), 'outcome' => 'franchie'])
            ->assertSessionHasNoErrors();
        // step 2 is the project coordinator's: the page tells the spending agent it is not his to record
        $this->as('depense@dgf.demo')->get('/projets/financement')->assertInertia(fn (Assert $page) => $page
            ->where('files', fn ($files) => collect($files)->firstWhere('reference', 'DEP-TEST-1')['canRecord'] === false));
    }

    public function test_a_closure_item_is_done_only_with_its_supporting_document(): void
    {
        Storage::fake('local');
        $project = Project::query()->where('code', 'PRJ-10')->firstOrFail();
        ProjectRules::ensureClosureChecks($project);
        $check = $project->closureChecks()->whereNull('validated_at')->firstOrFail();
        $this->as('directeur@dgf.demo')->post("/cloture/{$check->id}", ['index' => 0, 'done' => true])->assertSessionHasErrors('file');
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/cloture", ['component' => $check->component])->assertStatus(422);

        $this->as('directeur@dgf.demo')->post("/cloture/{$check->id}", ['index' => 0, 'file' => UploadedFile::fake()->create('pv.pdf', 20, 'application/pdf')])->assertSessionHasNoErrors();
        $item = $check->fresh()->checklist[0];
        $this->assertTrue($item['done']);
        $this->assertNotNull(Document::query()->find($item['document_id']));
    }

    public function test_every_profile_gets_the_mockup_dashboard(): void
    {
        foreach (['dg@dgf.demo', 'directeur@dgf.demo', 'chef.projet@dgf.demo', 'ptf@dgf.demo', 'ministere@dgf.demo'] as $email) {
            $this->as($email)->get('/dashboard')->assertInertia(fn (Assert $page) => $page
                ->has('overview.decisions')->has('overview.states')->has('overview.situation')->has('overview.donors'));
        }
        // realistic sample data: at most one late project, the prorogation waits for its opinion, majority in good standing
        $this->as('directeur@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('overview.situation.late', fn ($late) => $late <= 1)
            // owner request of 01/12/2026: the majority of projects are in good standing (on time or to watch)
            ->where('overview.states', fn ($states) => ($states['delais'] + $states['surveiller']) > ($states['retard'] + $states['critique']))
            ->where('overview.decisions', fn ($tabs) => count(collect($tabs)->firstWhere('key', 'prorogations')['rows'] ?? []) === 1));
    }

    public function test_the_project_list_shows_the_state_and_the_partners_list_the_donors(): void
    {
        $this->as('directeur@dgf.demo')->get('/projets')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->every(fn ($r) => in_array($r['state'], ['delais', 'surveiller', 'retard', 'critique'], true))));
        $this->as('directeur@dgf.demo')->get('/partenaires/bailleurs')->assertInertia(fn (Assert $page) => $page
            ->component('partenaires/bailleurs')->where('rows', fn ($rows) => count($rows) > 0 && collect($rows)->every(fn ($r) => count($r['financings']) === $r['agreements'])));
        $this->as('directeur@dgf.demo')->get('/cartographie')->assertInertia(fn (Assert $page) => $page
            ->where('projects', fn ($rows) => collect($rows)->every(fn ($p) => isset($p['state']))));
    }

    public function test_the_dseppp_sees_which_ugp_reported_last_month(): void
    {
        $this->as('directeur@dgf.demo')->get('/reporting')->assertInertia(fn (Assert $page) => $page
            ->where('declarations.period', now()->subMonthNoOverflow()->format('Y-m'))
            ->has('declarations.rows'));
        // the UGP keeps its own entry form, without the portfolio follow-up
        $ugp = User::query()->whereHas('assignments', fn ($q) => $q->where('role_code', 'ugp'))->firstOrFail();
        $this->actingAs($ugp)->withSession(['two_factor_passed' => true])->get('/reporting')->assertInertia(fn (Assert $page) => $page->where('declarations', null));
    }
}
