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
use App\Models\StatusRequest;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Support\Carbon;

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
        'A16' => 'Exonérations', 'A17' => 'Contrepartie de l’État', 'A18' => 'Tableau de bord et indicateurs',
    ];

    private static array $active = [];

    /**
     * People reminded about an alert: the project's portfolio officer, plus the named owner (« Responsable passation des
     * marchés – UGP Santé de proximité (Awa Traoré) ») when that person has an account linked to the project.
     */
    public static function reminderRecipients(Alert $alert): \Illuminate\Support\Collection
    {
        $people = collect([$alert->project?->responsible])->filter();
        if ($alert->responsible && $alert->project_id) {
            $owner = \Illuminate\Support\Str::lower($alert->responsible);
            $people = $people->merge(User::query()->where('status', 'active')
                ->whereHas('assignments', fn ($q) => $q->where('scope_type', 'project')->where('scope_id', $alert->project_id))
                ->get()->filter(fn (User $u) => str_contains($owner, \Illuminate\Support\Str::lower($u->name))));
        }

        return $people->unique('id')->values();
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

    public static function refresh(): int
    {
        self::$active = [];
        $today = now()->startOfDay();
        $projects = Project::query()->where('status', '!=', 'cloture')
            ->with(['ugp:id,label', 'ministry:id,label', 'responsible:id,name', 'agreements.conditions', 'agreements.disbursements', 'agreements.amendments', 'agreements.donor:id,label', 'ptbas.activities', 'recommendations', 'closureChecks'])
            ->get();

        foreach ($projects as $project) {
            self::projectRules($project, $today);
        }
        self::maturityRules($projects, $today);
        self::procurementRules($today);
        self::exemptionRules($today);
        self::counterpartRules($today);
        self::expenditureRules($projects);

        Alert::query()->whereNotIn('id', self::$active ?: [0])->whereIn('status', ['nouvelle', 'prise_en_compte'])
            ->update(['status' => 'traitee', 'closing_comment' => 'Fermée automatiquement : la cause a disparu.']);
        JobRun::query()->create(['name' => 'dgf:alerts', 'status' => 'ok', 'message' => count(self::$active).' alerte(s) ouverte(s).', 'ran_at' => now()]);

        return count(self::$active);
    }

    private static function projectRules(Project $project, Carbon $today): void
    {
        $coordinator = 'Coordonnateur '.($project->ugp?->label ?? 'de l’UGP');
        $owner = $project->responsible?->name ?? 'Chargé de portefeuille';
        $main = $project->agreements->where('is_counterpart', false)->sortBy('signed_on')->first();
        $outflows = $project->agreements->flatMap->disbursements->where('kind', 'disbursement');

        foreach ($project->agreements as $agreement) {
            // A01: precedent condition overdue; target = signature (or creation) to due date.
            foreach ($agreement->conditions as $c) {
                if (! $c->due_on || in_array($c->status, ['satisfaite', 'levee', 'non_applicable'], true) || $c->due_on->gte($today)) {
                    continue;
                }
                $start = $agreement->signed_on ?? $c->created_at;
                $target = max(1, $start->diffInDays($c->due_on));
                $late = $c->due_on->diffInDays($today);
                $sev = self::severity($target + $late, $target);
                self::open('A01', "condition-{$c->id}", $project, 'Condition préalable en retard',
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
                $open = $project->agreements->flatMap->conditions->whereNotIn('status', ['satisfaite', 'levee', 'non_applicable'])->count();
                $critical = $elapsed >= (Parameter::number('premier_decaissement_critique_mois') ?? 12);
                self::open('A03', 'premier-decaissement', $project, 'Premier décaissement non intervenu',
                    "Aucun décaissement {$elapsed} mois après la mise en vigueur. Conditions restantes : {$open} / 6.", $critical ? 'critique' : 'haute', $coordinator, null);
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
     * A14 (specifications 01, alert catalogue): a study older than [P] 3 years on a project not yet signed. Haute, technical ministry.
     * Dates come from the maturity check-list (studies APS, APD, DAO and the EIES).
     */
    private static function maturityRules($projects, Carbon $today): void
    {
        $maxAge = Parameter::number('etude_anciennete_ans');
        if (! $maxAge) {
            return;
        }
        $studies = ['aps' => 'APS', 'apd' => 'APD', 'dao' => 'DAO', 'eies' => 'EIES'];
        foreach ($projects->where('status', 'en_maturation') as $project) {
            foreach ($studies as $key => $label) {
                $date = $project->maturity[$key]['date'] ?? null;
                if ($date && Carbon::parse($date)->addYears((int) $maxAge)->lt($today)) {
                    self::open('A14', "etude-{$key}", $project, 'Étude à actualiser',
                        "Étude {$label} du ".Carbon::parse($date)->format('d/m/Y')." : plus de {$maxAge} ans, à actualiser avant la signature.", 'haute',
                        'Ministère technique'.($project->ministry ? ' ('.$project->ministry->label.')' : ''), null);
                }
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
            if ($threshold && $market->service_order_on && $market->contract_days && $market->physical_rate !== null) {
                $consumed = min(100, $market->service_order_on->diffInDays($today) / $market->contract_days * 100);
                $gap = $consumed - (float) $market->physical_rate;
                if ($gap > $threshold) {
                    self::open('A08', "marche-{$market->id}", $project, 'Marché en retard',
                        "Marché {$market->reference} : ".self::pct((float) $market->physical_rate).' réalisés pour '.self::pct($consumed).' du délai écoulé.',
                        self::severity($gap, $threshold), 'Coordonnateur '.($project->ugp?->label ?? 'de l’UGP'), null);
                }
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
