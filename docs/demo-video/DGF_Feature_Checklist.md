# Liste de contrôle des fonctionnalités — vidéo de démonstration

Audit du 23/11/2026, sur la plateforme en fonctionnement local (Laravel 12, données fictives `is_demo`). Chaque écran a été capturé par un navigateur automatisé : aucune erreur JavaScript n'a été relevée sur les 21 états capturés.

## Fonctionnalités montrées (toutes opérationnelles)

| Scène | Fonctionnalité | Écran | Vérification |
|---|---|---|---|
| 2 | Tableau de bord stratégique par profil (DG) : enveloppe, décaissé, reste à décaisser, exécution physique, alertes | `/dashboard` | `DashboardProfilesTest` |
| 2 | « À surveiller » et échéances, projets en difficulté | `/dashboard` | `AttentionTest` |
| 3 | Portefeuille et répertoire filtrable | `/projets` | `ProjectPortfolioTest` |
| 3 | Fiche projet : synthèse, actions en attente, cycle de vie | `/projets/3` | `BusinessRulesTest` |
| 3 | Conventions multi-devises, contrepartie de l'État | Fiche › Financement | `BusinessRulesTest` (conversion FCFA, plafond) |
| 3 | PTBA et activités | Fiche › Exécution et suivi | Écran |
| 4 | Indicateurs financiers (IND-01 à 05), prévu / réalisé, courbe cumulée | `/indicateurs` | `IndicatorsTest` |
| 4 | Vue opérationnelle, carte de chaleur | `/indicateurs` › Opérationnel | `IndicatorsTest` |
| 4 | Forage bailleur → convention → projet | `/indicateurs` › Forage | `IndicatorsTest` |
| 5 | Registres du courrier, charge et délais par structure | `/courriers` | `CorrespondenceTest` |
| 5 | Fiche courrier : imputations, références | `/courriers/3` | `CorrespondenceTest` |
| 5 | GED : plan de classement, versions, empreintes | `/documents` | Écran |
| 6 | Centre d'alertes : gravités, catégories, statuts | `/alertes` | `CdcV2Test` (génération des alertes) |
| 6 | Fenêtre « Marquer l'alerte comme traitée » | `/alertes` | Écran (action réelle, auditée) |
| 6 | Fiche du projet concerné par l'alerte | `/projets/12` | Écran |
| 7 | Cartographie par région | `/cartographie` | `P3RulesTest` |
| 7 | Marchés et ANO chronométrés | `/marches` | `P2RulesTest`, `CdcV2Test` |
| 7 | Rapports générés, validés et archivés | `/rapports` | `P3RulesTest` |

## Fonctionnalités volontairement exclues

| Fonctionnalité | Raison |
|---|---|
| Interfaces SIGOBE, SIGOMAP, système de la dette, portails PTF, LDAP / AD | Non connectées (CDC v2 § 6.5) : les montrer laisserait croire à une intégration |
| Signature électronique qualifiée des courriers (COU-10) | Non livrée : prestataire de certification à désigner |
| OCR et recherche plein texte (GED-13, COU-02) | Non livrés |
| Contrôle antivirus des dépôts (GED-09) | Seulement simulé à ce stade |
| Indicateurs 6 et 10 du référentiel commun | Méthode non arbitrée : non calculés |
| Mode hors connexion (MIS-05, PRE-03) | Non livré |
| Circuit de la dépense | Opérationnel, mais ses étapes sont provisoires (non nommées par le CDC) : non mis en avant |
| Indicateurs de réussite du projet (§ 2.4) | Opérationnels, mais cinq sur huit sont « non mesurables » à ce stade : peu lisibles en 90 s |
| Exonérations et contrepartie, missions, présences, RH, logistique, informatique | Opérationnels, écartés pour tenir en 90 secondes |

## Contrôles sur le fichier final

| Contrôle | Résultat |
|---|---|
| Durée | 90,000 s (vérifiée par décodage dans Chrome) |
| Résolution, format | 1920 × 1080, 16:9, 30 images/s |
| Conteneur, codecs | MP4, index en tête ; vidéo H.264 profil High, niveau 5.0 ; audio AAC-LC 48 kHz stéréo |
| Décodage | Pistes vidéo et audio décodées par Chrome ; images vérifiées à 1, 12, 30, 45, 57, 65, 75 et 86 s |
| Sous-titres | 23 répliques, incrustées et en SRT, identiques |
| Données | Uniquement fictives (`is_demo`), sans aucune mention « fictif », « démonstration » ou « POC » à l’écran ni dans les codes (décision du 23/11/2026) |
| Confidentialité | Aucune donnée réelle, aucun identifiant, aucun outil de développement, aucune barre d'adresse à l'écran |
| Voix off | Française, synthèse hors ligne (Piper, voix Siwis), une piste par réplique calée sur son plan ; décalage mesuré 10 ms. Voir `DGF_Voiceover_FR.md` |
