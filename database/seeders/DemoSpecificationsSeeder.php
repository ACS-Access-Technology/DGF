<?php

namespace Database\Seeders;

use App\Models\ExpenditureEvent;
use App\Models\Exemption;
use App\Models\FinancingAgreement;
use App\Models\Market;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ExpenditureCircuit;
use App\Services\ProjectRules;
use Illuminate\Database\Seeder;

/**
 * Data of the DSEPPP specification screens on the kept projects: circuit steps, the six conditions of each agreement,
 * expenditure files (one blocked at the financial controller's visa), contract execution, exemption holders,
 * closure checklists. Idempotent; runs after DemoScopeSeeder.
 */
class DemoSpecificationsSeeder extends Seeder
{
    public function run(): void
    {
        ExpenditureCircuit::seedSteps();
        $p = Project::query()->whereIn('code', DemoScopeSeeder::KEEP)->get()->keyBy('code');
        if ($p->count() !== count(DemoScopeSeeder::KEEP)) {
            return;
        }
        $user = User::query()->where('email', 'chef.projet@dgf.demo')->value('id');

        // Named project coordinators (mandatory field of the identity sheet, 01 § 3.1).
        $coordinators = ['PRJ-01' => 'Ibrahim Touré', 'PRJ-02' => 'Aminata Ouattara', 'PRJ-06' => 'Mariam Traoré', 'PRJ-10' => 'Sékou Diabaté'];
        foreach ($coordinators as $code => $name) {
            if (! isset($p[$code])) {
                continue; // project removed from the portfolio
            }
            $p[$code]->stakeholders()->firstOrCreate(['role' => 'Coordonnateur du projet'], ['name' => $name, 'organization' => $p[$code]->ugp?->label, 'contact' => 'coordination@ugp.ci']);
        }

        // Six precedent conditions per signed agreement; the projects already disbursing have them satisfied.
        foreach (FinancingAgreement::query()->whereIn('project_id', $p->pluck('id'))->where('is_counterpart', false)->get() as $agreement) {
            ProjectRules::ensureConditions($agreement);
            $agreement->update(['payment_circuit' => $agreement->payment_circuit ?? 'compte_special']);
            foreach ($agreement->conditions()->whereNotNull('category')->get() as $c) {
                if ($c->status === 'a_faire') {
                    $c->update($c->category === 5
                        ? ['status' => 'non_applicable']
                        : ['status' => 'satisfaite', 'satisfied_on' => ($agreement->effective_on ?? now())->copy()->addDays(10 * $c->category)->toDateString()]);
                }
            }
        }

        // Expenditure files: blocked at the visa, deferred, on time on the PTF circuit, paid this month.
        $working = fn (int $days) => now()->subWeekdays($days)->toDateString();
        $files = [
            ['PRJ-01', 'DEP-2026-014', 'Décompte n° 7 des travaux de pistes', '412500000', 'national', [[null, 32, 'ouvert'], ['1', 28, 'franchie'], ['2', 25, 'franchie']]],
            ['PRJ-02', 'DEP-2026-021', 'Équipements médicaux, paiement direct', '1250000000', 'ptf', [[null, 9, 'ouvert'], ['5', 6, 'franchie']]],
            ['PRJ-06', 'DEP-2026-005', 'Décompte n° 3 adduction d’eau', '298000000', 'national', [[null, 22, 'ouvert'], ['1', 19, 'franchie'], ['2', 17, 'franchie'], ['3', 13, 'franchie'], ['3b', 12, 'franchie'], ['4', 2, 'franchie']]],
        ];
        foreach ($files as [$code, $reference, $object, $amount, $circuit, $events]) {
            if (! isset($p[$code]) || ExpenditureEvent::query()->where('reference', $reference)->exists()) {
                continue;
            }
            $steps = ExpenditureCircuit::steps($circuit);
            foreach ($events as [$step, $daysAgo, $outcome]) {
                ExpenditureEvent::query()->create([
                    'project_id' => $p[$code]->id, 'reference' => $reference, 'object' => $object, 'amount_xof' => $amount, 'circuit' => $circuit,
                    'expenditure_step_id' => ($step ? $steps[$step] : $steps->first())->id, 'happened_at' => $working($daysAgo), 'outcome' => $outcome,
                    'note' => $outcome === 'differee' ? 'Attestation de service fait incomplète' : null, 'user_id' => $user,
                ]);
            }
        }

        // Contract execution: one on track, one late (alert A08) and without exemption act (alert A16).
        Market::query()->where('reference', 'MP-001')->first()?->update(['service_order_on' => now()->subDays(300)->toDateString(), 'contract_days' => 540, 'paid_xof' => '2700000000', 'local_sme' => false, 'advance_received' => true, 'guarantees_received' => true, 'amendments_count' => 1, 'amendments_xof' => '180000000', 'amendment_reason' => 'Études non actualisées : quantités revues']);
        Market::query()->where('reference', 'MP-006')->first()?->update(['stage' => 'execution', 'contractor' => 'Entreprise Hydro Sud', 'service_order_on' => now()->subDays(250)->toDateString(), 'contract_days' => 360, 'physical_rate' => 40, 'paid_xof' => '1047600000', 'local_sme' => true, 'advance_received' => true, 'guarantees_received' => false]);

        // Late market: a blockage reported by the UGP and a field visit programmed with the DSEPPP (request of 27/11/2026).
        if ($late = Market::query()->where('reference', 'MP-006')->first()) {
            $late->blockages()->firstOrCreate(['kind' => 'materiel_non_livre'], ['description' => 'Les conduites de refoulement commandées ne sont pas livrées : la pose du réseau est arrêtée sur 3 km.', 'is_demo' => true]);
            if (! $late->visits()->exists()) {
                $visit = $late->visits()->create(['object' => 'Visite de terrain – MP-006', 'kind' => 'terrain', 'location' => $late->title, 'starts_on' => now()->addDays(10)->toDateString(), 'ends_on' => now()->addDays(10)->toDateString(), 'status' => 'planifiee', 'dseppp_associated' => true, 'is_demo' => true]);
                $visit->projects()->sync([$late->project_id]);
            }
        }

        // No-objection kinds and their own targets (02 § 3.1): DGMP 5 days, partner 21 days.
        foreach (NoObjection::query()->whereNull('kind')->get() as $ano) {
            $dgmp = $ano->authority === 'DGMP';
            $kind = str_contains($ano->subject, 'évaluation') ? 'analyse' : 'dao';
            $ano->update(['kind' => $dgmp ? "{$kind}_dgmp" : "{$kind}_ptf", 'target_days' => $dgmp ? 5 : 21]);
        }

        // Exemption files: the administration holding each one.
        foreach (Exemption::query()->whereNull('holder')->get() as $e) {
            $e->update(['holder' => $e->status === 'constitution' ? 'UGP' : $e->administration, 'held_since' => $e->submitted_on, 'taxes_xof' => round((float) $e->amount_xof * 0.18)]);
        }

        // Closure of the irrigation project: operational component validated, financial in progress.
        ProjectRules::ensureClosureChecks($p['PRJ-10']);
        foreach ($p['PRJ-10']->closureChecks()->get() as $check) {
            $list = $check->checklist;
            if ($check->component === 'operationnel') {
                $check->update(['checklist' => array_map(fn ($i) => [...$i, 'done' => true], $list), 'responsible' => 'Coordonnateur UGP Chaînes de valeur', 'validated_at' => $check->validated_at ?? now()->subDays(20)]);
            } elseif ($check->component === 'financier') {
                $list[0]['done'] = true;
                $check->update(['checklist' => $list, 'responsible' => 'Responsable administratif et financier']);
            } else {
                $check->update(['responsible' => 'DSEPPP']);
            }
        }

        Alerts::refresh();
    }
}
