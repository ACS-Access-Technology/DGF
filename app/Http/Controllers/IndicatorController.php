<?php

namespace App\Http\Controllers;

use App\Models\Indicator;
use App\Models\Project;
use App\Services\IndicatorCalculator;
use App\Services\Portfolio;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Module 5 — indicators (§ 5.5). Portfolio figures are recomputed from amounts (never averaged percentages), in FCFA.
 */
class IndicatorController extends Controller
{
    /** The ten common indicators of the Assinie workshop. IND-06 uses a weighting to validate (Q10); IND-10 has no method yet (Q11) and shows no value. */
    private const SHOWN = ['IND-01', 'IND-02', 'IND-03', 'IND-04', 'IND-05', 'IND-06', 'IND-07', 'IND-08', 'IND-09', 'IND-10'];

    public function index(Request $request): Response|StreamedResponse|\Illuminate\Http\Response
    {
        // a month « YYYY-MM » or a whole year « YYYY »
        $query = (string) $request->query('period');
        $period = preg_match('/^\d{4}(-(0[1-9]|1[0-2]))?$/', $query) ? $query : now()->format('Y-m');
        [$start, $end] = IndicatorCalculator::bounds($period);
        $projects = Access::for($request->user())->projects()->with(Portfolio::WITH)->orderBy('code')->get();
        $today = min($end, now())->toDateString();

        $perProject = $projects->mapWithKeys(fn (Project $p) => [$p->id => IndicatorCalculator::forProject($p, $period, store: false)]);
        $rows = $projects->map(fn (Project $p) => Portfolio::row($p, $today))->keyBy('id');

        if ($request->query('export') === 'csv') {
            return $this->csv($projects, $perProject, $period);
        }
        // 02 § 5.4: harmonised report (one sheet per project + portfolio synthesis), saved as PDF from the browser.
        if ($request->query('export') === 'rapport') {
            return response()->view('reports.harmonised', [
                'period' => $period,
                'asOf' => min($end, now())->format('d/m/Y'),
                'portfolio' => $this->portfolio($projects, $rows, $start, $end),
                'indicators' => Indicator::query()->whereIn('code', self::SHOWN)->orderBy('code')->get(['code', 'label', 'unit'])->keyBy('code'),
                'projects' => $projects,
                'rows' => $rows,
                'perProject' => $perProject,
                'statuses' => config('dgf.statuses'),
            ]);
        }

        return Inertia::render('indicateurs/index', [
            'period' => $period,
            'asOf' => min($end, now())->format('d/m/Y'),
            'portfolio' => $this->portfolio($projects, $rows, $start, $end),
            'heatmap' => $projects->map(fn (Project $p) => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'values' => $perProject[$p->id]])->values(),
            'monthly' => $this->monthly($projects, $end->copy()->min(now()->endOfMonth())),
        ]);
    }

    /** Portfolio-level values of the ten common indicators, from summed amounts (TDB-02). */
    private function portfolio(Collection $projects, Collection $rows, Carbon $start, Carbon $end): array
    {
        $disbursedPeriod = $committedPeriod = $planned = $disbursedBefore = '0';
        $recos = $recosDone = $logical = $logicalDone = 0;
        $delays = [];
        foreach ($projects as $p) {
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
            foreach ($p->ptbas->where('year', $start->year) as $ptba) {
                $planned = Money::add($planned, (string) $ptba->activities->sum('forecast_amount'));
            }
            $recos += $p->recommendations->count();
            $recosDone += $p->recommendations->where('status', 'realisee')->count();
            $logical += $p->logicalIndicators->count();
            $logicalDone += $p->logicalIndicators->filter(fn ($l) => $l->target !== null && $l->actual !== null && (float) $l->actual >= (float) $l->target)->count();
        }
        $envelope = $rows->reduce(fn ($c, $r) => Money::add($c, $r['envelope']), '0');
        $disbursed = $rows->reduce(fn ($c, $r) => Money::add($c, $r['disbursed']), '0');
        // Monthly planned amount: annual PTBA spread evenly (the PTBA is annual; its monthly profile is not captured).
        $plannedMonth = number_format((float) $planned * IndicatorCalculator::months($start, $end) / 12, 2, '.', '');

        return [
            'IND-01' => Money::percent($disbursedPeriod, $plannedMonth),
            'IND-02' => Money::percent($committedPeriod, Money::sub($envelope, $disbursedBefore)),
            'IND-03' => Money::percent($disbursed, $envelope),
            'IND-04' => $disbursed,
            'IND-05' => Money::sub($envelope, $disbursed),
            'IND-06' => IndicatorCalculator::physical($projects->flatMap(fn ($p) => $p->ptbas->where('year', $start->year)->flatMap->activities)),
            'IND-07' => $recos ? Money::percent((string) $recosDone, (string) $recos) : null,
            'IND-08' => $logical ? Money::percent((string) $logicalDone, (string) $logical) : null,
            'IND-09' => $delays ? (string) round(array_sum($delays) / count($delays)) : null,
            'IND-10' => null,
            'context' => ['envelope' => $envelope, 'disbursedPeriod' => $disbursedPeriod, 'committedPeriod' => $committedPeriod, 'plannedYear' => $planned, 'projects' => $projects->count()],
        ];
    }

    /** 12 months up to the selected period: disbursed, committed, cumulative rate, and linearly spread PTBA plan. */
    private function monthly(Collection $projects, Carbon $end): array
    {
        $months = collect(range(11, 0))->map(fn ($i) => $end->copy()->startOfMonth()->subMonths($i));
        $envelope = '0';
        $planByYear = [];
        foreach ($projects as $p) {
            foreach ($p->agreements->where('is_counterpart', false) as $a) {
                $envelope = Money::add($envelope, Money::convert(Portfolio::ceiling($a), \App\Services\Rates::at($a->currency_code, now()->toDateString())['rate']));
            }
            foreach ($p->ptbas as $ptba) {
                $planByYear[$ptba->year] = ($planByYear[$ptba->year] ?? 0) + (float) $ptba->activities->sum('forecast_amount');
            }
        }
        $moves = $projects->flatMap(fn ($p) => $p->agreements->where('is_counterpart', false)->flatMap->disbursements);

        return $months->map(function (Carbon $m) use ($moves, $envelope, $planByYear) {
            $in = fn ($kind) => (float) $moves->where('kind', $kind)->filter(fn ($d) => $d->happened_on->isSameMonth($m))->sum('amount_xof');
            $cumulative = (float) $moves->where('kind', 'disbursement')->filter(fn ($d) => $d->happened_on->lte($m->copy()->endOfMonth()))->sum('amount_xof');

            return [
                'period' => $m->format('Y-m'),
                'disbursed' => $in('disbursement'),
                'committed' => $in('commitment'),
                'planned' => round(($planByYear[$m->year] ?? 0) / 12, 2),
                'cumulativeRate' => (float) $envelope > 0 ? round($cumulative / (float) $envelope * 100, 1) : null,
            ];
        })->values()->all();
    }

    private function csv(Collection $projects, Collection $perProject, string $period): StreamedResponse
    {
        $labels = Indicator::query()->whereIn('code', self::SHOWN)->orderBy('code')->pluck('label', 'code');

        return response()->streamDownload(function () use ($projects, $perProject, $labels, $period) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            fputcsv($out, ['Indicateurs DGF — période '.$period], ';');
            fputcsv($out, ['Projet', ...$labels->map(fn ($l, $c) => "$c $l")->values()->all()], ';');
            foreach ($projects as $p) {
                fputcsv($out, [$p->code, ...$labels->keys()->map(fn ($c) => $perProject[$p->id][$c] ?? '')->all()], ';');
            }
            fclose($out);
        }, "indicateurs-$period.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
