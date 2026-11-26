# Plan de réalisation des spécifications DSEPPP

Sources (prioritaires sur le cahier des charges pour l'écran et les règles) :
- `01-Partie-Projets.pdf` (« Partie Projets »)
- `02-Execution-Pilotage.pdf` (« Exécution et pilotage », v1 du 26/11/2026)

Le document 02 complète le 01 et le remplace en cas de conflit : **aucun numéro de module** dans le menu ni dans les bandeaux. Les valeurs marquées [P] sont des paramètres modifiables par l'administrateur, à valider avec la DSEPPP. La cartographie reste inchangée. Le visuel « Registre » est conservé.

## Organisation retenue (décision du 26/11/2026, DT-22)

Tout ce qui touche aux projets est rangé sous « Projets », en six modules (DT-24 : Exonérations et contrepartie de l’État sort de Financement et dépense) ; chaque module montre ses parties en onglets (`config/dgf.php` `menu` et `module_tabs`) :
Portefeuille · Préparation et démarrage (maturité, mise en vigueur et conditions) · Circuit de la dépense · Exonérations et contrepartie de l’État (dossiers d’exonération, contrepartie) · Marchés (passation et ANO, suivi de l'exécution) · Échéances et clôture. Recommandations, Missions et Réunions sont dans « Suivi des acteurs ».

## Lot 1 : navigation et règles d'affichage (01 § 1-2, 02 § 1)

- [x] Menu par phase : Pilotage, Projets, Préparer, Démarrer, Exécuter, Clôturer, Responsabiliser, Outils (`config/dgf.php` `menu`).
- [x] Aucun numéro de module ; Administration visible et accessible par l'administrateur seul (DT-21).
- [ ] Montants en FCFA, arrondis M / Md à une décimale en carte, complets en tableau.
- [x] Pourcentages à virgule ; « Non calculable : prévu non renseigné » au lieu de « > 999 % ».
- [ ] Valeur vide expliquée (« Non renseigné : PTBA 2026 non saisi » + lien), jamais un simple tiret.
- [ ] Aucun code interne visible (EXO-03, PPM-0x, Qxx) ; libellés complets, orthographe relue.

## Lot 2 : fiche projet (01 § 3-5)

- [x] Cycle de vie en 4 phases avec points de contrôle (ce qui manque pour passer à la phase suivante) et dates clés sous chaque phase.
- [x] Changement de statut par circuit : déclarer une suspension ou une prorogation (motif, date d'effet, pièce, nouvelle date limite), validation par le Directeur DSEPPP, historique.
- [x] Validation de la fiche : liste des champs manquants, bouton réservé au valideur et grisé si incomplet, alerte au seul valideur.
- [x] En-tête et 4 cartes (exécution physique pondérée par les montants, exécution financière, date limite avec couleur 12 / 6 mois, risques et recommandations).
- [x] Bloc « Actions en attente » : gravité, titre, phrase chiffrée, responsable, échéance, boutons.
- [x] Onglets : Vue d'ensemble (synthèse PTBA en %, historique) ; Financement (Conventions, Conditions et échéances avec 6 conditions créées à la signature, Engagements et décaissements, Contrepartie) ; Exécution et suivi (PTBA pondéré, cadre logique, risques et recommandations, marchés du projet) ; Dossier (documents versionnés, check-list de maturité) ; Clôture (3 volets avec check-list).

## Lot 3 : moteur d'alertes (01 § 6, 02 § 2-5)

- [x] Règle de gravité par dépassement du délai cible (information, moyenne ≤ 50 %, haute 50-100 %, critique > 100 %).
- [x] Catalogue A01 à A18 (A14, étude à actualiser, branchée le 26/11/2026 sur les dates de la check-list de maturité), une alerte par cause, fermeture automatique ou manuelle avec commentaire, relance tracée.
- [ ] Paramètres [P] modifiables dans Administration > Paramètres (table `parameters` et valeurs proposées en place ; écran d'administration à faire).

## Lot 4 : écrans transverses

- [x] Maturité des projets (01).
- [x] Mise en vigueur et conditions préalables (02).
- [x] Circuit de la dépense : circuit national et circuit PTF, 12 étapes, jours ouvrables, frise par dossier (01 § 7).
- [x] Contrepartie de l'État : besoin, inscrit, mobilisé, deux taux, tableau par projet, graphique mensuel, A05, A17 (02 § 2.3).
- [ ] Exonérations : dossier lié à un marché, circuit UGP > ministère > MEFB > DGD/DGI avec délai par administration, rejet motivé et resoumission, A06, A16 (02 § 2.2).
- [ ] Passation des marchés et ANO : étapes officielles PTF / nationale (02 § 3.3), cibles par type d'avis, autorité d'approbation selon le montant, goulots d'étranglement, délai moyen par bailleur.
- [x] Suivi des marchés : délai consommé, avancement physique et financier, avenants, réserves, PME locale, graphique avancement / délai, A08 (02 § 4).
- [x] Échéances et prorogations (A09, A10, A11).
- [x] Clôture et capitalisation.
- [x] Recommandations et acteurs ; Missions ; Réunions.
- [x] Rapport harmonisé (02 § 5.4) : synthèse du portefeuille + une fiche par projet, imprimable en PDF depuis Indicateurs (`?export=rapport`) ; export CSV des données brutes.
- [ ] Tableau de bord et indicateurs : cible, flèche d'évolution, nombre de projets, prévu cumulé et projection, écart physique / financier (A18), onglets « Analyse par projet » et « Résultats (cadre logique) », export PDF harmonisé (02 § 5).

## Reste à faire (ordre proposé)

1. Exonérations (02 § 2.2) : circuit par administration et délai de chacune, rejet motivé et resoumission, barre verte / orange / rouge, compteurs par administration.
2. Passation et ANO (02 § 3) : étapes officielles PTF / nationale, autorité d'approbation selon le montant, « obtenu en 30 j (+9 j) » en orange, délai moyen par bailleur, goulots d'étranglement.
3. Tableau de bord et indicateurs (02 § 5) : cible, flèche d'évolution, prévu cumulé et projection, A18 par secteur, onglets « Analyse par projet » et « Résultats (cadre logique) », plan de décaissement mensuel du PTBA.
4. Administration > Paramètres ; A14 ; valeurs vides expliquées sur les écrans restants.
