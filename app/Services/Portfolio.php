<?php

namespace App\Services;

use App\Models\FinancingAgreement;
use App\Models\Project;
use App\Support\Money;
use Illuminate\Support\Carbon;

/**
 * Per-project portfolio figures shared by the dashboard and the Projects module, in FCFA:
 * disbursements at their dated rate, envelopes (amount + amendments) at the rate in force on $today.
 * Expects agreements.{donor,amendments,disbursements}, ptbas.activities, risks and recommendations eager-loaded.
 */
class Portfolio
{
    public const WITH = ['sector:id,label', 'ministry:id,label', 'ugp:id,label', 'programme:id,name', 'responsible:id,name', 'agreements.donor:id,label', 'agreements.amendments', 'agreements.disbursements', 'risks', 'recommendations', 'ptbas.activities', 'logicalIndicators'];

    public static function row(Project $project, string $today): array
    {
        $envelope = $disbursed = $committed = $cpEnvelope = $cpDisbursed = '0';
        $donors = [];
        foreach ($project->agreements as $agreement) {
            $ceiling = Money::convert(self::ceiling($agreement), Rates::at($agreement->currency_code, $today)['rate']);
            $out = (string) $agreement->disbursements->where('kind', 'disbursement')->sum('amount_xof');
            if ($agreement->is_counterpart) {
                $cpEnvelope = Money::add($cpEnvelope, $ceiling);
                $cpDisbursed = Money::add($cpDisbursed, $out);

                continue;
            }
            $envelope = Money::add($envelope, $ceiling);
            $disbursed = Money::add($disbursed, $out);
            $committed = Money::add($committed, (string) $agreement->disbursements->where('kind', 'commitment')->sum('amount_xof'));
            $donors[] = ['id' => $agreement->donor_id, 'label' => $agreement->donor?->label, 'envelope' => $ceiling, 'disbursed' => $out];
        }
        $rates = $project->ptbas->sortByDesc('year')->first()?->activities->pluck('physical_rate')->filter(fn ($v) => $v !== null);
        $deadline = $project->agreements->where('is_counterpart', false)->pluck('disbursement_deadline')->filter()->sort()->first();

        return [
            'id' => $project->id,
            'code' => $project->code,
            'title' => $project->title,
            'status' => $project->status,
            'sector' => $project->sector?->label,
            'sectorId' => $project->sector_id,
            'ministry' => $project->ministry?->label,
            'zones' => $project->zone_ids ?? [],
            'envelope' => $envelope,
            'disbursed' => $disbursed,
            'committed' => $committed,
            'counterpartEnvelope' => $cpEnvelope,
            'counterpartDisbursed' => $cpDisbursed,
            'rate' => Money::percent($disbursed, $envelope),
            'elapsed' => self::elapsed($project, $today),
            // Unweighted mean of activity rates, shown as indicative: the CDC weighting for indicator 6 is not specified.
            'physical' => $rates && $rates->count() ? round($rates->avg(), 1) : null,
            'deadline' => $deadline?->toDateString(),
            'suspensionRisk' => $project->risks->contains('suspension_risk', true),
            'openRecommendations' => $project->recommendations->whereIn('status', ['non_demarree', 'en_cours'])->count(),
            'donors' => $donors,
            'locked' => $project->validated_at !== null,
            'programme' => $project->programme?->name,
            'ugp' => $project->ugp?->label,
            'responsible' => $project->responsible?->name,
            'priority' => $project->priority,
            'risks' => $project->risks->count(),
            'highRisks' => $project->risks->where('severity', 'haute')->count(),
            'remaining' => Money::sub($envelope, $disbursed),
        ];
    }

    /** Share of the project calendar already elapsed, 0 to 100. Null when the dates are missing. */
    public static function elapsed(Project $project, string $today): ?float
    {
        if ($project->starts_on === null || $project->ends_on === null) {
            return null;
        }
        $total = $project->starts_on->diffInDays($project->ends_on, true);
        if ($total <= 0) {
            return null;
        }
        $done = $project->starts_on->diffInDays(Carbon::parse($today), false);

        return round(min(100, max(0, $done / $total * 100)), 1);
    }

    public static function ceiling(FinancingAgreement $agreement): string
    {
        // Uses the eager-loaded amendments (FinancingAgreement::ceiling() queries again).
        return Money::add((string) $agreement->amount_original, (string) $agreement->amendments->where('kind', 'avenant')->sum('amount_delta'));
    }

}
