<?php

namespace App\Http\Controllers;

use App\Models\Indicator;
use App\Models\IndicatorValue;
use App\Models\Programme;
use App\Models\Project;
use App\Models\ReferentialItem;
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
 * Module 5 — indicators (CDC § 5.5). Portfolio figures are recomputed from amounts (never averaged percentages),
 * in FCFA. Indicators 6 and 10 stay « méthode à arbitrer » (Q10, Q11): never computed.
 */
class IndicatorController extends Controller
{
    private const FILTERS = ['period', 'project_id', 'programme_id', 'donor_id', 'ministry_id', 'sector_id', 'status', 'zone_id'];

    public function index(Request $request): Response|StreamedResponse
    {
        $period = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', (string) $request->query('period')) ? $request->query('period') : now()->format('Y-m');
        $start = Carbon::createFromFormat('Y-m', $period)->startOfMonth();
        $end = $start->copy()->endOfMonth();
        $projects = $this->filtered($request)->with(Portfolio::WITH)->get();
        $today = min($end, now())->toDateString();

        $perProject = $projects->mapWithKeys(fn (Project $p) => [$p->id => IndicatorCalculator::forProject($p, $period, store: false)]);
        $rows = $projects->map(fn (Project $p) => Portfolio::row($p, $today))->keyBy('id');

        if ($request->query('export') === 'csv') {
            return $this->csv($projects, $perProject, $request, $period);
        }

        return Inertia::render('indicateurs/index', [
            'period' => $period,
            'portfolio' => $this->portfolio($projects, $rows, $start, $end),
            'heatmap' => $projects->map(fn (Project $p) => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'values' => $perProject[$p->id]])->values(),
            'monthly' => $this->monthly($projects, $end),
            'comparisons' => [
                'sector' => $this->compare($rows, 'sector'),
                'ministry' => $this->compare($rows, 'ministry'),
            ],
            'drill' => $this->drill($projects),
            'repository' => $this->repository($projects->pluck('id')),
            'filters' => $request->only(self::FILTERS),
            'options' => [
                'projects' => Access::for($request->user())->projects()->orderBy('code')->get(['id', 'code']),
                'programmes' => Programme::query()->orderBy('name')->get(['id', 'name']),
                'donors' => ReferentialItem::query()->where('type', 'bailleur')->orderBy('label')->get(['id', 'label']),
                'ministries' => ReferentialItem::query()->where('type', 'ministere')->orderBy('label')->get(['id', 'label']),
                'sectors' => ReferentialItem::query()->where('type', 'secteur')->orderBy('label')->get(['id', 'label']),
                'zones' => ReferentialItem::query()->where('type', 'zone')->orderBy('label')->get(['id', 'label']),
                'statuses' => config('dgf.statuses'),
            ],
        ]);
    }

    private function filtered(Request $request)
    {
        return Access::for($request->user())->projects()
            ->when($request->query('project_id'), fn ($q, $id) => $q->whereKey($id))
            ->when($request->query('programme_id'), fn ($q, $id) => $q->where('programme_id', $id))
            ->when($request->query('ministry_id'), fn ($q, $id) => $q->where('ministry_id', $id))
            ->when($request->query('sector_id'), fn ($q, $id) => $q->where('sector_id', $id))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('donor_id'), fn ($q, $id) => $q->whereHas('agreements', fn ($a) => $a->where('donor_id', $id)))
            ->when($request->query('zone_id'), fn ($q, $id) => $q->whereJsonContains('zone_ids', (int) $id));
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
        $plannedMonth = number_format((float) $planned / 12, 2, '.', '');

        return [
            'IND-01' => Money::percent($disbursedPeriod, $plannedMonth),
            'IND-02' => Money::percent($committedPeriod, Money::sub($envelope, $disbursedBefore)),
            'IND-03' => Money::percent($disbursed, $envelope),
            'IND-04' => $disbursed,
            'IND-05' => Money::sub($envelope, $disbursed),
            'IND-06' => null,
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

    private function compare(Collection $rows, string $key): array
    {
        return $rows->groupBy(fn ($r) => $r[$key] ?? 'Non renseigné')->map(function ($g, $label) {
            $env = $g->reduce(fn ($c, $r) => Money::add($c, $r['envelope']), '0');
            $dis = $g->reduce(fn ($c, $r) => Money::add($c, $r['disbursed']), '0');
            $phys = $g->pluck('physical')->filter(fn ($v) => $v !== null);

            return ['label' => $label, 'projects' => $g->count(), 'envelope' => (float) $env, 'financial' => Money::percent($dis, $env), 'physical' => $phys->count() ? round($phys->avg(), 1) : null];
        })->sortByDesc('envelope')->values()->all();
    }

    /** Drill-down: donor → agreement → project → disbursement records (TDB-07). */
    private function drill(Collection $projects): array
    {
        $today = now()->toDateString();
        $agreements = $projects->flatMap(fn (Project $p) => $p->agreements->map(fn ($a) => [$p, $a]));

        return $agreements->groupBy(fn ($pair) => $pair[1]->donor?->label ?? 'Non renseigné')->map(function ($pairs, $donor) use ($today) {
            $items = $pairs->map(function ($pair) use ($today) {
                [$p, $a] = $pair;
                $ceiling = (float) Money::convert(Portfolio::ceiling($a), \App\Services\Rates::at($a->currency_code, $today)['rate']);
                $disbursed = (float) $a->disbursements->where('kind', 'disbursement')->sum('amount_xof');

                return [
                    'id' => $a->id, 'reference' => $a->reference, 'currency' => $a->currency_code, 'amount' => (float) $a->amount_original, 'counterpart' => $a->is_counterpart,
                    'envelope' => $ceiling, 'disbursed' => $disbursed, 'rate' => $ceiling > 0 ? round($disbursed / $ceiling * 100, 1) : null,
                    'deadline' => $a->disbursement_deadline?->toDateString(), 'project' => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title],
                    'records' => $a->disbursements->sortByDesc('happened_on')->take(12)->map(fn ($d) => [
                        'id' => $d->id, 'kind' => $d->kind, 'method' => $d->method, 'date' => $d->happened_on->toDateString(), 'original' => (float) $d->amount_original, 'xof' => (float) $d->amount_xof, 'rate' => (float) $d->rate, 'rate_date' => $d->rate_date ? Carbon::parse($d->rate_date)->toDateString() : null,
                    ])->values(),
                ];
            })->values();
            $env = $items->sum('envelope');

            return ['donor' => $donor, 'envelope' => $env, 'disbursed' => $items->sum('disbursed'), 'rate' => $env > 0 ? round($items->sum('disbursed') / $env * 100, 1) : null, 'agreements' => $items];
        })->sortByDesc('envelope')->values()->all();
    }

    /** Indicator repository with historised values per period (TDB-01, TDB-03). */
    private function repository(Collection $projectIds): array
    {
        $values = IndicatorValue::query()->where('scope_type', 'project')->whereIn('scope_id', $projectIds->all() ?: [0])->get()->groupBy('indicator_id');

        return Indicator::query()->orderBy('code')->get()->map(fn (Indicator $i) => [
            ...$i->only(['id', 'code', 'label', 'dimension', 'definition', 'formula', 'unit', 'periodicity', 'source', 'improvement', 'alert_threshold', 'calculable']),
            'history' => ($values[$i->id] ?? collect())->whereNotNull('value')->groupBy('period')->map(fn ($g, $period) => [
                'period' => $period,
                // amounts add up across projects; rates and delays are shown as the mean of projects for the trend line
                'value' => round(in_array($i->unit, ['devise'], true) ? $g->sum('value') : $g->avg('value'), 2),
            ])->sortKeys()->values()->take(-12),
        ])->all();
    }

    private function csv(Collection $projects, Collection $perProject, Request $request, string $period): StreamedResponse
    {
        $labels = Indicator::query()->orderBy('code')->pluck('label', 'code');
        $filters = collect($request->only(self::FILTERS))->filter()->map(fn ($v, $k) => "$k=$v")->implode(' ; ');

        return response()->streamDownload(function () use ($projects, $perProject, $labels, $filters, $period) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            fputcsv($out, ['Indicateurs DGF — période '.$period, 'Filtres : '.($filters ?: 'aucun'), 'Données de démonstration'], ';');
            fputcsv($out, ['Projet', ...$labels->map(fn ($l, $c) => "$c $l")->values()->all()], ';');
            foreach ($projects as $p) {
                fputcsv($out, [$p->code, ...$labels->keys()->map(fn ($c) => $perProject[$p->id][$c] ?? 'méthode à arbitrer')->all()], ';');
            }
            fclose($out);
        }, "indicateurs-$period.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
