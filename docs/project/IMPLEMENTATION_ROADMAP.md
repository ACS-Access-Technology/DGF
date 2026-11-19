# Feuille de route

Un module est « terminé » quand ses opérations, droits, validations, persistance et interactions sont vérifiés par test et par traversée avec les comptes cibles. Une page qui existe ne suffit pas.

## Jalon 0 — Reprise (fait, 13/11/2026)

- Inventaire du dépôt, des POC précédents et lecture intégrale du CDC.
- Dépôt Git dédié, corrections de sécurité (connexion de démo) et de calcul (devises).
- Documentation `docs/project/`, `CLAUDE.md`, `.claude/`.

## Jalon 1 — Socle visuel et poste de pilotage (fait, 13/11/2026)

- Design system « Registre », barre latérale par lot, en-tête, connexion.
- Tableaux de bord par profil (DG, Directeur, Sous-directeur, Chef de projet, S&E, Superviseur, externes) calculés sur le périmètre.
- Portefeuille de démonstration crédible (18 projets, 7 devises).
- Tests : 39 au vert.

## Jalon 2 — P1 vertical complet (suivant)

1. **Fiche projet** refondue : fil du cycle de vie, conventions et exécution par source, PTBA, conditions préalables, clôture, documents, courriers et alertes du projet ; actions selon droits.
2. **Liste des projets** : filtres (bailleur, région, statut, ministère), tri, export CSV et Excel.
3. Rejouer et tester les 58 exigences P1 « déclaré livré » ; écrire un test par règle de gestion manquante (code non modifiable, convention obligatoire, réouverture motivée).
4. Courriers : refonte de la liste et du détail (circuit visualisé, historique, réaffectation) ; accusé de réception imprimable.
5. GED : arborescence projet, versions, prévisualisation, partage temporisé, refonte visuelle.
6. Corriger `Alerts::digest()` (périmètre) ; sortir `Alerts::refresh()` du tableau de bord une fois un planificateur actif.
7. Migrer les écrans d'administration, d'alertes et d'indicateurs vers le design system.

## Jalon 3 — P2

Ordre proposé, par dépendances : 08 Missions et recommandations (réutilise `recommendations`, circuit de l'ordre de mission) → 06 Marchés et ANO (alerte à 21 jours) → 07 Exonérations et contrepartie (rapprochement avec le PTBA) → 09 Réunions (décisions reliées au module 08) → 10 Cartographie (Leaflet et fond de carte validé, sinon PostGIS).
Prérequis : lire les livrables de l'atelier d'Assinie pour les 12 étapes de la dépense et les 8 instances (Q8, Q9).

## Jalon 4 — P3

11 Rapports (modèles, consolidation, circuit, archivage GED, génération asynchrone) → 12 Présences (QR) → 13 RH → 14 Logistique → 15 Support informatique.

## Jalon 5 — Qualité et démonstration

Matrice de traversée 15 modules × 14 profils, accessibilité AA, faible débit, scénario de démonstration de bout en bout, mesure de couverture.

## Infrastructure (standard ACS, à planifier avec l'utilisateur)

- Créer le dépôt dans `ACS-Access-Technology`, pousser `main`, `dev`, `preprod`.
- GitHub Actions : tests, couverture ≥ 80 %, build, `composer audit` / `npm audit` bloquants, Trivy, test de fumée de l'image Docker.
- Dockerfile ; Render (plan gratuit, déploiement après CI) ; Neon PostgreSQL, une branche par environnement ; Brevo pour le courriel.
- Bascule PostgreSQL : rejouer la suite de tests sur PostgreSQL avant la préproduction.
