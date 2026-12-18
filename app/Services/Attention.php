<?php

namespace App\Services;

use App\Models\Alert;
use App\Models\Project;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Items requiring attention: open alerts of the engine (App\Services\Alerts, severity rule 01 § 6.1) and risks flagged by hand.
 */
class Attention
{
    public const LEVELS = ['critique' => 1, 'haute' => 2, 'moyenne' => 3, 'info' => 4];

    /** Prorogation alert lead (A10, 6 months [P]) in days: under it a disbursement deadline is shown in red. */
    public static function leadDays(): int
    {
        return (int) round((\App\Models\Parameter::number('echeance_prorogation_mois') ?? 6) * 30.44);
    }

    /** Open alerts of the given projects, grouped by project id (one query). */
    public static function alerts(Collection $projectIds): Collection
    {
        return Alert::query()->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereNotNull('severity')->whereIn('project_id', $projectIds->all() ?: [0])
            ->get(['id', 'code', 'subject', 'message', 'project_id', 'severity', 'responsible', 'action_due_on', 'module', 'created_at', 'status', 'reminded_at'])->groupBy('project_id');
    }

    /**
     * Attention items of one project: its open alerts (A01 to A18, severity from the alert engine), plus a suspension
     * and high risks flagged by hand. Expects risks and responsible eager-loaded.
     *
     * @return list<array{level: string, kind: string, title: string, detail: ?string, date: ?string, responsible: ?string, module: ?string, alertId: ?int, projectId: int, code: string, project: string, href: string}>
     */
    public static function forProject(Project $project, Collection $alerts, string $today): array
    {
        if ($project->status === 'cloture') {
            return [];
        }
        $items = [];
        $add = function (string $level, string $kind, string $title, ?string $detail = null, ?string $date = null, ?string $responsible = null, ?string $module = null, ?Alert $alert = null) use (&$items, $project) {
            $items[] = [
                'level' => $level, 'kind' => $kind, 'title' => $title, 'detail' => $detail, 'date' => $date, 'responsible' => $responsible ?: $project->responsible?->name,
                'module' => $module, 'alertId' => $alert?->id, 'status' => $alert?->status, 'remindedAt' => $alert?->reminded_at?->toDateString(), 'projectId' => $project->id, 'code' => $project->code, 'project' => $project->title, 'href' => "/projets/{$project->id}",
            ];
        };

        if ($project->status === 'suspendu') {
            $add('critique', 'suspendu', 'Projet suspendu');
        }
        foreach ($alerts->sortBy('created_at') as $alert) {
            $add($alert->severity === 'information' ? 'info' : $alert->severity, substr($alert->code, 0, 3), $alert->subject, $alert->message, $alert->action_due_on?->toDateString(), $alert->responsible, $alert->module, $alert);
        }
        foreach ($project->risks->filter(fn ($r) => $r->suspension_risk || $r->severity === 'haute') as $risk) {
            $add($risk->suspension_risk ? 'critique' : 'haute', $risk->suspension_risk ? 'risque_suspension' : 'risque', $risk->suspension_risk ? 'Risque de suspension signalé' : 'Risque de gravité haute', $risk->nature, $risk->due_on?->toDateString(), $risk->responsible);
        }

        return self::sort($items);
    }

    public static function sort(array $items): array
    {
        usort($items, fn ($a, $b) => [self::LEVELS[$a['level']], $a['date'] ?? '9999'] <=> [self::LEVELS[$b['level']], $b['date'] ?? '9999']);

        return $items;
    }

    /** Highest level among the items, ignoring informational ones; null when nothing requires attention. */
    public static function level(array $items): ?string
    {
        $levels = collect($items)->pluck('level')->reject(fn ($l) => $l === 'info');

        return $levels->sortBy(fn ($l) => self::LEVELS[$l])->first();
    }

    /** Disbursement-deadline status of a portfolio row: depassee, anticipation (within the rule's lead), annee (within 12 months), lointaine, aucune. */
    public static function deadlineStatus(?string $deadline, string $today, int $lead): string
    {
        $day = Carbon::parse($today);

        return match (true) {
            $deadline === null => 'aucune',
            $deadline < $today => 'depassee',
            $deadline <= $day->copy()->addDays($lead)->toDateString() => 'anticipation',
            $deadline <= $day->copy()->addYear()->toDateString() => 'annee',
            default => 'lointaine',
        };
    }

    /**
     * Portfolio rows enriched with their attention items, level and deadline status, for projects eager-loaded with Portfolio::WITH.
     * One query for the alerts of all projects.
     */
    public static function rows(Collection $projects, string $today): Collection
    {
        $alerts = self::alerts($projects->pluck('id'));
        $lead = self::leadDays();

        return $projects->map(function (Project $project) use ($alerts, $today, $lead) {
            $row = Portfolio::row($project, $today);
            $items = self::forProject($project, $alerts->get($project->id, collect()), $today);

            return [
                ...$row,
                'attention' => self::level($items),
                'reasons' => collect($items)->reject(fn ($i) => $i['level'] === 'info')->pluck('title')->unique()->values()->all(),
                'items' => $items,
                'deadlineStatus' => $row['status'] === 'cloture' ? 'aucune' : self::deadlineStatus($row['deadline'], $today, $lead),
            ];
        });
    }
}
