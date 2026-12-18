<?php

namespace App\Services;

use App\Models\FinancingAgreement;
use App\Models\Indicator;
use App\Models\IndicatorValue;
use App\Models\Project;
use App\Support\Money;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class IndicatorCalculator
{
    /** A period is a month « YYYY-MM » or a year « YYYY ». */
    public static function bounds(string $period): array
    {
        $start = strlen($period) === 4 ? Carbon::create((int) $period, 1, 1)->startOfDay() : Carbon::createFromFormat('Y-m', $period)->startOfMonth();

        return [$start, strlen($period) === 4 ? $start->copy()->endOfYear() : $start->copy()->endOfMonth()];
    }

    public static function months(Carbon $start, Carbon $end): int
    {
        return (int) round($start->diffInMonths($end->copy()->addDay()));
    }

    /** Computes the ten indicators for one project; `$store` historises them (TDB-03). Page reads pass false: no write on GET. */
    public static function forProject(Project $project, string $period, bool $store = true): array
    {
        [$start, $end] = self::bounds($period);
        // reuse relations the caller already eager-loaded (the indicators page loads them for every project)
        $project->loadMissing(['agreements.amendments', 'agreements.disbursements', 'ptbas.activities', 'logicalIndicators', 'recommendations']);
        $agreements = $project->agreements;
        $ceiling = '0';
        $disbursed = '0';
        $disbursedPeriod = '0';
        $committedPeriod = '0';
        $disbursedBefore = '0';
        $effectiveness = null;

        // Every amount is compared in FCFA: agreements of one project may be in different currencies.
        // Disbursements keep their dated-rate FCFA value; ceilings use the rate in force at the end of the period.
        $rateDate = $end->copy()->min(now())->toDateString();
        foreach ($agreements as $agreement) {
            if ($agreement->is_counterpart) {
                continue;
            }
            $ceiling = Money::add($ceiling, Money::convert($agreement->ceiling(), Rates::at($agreement->currency_code, $rateDate)['rate']));
            foreach ($agreement->disbursements as $row) {
                $xof = (string) $row->amount_xof;
                if ($row->kind === 'disbursement') {
                    $disbursed = Money::add($disbursed, $xof);
                    if ($row->happened_on->lt($start)) {
                        $disbursedBefore = Money::add($disbursedBefore, $xof);
                    }
                    if ($row->happened_on->between($start, $end)) {
                        $disbursedPeriod = Money::add($disbursedPeriod, $xof);
                    }
                }
                if ($row->kind === 'commitment' && $row->happened_on->between($start, $end)) {
                    $committedPeriod = Money::add($committedPeriod, $xof);
                }
            }
            if ($effectiveness === null && $agreement->signed_on && $agreement->effective_on) {
                $effectiveness = (int) $agreement->signed_on->diffInDays($agreement->effective_on);
            }
        }
        $planned = '0';
        foreach ($project->ptbas->where('year', $start->year) as $ptba) {
            foreach ($ptba->activities as $activity) {
                $planned = Money::add($planned, (string) $activity->forecast_amount);
            }
        }
        $remainingAtStart = Money::sub($ceiling, $disbursedBefore);
        $logical = $project->logicalIndicators;
        $logicalDone = $logical->filter(fn ($row) => $row->target !== null && $row->actual !== null && (float) $row->actual >= (float) $row->target)->count();
        $recommendations = $project->recommendations;
        $recommendationsDone = $recommendations->where('status', 'realisee')->count();

        $values = [
            // the annual PTBA is prorated to the period (one twelfth a month, all of it for a year)
            'IND-01' => Money::percent($disbursedPeriod, number_format((float) $planned * self::months($start, $end) / 12, 2, '.', '')),
            'IND-02' => Money::percent($committedPeriod, $remainingAtStart),
            'IND-03' => Money::percent($disbursed, $ceiling),
            'IND-04' => $disbursed,
            'IND-05' => Money::sub($ceiling, $disbursed),
            'IND-06' => self::physical($project->ptbas->where('year', $start->year)->flatMap->activities),
            'IND-07' => $recommendations->count() ? Money::percent((string) $recommendationsDone, (string) $recommendations->count()) : null,
            'IND-08' => $logical->count() ? Money::percent((string) $logicalDone, (string) $logical->count()) : null,
            'IND-09' => $effectiveness === null ? null : (string) $effectiveness,
            'IND-10' => self::timeConsumed($project, $end->copy()->min(now())),
        ];

        $values = self::capped($values);

        $notes = [
            'IND-06' => 'Moyenne des activités du PTBA pondérée par leur montant prévu : méthode à valider par la DSEPPP.',
            'IND-10' => 'Temps consommé : (date − mise en vigueur) ÷ (date limite de décaissement − mise en vigueur), méthode retenue le 02/12/2026, à valider par la DSEPPP.',
        ];

        if (! $store) {
            return $values;
        }
        $ids = Indicator::query()->pluck('id', 'code');
        foreach ($values as $code => $value) {
            if (! isset($ids[$code])) {
                continue;
            }
            IndicatorValue::query()->updateOrCreate(
                [
                    'indicator_id' => $ids[$code],
                    'period' => $period,
                    'scope_type' => 'project',
                    'scope_id' => $project->id,
                ],
                [
                    'value' => $value,
                    'note' => $notes[$code] ?? null,
                    'calculated_at' => now(),
                ],
            );
        }

        return $values;
    }

    /**
     * IND-10 « Durée du projet » (method chosen by the owner on 02/12/2026, Q11): share of the execution period already
     * used, (date − entry into force) ÷ (disbursement deadline − entry into force) × 100, from the earliest entry into force
     * and the latest deadline of the project's agreements. Null before entry into force or without a deadline; capped at
     * 100 % once the deadline has passed (see capped()).
     */
    public static function timeConsumed(Project $project, Carbon $at): ?string
    {
        $agreements = $project->agreements->where('is_counterpart', false);
        $from = $agreements->pluck('effective_on')->filter()->min();
        $to = $agreements->pluck('disbursement_deadline')->filter()->max();
        if (! $from || ! $to || $from->gt($at) || $to->lte($from)) {
            return null;
        }

        return number_format($from->diffInDays($at) / $from->diffInDays($to) * 100, 2, '.', '');
    }

    /** IND-06 as a string value, null when no activity is rated. */
    public static function physical(iterable $activities): ?string
    {
        $value = ProjectRules::weightedPhysical($activities);

        return $value === null ? null : (string) $value;
    }

    public static function portfolio(iterable $projects, string $period): array
    {
        $totals = [];
        foreach ($projects as $project) {
            foreach (self::forProject($project, $period) as $code => $value) {
                if ($value === null || in_array($code, ['IND-01', 'IND-02', 'IND-03', 'IND-06', 'IND-07', 'IND-08', 'IND-09', 'IND-10'], true)) {
                    continue;
                }
                $totals[$code] = Money::add($totals[$code] ?? '0', $value);
            }
        }

        return $totals;
    }

    /** Portfolio-level values of the ten common indicators, from summed amounts (TDB-02). */
    public static function consolidated(Collection $projects, Collection $rows, Carbon $start, Carbon $end): array
    {
        $disbursedPeriod = $committedPeriod = $planned = $disbursedBefore = $disbursedPlanned = '0';
        $recos = $recosDone = $logical = $logicalDone = 0;
        $delays = $consumed = [];
        foreach ($projects as $p) {
            if (($c = self::timeConsumed($p, $end->copy()->min(now()))) !== null) {
                $consumed[] = min((float) $c, 100.0);
            }
            foreach ($p->agreements->where('is_counterpart', false) as $a) {
                foreach ($a->disbursements as $d) {
                    $x = (string) $d->amount_xof;
                    if ($d->kind === 'disbursement' && $d->happened_on->between($start, $end)) {
                        $disbursedPeriod = Money::add($disbursedPeriod, $x);
                    }
                    if ($d->kind === 'disbursement' && $d->happened_on->lt($start)) {
                        $disbursedBefore = Money::add($disbursedBefore, $x);
                    }
                    if ($d->kind === 'commitment' && $d->happened_on->between($start, $end)) {
                        $committedPeriod = Money::add($committedPeriod, $x);
                    }
                }
                if ($a->signed_on && $a->effective_on) {
                    $delays[] = $a->signed_on->diffInDays($a->effective_on);
                }
            }
            $own = (string) $p->ptbas->where('year', $start->year)->sum(fn ($ptba) => $ptba->activities->sum('forecast_amount'));
            $planned = Money::add($planned, $own);
            // IND-01 compares like with like: a project without a PTBA for the year has no planned amount, its payments
            // stay out of the numerator (as in forProject, where its rate is empty)
            if ((float) $own > 0) {
                foreach ($p->agreements->where('is_counterpart', false) as $a) {
                    $disbursedPlanned = Money::add($disbursedPlanned, (string) $a->disbursements->where('kind', 'disbursement')
                        ->filter(fn ($d) => $d->happened_on->between($start, $end))->sum('amount_xof'));
                }
            }
            $recos += $p->recommendations->count();
            $recosDone += $p->recommendations->where('status', 'realisee')->count();
            $logical += $p->logicalIndicators->count();
            $logicalDone += $p->logicalIndicators->filter(fn ($l) => $l->target !== null && $l->actual !== null && (float) $l->actual >= (float) $l->target)->count();
        }
        $envelope = $rows->reduce(fn ($c, $r) => Money::add($c, $r['envelope']), '0');
        $disbursed = $rows->reduce(fn ($c, $r) => Money::add($c, $r['disbursed']), '0');
        // Monthly planned amount: annual PTBA spread evenly (the PTBA is annual; its monthly profile is not captured).
        $plannedMonth = number_format((float) $planned * self::months($start, $end) / 12, 2, '.', '');

        return self::capped([
            'IND-01' => Money::percent($disbursedPlanned, $plannedMonth),
            'IND-02' => Money::percent($committedPeriod, Money::sub($envelope, $disbursedBefore)),
            'IND-03' => Money::percent($disbursed, $envelope),
            'IND-04' => $disbursed,
            'IND-05' => Money::sub($envelope, $disbursed),
            'IND-06' => self::physical($projects->flatMap(fn ($p) => $p->ptbas->where('year', $start->year)->flatMap->activities)),
            'IND-07' => $recos ? Money::percent((string) $recosDone, (string) $recos) : null,
            'IND-08' => $logical ? Money::percent((string) $logicalDone, (string) $logical) : null,
            'IND-09' => $delays ? (string) round(array_sum($delays) / count($delays)) : null,
            'IND-10' => $consumed ? number_format(array_sum($consumed) / count($consumed), 2, '.', '') : null,
            'context' => ['envelope' => $envelope, 'disbursedPeriod' => $disbursedPeriod, 'committedPeriod' => $committedPeriod, 'plannedYear' => $planned, 'projects' => $projects->count()],
        ]);
    }

    /** Rate indicators read 100 % at most (owner request of 02/12/2026): payments ahead of plan or a passed deadline show full. */
    private static function capped(array $values): array
    {
        foreach (['IND-01', 'IND-02', 'IND-03', 'IND-06', 'IND-07', 'IND-08', 'IND-10'] as $code) {
            if (isset($values[$code]) && bccomp((string) $values[$code], '100', 2) > 0) {
                $values[$code] = '100.00';
            }
        }

        return $values;
    }
}
