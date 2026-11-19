<?php

namespace App\Services;

use App\Models\Correspondence;
use App\Models\CorrespondenceAssignment;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Business rules of the correspondence module (CDC § 5.3, COU-01 à COU-14). */
class Mailroom
{
    /** Mails the user may see: project scope or a personal assignment; confidential mails only for deciders, the author and assignees. */
    public static function visible(User $user): Builder
    {
        $access = Access::for($user);
        $projects = $access->projects()->pluck('id');
        $deciders = $access->allows('courriers', 'M') || $access->allows('courriers', 'V');

        return Correspondence::query()
            ->where(fn ($q) => $q->whereIn('project_id', $projects)->orWhereNull('project_id')
                ->orWhereHas('assignments', fn ($a) => $a->where('user_id', $user->id)))
            ->when(! $deciders, fn ($q) => $q->where(fn ($c) => $c->where('confidentiality', '!=', 'confidentiel')
                ->orWhere('created_by', $user->id)
                ->orWhereHas('assignments', fn ($a) => $a->where('user_id', $user->id))));
    }

    /** Unique chronological number per register and year (COU-01, COU-11). */
    public static function number(string $direction): string
    {
        $prefix = ['entrant' => 'E', 'sortant' => 'S'][$direction] ?? 'I';
        $year = now()->year;
        $last = Correspondence::withTrashed()->where('number', 'like', "COU-$prefix-$year-%")->orderByDesc('number')->value('number');

        return sprintf('COU-%s-%d-%05d', $prefix, $year, $last ? (int) substr($last, -5) + 1 : 1);
    }

    /** COU-05: one or several assignees, each with instruction and deadline. */
    public static function assign(Correspondence $mail, User $by, array $userIds, ?string $structure, ?string $instruction, ?string $due): void
    {
        DB::transaction(function () use ($mail, $by, $userIds, $structure, $instruction, $due) {
            foreach (array_unique($userIds) as $id) {
                if ($mail->assignments()->where('active', true)->whereNull('done_at')->where('user_id', $id)->exists()) {
                    continue; // already working on it: no duplicate line
                }
                $mail->assignments()->create(['user_id' => $id, 'structure' => $structure, 'assigned_by' => $by->id, 'instruction' => $instruction, 'due_on' => $due, 'active' => true]);
                User::query()->find($id)?->notify(new DgfNotice('Imputation', "Le courrier {$mail->number} vous a été imputé.", '/courriers/'.$mail->id));
            }
            if (in_array($mail->status, ['enregistre', 'traite'], true)) {
                $mail->update(['status' => 'impute', 'processed_at' => null]);
            }
        });
        Audit::write('correspondence.assign', $mail, null, ['users' => $userIds, 'due_on' => $due, 'structure' => $structure]);
    }

    /** COU-06: reassignment after an error; the previous line is kept, closed and linked to its replacement. */
    public static function reassign(CorrespondenceAssignment $line, User $by, int $userId, string $reason): CorrespondenceAssignment
    {
        if (! $line->active || $line->done_at) {
            throw ValidationException::withMessages(['user_id' => 'Cette imputation est déjà close.']);
        }
        if ($line->user_id === $userId) {
            throw ValidationException::withMessages(['user_id' => 'Choisissez un autre destinataire.']);
        }

        return DB::transaction(function () use ($line, $by, $userId, $reason) {
            $new = $line->correspondence->assignments()->create([
                'user_id' => $userId, 'structure' => $line->structure, 'assigned_by' => $by->id,
                'instruction' => $line->instruction, 'due_on' => $line->due_on, 'active' => true,
            ]);
            $line->update(['active' => false, 'ended_at' => now(), 'ended_reason' => $reason, 'replaced_by_id' => $new->id]);
            User::query()->find($userId)?->notify(new DgfNotice('Réaffectation', "Le courrier {$line->correspondence->number} vous a été réaffecté.", '/courriers/'.$line->correspondence_id));
            Audit::write('correspondence.reassign', $line->correspondence, ['user_id' => $line->user_id], ['user_id' => $userId, 'reason' => $reason]);

            return $new;
        });
    }

    /** An assignee reports their part done; the mail is « traité » once every active line is done. */
    public static function complete(CorrespondenceAssignment $line, User $by, ?string $note): void
    {
        if (! $line->active || $line->done_at) {
            throw ValidationException::withMessages(['note' => 'Cette imputation est déjà close.']);
        }
        $line->update(['done_at' => now(), 'done_note' => $note]);
        $mail = $line->correspondence;
        if ($mail->status === 'impute' && ! $mail->assignments()->where('active', true)->whereNull('done_at')->exists()) {
            $mail->update(['status' => 'traite', 'processed_at' => now()]);
            $mail->creator?->notify(new DgfNotice('Courrier traité', "Le courrier {$mail->number} est traité.", '/courriers/'.$mail->id));
        }
        if ($line->assigned_by && $line->assigned_by !== $by->id) {
            User::query()->find($line->assigned_by)?->notify(new DgfNotice('Imputation traitée', "{$by->name} a traité sa part du courrier {$mail->number}.", '/courriers/'.$mail->id));
        }
        Audit::write('correspondence.complete', $mail, null, ['assignment' => $line->id, 'note' => $note]);
    }

    /** COU-11: dispatch of a mail whose visa circuit is complete. */
    public static function send(Correspondence $mail, string $mode, ?string $reference, ?string $recipient): void
    {
        if ($mail->status !== 'valide') {
            throw ValidationException::withMessages(['dispatch_mode' => 'Le courrier doit avoir terminé son circuit de visa.']);
        }
        $mail->update(['status' => 'clos', 'sent_at' => now(), 'processed_at' => now(), 'dispatch_mode' => $mode, 'dispatch_reference' => $reference, 'recipient' => $recipient ?: $mail->recipient]);
        $mail->creator?->notify(new DgfNotice('Courrier envoyé', "Le courrier {$mail->number} a été envoyé et clos.", '/courriers/'.$mail->id));
        Audit::write('correspondence.send', $mail, null, ['mode' => $mode, 'reference' => $reference]);
    }

    /** COU-13: deadline reminders and overdue notices, at most once a day per line. */
    public static function remind(): int
    {
        $lead = (int) config('dgf.correspondence.reminder_days', 2);
        $today = now()->toDateString();
        $lines = CorrespondenceAssignment::query()->with(['correspondence', 'user'])
            ->where('active', true)->whereNull('done_at')->whereNotNull('due_on')
            ->whereDate('due_on', '<=', now()->addDays($lead)->toDateString())
            ->where(fn ($q) => $q->whereNull('reminded_on')->orWhereDate('reminded_on', '<', $today))
            ->get();
        foreach ($lines as $line) {
            $late = $line->due_on->lt(now()->startOfDay());
            $line->user?->notify(new DgfNotice(
                $late ? 'Courrier en retard' : 'Échéance de courrier',
                ($late ? 'Délai dépassé' : 'Échéance le '.$line->due_on->format('d/m/Y'))." pour le courrier {$line->correspondence?->number}.",
                '/courriers/'.$line->correspondence_id,
            ));
            $line->update(['reminded_on' => $today]);
        }

        return $lines->count();
    }

    /** COU-12 and COU-14: workload, overdue, processing delays by structure and type, monthly volumes. */
    public static function dashboard(Builder $scope): array
    {
        $today = now()->startOfDay();
        $mails = (clone $scope)->with(['assignments', 'type'])->get();
        $open = $mails->flatMap->assignments->filter(fn ($l) => $l->active && ! $l->done_at);
        $isLate = fn (Correspondence $m) => $m->assignments->contains(fn ($l) => $l->active && ! $l->done_at && $l->due_on && $l->due_on->lt($today));
        $delay = fn (Correspondence $m) => $m->processed_at ? ($m->received_on ?? $m->created_at)->diffInDays($m->processed_at) : null;
        $avg = fn ($group) => ($d = $group->map($delay)->filter(fn ($v) => $v !== null))->count() ? round($d->avg(), 1) : null;

        return [
            'counts' => [
                'attente' => $mails->where('status', 'enregistre')->count(),
                'cours' => $mails->whereIn('status', ['impute', 'en_circuit', 'valide'])->count(),
                'retard' => $mails->filter($isLate)->count(),
                'traites' => $mails->whereIn('status', ['traite', 'clos'])->count(),
                'entrant' => $mails->where('direction', 'entrant')->count(),
                'sortant' => $mails->where('direction', 'sortant')->count(),
                'interne' => $mails->where('direction', 'interne')->count(),
                'averageDays' => $avg($mails),
            ],
            'byStructure' => $mails->flatMap(fn ($m) => $m->assignments->where('replaced_by_id', null)->map(fn ($l) => [$l->structure ?: 'Non précisée', $m, $l]))
                ->groupBy(0)->map(fn ($rows, $label) => [
                    'label' => $label,
                    'open' => $rows->filter(fn ($r) => $r[2]->active && ! $r[2]->done_at)->count(),
                    'late' => $rows->filter(fn ($r) => $r[2]->active && ! $r[2]->done_at && $r[2]->due_on && $r[2]->due_on->lt($today))->count(),
                    'done' => $rows->filter(fn ($r) => $r[2]->done_at)->count(),
                    'averageDays' => ($d = $rows->filter(fn ($r) => $r[2]->done_at)->map(fn ($r) => $r[2]->created_at->diffInDays($r[2]->done_at)))->count() ? round($d->avg(), 1) : null,
                ])->sortByDesc('open')->values(),
            'byType' => $mails->groupBy(fn ($m) => $m->type?->label ?? 'Non typé')->map(fn ($g, $label) => ['label' => $label, 'count' => $g->count(), 'averageDays' => $avg($g)])->sortByDesc('count')->values(),
            'monthly' => collect(range(5, 0))->map(function ($i) use ($mails) {
                $m = now()->startOfMonth()->subMonths($i);
                $in = $mails->filter(fn ($x) => Carbon::parse($x->created_at)->isSameMonth($m));

                return ['period' => $m->format('Y-m'), 'entrant' => $in->where('direction', 'entrant')->count(), 'sortant' => $in->where('direction', 'sortant')->count(), 'interne' => $in->where('direction', 'interne')->count()];
            })->values(),
            'openLines' => $open->count(),
        ];
    }
}
