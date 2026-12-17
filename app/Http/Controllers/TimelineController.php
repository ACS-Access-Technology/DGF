<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ReferentialItem;
use App\Support\Access;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Gantt of the projects in scope, built from the project dates, the life-cycle steps and the PTBA activities. */
class TimelineController extends Controller
{
    public function index(Request $request): Response
    {
        $projects = Access::for($request->user())->projects()->with([
            'ministry:id,label', 'sector:id,label', 'ugp:id,label', 'agreements.donor:id,label', 'steps', 'ptbas.activities',
        ])->orderBy('code')->get();

        return Inertia::render('projets/timeline', [
            'projects' => $projects->map(function (Project $p) {
                $phases = $this->phases($p);

                return [
                    'id' => $p->id,
                    'code' => $p->code,
                    'title' => $p->title,
                    'status' => $p->status,
                    'sector' => $p->sector?->label,
                    'ministry' => $p->ministry?->label,
                    'ugp' => $p->ugp?->label,
                    'zones' => $p->zone_ids ?? [],
                    'donors' => $p->agreements->where('is_counterpart', false)->map(fn ($a) => $a->donor?->label)->filter()->unique()->values(),
                    // a project without dates yet (in maturation) spans its stages, not the whole axis
                    // the project begins with its first stage (maturation), so no stage starts before the project
                'start' => collect([$p->starts_on?->toDateString(), collect($phases)->min('start')])->filter()->min(),
                    'end' => $p->ends_on?->toDateString() ?? collect($phases)->max('end'),
                    'late' => $p->ends_on && $p->ends_on->isPast() && ! in_array($p->status, ['cloture', 'en_cloture'], true),
                    'phases' => $phases,
                ];
            })->values(),
            'statuses' => config('dgf.statuses'),
            'zones' => ReferentialItem::query()->where('type', 'zone')->orderBy('label')->get(['id', 'label']),
        ]);
    }

    /** The seven life-cycle phases, then the PTBA. Steps and activities stay inside, for the unfolded detail. */
    private function phases(Project $project): array
    {
        $names = collect(config('dgf.phases'))->pluck('label');
        $phases = [];
        foreach ($project->steps->where('label', '!=', 'Échanges techniques')->groupBy('phase') as $index => $steps) {
            $dated = $steps->filter(fn ($step) => $step->due_on || $step->done_on)->values();
            if ($dated->isEmpty()) {
                continue;
            }
            $done = $steps->filter(fn ($step) => in_array($step->status, ['fait', 'non_applicable'], true))->count();
            $phases[] = [
                'id' => "phase-{$project->id}-{$index}",
                'label' => $names[$index] ?? 'Phase',
                'start' => $dated->min(fn ($step) => ($step->due_on ?? $step->done_on)->copy()->subDays(45)->toDateString()),
                'end' => $dated->max(fn ($step) => ($step->done_on ?? $step->due_on)->toDateString()),
                'progress' => $steps->count() ? (int) round($done / $steps->count() * 100) : null,
                'late' => $dated->contains(fn ($step) => $step->due_on && $step->due_on->isPast() && ! in_array($step->status, ['fait', 'non_applicable'], true)),
                'href' => "/projets/{$project->id}#etapes",
                'details' => $dated->map(fn ($step) => [
                    'id' => 'etape-'.$step->id,
                    'label' => $step->label,
                    'start' => ($step->due_on ?? $step->done_on)->copy()->subDays(45)->toDateString(),
                    'end' => ($step->done_on ?? $step->due_on)->toDateString(),
                    'progress' => in_array($step->status, ['fait', 'non_applicable'], true) ? 100 : null,
                    'late' => $step->due_on && $step->due_on->isPast() && ! in_array($step->status, ['fait', 'non_applicable'], true),
                    'href' => "/projets/{$project->id}#etapes",
                ])->values(),
            ];
        }

        // a stage lasts from the end of the previous one to its last activity: the bars follow on, without gaps
        for ($i = 1; $i < count($phases); $i++) {
            if ($phases[$i - 1]['end'] < $phases[$i]['end']) {
                $phases[$i]['start'] = min($phases[$i]['start'], $phases[$i - 1]['end']);
            }
        }

        // the annual work programme only exists once the project is in force
        $ptbas = in_array($project->status, [...\App\Services\ProjectRules::PRE_SIGNATURE, 'signe'], true) ? collect() : $project->ptbas;
        $activities = $ptbas->flatMap(fn ($ptba) => $ptba->activities->filter(fn ($activity) => $activity->due_on)->map(fn ($activity) => [
            'id' => 'activite-'.$activity->id,
            'label' => $activity->title.' · '.$ptba->year,
            'start' => $activity->due_on->copy()->subDays(90)->toDateString(),
            'end' => $activity->due_on->toDateString(),
            'progress' => $activity->physical_rate === null ? null : (int) round((float) $activity->physical_rate),
            'late' => $activity->due_on->isPast() && (float) ($activity->physical_rate ?? 0) < 100,
            'href' => "/projets/{$project->id}#execution",
        ]));
        if ($activities->isNotEmpty()) {
            $phases[] = [
                'id' => 'ptba-'.$project->id,
                'label' => 'PTBA',
                'start' => $activities->min('start'),
                'end' => $activities->max('end'),
                'progress' => (int) round($activities->avg(fn ($row) => $row['progress'] ?? 0)),
                'late' => $activities->contains('late', true),
                'href' => "/projets/{$project->id}#execution",
                'details' => $activities->values(),
            ];
        }

        return $phases;
    }
}
