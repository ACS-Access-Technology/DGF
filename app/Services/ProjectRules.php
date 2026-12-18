<?php

namespace App\Services;

use App\Models\ClosureCheck;
use App\Models\FinancingAgreement;
use App\Models\Project;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Validation\ValidationException;

class ProjectRules
{
    /** DT-29: the seven points to validate before signature (owner request of 27/11/2026). */
    /** The four steps before signature (owner's note « Cycle de vie d'un projet DGF », 30/11/2026): nothing is signed yet. */
    public const PRE_SIGNATURE = ['en_maturation', 'en_preparation', 'en_negociation', 'en_approbation'];

    public const READINESS = [
        'note_conceptuelle' => 'Note conceptuelle',
        'etudes' => 'Études faites (APS, APD, DAO)',
        'etudes_recentes' => 'Études récentes (moins de 3 ans)',
        'eies' => 'EIES validée par l’ANDE',
        'terrains' => 'Terrains libérés et indemnisations prévues',
        'populations' => 'Besoins des populations recueillis',
        'plan' => 'Projet inscrit au ministère du Plan',
    ];

    /** Field formalities the technical ministry updates itself (PROJECT_BASELINE § 4: « Mettre à jour le suivi terrain »). */
    public const FIELD_POINTS = ['eies', 'terrains'];

    public static function fieldPoints(\App\Support\Access $access): array
    {
        return $access->allows('projets', 'M') ? array_keys(self::READINESS) : ($access->hasRole('ministere') ? self::FIELD_POINTS : []);
    }

    public const READINESS_STATUSES = ['a_faire' => 'À faire', 'en_cours' => 'En cours', 'valide' => 'Validé'];

    /**
     * Maturation file of a project: the seven points (owner, date, status, document), the studies with their date and the
     * EIES (sent on, validated on). Stored in projects.maturity as {points, studies, eies}.
     */
    public static function readiness(Project $project): array
    {
        $m = $project->maturity ?? [];
        $points = collect(self::READINESS)->map(fn ($label, $key) => [
            'key' => $key, 'label' => $label,
            'status' => $m['points'][$key]['status'] ?? 'a_faire',
            'responsible' => $m['points'][$key]['responsible'] ?? null,
            'date' => $m['points'][$key]['date'] ?? null,
            'document_id' => $m['points'][$key]['document_id'] ?? null,
        ])->values();

        return [
            'points' => $points->all(),
            'validated' => $points->where('status', 'valide')->count(),
            'studies' => ['aps' => $m['studies']['aps'] ?? null, 'apd' => $m['studies']['apd'] ?? null, 'dao' => $m['studies']['dao'] ?? null],
            'eies' => ['sent_on' => $m['eies']['sent_on'] ?? null, 'validated_on' => $m['eies']['validated_on'] ?? null],
        ];
    }

    /** DT-28: profiles that assign the project manager of a project (DG, DSEPPP director, deputy director). */
    public const MANAGER_ASSIGNERS = ['dg', 'directeur', 'sous_directeur'];

    public static function canAssignManager(Access $access): bool
    {
        return array_intersect($access->roleCodes(), self::MANAGER_ASSIGNERS) !== [];
    }

    /** Accounts that can be named project manager: active users holding the « chef de projet » role. */
    public static function managers(): \Illuminate\Support\Collection
    {
        return \App\Models\User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->where('role_code', 'chef_projet'))->orderBy('name')->get(['id', 'name']);
    }

    /** The named manager gets the project in their scope, so they see and follow it. */
    public static function assignManager(Project $project): void
    {
        $project->responsible?->assignments()->firstOrCreate(['role_code' => 'chef_projet', 'scope_type' => 'project', 'scope_id' => $project->id]);
    }

    /** Validation rules of a project sheet, shared by the form and the file import (code and initial agreement only at creation). */
    public static function sheetRules(bool $creating): array
    {
        $rules = [
            'code' => [$creating ? 'required' : 'prohibited', 'string', 'max:40', 'unique:projects,code'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'objectives' => ['nullable', 'string'],
            'programme_id' => ['nullable', 'exists:programmes,id'],
            'ministry_id' => ['required', 'exists:referential_items,id'],
            'ugp_id' => ['nullable', 'exists:referential_items,id'],
            'sector_id' => ['nullable', 'exists:referential_items,id'],
            'total_cost_xof' => ['nullable', 'numeric'],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date'],
            'responsible_user_id' => ['nullable', 'exists:users,id'],
            'priority' => ['nullable', 'string'],
            'agreement' => [$creating ? 'required' : 'prohibited', 'array'],
        ];
        foreach ($creating ? self::agreementRules() : [] as $key => $rule) {
            $rules['agreement.'.$key] = $rule;
        }

        return $rules;
    }

    public static function agreementRules(): array
    {
        return [
            'donor_id' => ['required', 'exists:referential_items,id'],
            'reference' => ['required', 'string'],
            'financing_type' => ['nullable', 'string'],
            // owner decision of 30/11/2026: the FCFA (XOF) is the platform's only currency
            'currency_code' => ['required', 'in:XOF'],
            'amount_original' => ['required', 'numeric', 'gt:0'],
            'signed_on' => ['nullable', 'date'],
            'effective_on' => ['nullable', 'date'],
            'disbursement_deadline' => ['nullable', 'date'],
            'closing_on' => ['nullable', 'date'],
            'financial_conditions' => ['nullable', 'string'],
            'is_counterpart' => ['boolean'],
        ];
    }

    public static function transition(Project $project, string $status, Access $access): void
    {
        $allowed = config("dgf.transitions.{$project->status}", []);
        if (in_array($status, ['suspendu', 'proroge'], true)) {
            throw ValidationException::withMessages(['status' => 'Une suspension ou une prorogation se déclare avec son motif et sa pièce, puis se valide.']);
        }
        if (! in_array($status, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' => 'Cette transition n’est pas prévue.',
            ]);
        }
        if ($status === 'signe' && in_array($project->status, self::PRE_SIGNATURE, true) && ($done = self::readiness($project)['validated']) < count(self::READINESS)) {
            throw ValidationException::withMessages(['status' => "Pour passer à Signé, les 7 points doivent être validés ({$done} / 7)."]);
        }

        if ($status === 'cloture') {
            if (! $access->allows('projets', 'V')) {
                throw ValidationException::withMessages(['status' => 'La clôture exige un droit de validation.']);
            }
            self::assertClosable($project);
        } elseif (! $access->allows('projets', 'M')) {
            throw ValidationException::withMessages(['status' => 'Vous ne pouvez pas modifier ce statut.']);
        }

        $before = $project->status;
        $project->update(['status' => $status]);
        if ($status === 'en_cloture') {
            self::ensureClosureChecks($project);
        }
        Audit::write('project.status', $project, ['status' => $before], ['status' => $status]);
    }

    /**
     * Computed life cycle (owner decision of 30/11/2026, Q38): nobody sets a project status by hand. The project moves to
     * the next status of the owner's note once the activities of its current step are done (or not applicable), and the
     * existing gates still apply: the 7 maturity points before « Signé », an agreement in force before « En vigueur »,
     * the closure conditions before « Clôturé ». Suspension and prorogation keep their validated request.
     */
    public static function advance(Project $project): void
    {
        for ($guard = 0; $guard < 10; $guard++) {
            $status = $project->status;
            $next = collect(config("dgf.transitions.{$status}", []))->reject(fn ($s) => in_array($s, ['suspendu', 'proroge'], true))->first();
            if (! $next) {
                return;
            }
            $ready = match ($status) {
                'signe' => $project->agreements()->whereNotNull('effective_on')->exists(),
                'en_cloture' => rescue(fn () => self::assertClosable($project) ?? true, false, false),
                default => self::phaseDone($project, self::phaseIndex($project)),
            };
            if ($status === 'en_approbation' && $ready) {
                $ready = self::readiness($project)['validated'] >= count(self::READINESS);
            }
            if (! $ready) {
                return;
            }
            $phaseBefore = self::phaseIndex($project);
            $project->update(['status' => $next]);
            if ($next === 'en_cloture') {
                self::ensureClosureChecks($project);
            }
            Audit::write('project.status', $project, ['status' => $status], ['status' => $next, 'auto' => true]);
            // the actors of the step that opens are told what is now theirs to do (Q40)
            if (($phase = self::phaseIndex($project)) !== $phaseBefore) {
                Steps::notifyOpening($project, $phase);
            }
        }
    }

    /** Every activity of the step is done or not applicable (a step without activity is never done by default). */
    private static function phaseDone(Project $project, int $phase): bool
    {
        $steps = $project->steps()->where('phase', $phase)->get();

        return $steps->isNotEmpty() && $steps->every(fn ($s) => in_array($s->status, ['fait', 'non_applicable'], true));
    }

    public static function assertClosable(Project $project): void
    {
        self::ensureClosureChecks($project);
        $pending = $project->closureChecks()->whereNull('validated_at')->exists();
        if ($pending || ! $project->completion_document_id) {
            throw ValidationException::withMessages([
                'status' => 'La clôture exige les trois volets validés et le rapport d’achèvement.',
            ]);
        }
        $rates = self::closureRates($project);
        if ($rates['financial'] < 100 || $rates['physical'] < 100) {
            throw ValidationException::withMessages([
                'status' => 'La clôture exige des taux d’exécution financière et physique de 100 % (financier '.self::fr($rates['financial']).' %, physique '.self::fr($rates['physical']).' %).',
            ]);
        }
    }

    /**
     * Execution rates required at 100 % to close (owner decision of 26/11/2026): financial = disbursed ÷ ceiling of every
     * donor agreement, in original currency so exchange rates cannot distort it; physical = rate of the last PTBA.
     *
     * @return array{financial: float, physical: float}
     */
    public static function closureRates(Project $project): array
    {
        $agreements = $project->agreements()->where('is_counterpart', false)->with(['disbursements', 'amendments'])->get();
        $ceiling = $agreements->sum(fn ($a) => (float) $a->ceiling());
        $disbursed = $agreements->sum(fn ($a) => (float) $a->disbursedOriginal());
        $ptba = self::ptbaSummary($project->loadMissing('ptbas.activities'));

        return [
            'financial' => $ceiling > 0 ? min(100, round($disbursed / $ceiling * 100, 1)) : 0.0,
            'physical' => (float) ($ptba['physical'] ?? 0),
        ];
    }

    /** Date the closure procedure opens: the earliest disbursement deadline minus the lead [P] (01 § 5.7). */
    public static function closureOpensOn(Project $project): ?\Illuminate\Support\Carbon
    {
        $deadline = $project->agreements->where('is_counterpart', false)->pluck('disbursement_deadline')->filter()->min();

        return $deadline?->copy()->subMonths((int) (\App\Models\Parameter::number('cloture_ouverture_mois') ?? 12));
    }

    private static function fr(float $v): string
    {
        return number_format($v, 1, ',', ' ');
    }

    /** The three closure components with their checklist (01 § 5.7). */
    public const CLOSURE = [
        'operationnel' => ['Opérationnel et technique', ['Réceptions provisoires et définitives', 'Levée des réserves', 'Transfert des ouvrages']],
        'financier' => ['Financier et comptable', ['Comptes réconciliés', 'Comptes spéciaux soldés', 'Audit final', 'États financiers']],
        'administratif' => ['Administratif et institutionnel', ['Archivage', 'Rapport d’achèvement', 'Capitalisation des leçons']],
    ];

    /** The six precedent-condition categories of box 2 of the report, with default owner and due date [P] (01 § 5.4). */
    public const CONDITIONS = [
        1 => ['Entrée en vigueur de l’accord : ratification, avis juridique, décret le cas échéant', 'Ministère technique / MEFB', 'signed_on', 90],
        2 => ['Unité de gestion en place, coordonnateur recruté, équipe opérationnelle', 'Ministère technique', 'signed_on', 60],
        3 => ['Comptes du projet ouverts, dont le compte spécial (PGDP), attestation d’ouverture', 'UGP / PGDP', 'effective_on', 30],
        4 => ['Manuel de procédures administratives, financières et comptables adopté', 'UGP', 'effective_on', 60],
        5 => ['Commissions de structuration ou d’arrangement payées (le cas échéant)', 'DGF', null, null],
        6 => ['Dossier de demande de décaissement conforme au bailleur (formulaires, lettre, plan de décaissement)', 'UGP', 'effective_on', 60],
    ];

    public static function ensureClosureChecks(Project $project): void
    {
        foreach (self::CLOSURE as $component => [, $items]) {
            $check = ClosureCheck::query()->firstOrCreate(['project_id' => $project->id, 'component' => $component]);
            if ($check->checklist === null) {
                $check->update(['checklist' => array_map(fn ($label) => ['label' => $label, 'done' => false], $items)]);
            }
        }
    }

    /** Creates the six conditions once the agreement is signed; their due dates follow the signature or the entry into force. */
    public static function ensureConditions(FinancingAgreement $agreement): void
    {
        if (! $agreement->signed_on || $agreement->is_counterpart) {
            return;
        }
        // the list is configurable (PROJECT_BASELINE § 5 B); the constant stays as the fallback
        foreach (config('dgf.conditions', self::CONDITIONS) as $category => [$title, $owner, $from, $days]) {
            if ($agreement->conditions()->where('category', $category)->exists()) {
                continue;
            }
            $base = $from ? $agreement->{$from} : null;
            $agreement->conditions()->create([
                'category' => $category, 'kind' => 'premier_decaissement', 'title' => $title, 'responsible' => $owner,
                'due_on' => $base && $days ? $base->copy()->addDays($days)->toDateString() : null, 'status' => 'a_faire',
            ]);
        }
    }

    /**
     * Declared suspension, prorogation or cancellation (01 § 4.3): no free status change. The request carries a reason,
     * an effective date, a supporting document and, for a prorogation, the new deadline; it applies once validated.
     */
    /**
     * Reasoned opinion on a prorogation request (static mock-up, hypothesis Q36): given once, by a DSEPPP validator
     * other than the requester, before the decision of the hierarchy.
     */
    public static function giveOpinion(\App\Models\StatusRequest $request, bool $favorable, string $note, \App\Models\User $by): void
    {
        if ($request->kind !== 'prorogation' || $request->decision !== null || $request->opinion !== null) {
            throw ValidationException::withMessages(['opinion' => 'Aucun avis n’est attendu sur cette demande.']);
        }
        if ($request->requested_by === $by->id) {
            throw ValidationException::withMessages(['opinion' => 'Vous ne pouvez pas donner un avis sur votre propre demande.']);
        }
        $request->update(['opinion' => $favorable ? 'favorable' : 'defavorable', 'opinion_note' => $note, 'opinion_by' => $by->id, 'opinion_at' => now()]);
        Audit::write('status_request.opinion', $request, null, ['opinion' => $request->opinion, 'note' => $note]);
    }

    public static function decideStatusRequest(\App\Models\StatusRequest $request, bool $approve, ?string $note, \App\Models\User $by): void
    {
        if ($request->decision !== null) {
            throw ValidationException::withMessages(['decision' => 'Cette demande est déjà décidée.']);
        }
        if ($request->requested_by === $by->id) {
            throw ValidationException::withMessages(['decision' => 'Vous ne pouvez pas valider votre propre déclaration.']);
        }
        // hypothesis Q36 (static mock-up): a prorogation is decided only after a reasoned opinion, by someone else
        if ($request->kind === 'prorogation' && $request->opinion === null) {
            throw ValidationException::withMessages(['decision' => 'L’avis motivé de la DSEPPP est requis avant la décision.']);
        }
        if ($request->kind === 'prorogation' && $request->opinion_by === $by->id) {
            throw ValidationException::withMessages(['decision' => 'La décision revient à une autre personne que celle qui a donné l’avis.']);
        }
        $request->update(['decision' => $approve ? 'validee' : 'rejetee', 'decision_note' => $note, 'decided_by' => $by->id, 'decided_at' => now()]);
        if ($approve) {
            $project = $request->project;
            $before = $project->status;
            $status = ['suspension' => 'suspendu', 'prorogation' => 'proroge', 'annulation' => 'cloture'][$request->kind];
            $project->update(['status' => $status]);
            if ($request->kind === 'prorogation' && $request->new_deadline) {
                foreach ($project->agreements()->where('is_counterpart', false)->get() as $agreement) {
                    $agreement->amendments()->create(['kind' => 'prorogation', 'amount_delta' => '0', 'new_deadline' => $request->new_deadline, 'reason' => $request->reason, 'signed_on' => $request->effective_on]);
                    $agreement->update(['disbursement_deadline' => $request->new_deadline]);
                }
            }
            Audit::write('project.status', $project, ['status' => $before], ['status' => $status, 'request' => $request->id]);
        }
        Audit::write('status_request.decide', $request, null, ['decision' => $request->decision]);
    }

    public static function assertDisbursement(FinancingAgreement $agreement, string $amount, string $kind): void
    {
        if ($kind !== 'disbursement') {
            return;
        }

        $cumulative = Money::add($agreement->disbursedOriginal(), $amount);
        if (Money::exceeds($cumulative, $agreement->ceiling())) {
            throw ValidationException::withMessages([
                'amount_original' => 'Le cumul des décaissements dépasse le montant de la convention. Enregistrez un avenant.',
            ]);
        }
    }

    /** Mandatory fields of the project identity sheet (01 § 3.1); the sheet can be validated only when none is missing. */
    public static function missingFields(Project $project): array
    {
        $main = $project->agreements->where('is_counterpart', false)->sortBy('signed_on')->first();
        // in maturation nothing is signed yet: no signature, deadline or closing date, no coordinator (DT-29)
        $maturation = in_array($project->status, self::PRE_SIGNATURE, true);
        $checks = [
            'Programme' => $project->programme_id,
            'Ministère de tutelle' => $project->ministry_id,
            'Secteur' => $project->sector_id,
            'Unité de gestion (UGP)' => $project->ugp_id,
            'Chargé de suivi DSEPPP' => $project->responsible_user_id,
            'Coordonnateur du projet' => $maturation ?: $project->stakeholders->first(fn ($s) => str_contains(mb_strtolower((string) $s->role), 'coordonnateur')),
            'Convention de financement' => $main,
            'Date de signature' => $maturation ?: $main?->signed_on,
            'Date de mise en vigueur' => in_array($project->status, [...self::PRE_SIGNATURE, 'signe'], true) ? true : $main?->effective_on,
            'Date limite de décaissement' => $maturation ?: $main?->disbursement_deadline,
            'Date de clôture' => $maturation ?: $main?->closing_on,
        ];

        return array_keys(array_filter($checks, fn ($v) => ! $v));
    }

    /** Step of the owner's note a status belongs to (0 to 6, 7 once closed): signed and in force both sit in « Mise en vigueur ». */
    public static function phaseIndex(Project $project): int
    {
        return ['en_maturation' => 0, 'en_preparation' => 1, 'en_negociation' => 2, 'en_approbation' => 3, 'signe' => 4, 'en_vigueur' => 4,
            'en_execution' => 5, 'suspendu' => 5, 'proroge' => 5, 'en_cloture' => 6, 'cloture' => 7][$project->status] ?? 0;
    }

    /**
     * Lifecycle phases with their key date and, for the current one, what is missing to move to the next (01 § 4.1-4.2).
     *
     * @return list<array{key: string, label: string, objective: string, activities: string, actors: list<string>, date: ?string, dateLabel: ?string, state: string, missing: list<string>}>
     */
    public static function phases(Project $project): array
    {
        $main = $project->agreements->where('is_counterpart', false)->sortBy('signed_on')->first();
        $conditions = $project->agreements->flatMap->conditions->whereNotNull('category');
        $open = $conditions->whereNotIn('status', ['satisfaite', 'levee', 'non_applicable']);
        $disbursed = $project->agreements->flatMap->disbursements->where('kind', 'disbursement')->isNotEmpty();
        $current = self::phaseIndex($project);
        $last = 6;

        // what the current step still needs before the next one; the note sets no gate between the first three steps
        $missing = [
            3 => $main?->signed_on && $main?->amount_original ? [] : ['Convention signée et saisie (montant, dates)'],
            4 => array_values(array_filter([
                $main?->effective_on ? null : 'Date de mise en vigueur',
                $conditions->where('category', 1)->whereNotIn('status', ['satisfaite', 'levee', 'non_applicable'])->isNotEmpty() ? 'Formalités de mise en vigueur (ratification, avis juridique, décret)' : null,
                $open->isNotEmpty() ? (6 - $open->count()).' / 6 conditions préalables satisfaites' : null,
                $disbursed ? null : 'Premier décaissement enregistré',
            ])),
            5 => [($opens = self::closureOpensOn($project))
                ? ($opens->isPast() ? 'Clôture ouverte depuis le '.$opens->format('d/m/Y') : 'Ouverture de la clôture le '.$opens->format('d/m/Y').' (dans '.self::remaining($opens).')')
                : 'Ouverture de la clôture : date limite de décaissement non saisie'],
            6 => array_values(array_filter([
                $project->closureChecks->whereNull('validated_at')->count() ? $project->closureChecks->whereNull('validated_at')->count().' volet(s) de clôture à valider' : ($project->closureChecks->isEmpty() ? 'Trois volets de clôture à valider' : null),
                $project->completion_document_id ? null : 'Rapport d’achèvement',
                ($r = self::closureRates($project))['financial'] < 100 ? 'Exécution financière à 100 % (actuellement '.self::fr($r['financial']).' %)' : null,
                $r['physical'] < 100 ? 'Exécution physique à 100 % (actuellement '.self::fr($r['physical']).' %)' : null,
            ])),
        ];
        $dates = [3 => [$main?->signed_on, 'signature'], 4 => [$main?->effective_on, 'mise en vigueur'], 5 => [$main?->disbursement_deadline, 'date limite'], 6 => [$main?->closing_on, 'clôture']];

        return collect(config('dgf.phases'))->map(function (array $phase, int $i) use ($current, $last, $missing, $dates) {
            [$date, $dateLabel] = $dates[$i] ?? [null, null];

            return $phase + [
                'date' => $date?->toDateString(), 'dateLabel' => $dateLabel,
                'state' => $i < $current ? 'passee' : ($i === min($current, $last) ? 'en_cours' : 'a_venir'),
                'missing' => $i === min($current, $last) && $current <= $last ? ($missing[$i] ?? []) : [],
            ];
        })->all();
    }

    /**
     * IND-06 « Taux d’exécution physique du PTBA » (Assinie workshop: weighted mean of the PTBA activities): activity rates
     * weighted by the activity weight, else its planned amount. Weighting basis to be validated by the DSEPPP (Q10).
     */
    public static function weightedPhysical(iterable $activities): ?float
    {
        $rated = collect($activities)->whereNotNull('physical_rate');
        $weights = $rated->sum(fn ($a) => (float) ($a->weight ?? $a->forecast_amount));

        return $weights > 0 ? round($rated->sum(fn ($a) => (float) $a->physical_rate * (float) ($a->weight ?? $a->forecast_amount)) / $weights, 1) : null;
    }

    /** PTBA of the year: financial execution (actual ÷ planned) and physical rate weighted by planned amounts [P] (01 § 5.1, § 5.3). */
    public static function ptbaSummary(Project $project): ?array
    {
        $ptba = $project->ptbas->sortByDesc('year')->first();
        if (! $ptba) {
            return null;
        }
        $activities = $ptba->activities;
        $planned = (float) $activities->sum('forecast_amount');
        $actual = (float) $activities->sum('actual_amount');
        $rated = $activities->whereNotNull('physical_rate');
        $weighted = self::weightedPhysical($activities);

        return [
            'year' => $ptba->year, 'planned' => $planned, 'actual' => $actual, 'financialRate' => $planned > 0 ? round($actual / $planned * 100, 1) : null,
            'physical' => $weighted ?? ($rated->count() ? round($rated->avg('physical_rate'), 1) : null), 'weighted' => $weighted !== null,
        ];
    }

    /** « 4 mois et 12 jours », « 18 jours ». */
    public static function remaining(\Illuminate\Support\Carbon $date): string
    {
        $diff = now()->startOfDay()->diff($date->copy()->startOfDay());
        $months = $diff->y * 12 + $diff->m;
        $parts = array_filter([$months ? $months.' mois' : null, $diff->d ? $diff->d.' jour'.($diff->d > 1 ? 's' : '') : null]);

        return $parts ? implode(' et ', $parts) : 'aujourd’hui';
    }
}
