# Décisions d'architecture

AD-01 à AD-16 reprennent DT-01 à DT-16 (`docs/analyse/08-journal-decisions.md`, détail et motifs). Les suivantes datent de la reprise sous Claude Code.

| ID | Décision | Motif | Statut |
|---|---|---|---|
| AD-01 | React, Inertia, TypeScript et Tailwind à la place de Blade et Alpine | Choix de projet explicite | Acté |
| AD-02 | SQLite, disque local et files `database` en local ; PostgreSQL/PostGIS, Redis et MinIO à l'hébergement | Aucun environnement fourni ; SQL standard conservé | Acté, à revoir avant la préproduction |
| AD-03 | RBAC maison à périmètre, sans Spatie | ADM-02 lie chaque rôle à un périmètre | Acté |
| AD-04 à AD-16 | Voir DT-04 à DT-16 | — | — |
| AD-17 | Montants PTBA exprimés en FCFA ; tous les indicateurs financiers multi-conventions calculés en contre-valeur FCFA | Le CDC ne donne pas la devise du PTBA ; § 3.4 impose le FCFA comme devise d'affichage. Corrige le cumul de devises différentes dans `IndicatorCalculator` | À confirmer par la DSEPPP |
| AD-18 | Connexion directe de démonstration derrière `DGF_DEMO_LOGIN` (faux par défaut) | Elle contournait mot de passe et 2FA sans garde d'environnement | Acté |
| AD-19 | Identité visuelle « Registre » propre à la DGF ; polices auto-hébergées | Exigence d'originalité ; souveraineté et CSP (§ 6.1) | Acté |
| AD-20 | Graphiques en SVG/CSS sans bibliothèque | Pages légères à 1 Mbps (§ 6.8) ; besoins couverts par barres et colonnes. Chart.js à reconsidérer pour les jauges | Révisable |
| AD-21 | Taux d'exécution physique affiché comme **moyenne simple, indicative** ; l'indicateur 6 officiel reste « méthode à arbitrer » | Le CDC ne fixe pas la pondération (Q10) | En attente d'arbitrage |
| AD-22 | Historisation des indicateurs par commande planifiée `dgf:indicators`, et non plus à l'affichage du tableau de bord | Pas d'écriture sur GET ; calculs lourds pré-agrégés (§ 6.8) | Acté |
| AD-23 | Dépôt Git propre au projet DGF (`main`, `dev`, `feature/*`) | Le dossier était sous le dépôt du répertoire personnel, sur une branche étrangère | Acté ; remote GitHub `ACS-Access-Technology` à créer |
| AD-24 | Régions réelles de Côte d'Ivoire dans le jeu de démo, avec coordonnées approchées en `meta` | Prépare le module 10 sans PostGIS ; la géographie n'est pas une donnée DGF | Acté |
| AD-25 | Dépendances front : `qrcode` (+ `@types/qrcode`, dev) pour dessiner le QR d'émargement dans le navigateur ; `@fontsource-variable/public-sans` et `@fontsource-variable/source-serif-4` pour les polices de l'identité « Registre » | `qrcode` : aucun service tiers, le jeton d'émargement ne quitte pas la plateforme (PRE-01). Polices : auto-hébergement exigé par AD-19 (souveraineté, CSP § 6.1), sans appel à Google Fonts. Licences MIT et OFL ; `npm audit` bloquant en CI | Acté |
| AD-26 | CI GitHub Actions `ci.yml` (couverture ≥ 80 %, `composer audit`, `npm audit`, Trivy, test de l'image Docker) et `Dockerfile` Apache/PHP 8.4 repris d'ACSPark | Standard ACS (`07-cicd-supply-chain` §1) ; l'ancien `tests.yml` visait la branche `develop`, inexistante, et ne tournait jamais | Acté |
