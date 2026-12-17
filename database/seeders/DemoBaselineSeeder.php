<?php

namespace Database\Seeders;

use App\Models\Exemption;
use App\Models\Market;
use App\Models\Project;
use App\Models\Recommendation;
use App\Services\Alerts;
use App\Services\Exemptions;
use Illuminate\Database\Seeder;

/**
 * PROJECT_BASELINE (28/11/2026): data the new screens read. Idempotent, never overrides a value entered in the application.
 * - field formalities of the projects in execution (the rural roads still compensating households along their route);
 * - a shared exemption file of PRJ-01 under instruction, with the first visas given, so the UGP can raise a blocker on it;
 * - the visas of every file under instruction and the reference of every recommendation.
 */
class DemoBaselineSeeder extends Seeder
{
    public function run(): void
    {
        $projects = Project::query()->whereIn('code', DemoScopeSeeder::KEEP)->with('agreements')->get()->keyBy('code');
        if ($projects->count() !== count(DemoScopeSeeder::KEEP)) {
            return; // portfolio not seeded
        }

        $this->fieldFormalities($projects);
        $this->sharedExemption($projects['PRJ-02']);

        Exemption::query()->where('status', 'instruction')->get()->each(fn (Exemption $e) => Exemptions::ensureReviews($e));
        Recommendation::query()->whereNull('reference')->get()->each(fn (Recommendation $r) => $r->forceFill(['reference' => Recommendation::referenceFor($r)])->saveQuietly());

        Alerts::refresh();
    }

    /** Projects past signature without a maturity record: the seven points validated before signature, PRJ-01 compensations still under way. */
    private function fieldFormalities($projects): void
    {
        foreach (['PRJ-02', 'PRJ-06', 'PRJ-10'] as $code) {
            $project = $projects[$code];
            if (! empty($project->maturity['points'])) {
                continue;
            }
            $signed = $project->agreements->where('is_counterpart', false)->min('signed_on') ?? now()->subYears(2);
            $before = fn (int $months) => \Illuminate\Support\Carbon::parse($signed)->subMonths($months)->toDateString();
            $owner = 'Coordonnateur – '.($project->ugp?->label ?? 'UGP');
            $points = collect(\App\Services\ProjectRules::READINESS)->map(fn ($label, $key) => ['status' => 'valide', 'responsible' => $owner, 'date' => $before(6), 'document_id' => null])->all();
            if ($code === 'PRJ-01') {
                $points['terrains'] = ['status' => 'en_cours', 'responsible' => 'Direction des infrastructures rurales – Ministère de l’Équipement', 'date' => now()->subMonths(2)->toDateString(), 'document_id' => null];
            }
            $project->update(['maturity' => [...($project->maturity ?? []), 'points' => $points, 'studies' => ['aps' => $before(30), 'apd' => $before(18), 'dao' => $before(9)], 'eies' => ['sent_on' => $before(14), 'validated_on' => $before(10)]]]);
        }
    }

    /** A customs exemption for the asphalt plant of lot 1, under instruction for 19 days: MEFB and DGI have signed, DGD has not. */
    private function sharedExemption(Project $project): void
    {
        $market = Market::query()->where('project_id', $project->id)->orderBy('id')->first();
        $exemption = Exemption::query()->firstOrCreate(['reference' => 'EXO-2026-0007'], [
            'project_id' => $project->id, 'market_id' => $market?->id, 'nature' => 'douaniere', 'administration' => 'DGD',
            'amount_xof' => '385000000', 'taxes_xof' => '69300000', 'status' => 'instruction', 'submitted_on' => now()->subDays(19)->toDateString(), 'max_days' => 30,
            'holder' => 'DGD', 'held_since' => now()->subDays(12)->toDateString(), 'is_demo' => true,
            'checklist' => collect(['Demande signée du coordonnateur', 'Copie de l’accord de financement', 'Marché approuvé', 'Liste quantitative des biens', 'Factures pro forma'])
                ->map(fn ($label) => ['label' => $label, 'done' => true])->all(),
        ]);
        if ($exemption->project_id !== $project->id) {
            $exemption->update(['project_id' => $project->id, 'market_id' => $market?->id]); // the file follows its project (PRJ-01 removed)
        }
        Exemptions::ensureReviews($exemption);
        foreach (['MEFB' => 17, 'DGI' => 12] as $administration => $daysAgo) {
            $exemption->reviews()->where('administration', $administration)->where('status', 'en_attente')
                ->update(['status' => 'vise', 'acted_at' => now()->subDays($daysAgo), 'comment' => null]);
        }
    }
}
