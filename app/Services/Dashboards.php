<?php

namespace App\Services;

use App\Http\Controllers\MarketController;
use App\Models\ExpenditureEvent;
use App\Models\Indicator;
use App\Models\MarketBlockage;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\ProjectBlocker;
use App\Models\StatusRequest;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Support\Collection;

/**
 * The four dashboards of PROJECT_BASELINE § 3, each built from the records of the account's scope. No figure is stored
 * for a dashboard: every block reads the shared project records.
 */
class Dashboards
{
    private const DONE = ['satisfaite', 'levee', 'non_applicable'];

    /** DSEPPP / DGF: the ten common indicators, the geographic spread and the pending administrative actions. */
    public static function dseppp(Collection $projects, Collection $rows): array
    {
        [$start, $end] = IndicatorCalculator::bounds(now()->format('Y-m'));
        $values = IndicatorCalculator::consolidated($projects, $rows->keyBy('id'), $start, $end);
        $ids = $projects->pluck('id')->all() ?: [0];
        $zones = \App\Models\ReferentialItem::query()->where('type', 'zone')->pluck('label', 'id');

        return [
            'indicators' => Indicator::query()->whereIn('code', array_keys(array_diff_key($values, ['context' => 1])))->where('code', '!=', 'IND-08')->orderBy('code')->get(['code', 'label', 'unit'])
                ->map(fn ($i) => ['code' => $i->code, 'label' => $i->label, 'unit' => $i->unit, 'value' => $values[$i->code]])->all(),
            'regions' => $rows->map(fn ($r) => ['zone' => $zones[$r['zones'][0] ?? null] ?? null, 'envelope' => $r['envelope']])
                ->filter(fn ($z) => $z['zone'])->groupBy('zone')
                ->map(fn ($g, $zone) => ['zone' => $zone, 'projects' => $g->count(), 'envelope' => $g->reduce(fn ($c, $x) => Money::add($c, $x['envelope']), '0')])
                ->sortByDesc('projects')->values()->take(8)->all(),
            'pending' => [
                ['label' => 'Blocages signalés par les UGP', 'count' => ProjectBlocker::query()->whereIn('project_id', $ids)->where('status', 'ouvert')->count(), 'href' => '/alertes'],
                ['label' => 'ANO sans réponse', 'count' => NoObjection::query()->whereNull('answered_on')->whereHas('market', fn ($q) => $q->whereIn('project_id', $ids))->count(), 'href' => '/marches'],
                ['label' => 'Demandes de suspension ou de prorogation à décider', 'count' => StatusRequest::query()->whereIn('project_id', $ids)->whereNull('decision')->count(), 'href' => '/projets/echeances'],
                ['label' => 'Dossiers de dépense en retard', 'count' => collect(ExpenditureCircuit::files(collect($ids)))->filter(fn ($f) => $f['pending']['late'] ?? false)->count(), 'href' => '/projets/financement'],
                ['label' => 'Recommandations échues', 'count' => $projects->flatMap->recommendations->filter(fn ($r) => $r->due_on && $r->due_on->isPast() && in_array($r->status, ['non_demarree', 'en_cours'], true))->count(), 'href' => '/recommandations'],
            ],
        ];
    }

    /** UGP: its own project(s): conditions, ANO, exemptions, reporting of the month. */
    public static function ugp(Collection $projects): array
    {
        $ids = $projects->pluck('id')->all() ?: [0];

        return [
            'conditions' => $projects->flatMap(fn (Project $p) => $p->agreements->flatMap(fn ($a) => $a->conditions()->whereNotIn('status', self::DONE)->get()
                ->map(fn ($c) => ['id' => $c->id, 'project' => $p->code, 'projectId' => $p->id, 'title' => $c->title, 'responsible' => $c->responsible, 'due' => $c->due_on?->toDateString(), 'late' => $c->due_on?->isPast() ?? false])))->values()->all(),
            'anos' => self::anos($ids)->all(),
            'exemptions' => \App\Models\Exemption::query()->whereIn('project_id', $ids)->withCount(['blockers' => fn ($q) => $q->where('status', 'ouvert')])->orderBy('reference')->get()
                ->map(fn ($e) => ['id' => $e->id, 'reference' => $e->reference, 'administration' => $e->administration, 'status' => $e->status, 'late' => $e->isLate(), 'blockers' => $e->blockers_count, 'projectId' => $e->project_id])->all(),
            'reportDue' => $projects->reject(fn (Project $p) => $p->monthlyReports()->where('period', now()->format('Y-m'))->exists())->pluck('code')->values()->all(),
        ];
    }

    /** PTF: agreements it finances, ANO awaiting its answer, open recommendations. */
    public static function ptf(Collection $projects, Access $access): array
    {
        $donors = $access->user->assignments()->where('role_code', 'ptf')->where('scope_type', 'donor')->pluck('scope_id')->all();
        $ids = $projects->pluck('id')->all() ?: [0];
        $queue = self::anos($ids)->filter(fn ($a) => $a['authority'] === 'PTF' && ! $a['answered']);

        return [
            'anoPending' => $queue->count(),
            'anoQueue' => $queue->map(fn ($a) => [...$a, 'canAnswer' => MarketController::canAnswer($access, NoObjection::query()->with('market')->find($a['id']))])->values()->all(),
            'agreements' => $projects->flatMap(fn (Project $p) => $p->agreements->where('is_counterpart', false)->whereIn('donor_id', $donors ?: [0])->map(function ($a) use ($p) {
                $ceiling = Portfolio::ceiling($a);
                $out = (string) $a->disbursements->where('kind', 'disbursement')->sum('amount_original');

                return ['project' => $p->code, 'projectId' => $p->id, 'reference' => $a->reference, 'currency' => $a->currency_code, 'amount' => $ceiling, 'rate' => Money::percent($out, $ceiling), 'deadline' => $a->disbursement_deadline?->toDateString()];
            }))->values()->all(),
            'recommendations' => $projects->flatMap(fn (Project $p) => $p->recommendations->whereIn('status', ['non_demarree', 'en_cours'])->map(fn ($r) => [
                'id' => $r->id, 'project' => $p->code, 'label' => $r->label, 'responsible' => $r->responsible, 'due' => $r->due_on?->toDateString(), 'late' => $r->due_on?->isPast() ?? false,
            ]))->sortBy('due')->values()->take(8)->all(),
        ];
    }

    /** Technical ministry: field formalities, blockers waiting for an action, conditions it owns. */
    public static function ministry(Collection $projects): array
    {
        $ids = $projects->pluck('id')->all() ?: [0];

        return [
            'field' => $projects->sortBy('code')->map(function (Project $p) {
                $r = ProjectRules::readiness($p);
                $points = collect($r['points'])->keyBy('key');

                return ['id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'eies' => $points['eies']['status'], 'terrains' => $points['terrains']['status'], 'etudes' => $points['etudes']['status'], 'eiesSent' => $r['eies']['sent_on']];
            })->values()->all(),
            'blockers' => ProjectBlocker::query()->whereIn('project_id', $ids)->where('status', 'ouvert')->with('project:id,code')->get()
                ->map(fn ($b) => ['label' => ProjectBlocker::KINDS[$b->kind], 'project' => $b->project->code, 'projectId' => $b->project_id, 'description' => $b->description, 'since' => $b->created_at->toDateString()])
                ->merge(MarketBlockage::query()->where('status', '!=', 'leve')->whereHas('market', fn ($q) => $q->whereIn('project_id', $ids))->with('market.project:id,code')->get()
                    ->map(fn ($b) => ['label' => MarketBlockage::KINDS[$b->kind] ?? $b->kind, 'project' => $b->market->project->code, 'projectId' => $b->market->project_id, 'description' => $b->description, 'since' => $b->created_at->toDateString()]))
                ->values()->all(),
            'decisions' => $projects->flatMap(fn (Project $p) => $p->agreements->flatMap(fn ($a) => $a->conditions()->whereNotIn('status', self::DONE)->where('responsible', 'like', '%Ministère%')->get()
                ->map(fn ($c) => ['project' => $p->code, 'projectId' => $p->id, 'title' => $c->title, 'due' => $c->due_on?->toDateString(), 'late' => $c->due_on?->isPast() ?? false])))->values()->all(),
        ];
    }

    /** ANO of the given projects with their 21-day clock. */
    private static function anos(array $ids): Collection
    {
        return NoObjection::query()->whereHas('market', fn ($q) => $q->whereIn('project_id', $ids))->with('market:id,project_id,reference', 'market.project:id,code')->orderBy('requested_on')->get()
            ->map(fn (NoObjection $a) => [
                'id' => $a->id, 'project' => $a->market->project->code, 'projectId' => $a->market->project_id, 'market' => $a->market->reference, 'subject' => $a->subject,
                'authority' => $a->authority, 'requested' => $a->requested_on->toDateString(), 'elapsed' => $a->elapsedDays(), 'target' => $a->target_days ?: 21,
                'answered' => $a->answered_on !== null, 'decision' => $a->decision,
            ]);
    }
}
