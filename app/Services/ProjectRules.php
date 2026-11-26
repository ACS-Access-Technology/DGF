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
            'currency_code' => ['required', 'string', 'size:3'],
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
        foreach (self::CONDITIONS as $category => [$title, $owner, $from, $days]) {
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
    public static function decideStatusRequest(\App\Models\StatusRequest $request, bool $approve, ?string $note, \App\Models\User $by): void
    {
        if ($request->decision !== null) {
            throw ValidationException::withMessages(['decision' => 'Cette demande est déjà décidée.']);
        }
        if ($request->requested_by === $by->id) {
            throw ValidationException::withMessages(['decision' => 'Vous ne pouvez pas valider votre propre déclaration.']);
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
        $checks = [
            'Programme' => $project->programme_id,
            'Ministère de tutelle' => $project->ministry_id,
            'Secteur' => $project->sector_id,
            'Unité de gestion (UGP)' => $project->ugp_id,
            'Chargé de portefeuille DSEPPP' => $project->responsible_user_id,
            'Coordonnateur du projet' => $project->stakeholders->first(fn ($s) => str_contains(mb_strtolower((string) $s->role), 'coordonnateur')),
            'Convention de financement' => $main,
            'Date de signature' => $main?->signed_on,
            'Date de mise en vigueur' => in_array($project->status, ['en_maturation', 'signe'], true) ? true : $main?->effective_on,
            'Date limite de décaissement' => $main?->disbursement_deadline,
            'Date de clôture' => $main?->closing_on,
        ];

        return array_keys(array_filter($checks, fn ($v) => ! $v));
    }

    /**
     * Lifecycle phases with their key date and, for the current one, what is missing to move to the next (01 § 4.1-4.2).
     *
     * @return list<array{key: string, label: string, date: ?string, dateLabel: ?string, state: string, missing: list<string>}>
     */
    public static function phases(Project $project): array
    {
        $main = $project->agreements->where('is_counterpart', false)->sortBy('signed_on')->first();
        $conditions = $project->agreements->flatMap->conditions->whereNotNull('category');
        $open = $conditions->whereNotIn('status', ['satisfaite', 'levee', 'non_applicable']);
        $disbursed = $project->agreements->flatMap->disbursements->where('kind', 'disbursement')->isNotEmpty();
        $maturity = $project->maturity ?? [];
        $order = ['en_maturation' => 0, 'signe' => 1, 'en_vigueur' => 2, 'en_execution' => 3, 'suspendu' => 3, 'proroge' => 3, 'en_cloture' => 4, 'cloture' => 5];
        $current = $order[$project->status] ?? 0;

        $missing = [
            0 => collect(['aps' => 'Études APS validées', 'apd' => 'Études APD validées', 'eies' => 'EIES validée', 'par' => 'Plan de réinstallation chiffré', 'emprises' => 'Emprises identifiées'])
                ->filter(fn ($l, $k) => empty($maturity[$k]['done']))->values()->all(),
            1 => $main?->signed_on && $main?->amount_original ? [] : ['Convention signée et saisie (montant, dates)'],
            2 => array_values(array_filter([
                $main?->effective_on ? null : 'Date de mise en vigueur',
                $conditions->where('category', 1)->whereNotIn('status', ['satisfaite', 'levee', 'non_applicable'])->isNotEmpty() ? 'Formalités de mise en vigueur (ratification, avis juridique, décret)' : null,
            ])),
            3 => array_values(array_filter([
                $open->isNotEmpty() ? (6 - $open->count()).' / 6 conditions préalables satisfaites' : null,
                $disbursed ? null : 'Premier décaissement enregistré',
            ])),
            4 => [($opens = self::closureOpensOn($project))
                ? ($opens->isPast() ? 'Clôture ouverte depuis le '.$opens->format('d/m/Y') : 'Ouverture de la clôture le '.$opens->format('d/m/Y').' (dans '.self::remaining($opens).')')
                : 'Ouverture de la clôture : date limite de décaissement non saisie'],
            5 => array_values(array_filter([
                $project->closureChecks->whereNull('validated_at')->count() ? $project->closureChecks->whereNull('validated_at')->count().' volet(s) de clôture à valider' : ($project->closureChecks->isEmpty() ? 'Trois volets de clôture à valider' : null),
                $project->completion_document_id ? null : 'Rapport d’achèvement',
                ($r = self::closureRates($project))['financial'] < 100 ? 'Exécution financière à 100 % (actuellement '.self::fr($r['financial']).' %)' : null,
                $r['physical'] < 100 ? 'Exécution physique à 100 % (actuellement '.self::fr($r['physical']).' %)' : null,
            ])),
        ];
        $phases = [
            ['en_maturation', 'Maturation', null, null],
            ['signe', 'Signé', $main?->signed_on, 'signature'],
            ['en_vigueur', 'En vigueur', $main?->effective_on, 'mise en vigueur'],
            ['en_execution', 'Exécution', $main?->disbursement_deadline, 'date limite'],
            ['en_cloture', 'Clôture', $main?->closing_on, 'clôture'],
        ];

        return collect($phases)->map(function ($phase, $i) use ($current, $missing) {
            [$key, $label, $date, $dateLabel] = $phase;

            return [
                'key' => $key, 'label' => $label, 'date' => $date?->toDateString(), 'dateLabel' => $dateLabel,
                'state' => $i < $current ? 'passee' : ($i === min($current, 4) ? 'en_cours' : 'a_venir'),
                // what blocks the passage to the next phase, shown under the current one
                'missing' => $i === min($current, 4) ? ($missing[$current === 5 ? 5 : $i + 1] ?? []) : [],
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
