<?php

namespace App\Services;

use App\Models\Exemption;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\ProjectBlocker;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Audit;
use Illuminate\Support\Collection;

/**
 * Blockers raised by the UGP on a pending ANO or an exemption file (PROJECT_BASELINE § 7-8). A blocker opens an alert
 * for the actor who must answer (Alerts::blockerRules) and is lifted by the answer itself: the ANO decision or the
 * exemption decision. No separate copy of the ANO or of the file is made.
 */
class Blockers
{
    public static function report(Project $project, string $kind, ?NoObjection $ano, ?Exemption $exemption, string $description, User $by, ?int $reportId = null, ?int $documentId = null): ProjectBlocker
    {
        $blocker = ProjectBlocker::query()->firstOrNew([
            'project_id' => $project->id, 'kind' => $kind, 'no_objection_id' => $ano?->id, 'exemption_id' => $exemption?->id, 'status' => 'ouvert',
        ]);
        $blocker->fill(['description' => $description, 'reported_by' => $by->id, 'monthly_report_id' => $reportId ?? $blocker->monthly_report_id, 'document_id' => $documentId ?? $blocker->document_id, 'is_demo' => (bool) $project->is_demo])->save();
        Audit::write('blocker.report', $blocker, null, ['kind' => $kind, 'ano' => $ano?->id, 'exemption' => $exemption?->id]);

        $label = ProjectBlocker::KINDS[$kind];
        self::responsibleUsers($blocker)->each(fn (User $u) => $u->notify(new DgfNotice("Blocage signalé : {$project->code}", "{$label} — {$description}", '/alertes')));
        Alerts::refresh();

        return $blocker;
    }

    /** The ANO answer lifts the blockers raised on it. */
    public static function liftForAno(NoObjection $ano, User $by): void
    {
        self::lift(ProjectBlocker::query()->where('no_objection_id', $ano->id)->where('status', 'ouvert')->get(), "ANO répondu le ".now()->format('d/m/Y')." : avis {$ano->decision}.", $by);
    }

    /** A decided exemption file lifts the blockers raised on it. */
    public static function liftForExemption(Exemption $exemption, User $by): void
    {
        self::lift(ProjectBlocker::query()->where('exemption_id', $exemption->id)->where('status', 'ouvert')->get(), 'Dossier d’exonération tranché le '.now()->format('d/m/Y').'.', $by);
    }

    /** Who must answer: the PTF accounts of the donor for a donor ANO, the DGMP for a national ANO; the DSEPPP officer is always told. */
    public static function responsibleUsers(ProjectBlocker $blocker): Collection
    {
        $project = $blocker->project()->with('agreements')->first();
        $users = collect([$project->responsible]);
        if ($blocker->kind === 'ano' && $blocker->noObjection) {
            $users = $users->merge($blocker->noObjection->authority === 'PTF'
                ? User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->where('role_code', 'ptf')->where('scope_type', 'donor')
                    ->whereIn('scope_id', $project->agreements->where('is_counterpart', false)->pluck('donor_id')))->get()
                : User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->where('role_code', 'dgmp')->where('scope_type', 'project')->where('scope_id', $project->id))->get());
        }

        return $users->filter()->unique('id')->values();
    }

    private static function lift(Collection $blockers, string $resolution, User $by): void
    {
        foreach ($blockers as $blocker) {
            $blocker->update(['status' => 'leve', 'resolution' => $resolution, 'resolved_by' => $by->id, 'resolved_at' => now()]);
            Audit::write('blocker.lift', $blocker, ['status' => 'ouvert'], ['status' => 'leve', 'resolution' => $resolution]);
        }
        if ($blockers->isNotEmpty()) {
            Alerts::refresh();
        }
    }
}
