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
| AD-27 | Le CDC v2 (§ 6.2, § 6.3) cite Laravel 13, PHP 8.4, Blade / Alpine.js, Chart.js, Leaflet, PostgreSQL 17 + PostGIS, Valkey, stockage S3 (Garage, SeaweedFS ou Ceph RGW). Le POC reste sur le socle approuvé : Laravel 12, Inertia 2, React 19, Tailwind 4, SQLite en local, PostgreSQL (Neon) en déploiement | Règle ACS : la pile approuvée du projet prévaut ; l'écart est signalé, aucune migration sans décision. Points à trancher avant la réalisation : montée en Laravel 13, choix Blade/Alpine contre Inertia/React, PostGIS pour CAR-02 / CAR-05, Valkey pour files et cache, stockage S3 pour la GED | Écart signalé, décision attendue |
| AD-28 | Circuit de la dépense suivi par dossier (`expenditure_events.reference`), étapes lues dans la table paramétrable `expenditure_steps` | PRJ-21 ; le CDC annonce 12 étapes sans les nommer (annexe C point 6) : aucune liste officielle n'est codée, les étapes provisoires restent étiquetées | Acté |
| AD-29 | Profils externes : droits du § 4.3 du CDC v2 ajoutés à la matrice (`config/dgf.php`) ; réponse à un ANO réservée à l'autorité émettrice (DGMP, PTF) ou à un validateur interne qui transcrit ; acteur de la dépense contrôlé par rôle sur le circuit | Le v2 décrit les droits principaux des contributeurs ; leur activation reste une décision de cadrage (annexe C point 2) | Acté pour le POC |
