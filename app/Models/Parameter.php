<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Parameter [P] of the DSEPPP specifications, editable by the administrator without development. */
class Parameter extends Model
{
    protected $guarded = ['id'];

    /** Values proposed by the specifications (01 § 11, 02 § 7), to be validated with the DSEPPP. */
    public const DEFAULTS = [
        // Alerts: severity by overrun of the target delay (01 § 6.1)
        'gravite_moyenne_pct' => ['Dépassement maximal pour la gravité moyenne', '50', '%', 'Alertes'],
        'gravite_haute_pct' => ['Dépassement maximal pour la gravité haute', '100', '%', 'Alertes'],
        // Start-up
        'mise_en_vigueur_cible_jours' => ['Délai cible signature → mise en vigueur', '90', 'jours', 'Démarrage'],
        'premier_decaissement_mois' => ['Délai avant alerte « premier décaissement »', '6', 'mois après mise en vigueur', 'Démarrage'],
        'premier_decaissement_critique_mois' => ['Premier décaissement : passage en critique', '12', 'mois après mise en vigueur', 'Démarrage'],
        'etude_anciennete_ans' => ['Ancienneté maximale d’une étude', '3', 'ans', 'Préparation'],
        'eies_attente_jours' => ['Attente maximale de la validation de l’EIES', '90', 'jours', 'Préparation'],
        // Step follow-up (owner request of 30/11/2026): proposal to validate with the DSEPPP
        'etape_preavis_jours' => ['Préavis avant l’échéance d’une étape du projet', '15', 'jours', 'Suivi des étapes'],
        // Deadlines
        'echeance_preparer_mois' => ['Échéance de décaissement : préparer', '12', 'mois avant la date limite', 'Échéances'],
        'echeance_prorogation_mois' => ['Échéance de décaissement : demande de prorogation', '6', 'mois avant la date limite', 'Échéances'],
        'prorogation_reste_pct' => ['Reste à décaisser déclenchant l’alerte de prorogation', '10', '%', 'Échéances'],
        'suspension_seuil_pct' => ['Seuil de risque de suspension (décaissement cumulé)', '10', '%', 'Échéances'],
        'suspension_mois' => ['Délai après mise en vigueur pour le seuil de suspension', '12', 'mois', 'Échéances'],
        'ptba_date_limite' => ['Date limite de saisie du PTBA de l’année', '31/01', 'JJ/MM', 'Pilotage'],
        // Closure
        'cloture_ouverture_mois' => ['Ouverture de la clôture', '12', 'mois avant la date limite', 'Clôture'],
        'cloture_effective_mois' => ['Clôture effective au plus tard', '12', 'mois après la date de fin', 'Clôture'],
        // Counterpart
        'contrepartie_moyenne_pct' => ['Écart de contrepartie : gravité moyenne jusqu’à', '10', '%', 'Contrepartie'],
        'contrepartie_haute_pct' => ['Écart de contrepartie : gravité haute jusqu’à', '25', '%', 'Contrepartie'],
        'contrepartie_n1_mois' => ['Période d’alerte d’inscription de la contrepartie N+1', '7-9', 'mois (début-fin)', 'Contrepartie'],
        // Exemptions (02 § 7)
        'exoneration_max_ministere' => ['Délai maximal : ministère technique', null, 'jours', 'Exonérations'],
        'exoneration_max_mefb' => ['Délai maximal : MEFB (arrêté)', null, 'jours', 'Exonérations'],
        'exoneration_max_dgd' => ['Délai maximal : DGD (application)', '30', 'jours', 'Exonérations'],
        'exoneration_max_dgi' => ['Délai maximal : DGI (application)', '45', 'jours', 'Exonérations'],
        // Procurement (02 § 3.3)
        'ano_ptf_jours' => ['Délai de réponse ANO du bailleur', '21', 'jours', 'Passation'],
        'dao_dgmp_jours' => ['Examen du dossier d’appel d’offres par la DGMP', '5', 'jours', 'Passation'],
        'contrat_dgmp_jours' => ['ANO de la DGMP sur le contrat', '5', 'jours', 'Passation'],
        'marche_ecart_points' => ['Écart délai consommé / avancement physique d’un marché', '20', 'points', 'Suivi des marchés'],
        // Indicators (02 § 5.4)
        'ecart_physique_financier_points' => ['Écart physique / financier signalé', '15', 'points', 'Indicateurs'],
    ];

    public static function value(string $key): ?string
    {
        $cache = once(fn () => static::query()->pluck('value', 'key')->all());

        return array_key_exists($key, $cache) ? $cache[$key] : (self::DEFAULTS[$key][1] ?? null);
    }

    /** Numeric value, or null when the parameter is not set yet (then the rule using it stays silent). */
    public static function number(string $key): ?float
    {
        $v = static::value($key);

        return $v === null || $v === '' ? null : (float) str_replace(',', '.', $v);
    }

    public static function seedDefaults(): void
    {
        foreach (self::DEFAULTS as $key => [$label, $value, $unit, $group]) {
            static::query()->firstOrCreate(['key' => $key], ['label' => $label, 'value' => $value, 'unit' => $unit, 'group' => $group]);
        }
    }
}
