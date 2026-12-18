<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Services\ProjectRules;
use App\Services\Steps;
use Illuminate\Database\Seeder;

/**
 * Step follow-up (owner request of 30/11/2026), idempotent: the activities of the steps already passed are done, those of
 * the current step have an owner and a deadline, one late and one within the notice, so that alert A22 and the reminders
 * can be shown. Owners are functions, never real names.
 */
class DemoStepsSeeder extends Seeder
{
    private const OWNERS = [
        'ministere' => 'Direction de la planification du ministère',
        'bailleur' => 'Chargé d’opérations du bailleur',
        'ugp' => 'Coordonnateur de l’UGP',
        'instances' => 'Secrétariat du Conseil des ministres',
        'dseppp' => 'Chargé de portefeuille DSEPPP',
        'dgf' => 'Service des tirages DGF',
    ];

    public function run(): void
    {
        $today = now()->startOfDay();
        Project::query()->where('is_demo', true)->get()->each(function (Project $project) use ($today) {
            Steps::ensure($project);
            $current = ProjectRules::phaseIndex($project);
            // POC date coherence (owner request of 01/12/2026): no inversion between a step's date, the phases around
            // it and the agreement dates. Anchors from the real timeline of the project.
            $agreement = $project->agreements->where('is_counterpart', false)->sortBy('signed_on')->first();
            $signedOn = $agreement?->signed_on;
            $effectiveOn = $agreement?->effective_on;
            $previous = null; // last emitted completion date, to keep the order phase by phase
            $steps = $project->steps()->get()->sortBy(['phase', 'position'])->values();
            foreach ($steps as $step) {
                $owner = self::OWNERS[$step->actor] ?? null;
                if ($step->phase < $current) {
                    $done = $today->copy()->subMonths(2 * ($current - $step->phase))->subDays($step->position);
                    // pre-signature phases and the signature itself are dated before the agreement is signed
                    if ($step->phase <= 3 && $signedOn && $done->gt($signedOn)) {
                        $done = $signedOn->copy();
                    }
                    // phase 4 (mise en vigueur) and beyond are dated on or after the agreement enters into force
                    if ($step->phase >= 4 && $effectiveOn && $done->lt($effectiveOn)) {
                        $done = $effectiveOn->copy();
                    }
                    // never in the future
                    if ($done->gt($today)) {
                        $done = $today->copy();
                    }
                    // keep completions ordered phase by phase
                    if ($previous && $done->lt($previous)) {
                        $done = $previous->copy();
                    }
                    $previous = $done->copy();
                    $step->update(['status' => 'fait', 'done_on' => $done->toDateString(), 'responsible' => $owner, 'due_on' => null]);
                } elseif ($step->phase === $current) {
                    [$status, $due, $done] = match ($step->position) {
                        0 => ['fait', null, $today->copy()->subDays(20)],
                        1 => ['en_cours', $today->copy()->subDays(12), null],
                        2 => ['en_cours', $today->copy()->addDays(8), null],
                        default => ['a_faire', $today->copy()->addDays(45 + 10 * $step->position), null],
                    };
                    $step->update(['status' => $status, 'due_on' => $due?->toDateString(), 'done_on' => $done?->toDateString(), 'responsible' => $owner]);
                } else {
                    $step->update(['status' => 'a_faire', 'due_on' => null, 'done_on' => null, 'responsible' => $owner]);
                }
            }
        });
    }
}
