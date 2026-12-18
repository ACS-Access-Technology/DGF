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
    /** The ten common indicators of the Assinie workshop. IND-06 uses a weighting to validate (Q10); IND-10 is the share of the execution period consumed (Q11, method chosen on 02/12/2026). */
    private const SHOWN = ['IND-01', 'IND-02', 'IND-03', 'IND-04', 'IND-05', 'IND-06', 'IND-07', 'IND-09', 'IND-10'];

    public function index(Request $request): Response|StreamedResponse|\Illuminate\Http\Response
    {
        // a month « YYYY-MM » or a whole year « YYYY »
        $query = (string) $request->query('period');
        // the whole current year by default (owner request of 02/12/2026), a month on request
        $period = preg_match('/^\d{4}(-(0[1-9]|1[0-2]))?$/', $query) ? $query : now()->format('Y');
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
                'portfolio' => IndicatorCalculator::consolidated($projects, $rows, $start, $end),
                'indicators' => Indicator::query()->whereIn('code', self::SHOWN)->orderBy('code')->get(['code', 'label', 'unit'])->keyBy('code'),
                'projects' => $projects,
                'rows' => $rows,
                'perProject' => $perProject,
                'statuses' => config('dgf.statuses'),
            ]);
        }

        $portfolio = IndicatorCalculator::consolidated($projects, $rows, $start, $end);
        $compare = null;
        if (in_array($period, ['2025', '2026'], true)) {
            $other = $period === '2025' ? '2026' : '2025';
            [$otherStart, $otherEnd] = IndicatorCalculator::bounds($other);
            $otherPortfolio = IndicatorCalculator::consolidated($projects, $rows, $otherStart, $otherEnd);
            $compare = ['period' => $other, 'disbursed' => $otherPortfolio['context']['disbursedPeriod'], 'IND-01' => $otherPortfolio['IND-01'], 'IND-06' => $otherPortfolio['IND-06']];
        }

        return Inertia::render('indicateurs/index', [
            'period' => $period,
            'asOf' => min($end, now())->format('d/m/Y'),
            'simulated' => str_starts_with($period, '2025') || str_starts_with($period, '2026'),
            'compare' => $compare,
            'portfolio' => $portfolio,
            'heatmap' => $projects->map(fn (Project $p) => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'values' => $perProject[$p->id]])->values(),
            'monthly' => $this->monthly($projects, $end->copy()->min(now()->endOfMonth())),
        ]);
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
