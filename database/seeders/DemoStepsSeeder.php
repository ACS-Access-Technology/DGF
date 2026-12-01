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
            foreach ($project->steps()->get() as $step) {
                $owner = self::OWNERS[$step->actor] ?? null;
                if ($step->phase < $current) {
                    $step->update(['status' => 'fait', 'done_on' => $today->copy()->subMonths(2 * ($current - $step->phase))->subDays($step->position)->toDateString(), 'responsible' => $owner, 'due_on' => null]);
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
