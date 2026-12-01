<?php

namespace App\Services;

use App\Models\ExpenditureEvent;
use App\Models\ExpenditureStep;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Expenditure circuit of table 5.2.2 of the report (01 § 7): national circuit (steps 1 to 4, deferral 3a, visa 3b)
 * and PTF circuit (special account or direct payment, steps 5 to 12). Delays in working days; a step without a
 * target delay [P] raises no alert until the DSEPPP sets it.
 */
class ExpenditureCircuit
{
    /** [circuit, code, actor, action, target working days or null, documents] */
    public const STEPS = [
        ['national', '1', 'Responsable du programme (ordonnateur)', 'Transmet le mandat à la PGDP après visa du Contrôleur financier auprès du ministère technique', 5, 'Accord de financement ; attestation de disponibilité des ressources'],
        ['national', '2', 'Coordonnateur du projet', 'Vérifie les décomptes, certifie le service fait, transmet l’ordre de paiement au Contrôleur financier', 3, 'ARF ; facture normalisée ; marché ou contrat ; PV de réception ou bon de livraison ; fiche de contrôle'],
        ['national', '3', 'Contrôleur financier', 'Contrôle la régularité et la réalité du service fait : vise, diffère ou rejette', 5, 'Même dossier'],
        ['national', '3a', 'Coordonnateur du projet', 'Visa différé : lève les observations et renvoie le dossier', 3, 'Note précisant les motifs'],
        ['national', '3b', 'Contrôleur financier', 'Visa : signe l’ordre de paiement et le transmet à l’agent comptable', 2, 'Même dossier'],
        ['national', '4', 'Agent comptable du projet', 'Vérifie, prend en charge, diffère ou rejette ; paie si les fonds sont disponibles', 5, 'ARF pour paiement et mainlevée de la RGF'],
        ['ptf', '5', 'Coordonnateur du projet', 'Transmet l’original du dossier au ministère technique', null, 'Dossier de paiement'],
        ['ptf', '6', 'Ministère technique', 'Vérifie, transmet la demande à la DGF, copie à l’agent comptable', 7, 'Demande de paiement direct ou de remboursement'],
        ['ptf', '7', 'DGF', 'Analyse, contrôle et valide la demande de décaissement', null, null],
        ['ptf', '8', 'DGF', 'Transmet au PTF le dossier et le formulaire de décaissement', 7, 'Formulaire de décaissement'],
        ['ptf', '9', 'PTF', 'Règle et informe la DGF par un avis de décaissement', null, 'Avis de décaissement'],
        ['ptf', '10', 'DGF', 'Émet un ordre de recettes', null, 'Ordre de recettes'],
        ['ptf', '11', 'DGF', 'Transmet le titre de recettes à la PGDP', 3, 'Titre de recettes'],
        ['ptf', '12', 'Agent comptable du projet', 'Prise en charge comptable et régularisation', null, null],
    ];

    public static function seedSteps(): void
    {
        foreach (self::STEPS as $i => [$circuit, $code, $actor, $action, $days, $documents]) {
            ExpenditureStep::query()->updateOrCreate(
                ['circuit' => $circuit, 'code' => $code],
                ['position' => 100 + $i, 'name' => $action, 'actor' => $actor, 'documents' => $documents, 'target_days' => $days],
            );
        }
    }

    /**
     * Roles that hold each actor of the circuit (Q38): only the actor of the step in progress records its passage.
     * The State's spending agents (programme manager, financial controller, project accountant) are the « acteur de la dépense ».
     */
    public static function rolesFor(string $actor): array
    {
        return match (true) {
            str_starts_with($actor, 'Coordonnateur') => ['ugp'],
            str_starts_with($actor, 'Ministère') => ['ministere'],
            $actor === 'PTF' => ['ptf'],
            $actor === 'DGF' => ['directeur', 'sous_directeur', 'chef_projet', 'suivi_evaluation'],
            default => ['acteur_depense'],
        };
    }

    /** Steps of one circuit, in order. */
    public static function steps(string $circuit): Collection
    {
        return ExpenditureStep::query()->where('circuit', $circuit)->orderBy('position')->get()->keyBy('code');
    }

    /** Next step code after the last event, or null when the file is paid or rejected. */
    public static function next(string $circuit, ?string $last, ?string $outcome): ?string
    {
        if ($outcome === 'rejetee') {
            return null;
        }
        if ($circuit === 'national') {
            return match (true) {
                $last === null => '1',
                $last === '3' && $outcome === 'differee' => '3a',
                $last === '3' => '3b',
                $last === '3a' => '3',
                $last === '3b' => '4',
                $last === '4' => null,
                default => (string) ((int) $last + 1),
            };
        }

        return match (true) {
            $last === null => '5',
            $last === '12' => null,
            default => (string) ((int) $last + 1),
        };
    }

    /** Working days between two dates (weekends excluded). */
    public static function workingDays(Carbon $from, Carbon $to): int
    {
        $days = 0;
        for ($d = $from->copy()->startOfDay()->addDay(); $d->lte($to); $d->addDay()) {
            $days += $d->isWeekend() ? 0 : 1;
        }

        return $days;
    }

    /**
     * Files of the given projects: one file per reference, with its step in progress, who holds it, elapsed working
     * days against the target, and the timeline of its steps.
     */
    public static function files(Collection $projectIds): Collection
    {
        $steps = ['national' => self::steps('national'), 'ptf' => self::steps('ptf')];
        $today = now()->startOfDay();

        return ExpenditureEvent::query()->with(['project:id,code,title'])->whereIn('project_id', $projectIds->all() ?: [0])->whereNotNull('circuit')
            ->orderBy('happened_at')->orderBy('id')->get()->groupBy('reference')
            ->map(function (Collection $events, string $reference) use ($steps, $today) {
                $first = $events->first();
                $circuit = $first->circuit;
                $last = $events->last();
                // the opening event sits on the first step with the outcome « ouvert »: nothing is passed yet
                $lastStep = $last->outcome === 'ouvert' ? null : $steps[$circuit]->firstWhere('id', $last->expenditure_step_id);
                $code = self::next($circuit, $lastStep?->code, $last->outcome);
                $pending = $code ? $steps[$circuit][$code] ?? null : null;
                $elapsed = self::workingDays($last->happened_at, $today);
                $target = $pending?->target_days;

                return [
                    'reference' => $reference,
                    'project' => $first->project,
                    'object' => $first->object,
                    'amount' => (float) $first->amount_xof,
                    'circuit' => $circuit,
                    'status' => $last->outcome === 'rejetee' ? 'rejete' : ($code === null ? 'paye' : 'en_cours'),
                    'paidOn' => $code === null && $last->outcome !== 'rejetee' ? $last->happened_at->toDateString() : null,
                    'pending' => $pending ? ['code' => $pending->code, 'action' => $pending->name, 'actor' => $pending->actor, 'target' => $target, 'elapsed' => $elapsed, 'late' => $target !== null && $elapsed > $target] : null,
                    'timeline' => $events->map(fn ($e) => [
                        'code' => $e->outcome === 'ouvert' ? null : $steps[$circuit]->firstWhere('id', $e->expenditure_step_id)?->code,
                        'date' => $e->happened_at->toDateString(), 'outcome' => $e->outcome, 'note' => $e->note,
                    ])->values(),
                    'totalDays' => self::workingDays($first->happened_at, $code === null ? $last->happened_at : $today),
                    'stages' => self::stages($steps[$circuit], $events, $pending, $today),
                ];
            })->values();
    }

    /**
     * Every step of the file's circuit (PROJECT_BASELINE § 5 C): actor, status, entry and exit dates, working days spent,
     * target and documents. A step is entered when the previous one is passed; a deferral branch (« 3a ») shows only if used.
     */
    private static function stages(Collection $steps, Collection $events, ?ExpenditureStep $pending, \Illuminate\Support\Carbon $today): array
    {
        $passed = $events->where('outcome', '!=', 'ouvert')->keyBy('expenditure_step_id');
        $entry = $events->first()->happened_at;
        $rows = [];
        foreach ($steps as $step) {
            $event = $passed->get($step->id);
            $current = $pending?->id === $step->id;
            if (! $event && ! $current && preg_match('/^\d+[a-z]$/', $step->code)) {
                continue;
            }
            $exit = $event?->happened_at;
            $rows[] = [
                'code' => $step->code, 'actor' => $step->actor, 'action' => $step->name, 'documents' => $step->documents, 'target' => $step->target_days,
                'status' => $event ? $event->outcome : ($current ? 'en_cours' : 'a_venir'),
                'entry' => $event || $current ? $entry->toDateString() : null,
                'exit' => $exit?->toDateString(),
                'days' => $event ? self::workingDays($entry, $exit) : ($current ? self::workingDays($entry, $today) : null),
            ];
            if ($event) {
                $entry = $exit;
            }
        }

        return $rows;
    }

    /** Opens a file on the circuit of its agreement (national, or PTF for a special account or direct payment). */
    public static function open(int $projectId, string $reference, string $object, string $amount, string $circuit, string $date, int $userId): void
    {
        if (ExpenditureEvent::query()->where('project_id', $projectId)->where('reference', $reference)->exists()) {
            throw ValidationException::withMessages(['reference' => 'Cette référence existe déjà pour ce projet.']);
        }
        $first = self::steps($circuit)->first();
        ExpenditureEvent::query()->create([
            'project_id' => $projectId, 'reference' => $reference, 'object' => $object, 'amount_xof' => $amount, 'circuit' => $circuit,
            'expenditure_step_id' => $first->id, 'happened_at' => $date, 'outcome' => 'ouvert', 'user_id' => $userId,
        ]);
    }

    /** « Étape franchie » (01 § 7.3): the step in progress is recorded with its real date; dates never go back. */
    public static function record(string $reference, int $projectId, string $date, string $outcome, ?string $note, int $userId, ?array $roles = null): void
    {
        $events = ExpenditureEvent::query()->where('reference', $reference)->where('project_id', $projectId)->orderBy('happened_at')->orderBy('id')->get();
        if ($events->isEmpty()) {
            throw ValidationException::withMessages(['reference' => 'Dossier introuvable.']);
        }
        $circuit = $events->first()->circuit;
        $last = $events->last();
        $steps = self::steps($circuit);
        $code = self::next($circuit, $last->outcome === 'ouvert' ? null : $steps->firstWhere('id', $last->expenditure_step_id)?->code, $last->outcome);
        if (! $code) {
            throw ValidationException::withMessages(['reference' => 'Ce dossier est déjà payé ou rejeté.']);
        }
        if (Carbon::parse($date)->lt($last->happened_at->startOfDay())) {
            throw ValidationException::withMessages(['date' => 'La date ne peut pas précéder l’étape précédente.']);
        }
        if ($roles !== null && array_intersect($roles, self::rolesFor($steps[$code]->actor)) === []) {
            throw ValidationException::withMessages(['reference' => 'Seul '.$steps[$code]->actor.' enregistre le passage de cette étape.']);
        }
        if ($outcome !== 'franchie' && ! in_array($code, ['3', '4'], true)) {
            throw ValidationException::withMessages(['outcome' => 'Seuls le Contrôleur financier et l’agent comptable peuvent différer ou rejeter.']);
        }
        ExpenditureEvent::query()->create([
            'project_id' => $projectId, 'reference' => $reference, 'object' => $last->object, 'amount_xof' => $last->amount_xof, 'circuit' => $circuit,
            'expenditure_step_id' => $steps[$code]->id, 'happened_at' => $date, 'outcome' => $outcome, 'note' => $note, 'user_id' => $userId,
        ]);
    }
}
