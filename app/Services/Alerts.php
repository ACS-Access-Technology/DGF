<?php

namespace App\Services;

use App\Models\Alert;
use App\Models\AlertRule;
use App\Models\FinancingAgreement;
use App\Models\JobRun;
use App\Models\Project;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Money;

class Alerts
{
    public static function refresh(): int
    {
        $active = [];
        $lead = (int) (AlertRule::query()->where('code', 'decaissement_6_mois')->value('lead_days') ?? 180);
        $threshold = (string) (AlertRule::query()->where('code', 'suspension')->value('threshold') ?? '25');

        FinancingAgreement::query()->with(['project', 'conditions', 'disbursements', 'amendments'])->get()
            ->each(function (FinancingAgreement $agreement) use (&$active, $lead, $threshold) {
                $project = $agreement->project;
                if (! $project || $project->status === 'cloture') {
                    return;
                }

                if ($agreement->disbursement_deadline && $agreement->disbursement_deadline->lte(now()->addDays($lead))) {
                    $active[] = self::open('decaissement', $project, 'Échéance de décaissement', 'La date limite de décaissement arrive dans le délai d’anticipation.', $agreement->disbursement_deadline->toDateString());
                }

                if ($agreement->closing_on && $agreement->closing_on->lte(now()->addYear())) {
                    ProjectRules::ensureClosureChecks($project);
                    $active[] = self::open('cloture', $project, 'Procédure de clôture', 'L’échéance de clôture est à moins de douze mois. Les trois volets sont ouverts.', $agreement->closing_on->toDateString());
                }

                foreach ($agreement->conditions as $condition) {
                    if ($condition->due_on && $condition->due_on->isPast() && $condition->status !== 'satisfaite') {
                        $active[] = self::open('condition-'.$condition->id, $project, 'Condition préalable', $condition->title, $condition->due_on->toDateString());
                    }
                }

                $rate = Money::percent($agreement->disbursedOriginal(), $agreement->ceiling());
                if ($rate !== null && Money::exceeds($threshold, $rate)) {
                    $active[] = self::open('suspension', $project, 'Risque de suspension', "Le taux de décaissement cumulé ({$rate} %) est sous le seuil paramétré.", null);
                }
            });

        Alert::query()->whereNotIn('id', $active ?: [0])->where('status', 'nouvelle')->update(['status' => 'traitee']);

        JobRun::query()->create([
            'name' => 'dgf:alerts',
            'status' => 'ok',
            'message' => count($active).' alerte(s) ouverte(s).',
            'ran_at' => now(),
        ]);

        return count($active);
    }

    public static function digest(): void
    {
        User::query()->where('status', 'active')->each(function (User $user) {
            $count = Alert::query()->where('status', 'nouvelle')->count();
            if ($count === 0) {
                return;
            }
            $user->notify(new DgfNotice(
                'Synthèse des alertes',
                $count.' alerte(s) ouverte(s) sur la plateforme.',
                '/alertes',
            ));
        });

        JobRun::query()->create([
            'name' => 'dgf:digest',
            'status' => 'ok',
            'message' => 'Synthèse envoyée.',
            'ran_at' => now(),
        ]);
    }

    private static function open(string $code, Project $project, string $subject, string $message, ?string $due): int
    {
        $alert = Alert::query()->firstOrNew([
            'code' => $code,
            'project_id' => $project->id,
        ]);
        if (! $alert->exists) {
            $alert->status = 'nouvelle';
            $alert->assignee_id = $project->responsible_user_id;
        }
        if ($alert->status === 'traitee') {
            $alert->status = 'nouvelle';
        }
        $alert->fill([
            'subject' => $subject,
            'message' => $message,
            'due_on' => $due,
        ])->save();

        return $alert->id;
    }
}
