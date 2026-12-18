<?php

namespace App\Services;

use App\Models\Alert;
use App\Models\AuditLog;
use App\Models\Exemption;
use App\Models\NoObjection;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * CDC v2 § 2.4 « Indicateurs de réussite du projet ». Targets are indicative (fixed at cadrage). Each indicator is either
 * measured from platform data, or declared « non mesurable » with the reason: no value is estimated or made up.
 */
class SuccessIndicators
{
    /** @param  Builder  $projects  project query limited to the user's scope */
    public static function compute(Builder $projects): array
    {
        $total = (clone $projects)->count();
        $validated = (clone $projects)->whereNotNull('validated_at')->count();

        $internal = User::query()->where('status', 'active')
            ->whereHas('assignments', fn ($q) => $q->whereNotIn('role_code', config('dgf.external_roles')))->pluck('id');
        $activeUsers = AuditLog::query()->where('action', 'auth.login')->where('auditable_type', User::class)
            ->where('created_at', '>=', now()->subDays(30))->whereIn('auditable_id', $internal)->distinct()->count('auditable_id');

        $ids = (clone $projects)->pluck('id');
        $anos = NoObjection::query()->whereHas('market', fn ($q) => $q->whereIn('project_id', $ids))->count();
        $exemptions = Exemption::query()->whereIn('project_id', $ids)->count();
        $critical = Alert::query()->whereIn('project_id', $ids)->whereIn('code', ['suspension'])->get();

        return [
            self::row(1, 'Part des projets du portefeuille disposant d’une fiche complète et validée', '100 %', 'Mise en production + 3 mois',
                self::pct($validated, $total), "$validated fiche(s) validée(s) sur $total. La validation de la fiche vaut contrôle de complétude."),
            self::row(2, 'Part des rapports périodiques des UGP déposés via la plateforme', '≥ 80 %', 'Mise en production + 6 mois',
                null, 'Non mesurable : le calendrier des rapports attendus des UGP n’est pas paramétré (dénominateur inconnu).'),
            self::row(3, 'Taux d’utilisateurs actifs mensuels parmi les comptes DSEPPP', '≥ 90 %', 'Mise en production + 3 mois',
                self::pct($activeUsers, $internal->count()), "$activeUsers compte(s) interne(s) connecté(s) sur les 30 derniers jours, sur {$internal->count()}."),
            self::row(4, 'Délai de production du rapport annuel de suivi', 'Réduit de moitié', 'Premier exercice complet',
                null, 'Non mesurable à ce stade : le délai de référence actuel n’est pas fourni et aucun exercice complet n’a été produit.'),
            self::row(5, 'Part des demandes d’ANO et des dossiers d’exonération suivis dans la plateforme', '100 %', 'Mise en production du lot P2 + 3 mois',
                null, "$anos ANO et $exemptions dossier(s) d’exonération suivis. Le taux exige le nombre total de dossiers, y compris hors plateforme : non connu."),
            self::row(6, 'Part des alertes critiques prises en charge dans le délai paramétré', '≥ 80 %', 'Mise en production + 6 mois',
                self::pct($critical->where('status', '!=', 'nouvelle')->count(), $critical->count()), 'Alertes critiques prises en compte ou traitées. Le délai de prise en charge n’est pas encore paramétré (question Q26) : le taux ignore le délai.'),
            self::row(7, 'Disponibilité de la plateforme (heures ouvrées)', '≥ 99,5 %', 'En continu dès la mise en production',
                null, 'Non mesurée : la supervision (Prometheus / Grafana) relève de l’hébergement de production.'),
            self::row(8, 'Taux de satisfaction des utilisateurs (enquête)', '≥ 75 %', 'Mise en production + 6 mois',
                null, 'Non mesuré : l’enquête de satisfaction n’est pas intégrée à la plateforme.'),
        ];
    }

    private static function row(int $n, string $label, string $target, string $deadline, ?float $value, string $note): array
    {
        return compact('n', 'label', 'target', 'deadline', 'value', 'note');
    }

    private static function pct(int $part, int $whole): ?float
    {
        return $whole === 0 ? null : round($part / $whole * 100, 1);
    }
}
