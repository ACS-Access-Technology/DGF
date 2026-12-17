<?php

namespace Tests\Feature\Dgf;

use App\Models\Alert;
use App\Models\AuditLog;
use App\Models\Document;
use App\Models\ExpenditureStep;
use App\Models\FinancingAgreement;
use App\Models\Market;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\StatusRequest;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ExpenditureCircuit;
use App\Services\ProjectRules;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Acceptance criteria of the DSEPPP specifications (01 § 10, 02 § 6). */
class SpecificationRulesTest extends TestCase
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

    public function test_severity_follows_the_overrun_of_the_target_delay(): void
    {
        $this->assertNull(Alerts::severity(20, 21));
        $this->assertSame('information', Alerts::severity(21, 21));
        $this->assertSame('moyenne', Alerts::severity(30, 21));
        $this->assertSame('haute', Alerts::severity(40, 21));
        $this->assertSame('critique', Alerts::severity(56, 21)); // criterion 4: 56 days for 21 is critical
    }

    public function test_no_objection_targets_depend_on_the_authority_and_a_late_one_names_the_donor(): void
    {
        $market = Market::query()->whereHas('project')->firstOrFail();
        $ano = NoObjection::query()->create(['market_id' => $market->id, 'authority' => 'PTF', 'kind' => 'analyse_ptf', 'subject' => 'ANO sur l’analyse des offres', 'requested_on' => now()->subDays(56)->toDateString(), 'target_days' => 21]);
        $dgmp = NoObjection::query()->create(['market_id' => $market->id, 'authority' => 'DGMP', 'kind' => 'contrat_dgmp', 'subject' => 'ANO de la DGMP sur le contrat', 'requested_on' => now()->subDays(6)->toDateString(), 'target_days' => 5]);
        Alerts::refresh();

        $alert = Alert::query()->where('code', "A07-ano-{$ano->id}")->firstOrFail();
        $this->assertSame('critique', $alert->severity);
        $this->assertStringContainsString('attendu depuis 56 j pour un délai de 21 j (+35 j)', $alert->message);
        $this->assertStringContainsString('Bailleur :', $alert->message);
        $this->assertSame('moyenne', Alert::query()->where('code', "A07-ano-{$dgmp->id}")->value('severity'));
    }

    public function test_a_deadline_within_six_months_without_prorogation_is_critical(): void
    {
        $agreement = FinancingAgreement::query()->where('is_counterpart', false)->whereHas('project')->firstOrFail();
        $agreement->update(['disbursement_deadline' => now()->addMonths(4)->toDateString()]);
        Alerts::refresh();

        $this->assertSame('critique', Alert::query()->where('code', "A10-prorogation-{$agreement->id}")->value('severity'));
    }

    public function test_a_signed_agreement_creates_the_six_precedent_conditions(): void
    {
        $project = Project::query()->firstOrFail();
        $agreement = FinancingAgreement::query()->create([
            'project_id' => $project->id, 'donor_id' => FinancingAgreement::query()->value('donor_id'), 'reference' => 'CONV-TEST',
            'financing_type' => 'pret', 'currency_code' => 'XOF', 'amount_original' => '1000000', 'signed_on' => now()->toDateString(),
        ]);

        $this->assertSame([1, 2, 3, 4, 5, 6], $agreement->conditions()->orderBy('category')->pluck('category')->all());
        $this->assertSame(now()->addDays(90)->toDateString(), $agreement->conditions()->where('category', 1)->first()->due_on->toDateString());
    }

    public function test_a_suspension_needs_a_reason_a_document_and_another_validator(): void
    {
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $project = Access::for($chef)->projects()->where('status', 'en_execution')->firstOrFail();

        // no free status change
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/statut", ['status' => 'suspendu'])->assertSessionHasErrors('status');
        // the declaration needs its supporting document
        $this->as('chef.projet@dgf.demo')->post("/projets/{$project->id}/demandes-statut", ['kind' => 'suspension', 'reason' => 'Lettre du bailleur', 'effective_on' => now()->toDateString()])->assertSessionHasErrors('document_id');

        $document = Document::query()->create(['project_id' => $project->id, 'category' => 'Documents_projets', 'title' => 'Lettre du bailleur', 'folder' => 'x']);
        $this->as('chef.projet@dgf.demo')->post("/projets/{$project->id}/demandes-statut", ['kind' => 'suspension', 'reason' => 'Lettre du bailleur', 'effective_on' => now()->toDateString(), 'document_id' => $document->id])->assertSessionHasNoErrors();
        $request = StatusRequest::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertSame('en_execution', $project->fresh()->status, 'not applied before validation');

        $this->as('chef.projet@dgf.demo')->post("/demandes-statut/{$request->id}", ['decision' => 'validee'])->assertForbidden();
        $this->as('directeur@dgf.demo')->post("/demandes-statut/{$request->id}", ['decision' => 'validee'])->assertSessionHasNoErrors();
        $this->assertSame('suspendu', $project->fresh()->status);
        $this->assertTrue(AuditLog::query()->where('action', 'project.status')->exists(), 'kept in the project history');
    }

    public function test_the_expenditure_circuit_follows_the_real_steps_and_flags_the_actor_holding_a_late_file(): void
    {
        $this->assertSame(['1', '2', '3', '3b', '4', null], array_map(fn ($last) => ExpenditureCircuit::next('national', $last, 'franchie'), [null, '1', '2', '3', '3b', '4']));
        $this->assertSame('3a', ExpenditureCircuit::next('national', '3', 'differee'));
        $this->assertNull(ExpenditureCircuit::next('national', '3', 'rejetee'));
        $this->assertSame(14, ExpenditureStep::query()->whereNotNull('circuit')->count());

        $alert = Alert::query()->where('code', 'like', 'A04-%')->where('severity', 'critique')->firstOrFail();
        $this->assertStringContainsString('(Contrôleur financier)', $alert->message);
        $this->assertSame('Contrôleur financier', $alert->responsible);

        $this->as('directeur@dgf.demo')->get('/projets/financement')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('projets/modules/circuit-depense')
            ->where('files', fn ($files) => collect($files)->first()['pending']['late'] === true));
    }

    public function test_a_market_in_execution_without_exemption_act_raises_a16_and_a_late_one_raises_a08(): void
    {
        $this->assertTrue(Alert::query()->where('code', 'like', 'A16-%')->where('severity', 'haute')->exists());
        $this->assertStringContainsString('réalisés pour', Alert::query()->where('code', 'like', 'A08-%')->firstOrFail()->message);
    }

    public function test_the_alert_centre_publishes_at_most_ten_different_cases(): void
    {
        $this->as('directeur@dgf.demo')->get('/alertes')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('alertes/index')
            ->where('alerts', function ($alerts) {
                $rows = collect($alerts);
                $subjects = $rows->pluck('subject')->unique();

                return $rows->count() <= 10 && $rows->count() === $subjects->count() && $rows->count() >= 4;
            })
            ->where('alertCounts', function ($counts) {
                return collect($counts)->sum() <= 10;
            }));
    }

    public function test_closing_an_alert_by_hand_requires_a_comment(): void
    {
        $alert = Alert::query()->whereIn('status', ['nouvelle', 'prise_en_compte'])->firstOrFail();
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}", ['status' => 'traitee'])->assertSessionHasErrors('comment');
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}", ['status' => 'traitee', 'comment' => 'Relance faite au bailleur'])->assertSessionHasNoErrors();
        $this->assertSame('Relance faite au bailleur', $alert->fresh()->closing_comment);
    }

    public function test_every_project_module_screen_opens_for_the_director(): void
    {
        foreach (['/projets/preparation', '/projets/preparation/mise-en-vigueur', '/projets/financement', '/exonerations/contrepartie', '/exonerations', '/marches', '/projets/marches/execution', '/projets/echeances', '/projets/echeances/cloture', '/recommandations', '/alertes'] as $url) {
            $this->as('directeur@dgf.demo')->get($url)->assertOk();
        }
    }

    public function test_the_project_form_saves_an_update_with_the_fields_it_sends(): void
    {
        $project = Project::query()->where('code', 'PRJ-02')->firstOrFail();
        // what projets/form sends on an update: no code, no initial agreement, empty selects as ''
        $payload = [
            'title' => 'Renforcement des centres de santé de proximité (révisé)', 'description' => '', 'objectives' => '',
            'programme_id' => '', 'ministry_id' => (string) $project->ministry_id, 'ugp_id' => '', 'sector_id' => (string) $project->sector_id,
            'total_cost_xof' => '27000000000', 'starts_on' => '2024-01-15', 'ends_on' => '2029-06-30', 'responsible_user_id' => '', 'priority' => '',
        ];
        $this->as('directeur@dgf.demo')->put("/projets/{$project->id}", $payload)->assertSessionHasNoErrors()->assertRedirect("/projets/{$project->id}");
        $this->assertSame($payload['title'], $project->fresh()->title);
        // the initial agreement belongs to the creation: an update carrying it is refused, hence the form leaves it out
        $this->as('directeur@dgf.demo')->put("/projets/{$project->id}", [...$payload, 'agreement' => ['currency_code' => 'XOF']])->assertSessionHasErrors('agreement');
    }

    public function test_exemptions_and_counterpart_form_their_own_module(): void
    {
        // no menu entry since 28/11/2026: the module is reached from the project record and keeps its two tabs
        $this->assertNotContains('exonerations', collect(config('dgf.menu'))->flatMap(fn ($g) => collect($g['items'])->pluck('key'))->all());
        $this->as('directeur@dgf.demo')->get('/exonerations')->assertOk();
        $this->assertSame(['/exonerations', '/exonerations/contrepartie'], array_column(config('dgf.module_tabs.exonerations'), 'url'));
        // the former address of the counterpart screen still leads to it
        $this->as('directeur@dgf.demo')->get('/projets/financement/contrepartie')->assertRedirect('/exonerations/contrepartie');
    }

    public function test_closing_requires_financial_and_physical_execution_at_one_hundred_percent(): void
    {
        $project = Project::query()->where('code', 'PRJ-10')->firstOrFail();
        ProjectRules::ensureClosureChecks($project);
        $project->closureChecks()->update(['validated_at' => now()]);
        $document = Document::query()->create(['project_id' => $project->id, 'category' => 'Documents_projets', 'title' => 'Rapport d’achèvement', 'folder' => 'x']);
        $project->update(['status' => 'en_cloture', 'completion_document_id' => $document->id]);

        $rates = ProjectRules::closureRates($project->fresh());
        $this->assertLessThan(100, $rates['financial']);
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/statut", ['status' => 'cloture'])->assertSessionHasErrors('status');
        $this->assertSame('en_cloture', $project->fresh()->status);

        // the sheet tells when the closure opens and what is still missing
        $this->as('directeur@dgf.demo')->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->where('closure.rates.financial', fn ($v) => (float) $v === $rates['financial'])
            ->where('phases', fn ($phases) => collect($phases)->firstWhere('state', 'en_cours')['missing'] !== []));
    }

    public function test_pending_actions_of_the_sheet_carry_the_real_alert_status(): void
    {
        // the sheet reads the alerts as the engine computes them now: a seeded alert whose cause has disappeared is closed
        Alerts::refresh();
        $alert = Alert::query()->whereIn('status', ['nouvelle'])->whereNotNull('project_id')->firstOrFail();
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}", ['status' => 'prise_en_compte'])->assertSessionHasNoErrors();
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}/relance")->assertSessionHasNoErrors();

        $this->as('directeur@dgf.demo')->get("/projets/{$alert->project_id}")->assertInertia(fn (Assert $page) => $page
            ->where('summary.items', fn ($items) => collect($items)->contains(fn ($i) => $i['alertId'] === $alert->id && $i['status'] === 'prise_en_compte' && $i['remindedAt'] !== null)));
    }
}
