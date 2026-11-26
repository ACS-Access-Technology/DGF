# 04 — Problèmes de la DGF et réponses du POC

Source des problèmes : CDC v2, chapitre I (diagnostic de l'atelier d'Assinie, 22-24 octobre 2026), § 3.2 (besoins et contraintes par module) et § 5.4 (contraintes critiques). Pour chacun : ce que le POC apporte, où le voir, et ce qui reste à faire.

**Légende** : ✅ traité dans le POC · ◐ traité en partie · ○ dépend d'une décision ou d'un système externe.

## Constats du diagnostic (chapitre I)

| Problème | Réponse du POC | Où le voir | État |
|---|---|---|---|
| Information fragmentée, pas de référentiel centralisé des projets de l'État | Base unique : fiche projet, conventions, PTBA, décaissements, marchés, exonérations, missions, documents et courriers rattachés au même projet ; référentiels administrés (bailleurs, ministères, secteurs, zones, devises) | Projets › Portefeuille ; Administration › Référentiels | ✅ |
| Outils bureautiques non collaboratifs, consolidation difficile | Saisie partagée selon les droits ; consolidation automatique en FCFA par projet, bailleur, ministère, secteur et portefeuille ; commentaires et notifications | Tableau de bord ; Indicateurs | ✅ |
| Difficultés d'interopérabilité | API `/api/v1` en lecture (projets, indicateurs, alertes) ; import de décaissements par fichier ; interfaces du § 6.5 inventoriées. Aucune connexion à SIGOBE, SIGOMAP ou au système de la dette : elle exige l'autorisation de la DGF | Administration › Interfaces ; `docs/api/v1.md` | ○ |
| Délais de remontée de l'information | Les UGP saisissent directement leurs données ; la DGMP, le PTF et l'acteur de la dépense renseignent eux-mêmes leurs étapes ; alertes automatiques et synthèse hebdomadaire par périmètre | Alertes ; Marchés ; Circuit de la dépense | ✅ |
| Pas de tableaux de bord dynamiques ni de reporting automatisé | Tableaux de bord par profil avec filtres et forage ; 8 indicateurs communs calculés ; rapports pré-remplis, validés et archivés | Tableau de bord ; Indicateurs ; Rapports | ◐ indicateurs 6 et 10 en attente de méthode |
| Traçabilité et transparence de l'exécution | Journal d'audit de chaque action sensible ; historique des statuts, imputations, réaffectations, versions ; données validées verrouillées jusqu'à réouverture motivée | Administration › Journal ; fiches | ✅ |

## Contraintes critiques (§ 3.2 et § 5.4)

| Contrainte | Réponse du POC | Où le voir | État |
|---|---|---|---|
| Mise en vigueur tardive, conditions préalables non remplies | Conditions préalables avec responsable, échéance et pièce ; délai de mise en vigueur calculé (indicateur 9) ; alerte sur les conditions en retard | Fiche projet › Conditions et échéances ; Alertes | ✅ |
| Circuit de la dépense sans délais fixés | Chaque dossier de dépense daté à chaque étape, délai cible par étape, dossiers bloqués en tête, alerte de dépassement ; renseigné par l'acteur de la dépense | Projets › Circuit de la dépense | ◐ les 12 étapes officielles restent à fournir (annexe C point 6) |
| Risque de suspension des financements | Décaissement cumulé comparé au seuil paramétré ; alerte 6 mois avant la date limite de décaissement ; projection du rythme nécessaire | Tableau de bord › À surveiller ; Alertes | ✅ |
| Clôtures non formalisées | Procédure de clôture ouverte 12 mois avant l'échéance ; trois volets à valider ; clôture impossible sans rapport d'achèvement | Fiche projet › Clôture | ✅ |
| Passation de 41 à 105 jours, 90 à 120 en pratique ; ANO mal maîtrisés | Plan de passation saisi avec dates prévues ; dates réelles par étape ; goulots d'étranglement mesurés ; ANO chronométrés (cible 21 j) et **répondus par la DGMP ou le PTF dans la plateforme** ; alerte de retard | Marchés et ANO | ✅ |
| Procédures d'exonération longues (arrêtés tardifs) | Dossier ouvert dès l'UGP, pièces contrôlées avant transmission, instruction chronométrée, alerte de dépassement, délais moyens par administration | Exonérations | ◐ liste officielle des pièces et délais à fournir |
| Indisponibilité de la contrepartie de l'État | Besoins mensuels issus du PTBA rapprochés des inscriptions et des mobilisations ; alerte dès que l'inscription est inférieure au besoin | Exonérations › Contrepartie | ◐ import SIGOBE non connecté |
| Recommandations des PTF et des audits non suivies | Registre par source, échéance, statut, preuve ; taux de mise en œuvre (indicateur 7) ; alerte à l'échéance | Missions › Recommandations | ✅ |
| Huit instances de suivi-évaluation, décisions non suivies | Réunions avec convocations, compte rendu obligatoire, décisions suivies jusqu'à réalisation, présences par QR code | Réunions | ◐ les huit instances ne sont pas nommées par le CDC |
| Répartition territoriale des investissements | Carte par région : projets, enveloppe, décaissé, secteurs | Cartographie | ◐ niveau région seulement |
| Sept types de rapports sans format commun | Cinq modèles pré-remplis et un circuit de validation commun | Rapports | ◐ modèles BAD et CAPS à fournir |
| Dispersion documentaire, dépôt physique des rapports | GED avec plan de classement, versions, empreinte d'intégrité ; dépôt par les UGP | Documents | ◐ OCR et antivirus non branchés |
| Traçabilité des correspondances UGP / DGF / PTF | Registre numéroté, accusé de réception, imputations et visas tracés, délais par structure | Courriers | ✅ |

## Ce que le POC ne peut pas résoudre seul

1. **Connexions aux systèmes de l'État** (SIGOBE, SIGOMAP, dette, LDAP) : autorisations et environnements à fournir par la DSI de la DGF (annexe C point 3).
2. **Décisions métier ouvertes** : méthode des indicateurs 6 et 10, 12 étapes du circuit de la dépense, délais cibles des exonérations, modèles de documents, activation des profils externes (annexe C points 1, 2, 6, 7).
3. **Signature électronique à valeur probante** : prestataire de certification agréé à désigner (annexe C point 8, loi n° 2013-546).
4. **Hébergement souverain et exploitation** : choix de l'hébergement, supervision, sauvegardes, test d'intrusion (annexe C point 4, § 6.6 à 6.8).
5. **Mode hors connexion** pour le terrain (§ 3.4, § 6.8) : non réalisé dans le POC.
