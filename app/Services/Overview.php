<?php

namespace App\Services;

use App\Models\Alert;
use App\Models\MonthlyReport;
use App\Models\PrecedentCondition;
use App\Models\Project;
use App\Models\StatusRequest;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Dashboard of the static mock-up (owner request of 30/11/2026), the same composition for every profile, computed on the
 * user's scope: what waits for the user, the state of the projects, the overall situation, and the projects by donor. Project states (Q39) are read from the open alerts of the project: a critical
 * one = critical delay, a high one = late, a medium one or a deadline within the notice = to watch, otherwise on time.
 */
class Overview
{
    public static function build(Collection $projects, Collection $rows, Access $access): array
    {
        $today = now()->startOfDay();
        $ids = $projects->pluck('id')->all() ?: [0];
        $states = $rows->mapWithKeys(fn ($r) => [$r['id'] => self::state($r)]);
        $counts = collect(['delais', 'surveiller', 'retard', 'critique'])->mapWithKeys(fn ($s) => [$s => $states->filter(fn ($v) => $v === $s)->count()]);

        [$start, $end] = IndicatorCalculator::bounds($today->format('Y'));
        $year = IndicatorCalculator::consolidated($projects, $rows->keyBy('id'), $start, $end);
        $envelope = $rows->reduce(fn ($c, $r) => Money::add($c, $r['envelope']), '0');
        $disbursed = $rows->reduce(fn ($c, $r) => Money::add($c, $r['disbursed']), '0');

        $conditions = PrecedentCondition::query()->with('agreement:id,project_id')->whereHas('agreement', fn ($q) => $q->whereIn('project_id', $ids))->get()
            ->unique(fn (PrecedentCondition $c) => ($c->agreement?->project_id ?? 0).'|'.$c->category.'|'.$c->title);
        $active = $rows->whereIn('status', ['en_vigueur', 'en_execution', 'proroge', 'suspendu', 'en_cloture']);
        $month = $today->copy()->subMonthNoOverflow()->format('Y-m');

        return [
            'states' => $counts,
            'portfolios' => $rows->groupBy(fn ($r) => $r['sector'] ?: 'Sans secteur')->map(function ($group, $name) {
                $states = $group->map(fn ($r) => self::state($r));

                return [
                    'name' => $name,
                    'total' => $group->count(),
                    'delais' => $states->filter(fn ($s) => $s === 'delais')->count(),
                    'surveiller' => $states->filter(fn ($s) => $s === 'surveiller')->count(),
                    'retard' => $states->filter(fn ($s) => in_array($s, ['retard', 'critique'], true))->count(),
                ];
            })->sortByDesc('total')->values(),
            'decisions' => self::decisions($ids, $access, $today),
            'markers' => [
                'alerts' => Alerts::published(
                    Alert::query()->whereIn('project_id', $ids)->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereNotNull('severity')->get(),
                )->count(),
                'conditionsDone' => $conditions->where('status', 'satisfaite')->count(),
                'conditionsTotal' => $conditions->where('status', '!=', 'non_applicable')->count(),
                'reportsReceived' => MonthlyReport::query()->whereIn('project_id', $active->pluck('id')->all() ?: [0])->where('period', $month)->count(),
                'reportsExpected' => $active->count(),
                'reportsMonth' => $month,
            ],
            'situation' => [
                'late' => $counts['retard'] + $counts['critique'], 'critical' => $counts['critique'], 'watch' => $counts['surveiller'], 'total' => $rows->count(),
                'cumulativeRate' => Money::percent($disbursed, $envelope), 'disbursed' => $disbursed, 'envelope' => $envelope,
                'periodRate' => $year['IND-01'] ?? null, 'periodDisbursed' => $year['context']['disbursedPeriod'] ?? '0', 'periodPlanned' => $year['context']['plannedYear'] ?? '0', 'year' => (int) $today->format('Y'),
                'remaining' => Money::sub($envelope, $disbursed), 'remainingShare' => Money::percent(Money::sub($envelope, $disbursed), $envelope),
                'agreements' => $projects->flatMap->agreements->where('is_counterpart', false)->count(),
            ],
            'donors' => self::donors($projects, $ids),
        ];
    }

    /** Q39: the state of a project from the gravity of its open alerts. */
    public static function state(array $row): string
    {
        return match ($row['attention'] ?? null) {
            'critique' => 'critique',
            'haute' => 'retard',
            'moyenne' => 'surveiller',
            default => ($row['deadlineStatus'] ?? null) === 'anticipation' ? 'surveiller' : 'delais',
        };
    }

    /** What waits for the user, by tab: escalations, prorogations, blocked files, files to watch. */
    private static function decisions(array $ids, Access $access, Carbon $today): array
    {
        $alerts = Alert::query()->with('project:id,code,title')->whereIn('project_id', $ids)->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereNotNull('severity')->get();
        $row = fn (Alert $a, array $action) => [
            'id' => 'a'.$a->id,
            'icon' => match (Alerts::rule($a)) {
                'A04' => 'depense', 'A07', 'A08', 'A20' => 'marche', 'A01', 'A02', 'A03' => 'condition', 'A09', 'A10', 'A11' => 'echeance', default => 'alerte'
            },
            'tone' => $a->severity === 'critique' ? 'critique' : ($a->severity === 'haute' ? 'orange' : 'vert'),
            'title' => $a->project?->title, 'code' => $a->project?->code, 'href' => $a->project ? "/projets/{$a->project_id}" : '/alertes',
            'subtitle' => $a->subject, 'where' => $a->responsible ? 'Chez '.$a->responsible : null, 'detail' => $a->message,
            'delay' => self::delay($a->action_due_on, $today),
            'action' => $action,
            'note' => $a->escalated_at ? 'Escaladée le '.$a->escalated_at->format('d/m/Y') : ($a->reminded_at ? 'Relancé le '.$a->reminded_at->format('d/m/Y') : 'Jamais relancé'),
        ];
        $internal = ! $access->isExternal();
        // no « Escalades reçues » tab on the dashboard (owner request of 02/12/2026): escalations are handled in the alert centre
        $tabs = [];

        $requests = StatusRequest::query()->with('project:id,code,title')->whereIn('project_id', $ids)->where('kind', 'prorogation')->whereNull('decision')->get();
        if ($requests->isNotEmpty()) {
            // owner request of 01/12/2026: no introduction text on this tab, the rows state the step and the delay
            $tabs[] = ['key' => 'prorogations', 'label' => 'Prorogations à décider', 'intro' => '',
                'rows' => $requests->map(fn (StatusRequest $r) => [
                    'id' => 'p'.$r->id, 'icon' => 'echeance', 'tone' => 'orange', 'title' => $r->project?->title, 'code' => $r->project?->code, 'href' => "/projets/{$r->project_id}",
                    'subtitle' => 'Date limite au '.$r->effective_on->format('d/m/Y').', demandée jusqu’au '.$r->new_deadline?->format('d/m/Y'),
                    'where' => $r->opinion ? 'Avis '.($r->opinion === 'favorable' ? 'favorable' : 'défavorable').' rendu, décision attendue' : 'Avis de la DSEPPP attendu',
                    'detail' => $r->reason, 'delay' => self::delay($r->effective_on, $today),
                    'action' => ['label' => $r->opinion ? 'Décider de la prorogation' : 'Donner l’avis', 'href' => '/projets/echeances', 'primary' => $internal],
                    'note' => 'Demandée le '.$r->created_at->format('d/m/Y'),
                ])->values()->all()];
        }

        $open = $alerts->sortBy(fn ($a) => [Attention::LEVELS[$a->severity === 'information' ? 'info' : $a->severity] ?? 9, $a->action_due_on?->timestamp ?? PHP_INT_MAX]);
        $blocked = $open->whereIn('severity', ['critique', 'haute']);
        $watch = $open->whereIn('severity', ['moyenne', 'information']);
        $act = fn (Alert $a) => $internal ? ['label' => 'Relancer l’acteur', 'href' => '/alertes', 'primary' => false] : ['label' => 'Traiter', 'href' => "/projets/{$a->project_id}", 'primary' => true];
        $sameFact = fn (Alert $a) => $a->project_id.'|'.$a->subject.'|'.$a->message;
        $tabs[] = ['key' => 'bloques', 'label' => 'Bloqués', 'intro' => $blocked->isEmpty() ? 'Aucun dossier bloqué sur votre périmètre.' : 'Dossiers en retard sur leur délai, les plus urgents d’abord.',
            'rows' => $blocked->unique($sameFact)->map(fn ($a) => $row($a, $act($a)))->values()->all()];
        $tabs[] = ['key' => 'surveiller', 'label' => 'À surveiller', 'intro' => 'Rien n’est encore en retard : ces dossiers le seront si personne n’agit avant l’échéance.',
            'rows' => $watch->unique($sameFact)->map(fn ($a) => $row($a, ['label' => 'Voir le dossier', 'href' => "/projets/{$a->project_id}", 'primary' => false]))->values()->all()];

        return $tabs;
    }

    /** Working days late (positive) or days left (negative) against a due date. */
    private static function delay(?Carbon $due, Carbon $today): ?array
    {
        if (! $due) {
            return null;
        }
        $late = $due->lt($today);
        $days = $late ? ExpenditureCircuit::workingDays($due, $today) : (int) $today->diffInDays($due);

        return ['days' => $days, 'late' => $late, 'label' => $late ? 'de retard' : ($days > 60 ? 'jours restants' : 'restants')];
    }

    /** Projects by donor: a co-financed project counts with each donor, once in the total; each with its financings. */
    public static function donors(Collection $projects, array $ids): array
    {
        $late = collect(ExpenditureCircuit::files(collect($ids)))->filter(fn ($f) => $f['pending']['late'] ?? false)->groupBy(fn ($f) => $f['project']->id ?? 0);
        $rows = [];
        foreach ($projects as $project) {
            foreach ($project->agreements->where('is_counterpart', false) as $agreement) {
                $name = $agreement->donor?->label ?? 'Bailleur non renseigné';
                $rows[$name] ??= ['donor' => $name, 'projects' => [], 'agreements' => 0, 'amount' => '0', 'disbursed' => '0', 'blocked' => 0, 'financings' => []];
                $paid = (string) $agreement->disbursements->where('kind', 'disbursement')->sum('amount_xof');
                $rows[$name]['financings'][] = [
                    'projectId' => $project->id, 'code' => $project->code, 'title' => $project->title, 'status' => $project->status, 'reference' => $agreement->reference,
                    'type' => $agreement->financing_type, 'amount' => Portfolio::ceiling($agreement), 'rate' => Money::percent($paid, Portfolio::ceiling($agreement)),
                    'deadline' => $agreement->disbursement_deadline?->toDateString(), 'blocked' => count($late[$project->id] ?? []),
                ];
                $rows[$name]['projects'][$project->id] = true;
                $rows[$name]['agreements']++;
                $rows[$name]['amount'] = Money::add($rows[$name]['amount'], Portfolio::ceiling($agreement));
                $rows[$name]['disbursed'] = Money::add($rows[$name]['disbursed'], (string) $agreement->disbursements->where('kind', 'disbursement')->sum('amount_xof'));
            }
        }

        return collect($rows)->map(fn ($r) => [
            ...$r, 'projects' => count($r['projects']), 'rate' => Money::percent($r['disbursed'], $r['amount']),
            'blocked' => collect(array_keys($r['projects']))->sum(fn ($id) => count($late[$id] ?? [])),
        ])->sortByDesc(fn ($r) => (float) $r['amount'])->values()->all();
    }
}
