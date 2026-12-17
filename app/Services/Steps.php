<?php

namespace App\Services;

use App\Models\Document;
use App\Models\Parameter;
use App\Models\Project;
use App\Models\ProjectStep;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Follow-up of every activity of the seven life-cycle steps (owner request of 30/11/2026): actor, deadline, status,
 * advance notice before the deadline and reminders to the actor in charge.
 */
class Steps
{
    public const STATUSES = ['a_faire' => 'À faire', 'en_cours' => 'En cours', 'fait' => 'Réalisée', 'non_applicable' => 'Non applicable'];

    /** Status of an activity from its data (Q38): done once dated, in progress in the project's current step, otherwise to do. */
    public static function statusFor(ProjectStep $step, ?string $doneOn, bool $notApplicable = false): string
    {
        return match (true) {
            $notApplicable => 'non_applicable',
            $doneOn !== null => 'fait',
            $step->project && ProjectRules::phaseIndex($step->project) === (int) $step->phase => 'en_cours',
            default => 'a_faire',
        };
    }

    /**
     * Owner request of 01/12/2026: a step already validated or past can no longer be modified. Locked when the activity
     * is done / not applicable (a passed phase's activities are validated) or carries a completion date.
     */
    public static function isLocked(ProjectStep $step): bool
    {
        return ! $step->isOpen() || $step->done_on !== null;
    }

    /** A step that follows the project's current phase stays closed until that phase is validated. */
    public static function isGated(ProjectStep $step): bool
    {
        $project = $step->project;

        return $project !== null && (int) $step->phase > ProjectRules::phaseIndex($project);
    }

    /** Creates the activities of the seven steps for a project that has none yet (the list of the owner's note). */
    public static function ensure(Project $project): void
    {
        if ($project->steps()->withTrashed()->exists()) {
            // Q40: activities created before every activity had an actor receive the one now proposed
            $project->steps()->whereNull('actor')->get()->each(function (ProjectStep $step) {
                $actor = collect(config("dgf.phases.{$step->phase}.steps"))->firstWhere(0, $step->label)[1] ?? null;
                $actor && $step->update(['actor' => $actor]);
            });

            return;
        }
        foreach (config('dgf.phases') as $phase => $definition) {
            foreach ($definition['steps'] as $position => [$label, $actor]) {
                $project->steps()->create(['phase' => $phase, 'position' => $position, 'label' => $label, 'actor' => $actor, 'is_demo' => (bool) $project->is_demo]);
            }
        }
    }

    /** Days of advance notice [P] before a step deadline. */
    public static function notice(): int
    {
        return (int) (Parameter::number('etape_preavis_jours') ?? 15);
    }

    /**
     * Deadline state of a step: `retard` past the deadline, `proche` within the notice, `a_venir` later, `sans` without
     * a deadline, `fait` once done or not applicable. `days` counts to the deadline (negative when late).
     *
     * @return array{state: string, days: ?int}
     */
    public static function timing(ProjectStep $step, ?Carbon $today = null): array
    {
        $today ??= now()->startOfDay();
        if (! $step->isOpen()) {
            return ['state' => 'fait', 'days' => null];
        }
        if (! $step->due_on) {
            return ['state' => 'sans', 'days' => null];
        }
        $days = (int) $today->diffInDays($step->due_on, false);

        return ['state' => $days < 0 ? 'retard' : ($days <= self::notice() ? 'proche' : 'a_venir'), 'days' => $days];
    }

    public static function row(ProjectStep $step, ?Carbon $today = null, ?Access $access = null): array
    {
        $actor = $step->actor ? config("dgf.step_actors.{$step->actor}.label") : null;
        $proof = $step->document_id ? Document::query()->with('versions')->find($step->document_id) : null;

        return [
            'canAct' => $access && ! self::isGated($step) ? self::canAct($step, $access) : false,
            // a later step stays closed until the project has reached it (the previous step is not validated yet)
            'gated' => self::isGated($step),
            // owner request of 01/12/2026: a step already validated or past is read-only
            'locked' => self::isLocked($step),
            'proof' => $proof ? ['id' => $proof->id, 'title' => $proof->title, 'versionId' => $proof->versions->sortByDesc('id')->first()?->id] : null,
            'id' => $step->id, 'phase' => $step->phase, 'label' => $step->label, 'actor' => $step->actor, 'actorLabel' => $actor,
            'responsible' => $step->responsible, 'dueOn' => $step->due_on?->toDateString(), 'doneOn' => $step->done_on?->toDateString(),
            'status' => $step->status, 'remindedAt' => $step->reminded_at?->toIso8601String(), 'reminders' => $step->reminders,
            ...self::timing($step, $today),
        ];
    }

    /**
     * Accounts a reminder reaches: the project's portfolio officer, plus the accounts of the actor in charge within the
     * project's scope (UGP of the project, PTF of one of its donors, ministry of tutelage). Outside actors without an
     * account (national bodies, others) are reached through the officer.
     */
    public static function recipients(ProjectStep $step): Collection
    {
        return collect([$step->project->responsible])->filter()->merge(self::actorAccounts($step))->unique('id')->values();
    }

    /** Active accounts holding the actor's role within the project's scope (UGP of the project, PTF of a donor, ministry, DG). */
    public static function actorAccounts(ProjectStep $step): Collection
    {
        $project = $step->project;
        $actor = $step->actor ? config("dgf.step_actors.{$step->actor}") : null;
        if (! $actor || ! $actor['role']) {
            return collect();
        }
        if ($actor['scope'] === 'global') {
            return User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->where('role_code', $actor['role']))->get();
        }
        $scopeIds = match ($actor['scope']) {
            'project' => [$project->id],
            'ministry' => [$project->ministry_id],
            'donor' => $project->agreements()->pluck('donor_id')->filter()->unique()->all(),
            default => [],
        };

        return User::query()->where('status', 'active')
            ->whereHas('assignments', fn ($q) => $q->where('role_code', $actor['role'])->where('scope_type', $actor['scope'])->whereIn('scope_id', $scopeIds ?: [0]))
            ->get();
    }

    /**
     * Q40: the actor's accounts declare their own activity; a DSEPPP profile with « M » on the projects records it for
     * actors without an account (national bodies, a donor without access) or in their place, always with the proof.
     */
    public static function canAct(ProjectStep $step, Access $access): bool
    {
        if (! $step->isOpen() || self::isLocked($step) || ! $access->projects()->whereKey($step->project_id)->exists()) {
            return false;
        }

        return (! $access->isExternal() && $access->allows('projets', 'M')) || self::actorAccounts($step)->contains('id', $access->user->id);
    }

    /** Records the activity as done with its proof filed in the GED, tells the officer, then lets the status follow (Q38). */
    public static function complete(ProjectStep $step, string $doneOn, UploadedFile $file, User $by): void
    {
        $project = $step->project;
        $document = Ged::store($project, $file, $by, ['category' => 'Documents_projets', 'title' => "Justificatif – {$step->label}"], 'V1');
        $before = $step->only(['done_on', 'status', 'document_id']);
        $step->update(['done_on' => $doneOn, 'status' => 'fait', 'document_id' => $document->id]);
        Audit::write('step.complete', $step, $before, ['done_on' => $doneOn, 'document_id' => $document->id]);
        $phase = config("dgf.phases.{$step->phase}.label");
        collect([$project->responsible])->filter()->reject(fn (User $u) => $u->id === $by->id)->each(fn (User $u) => $u->notify(new DgfNotice(
            'Activité réalisée : '.$step->label,
            "{$project->code} · étape « {$phase} » : {$step->label}, déclarée réalisée le ".Carbon::parse($doneOn)->format('d/m/Y')." par {$by->name}, justificatif joint.",
            '/projets/'.$project->id.'#etapes',
        )));
        ProjectRules::advance($project);
    }

    /** Tells the actors of a step that opens what is now theirs to do (called when the project reaches the step). */
    public static function notifyOpening(Project $project, int $phase): void
    {
        self::ensure($project);
        $label = config("dgf.phases.{$phase}.label");
        $project->steps()->where('phase', $phase)->get()->filter->isOpen()
            ->flatMap(fn (ProjectStep $s) => self::actorAccounts($s)->map(fn (User $u) => [$u, $s]))
            ->groupBy(fn ($pair) => $pair[0]->id)
            ->each(function ($pairs) use ($project, $label) {
                $pairs->first()[0]->notify(new DgfNotice(
                    "Étape « {$label} » ouverte : {$project->code}",
                    "{$project->code} entre dans l’étape « {$label} ». À votre charge : ".$pairs->map(fn ($p) => $p[1]->label)->join(', ', ' et ').'. Déclarez chaque activité réalisée avec son justificatif.',
                    '/projets/etapes',
                ));
            });
    }

    /** Tells the actor's accounts that a deadline was set on their activity. */
    public static function notifyAssigned(ProjectStep $step): void
    {
        foreach (self::actorAccounts($step) as $person) {
            $person->notify(new DgfNotice(
                'Activité à réaliser : '.$step->label,
                "{$step->project->code} · {$step->label}".($step->due_on ? ', échéance le '.$step->due_on->format('d/m/Y') : '').'. Déclarez-la réalisée avec son justificatif.',
                '/projets/etapes',
            ));
        }
    }

    /** « Relancer l'acteur »: notifies the recipients, counts the reminder and keeps a trace. */
    public static function remind(ProjectStep $step): Collection
    {
        $timing = self::timing($step);
        $when = match ($timing['state']) {
            'retard' => 'en retard de '.abs($timing['days']).' j (échéance du '.$step->due_on->format('d/m/Y').')',
            'proche', 'a_venir' => 'échéance le '.$step->due_on->format('d/m/Y').' (dans '.$timing['days'].' j)',
            default => 'sans échéance fixée',
        };
        $phase = config("dgf.phases.{$step->phase}.label");
        $actor = $step->actor ? config("dgf.step_actors.{$step->actor}.label") : 'acteur non désigné';
        $recipients = self::recipients($step);
        foreach ($recipients as $person) {
            $person->notify(new DgfNotice(
                'Relance : '.$step->label,
                "{$step->project->code} · étape « {$phase} » : {$step->label}, {$when}. Acteur : {$actor}".($step->responsible ? " ({$step->responsible})" : '').'.',
                '/projets/'.$step->project_id.'#etapes',
            ));
        }
        $step->update(['reminded_at' => now(), 'reminders' => $step->reminders + 1]);
        Audit::write('step.remind', $step, null, ['actor' => $actor, 'responsible' => $step->responsible, 'notified' => $recipients->pluck('name')->all()]);

        return $recipients;
    }
}
