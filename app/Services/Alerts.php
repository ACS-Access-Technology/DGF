<?php

namespace App\Services;

use App\Models\Alert;
use App\Models\CounterpartLine;
use App\Models\Exemption;
use App\Models\JobRun;
use App\Models\Market;
use App\Models\NoObjection;
use App\Models\Parameter;
use App\Models\Project;
use App\Models\ProjectBlocker;
use App\Models\StatusRequest;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Alert engine of the DSEPPP specifications (01 § 6, 02 § 2-5): catalogue A01 to A18, one alert per cause,
 * severity from the overrun of the target delay [P], closed automatically when the cause disappears.
 * Every message carries the figures; every alert names who must act.
 */
class Alerts
{
    public const MODULES = [
        'A01' => 'Mise en vigueur et conditions préalables', 'A02' => 'Mise en vigueur et conditions préalables', 'A03' => 'Mise en vigueur et conditions préalables',
        'A04' => 'Circuit de la dépense', 'A05' => 'Contrepartie de l’État', 'A06' => 'Exonérations', 'A07' => 'Passation des marchés et ANO',
        'A08' => 'Suivi des marchés', 'A09' => 'Échéances et prorogations', 'A10' => 'Échéances et prorogations', 'A11' => 'Échéances et prorogations',
        'A12' => 'Tableau de bord et indicateurs', 'A13' => 'Recommandations et acteurs', 'A14' => 'Maturité des projets', 'A15' => 'Clôture et capitalisation',
        'A16' => 'Exonérations', 'A17' => 'Contrepartie de l’État', 'A18' => 'Tableau de bord et indicateurs', 'A19' => 'Maturité des projets', 'A22' => 'Suivi des étapes',
        // PROJECT_BASELINE § 4: blockers raised by the UGP on an ANO or an exemption file
        'A20' => 'Passation des marchés et ANO', 'A21' => 'Exonérations',
    ];

    /** PROJECT_BASELINE § 4: the alert-centre categories, by rule. */
    public const CATEGORIES = [
        'A09' => 'Échéances de financement', 'A10' => 'Échéances de financement', 'A11' => 'Échéances de financement',
        'A07' => 'Marchés et ANO', 'A08' => 'Marchés et ANO', 'A20' => 'Marchés et ANO',
        'A04' => 'Circuit de la dépense',
        'A05' => 'Contrepartie de l’État', 'A17' => 'Contrepartie de l’État',
        'A06' => 'Exonérations', 'A16' => 'Exonérations', 'A21' => 'Exonérations',
        'A01' => 'Démarrage', 'A02' => 'Démarrage', 'A03' => 'Démarrage',
        'A14' => 'Maturité et suivi terrain', 'A19' => 'Maturité et suivi terrain',
        'A22' => 'Étapes du projet',
        'A12' => 'Suivi du projet', 'A13' => 'Suivi du projet', 'A15' => 'Suivi du projet', 'A18' => 'Suivi du projet',
    ];

    /** Recommended action of each rule, stated in the alert. */
    public const RECOMMENDED = [
        'A01' => 'Lever la condition préalable et joindre la pièce justificative.',
        'A02' => 'Réunir les conditions de mise en vigueur avec le ministère technique et le bailleur.',
        'A03' => 'Préparer et transmettre la première demande de décaissement.',
        'A04' => 'Faire avancer le dossier à l’étape bloquée ou consigner le motif du différé.',
        'A05' => 'Inscrire ou mobiliser la contrepartie manquante auprès du budget.',
        'A06' => 'Obtenir la décision des administrations sur le dossier d’exonération.',
        'A07' => 'Obtenir la réponse de l’autorité sur la demande d’ANO.',
        'A08' => 'Réunir l’entreprise et la mission de contrôle pour un plan de rattrapage.',
        'A09' => 'Préparer les décaissements restants ou une demande de prorogation.',
        'A10' => 'Instruire la demande de prorogation avec le bailleur.',
        'A11' => 'Accélérer les décaissements pour écarter le risque de suspension.',
        'A12' => 'Saisir le PTBA de l’année.',
        'A13' => 'Mettre en œuvre la recommandation ou en justifier le report.',
        'A14' => 'Actualiser l’étude avant la signature.',
        'A15' => 'Valider les volets de clôture restants.',
        'A16' => 'Constituer le dossier d’exonération des acquisitions.',
        'A17' => 'Inscrire la contrepartie de l’année suivante au budget.',
        'A18' => 'Expliquer l’écart entre exécution physique et financière dans le rapport mensuel.',
        'A19' => 'Obtenir la validation de l’EIES.',
        'A20' => 'Répondre à la demande d’ANO dans la fiche projet.',
        'A21' => 'Viser ou statuer sur le dossier d’exonération partagé.',
        'A22' => 'Relancer l’acteur en charge de l’étape ou mettre à jour son avancement.',
    ];

    public static function rule(Alert $alert): string
    {
        return substr($alert->code, 0, 3);
    }

    /**
     * The centre and the badge show at most ten open alerts, one per case (rule), the sharpest of each.
     * The engine still records every cause; the published set is what the screens count.
     */
    public static function published(iterable $alerts, int $limit = 10): \Illuminate\Support\Collection
    {
        $rank = ['critique' => 0, 'haute' => 1, 'moyenne' => 2, 'information' => 3];
        $groups = collect($alerts)
            ->filter(fn (Alert $alert) => in_array($alert->status, ['nouvelle', 'prise_en_compte'], true) && $alert->severity)
            ->groupBy(fn (Alert $alert) => self::rule($alert))
            ->sortBy(fn ($group) => $group->min(fn (Alert $alert) => $rank[$alert->severity] ?? 9));

        return $groups
            ->map(fn ($group) => $group->sortBy(fn (Alert $alert) => $rank[$alert->severity] ?? 9)->first())
            ->take($limit)
            ->values();
    }

    /**
     * The quick action of the profile (PROJECT_BASELINE § 4), offered only when the context can carry it out:
     * the UGP updates through its monthly report or the record, the PTF answers its ANO, the ministry updates the field follow-up.
     */
    public static function quickAction(Alert $alert, Access $access): ?array
    {
        $rule = self::rule($alert);
        $project = "/projets/{$alert->project_id}";
        $context = $access->activeContext() ?? ($access->contexts()[0] ?? null);

        return match (true) {
            $context === 'ugp' => ['label' => 'Traiter / mettre à jour', 'href' => in_array($rule, ['A07', 'A12', 'A18', 'A20', 'A21'], true) ? '/reporting' : $project.'#'.self::tab($rule)],
            $context === 'ptf' && in_array($rule, ['A07', 'A20'], true) => ['label' => 'Traiter l’ANO', 'href' => $project.'#marches'],
            $context === 'ministere' && in_array($rule, ['A14', 'A19'], true) => ['label' => 'Mettre à jour le suivi terrain', 'href' => $project.'#maturite'],
            default => null,
        };
    }

    /** Project-record tab where the cause of a rule is handled. */
    private static function tab(string $rule): string
    {
        return match (self::CATEGORIES[$rule] ?? null) {
            'Démarrage' => 'demarrage',
            'Marchés et ANO' => 'marches',
            'Maturité et suivi terrain' => 'maturite',
            'Étapes du projet' => 'etapes',
            'Échéances de financement', 'Circuit de la dépense', 'Contrepartie de l’État', 'Exonérations' => 'finances',
            default => 'execution',
        };
    }

    private static array $active = [];

    /**
     * People reminded about an alert: the project's portfolio officer, plus the named owner (« Responsable passation des
     * marchés – UGP Santé de proximité (Awa Traoré) ») when that person has an account linked to the project.
     */
    public static function reminderRecipients(Alert $alert): Collection
    {
        $people = collect([$alert->project?->responsible])->filter();
        if ($alert->responsible && $alert->project_id) {
            $owner = Str::lower($alert->responsible);
            $people = $people->merge(User::query()->where('status', 'active')
                ->whereHas('assignments', fn ($q) => $q->where('scope_type', 'project')->where('scope_id', $alert->project_id))
                ->with('assignments')->get()
                // the person named, or the UGP profile of the project when the owner belongs to its unit (« … – UGP … »)
                ->filter(fn (User $u) => str_contains($owner, Str::lower($u->name))
                    || (str_contains($owner, 'ugp') && $u->assignments->contains(fn ($a) => $a->role_code === 'ugp' && $a->scope_id === $alert->project_id))));
        }

        return $people->unique('id')->values();
    }

    /** Roles that receive an escalation and record the follow-up given (hypothesis Q35): the DSEPPP management and the DG. */
    public const ESCALATION_ROLES = ['directeur', 'sous_directeur', 'dg'];

    public static function canAnswerEscalation(Access $access): bool
    {
        return array_intersect($access->roleCodes(), self::ESCALATION_ROLES) !== [];
    }

    /**
     * « Escalader » (static mock-up, hypothesis Q35): a DSEPPP officer hands an open alert to the hierarchy with a
     * mandatory reason; every active account of an escalation role is notified. One escalation per alert.
     */
    public static function escalate(Alert $alert, string $note, User $by): void
    {
        if ($alert->status === 'traitee' || $alert->escalated_at !== null) {
            throw ValidationException::withMessages(['note' => $alert->escalated_at ? 'Cette alerte est déjà escaladée.' : 'Cette alerte est déjà traitée.']);
        }
        $alert->update(['escalated_at' => now(), 'escalated_by' => $by->id, 'escalation_note' => $note]);
        $recipients = User::query()->where('status', 'active')->whereKeyNot($by->id)
            ->whereHas('assignments', fn ($q) => $q->whereIn('role_code', self::ESCALATION_ROLES))->get();
        foreach ($recipients as $person) {
            $person->notify(new DgfNotice('Escalade : '.$alert->subject, $note.' (escaladée par '.$by->name.')', '/alertes'));
        }
        Audit::write('alert.escalate', $alert, null, ['note' => $note, 'notified' => $recipients->pluck('name')->all()]);
    }

    /** The hierarchy records the follow-up given to an escalation; the alert itself stays open until its cause disappears. */
    public static function answerEscalation(Alert $alert, string $answer, User $by): void
    {
        if ($alert->escalated_at === null || $alert->escalation_answered_at !== null) {
            throw ValidationException::withMessages(['answer' => $alert->escalated_at ? 'Une suite a déjà été donnée.' : 'Cette alerte n’est pas escaladée.']);
        }
        $alert->update(['escalation_answer' => $answer, 'escalation_answered_by' => $by->id, 'escalation_answered_at' => now()]);
        if ($alert->escalated_by && $alert->escalated_by !== $by->id) {
            User::query()->find($alert->escalated_by)?->notify(new DgfNotice('Suite donnée à votre escalade : '.$alert->subject, $answer.' ('.$by->name.')', '/alertes'));
        }
        Audit::write('alert.escalation', $alert, null, ['answer' => $answer]);
    }

    /**
     * Severity of a delay alert (01 § 6.1): reached but not exceeded = information, overrun up to 50 % = moyenne,
     * 50 to 100 % = haute, beyond 100 % (more than twice the delay) = critique. Null while the delay is not reached.
     */
    public static function severity(float $elapsed, float $target): ?string
    {
        if ($target <= 0 || $elapsed < $target) {
            return null;
        }
        $overrun = ($elapsed - $target) / $target * 100;

        return match (true) {
            $overrun == 0.0 => 'information',
            $overrun <= (Parameter::number('gravite_moyenne_pct') ?? 50) => 'moyenne',
            $overrun <= (Parameter::number('gravite_haute_pct') ?? 100) => 'haute',
            default => 'critique',
        };
    }

    /** Cache key holding true when a business record changed since the last computation. */
    public const STALE_KEY = 'dgf.alerts.stale';

    /**
     * Recompute the alerts on the first read that follows a change: no scheduler worker runs in this deployment, and
     * every dashboard figure (states, counters, badges) is read from these alerts. A pure read reuses the last result.
     */
    public static function ensureFresh(): void
    {
        if (cache()->get(self::STALE_KEY, true) === true) {
            self::refresh();
        }
    }

    /** A business record changed: the next read recomputes the alerts (AppServiceProvider listens to model events). */
    public static function markStale(): void
    {
        cache()->forever(self::STALE_KEY, true);
    }

    public static function refresh(): int
    {
        self::$active = [];
        $today = now()->startOfDay();
        $projects = Project::query()->where('status', '!=', 'cloture')
            ->with(['ugp:id,label', 'ministry:id,label', 'responsible:id,name', 'agreements.conditions', 'agreements.disbursements', 'agreements.amendments', 'agreements.donor:id,label', 'ptbas.activities', 'recommendations', 'closureChecks', 'steps'])
            ->get();

        foreach ($projects as $project) {
            self::projectRules($project, $today);
        }
        self::maturityRules($projects, $today);
        self::procurementRules($today);
        self::exemptionRules($today);
        self::counterpartRules($today);
        self::expenditureRules($projects);
        self::blockerRules($projects);
        self::stepRules($projects, $today);

        Alert::query()->whereNotIn('id', self::$active ?: [0])->whereIn('status', ['nouvelle', 'prise_en_compte'])
            ->update(['status' => 'traitee', 'closing_comment' => 'Fermée automatiquement : la cause a disparu.']);
        JobRun::query()->create(['name' => 'dgf:alerts', 'status' => 'ok', 'message' => count(self::$active).' alerte(s) ouverte(s).', 'ran_at' => now()]);
        cache()->forever(self::STALE_KEY, false);

        return count(self::$active);
    }

    private static function projectRules(Project $project, Carbon $today): void
    {
        $coordinator = 'Coordonnateur '.($project->ugp?->label ?? 'de l’UGP');
        $owner = $project->responsible?->name ?? 'Chargé de suivi';
        $main = $project->agreements->where('is_counterpart', false)->sortBy('signed_on')->first();
        $outflows = $project->agreements->flatMap->disbursements->where('kind', 'disbursement');

        $seenConditions = [];
        foreach ($project->agreements->sortBy([['is_counterpart', 'asc'], ['signed_on', 'asc']]) as $agreement) {
            // A01: one alert per condition of the project. A cofinancing copies the same six, so it must not open a second one.
            foreach ($agreement->conditions as $c) {
                $identity = ($c->category ?? 'x').'|'.$c->title;
                if (isset($seenConditions[$identity]) || ! $c->due_on || in_array($c->status, ['satisfaite', 'levee', 'non_applicable'], true) || $c->due_on->gte($today)) {
                    $seenConditions[$identity] = true;

                    continue;
                }
                $seenConditions[$identity] = true;
                $start = $agreement->signed_on ?? $c->created_at;
                $target = max(1, $start->diffInDays($c->due_on));
                $late = $c->due_on->diffInDays($today);
                $sev = self::severity($target + $late, $target);
                self::open('A01', 'condition-p'.$project->id.'-c'.($c->category ?? $identity), $project, 'Condition préalable en retard',
                    ($c->category ? "Condition {$c->category} – " : '')."{$c->title} : échéance dépassée de {$late} j.", $sev, $c->responsible ?: $coordinator, $c->due_on);
            }
        }

        if ($main) {
            // A02: late entry into force.
            $target = Parameter::number('mise_en_vigueur_cible_jours');
            if ($target && $main->signed_on && ! $main->effective_on) {
                $days = $main->signed_on->diffInDays($today);
                if ($sev = self::severity($days, $target)) {
                    self::open('A02', 'mise-en-vigueur', $project, 'Mise en vigueur tardive',
                        "Mise en vigueur non intervenue {$days} j après la signature (cible {$target} j).", $sev, 'Point focal des formalités', $main->signed_on->copy()->addDays((int) $target));
                }
            }
            // A03: no first disbursement after the entry into force.
            $months = Parameter::number('premier_decaissement_mois');
            if ($months && $main->effective_on && $outflows->isEmpty() && $main->effective_on->copy()->addMonths((int) $months)->lte($today)) {
                $elapsed = (int) $main->effective_on->diffInMonths($today);
                $pool = $main->conditions->isNotEmpty()
                    ? $main->conditions
                    : $project->agreements->flatMap->conditions->unique(fn ($c) => $c->category.'|'.$c->title);
                $open = $pool->whereNotIn('status', ['satisfaite', 'levee', 'non_applicable'])->count();
                $critical = $elapsed >= (Parameter::number('premier_decaissement_critique_mois') ?? 12);
                self::open('A03', 'premier-decaissement', $project, 'Premier décaissement non intervenu',
                    "Aucun décaissement {$elapsed} mois après la mise en vigueur. Conditions restantes : {$open} / ".max($pool->count(), 6).'.', $critical ? 'critique' : 'haute', $coordinator, null);
            }
        }

        foreach ($project->agreements->where('is_counterpart', false) as $agreement) {
            $deadline = $agreement->disbursement_deadline;
            if (! $deadline) {
                continue;
            }
            $ceiling = $agreement->ceiling();
            $rate = (float) (Money::percent($agreement->disbursedOriginal(), $ceiling) ?? 0);
            $remaining = 100 - $rate;
            $months = $today->diffInMonths($deadline, false);
            $prorogation = StatusRequest::query()->where('project_id', $project->id)->where('kind', 'prorogation')
                ->where(fn ($q) => $q->whereNull('decision')->orWhere('decision', 'validee'))->exists();
            // A10: less than 6 months, no prorogation request, more than 10 % left to disburse.
            if ($months < (Parameter::number('echeance_prorogation_mois') ?? 6) && ! $prorogation && $remaining > (Parameter::number('prorogation_reste_pct') ?? 10)) {
                $when = $deadline->lt($today) ? 'dépassée de '.$deadline->diffInDays($today).' j' : 'dans '.max(0, (int) $months).' mois';
                self::open('A10', "prorogation-{$agreement->id}", $project, 'Échéance de décaissement : prorogation',
                    'Date limite le '.$deadline->format('d/m/Y')." ({$when}), ".self::pct($remaining).' restent à décaisser, aucune demande de prorogation : délai de 6 mois dépassé.', 'critique', "{$coordinator} et DSEPPP", $deadline);
            } elseif ($months < (Parameter::number('echeance_preparer_mois') ?? 12) && $deadline->gte($today)) {
                // A09: twelve months ahead, information only.
                self::open('A09', "echeance-{$agreement->id}", $project, 'Échéance de décaissement : préparer',
                    'Date limite le '.$deadline->format('d/m/Y').' (dans '.max(0, (int) $months).' mois) : préparer la clôture ou une prorogation.', 'information', $owner, $deadline);
            }
            // A11: cumulative rate below the threshold after N months of entry into force; the message cites the threshold.
            $threshold = Parameter::number('suspension_seuil_pct');
            $after = Parameter::number('suspension_mois');
            if ($threshold !== null && $after && $agreement->effective_on && $agreement->effective_on->copy()->addMonths((int) $after)->lte($today) && $rate < $threshold) {
                self::open('A11', "suspension-{$agreement->id}", $project, 'Risque de suspension',
                    'Taux de décaissement cumulé de '.self::pct($rate).' sur la convention '.$agreement->reference.', sous le seuil de '.self::pct($threshold)." fixé à {$after} mois de la mise en vigueur.", 'critique', $coordinator, null);
            }
        }

        // A12: no PTBA for the current year after the deadline date.
        [$d, $m] = array_map('intval', explode('/', Parameter::value('ptba_date_limite') ?? '31/01'));
        $limit = Carbon::create($today->year, $m ?: 1, $d ?: 31);
        if (in_array($project->status, ['en_vigueur', 'en_execution', 'proroge'], true) && $today->gt($limit) && ! $project->ptbas->contains('year', $today->year)) {
            self::open('A12', "ptba-{$today->year}", $project, 'PTBA non saisi', "Aucun PTBA {$today->year} saisi au ".$limit->format('d/m/Y').'.', 'haute', $coordinator, $limit);
        }

        // A13: overdue recommendation; target = issue to due date.
        foreach ($project->recommendations as $r) {
            if (! $r->due_on || in_array($r->status, ['realisee', 'abandonnee'], true) || $r->due_on->gte($today)) {
                continue;
            }
            $target = max(1, $r->created_at->diffInDays($r->due_on));
            $late = $r->due_on->diffInDays($today);
            self::open('A13', "reco-{$r->id}", $project, 'Recommandation en retard',
                "« {$r->label} » : échéance dépassée de {$late} j.", self::severity($target + $late, $target), $r->responsible ?: $coordinator, $r->due_on);
        }

        // A15: closure late after the contractual end date.
        if ($project->ends_on && $project->ends_on->lt($today)) {
            $months = (int) $project->ends_on->diffInMonths($today);
            $pending = $project->closureChecks->whereNull('validated_at');
            if ($months >= (Parameter::number('cloture_effective_mois') ?? 12)) {
                self::open('A15', 'cloture', $project, 'Clôture en retard', "Projet non clôturé {$months} mois après la date de fin (".$project->ends_on->format('d/m/Y').').', 'critique', $owner, null);
            } elseif ($months >= 6 && ($pending->isNotEmpty() || $project->closureChecks->isEmpty())) {
                self::open('A15', 'cloture', $project, 'Clôture en retard', max(1, $pending->count())." volet(s) de clôture non validé(s) {$months} mois après la date de fin.", 'haute', $owner, null);
            }
        }

        // A18: physical / financial gap beyond the threshold.
        $row = Portfolio::row($project, $today->toDateString());
        $gap = Parameter::number('ecart_physique_financier_points');
        if ($gap && $row['physical'] !== null && $row['rate'] !== null && abs($row['physical'] - (float) $row['rate']) > $gap) {
            $behind = $row['physical'] > (float) $row['rate'];
            self::open('A18', 'ecart-physique-financier', $project, 'Écart physique / financier',
                'Exécution physique '.self::pct($row['physical']).' pour '.self::pct((float) $row['rate']).' décaissés'.($behind ? ' : travaux avancés mais paiements en retard, vérifier le circuit de la dépense.' : ' : paiements en avance sur les travaux.'), 'moyenne', $owner, null);
        }
    }

    /**
     * Projects not yet signed (maturation file, DT-29):
     * A14 (specifications 01, alert catalogue): a study (APS, APD, DAO) older than [P] 3 years. Haute, technical ministry.
     * A19 (owner request of 27/11/2026): the EIES sent for validation and still waiting after [P] 90 days. Haute.
     */
    private static function maturityRules($projects, Carbon $today): void
    {
        $maxAge = Parameter::number('etude_anciennete_ans');
        $eiesDays = Parameter::number('eies_attente_jours') ?? 90;
        foreach ($projects->whereIn('status', ProjectRules::PRE_SIGNATURE) as $project) {
            $file = ProjectRules::readiness($project);
            $ministry = 'Ministère technique'.($project->ministry ? ' ('.$project->ministry->label.')' : '');
            foreach ($maxAge ? $file['studies'] : [] as $key => $date) {
                if ($date && Carbon::parse($date)->addYears((int) $maxAge)->lt($today)) {
                    self::open('A14', "etude-{$key}", $project, 'Étude à actualiser',
                        'Étude '.strtoupper($key).' du '.Carbon::parse($date)->format('d/m/Y')." : plus de {$maxAge} ans, à actualiser avant la signature.", 'haute', $ministry, null);
                }
            }
            $sent = $file['eies']['sent_on'];
            if ($sent && ! $file['eies']['validated_on'] && ($waiting = (int) Carbon::parse($sent)->diffInDays($today)) > $eiesDays) {
                self::open('A19', 'eies-attente', $project, 'EIES en attente de validation',
                    'EIES envoyée le '.Carbon::parse($sent)->format('d/m/Y')." : en attente depuis {$waiting} j (plus de {$eiesDays} j).", 'haute', $ministry.' / ANDE', null);
            }
        }
    }

    private static function procurementRules(Carbon $today): void
    {
        // A07: pending no-objection beyond its own target (PTF 21 j, DGMP 5 j).
        NoObjection::query()->with('market.project.agreements.donor')->whereNull('answered_on')->get()->each(function (NoObjection $ano) {
            $project = $ano->market?->project;
            if (! $project) {
                return;
            }
            $elapsed = $ano->elapsedDays();
            $target = $ano->target_days ?: 21;
            $sev = self::severity($elapsed, $target);
            if (! $sev) {
                return;
            }
            $donor = $project->agreements->where('is_counterpart', false)->first()?->donor?->label;
            $who = $ano->authority === 'DGMP' ? 'DGMP' : ($donor ?? 'Bailleur');
            $over = $elapsed - $target;
            self::open('A07', "ano-{$ano->id}", $project, $ano->authority === 'DGMP' ? 'ANO de la DGMP en retard' : 'ANO du bailleur en retard',
                "{$ano->subject} ({$ano->market->reference}) attendu depuis {$elapsed} j pour un délai de {$target} j (+{$over} j).".($donor && $ano->authority !== 'DGMP' ? " Bailleur : {$donor}." : ''),
                $sev, $ano->authority === 'DGMP' ? 'DGMP' : "{$who} (relance par l’UGP)", $ano->requested_on->copy()->addDays($target));
        });

        foreach (Market::query()->with('project')->whereHas('project')->get() as $market) {
            $project = $market->project;
            // A08: consumed delay ahead of physical progress by more than the threshold.
            $threshold = Parameter::number('marche_ecart_points');
            $x = $market->execution($threshold);
            if ($threshold && $x['tone'] === 'rouge') {
                self::open('A08', "marche-{$market->id}", $project, 'Marché en retard',
                    "Marché {$market->reference} : ".self::pct($x['physical']).' réalisés pour '.self::pct($x['consumed']).' du délai écoulé.',
                    self::severity($x['gap'], $threshold), 'Coordonnateur '.($project->ugp?->label ?? 'de l’UGP'), null);
            }
            // A16: market in execution without a signed exemption act.
            if ($market->stage === 'execution' && ! Exemption::query()->where('market_id', $market->id)->whereNotNull('act_signed_on')->exists()) {
                self::open('A16', "sans-exoneration-{$market->id}", $project, 'Acquisitions sans exonération',
                    "Marché {$market->reference} en exécution sans arrêté d’exonération : risque de taxes avancées à régulariser.", 'haute', 'Coordonnateur '.($project->ugp?->label ?? 'de l’UGP'), null);
            }
        }
    }

    private static function exemptionRules(Carbon $today): void
    {
        // A06: file held beyond the maximum delay of the administration that holds it.
        Exemption::query()->with('project')->whereNotIn('status', ['applique', 'rejete', 'arrete', 'approuve'])->whereHas('project')->get()->each(function (Exemption $e) use ($today) {
            $holder = $e->holder ?? $e->administration;
            $since = $e->held_since ?? $e->submitted_on;
            $max = Parameter::number('exoneration_max_'.strtolower(str_replace(' ', '_', $holder))) ?? $e->max_days;
            if (! $since || ! $max) {
                return;
            }
            $days = $since->diffInDays($today);
            if ($sev = self::severity($days, $max)) {
                self::open('A06', "exo-{$e->id}", $e->project, 'Exonération hors délai',
                    "Dossier {$e->reference} à la {$holder} depuis {$days} j (max {$max} j).", $sev, $holder, $since->copy()->addDays((int) $max));
            }
        });
    }

    private static function counterpartRules(Carbon $today): void
    {
        // A05: budgeted below need for the year, on the same basis as the counterpart screen so the figures match.
        CounterpartLine::query()->with('project')->where('year', $today->year)->get()
            ->groupBy('project_id')->each(function ($lines) use ($today) {
                $project = $lines->first()->project;
                $need = (float) $lines->sum('need_xof');
                $budgeted = (float) $lines->sum('budgeted_xof');
                if (! $project || $need <= 0 || $budgeted >= $need) {
                    return;
                }
                $gap = ($need - $budgeted) / $need * 100;
                $sev = $gap <= (Parameter::number('contrepartie_moyenne_pct') ?? 10) ? 'moyenne' : ($gap <= (Parameter::number('contrepartie_haute_pct') ?? 25) ? 'haute' : 'critique');
                self::open('A05', "contrepartie-{$today->year}", $project, 'Écart de contrepartie',
                    "Contrepartie {$today->year} : besoin ".self::short($need).', inscrit '.self::short($budgeted).' (−'.self::pct($gap).').', $sev, 'Ministère technique / DBE', null);
            });

        // A17: next year's counterpart not budgeted during budget preparation.
        [$from, $to] = array_map('intval', explode('-', Parameter::value('contrepartie_n1_mois') ?? '7-9'));
        if ($today->month >= $from && $today->month <= $to) {
            $next = $today->year + 1;
            Project::query()->whereIn('status', ['signe', 'en_vigueur', 'en_execution', 'proroge'])
                ->whereHas('agreements', fn ($q) => $q->where('is_counterpart', true))
                ->whereDoesntHave('counterpartLines', fn ($q) => $q->where('year', $next)->where('budgeted_xof', '>', 0))
                ->get()->each(fn (Project $p) => self::open('A17', "contrepartie-{$next}", $p, 'Contrepartie N+1 non inscrite',
                    "Le besoin de contrepartie {$next} n’est pas inscrit dans la proposition budgétaire.", 'haute', 'Ministère technique / DBE', null));
        }
    }

    /** A04: a step of the expenditure circuit beyond its target, in the name of the actor holding the file. */
    private static function expenditureRules($projects): void
    {
        foreach (ExpenditureCircuit::files($projects->pluck('id')) as $file) {
            $p = $file['pending'];
            if (! $p || $p['target'] === null || ! ($sev = self::severity($p['elapsed'], $p['target']))) {
                continue;
            }
            self::open('A04', 'depense-'.$file['reference'], $projects->firstWhere('id', $file['project']->id), 'Étape du circuit de la dépense dépassée',
                "Dossier {$file['reference']} bloqué à l’étape {$p['code']} ({$p['actor']}) depuis {$p['elapsed']} j ouvrables (cible {$p['target']} j).", $sev, $p['actor'], null);
        }
    }

    /** A20 / A21: open blocker raised by the UGP; the alert names the actor who must answer and closes with the blocker. */
    private static function blockerRules(Collection $projects): void
    {
        foreach (ProjectBlocker::query()->where('status', 'ouvert')->with(['noObjection.market', 'exemption'])->get() as $b) {
            $project = $projects->firstWhere('id', $b->project_id);
            if (! $project) {
                continue;
            }
            if ($b->kind === 'ano' && $b->noObjection) {
                $ano = $b->noObjection;
                $donor = $project->agreements->where('is_counterpart', false)->first()?->donor?->label;
                $who = $ano->authority === 'DGMP' ? 'DGMP' : ($donor ?? 'Bailleur');
                self::open('A20', "blocage-{$b->id}", $project, 'Blocage signalé : ANO en attente',
                    "{$ano->subject} ({$ano->market?->reference}) demandé le ".$ano->requested_on->format('d/m/Y').", sans réponse depuis {$ano->elapsedDays()} j (délai cible {$ano->target_days} j). Signalement de l’UGP : {$b->description}",
                    'haute', $who, $ano->requested_on->copy()->addDays($ano->target_days ?: 21));
            } elseif ($b->kind === 'exoneration' && $b->exemption) {
                self::open('A21', "blocage-{$b->id}", $project, 'Blocage signalé : dossier d’exonération',
                    "Dossier {$b->exemption->reference} ({$b->exemption->administration}). Signalement de l’UGP : {$b->description}",
                    'haute', $b->exemption->administration, $b->exemption->submitted_on?->copy()->addDays($b->exemption->max_days));
            }
        }
    }

    /** TDB-12: weekly digest, each recipient receiving only the open alerts of their own data scope. */
    public static function digest(): void
    {
        User::query()->where('status', 'active')->each(function (User $user) {
            $count = Alert::query()->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereIn('project_id', Access::for($user)->projects()->select('id'))->count();
            if ($count > 0) {
                $user->notify(new DgfNotice('Synthèse des alertes', $count.' alerte(s) ouverte(s) sur la plateforme.', '/alertes'));
            }
        });
        JobRun::query()->create(['name' => 'dgf:digest', 'status' => 'ok', 'message' => 'Synthèse envoyée.', 'ran_at' => now()]);
    }

    /** One alert per cause (code + project); its severity and message follow the data, a closed alert reopens if the cause comes back. */
    /**
     * A22 (owner request of 30/11/2026): an open step of the life cycle whose deadline comes within the notice [P]
     * (moyenne) or has passed (haute), addressed to the actor in charge so that it can be reminded before the delay.
     */
    private static function stepRules($projects, Carbon $today): void
    {
        foreach ($projects as $project) {
            foreach ($project->steps as $step) {
                $timing = Steps::timing($step, $today);
                if (! in_array($timing['state'], ['retard', 'proche'], true)) {
                    continue;
                }
                $phase = config("dgf.phases.{$step->phase}.label");
                $actor = trim(($step->actor ? config("dgf.step_actors.{$step->actor}.label") : 'Acteur non désigné').($step->responsible ? " ({$step->responsible})" : ''));
                $late = $timing['state'] === 'retard';
                self::open('A22', "etape-{$step->id}", $project, $late ? 'Étape en retard' : 'Échéance d’étape proche',
                    "Étape « {$phase} » : {$step->label}, ".($late ? 'en retard de '.abs($timing['days']).' j' : 'échéance dans '.$timing['days'].' j').' (le '.$step->due_on->format('d/m/Y').').',
                    $late ? 'haute' : 'moyenne', $actor, $step->due_on->copy());
            }
        }
    }

    private static function open(string $rule, string $cause, Project $project, string $subject, string $message, ?string $severity, ?string $responsible, ?Carbon $due): void
    {
        if (! $severity) {
            return;
        }
        $alert = Alert::query()->firstOrNew(['code' => "{$rule}-{$cause}", 'project_id' => $project->id]);
        if (! $alert->exists || $alert->status === 'traitee') {
            $alert->status = 'nouvelle';
            $alert->assignee_id = $project->responsible_user_id;
            $alert->closing_comment = null;
        }
        $alert->fill([
            'subject' => $subject, 'message' => $message, 'severity' => $severity, 'responsible' => $responsible, 'module' => self::MODULES[$rule],
            'due_on' => $due?->toDateString(), 'action_due_on' => ($due && $due->gte(now()) ? $due : now()->addDays(7))->toDateString(),
        ])->save();
        self::$active[] = $alert->id;
    }

    private static function pct(float $v): string
    {
        return number_format($v, 1, ',', ' ').' %';
    }

    private static function short(float $v): string
    {
        return $v >= 1e9 ? number_format($v / 1e9, 1, ',', ' ').' Md' : number_format($v / 1e6, 1, ',', ' ').' M';
    }
}
