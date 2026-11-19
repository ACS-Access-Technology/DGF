# Revue des POC précédents

Revue menée le 13/11/2026 par lecture du code, de la documentation et des design systems. Les dépôts consultés n'ont pas été modifiés.

## 1. Projets identifiés

| Projet | Emplacement | Pile | Maturité observée |
|---|---|---|---|
| DGPSP — pilotage des projets stratégiques (MINADERPV) | `ATS/Projets/DGPSP` | Laravel 12, Blade + Alpine + Livewire 4, Tailwind 3, Spatie Permission, PostgreSQL, Redis, Pest | Élevée : ~3 300 tests, gates qualité (Pint, PHPStan, Deptrac), Docker, déploiement documenté, recette UAT en cours |
| CI-ENERGIES — pilotage (POC) | `ACS/CI-energies` | Node, React, Vite, Tailwind 4, PGlite embarqué | POC démonstrateur : comptes de démo, scénario, skills Claude dédiés |
| ACS WRAP — rapports hebdomadaires | `ATS/Projets/rapportsAutomatises` | Express, Prisma, PostgreSQL, React, Tailwind | Produit interne en service, règles métier fines (évaluations, cadences) |
| Documents DGPSP (comptes rendus, cahiers de test) | `ACS Group/DGPSP` | Word, Excel | Retours utilisateurs et recette, lus en survol seulement |

Non trouvé : aucun autre POC institutionnel dans les dossiers frères. La recherche s'est limitée aux répertoires `ACS Group/` et n'a pas parcouru le reste du poste.

Également repérés, non exploités ici et à lire avant le cadrage P2 : `ACS/Rapport atelier DSEPP-Assinie 27-Octobre-2026 (1).pdf`, `ACS/Atelier DGF – Suivi des projets.pptx`, `Claude/Synthese_Atelier_DSEPP_Assinie_Octobre_2026.docx`. Ils peuvent nommer les 12 étapes de la dépense ou les 8 instances que le CDC ne nomme pas (questions Q8, Q9).

## 2. Pratiques d'ingénierie à reprendre

- **Autorisation côté serveur sur chaque route, y compris les exports** (DGPSP, WRAP). Déjà le cas ici via `module:` et `Access::projects()`.
- **Matrice de traversée par rôle** (DGPSP `docs/gestion-projet/matrice-traversee.md`) : jouer chaque module avec chaque compte cible. Elle a trouvé 21 défauts qu'aucun test unitaire ne voyait. À reproduire pour DGF en phase 5, avec des tests Inertia par profil comme `DashboardProfilesTest`.
- **Registre des décisions et des questions à arbitrer** daté, plutôt que des règles inventées : la DGF en dispose déjà (`docs/analyse/07`, `08`).
- **Comptes de démonstration cliquables sous un drapeau explicite** (CI-ENERGIES `DEMO_MODE`). Repris ici avec `DGF_DEMO_LOGIN`, désactivé par défaut.
- **Assets servis localement, sans CDN** (DGPSP) : souveraineté, CSP stricte, faible débit. Appliqué aux polices.
- **Mention « données fictives » sur toute donnée de démonstration** (CI-ENERGIES, DGPSP).
- **Stockage des montants en devise d'origine et contre-valeur au taux daté** : déjà exigé par le CDC § 6.4.

## 3. Faiblesses observées à ne pas reproduire

| Constat (projet source) | Conséquence | Parade DGF |
|---|---|---|
| Middleware de rôle qui accepte tous les rôles ; routes sans `can:` ouvertes à tout compte connecté (DGPSP, R-xx) | Fuite d'accès invisible dans l'interface | Contrôle par module et action (`module:projets,L`) et périmètre de données dans la requête |
| Navigation basculée selon la présence d'une permission quelconque, pas selon le rôle (DGPSP) | Écrans incohérents par profil | Menu calculé par `Access::navigation()` sur la matrice § 4.14 |
| Champ écrit (`assigned_to_staff_id`) différent du champ lu (`assigned_to_user_id`) : courrier imputé invisible pour son destinataire (DGPSP) | Workflow cassé en silence | Une seule table d'imputation (`correspondence_assignments`), lue par le tableau de bord et testée (`has('mail', 5)`) |
| Permissions orphelines, droits attribués à aucun rôle (DGPSP) | Modules en lecture seule pour tous | Matrice unique dans `config/dgf.php`, exportable (ADM-06) |
| Travail commité directement sur `main` (DGPSP, reprise 21/08) | Pas de revue possible | Branches `dev` → `preprod` → `main`, travail sur `feature/*` |
| Rayon de changement élevé d'une architecture en couches stricte pour un POC (DGPSP : Domaine/Application/Infrastructure + Deptrac) | Vélocité faible en démonstration | Services Laravel simples (`app/Services`), à durcir si le POC passe en production |
| Connexion directe sans mot de passe non bornée à un environnement (présent dans ce dépôt avant reprise) | Usurpation du DG si le jeu de démo est déployé | Corrigé : `DGF_DEMO_LOGIN` + test |

## 4. Enseignements d'architecture

1. Le cœur de valeur est le **modèle de données relié** (projet ↔ convention ↔ décaissement ↔ document ↔ courrier ↔ alerte), pas le nombre d'écrans. Chaque nouveau module P2/P3 doit se brancher sur `projects` et `financing_agreements` plutôt que créer ses propres listes.
2. Les **circuits de validation** doivent être génériques (définition, étapes, instance, actions) dès P1 : DGPSP a dû reconstruire le parapheur. DGF dispose de `workflow_*`, à étendre aux missions, rapports, exonérations et congés.
3. Les **périmètres de données** se perdent dès qu'un écran agrège (tableaux de bord, synthèses, notifications). Chaque agrégat doit partir de `Access::projects()`. Défaut existant à corriger : `Alerts::digest()` (voir la traçabilité, TDB-12).
4. Les **tests par profil** coûtent peu et attrapent ce que les tests de règles ne voient pas.

## 5. Approches visuelles délibérément écartées

| Projet | Identité observée | Écartée pour DGF |
|---|---|---|
| DGPSP | Vert profond `#2D6A4F` dominant et orange `#F4A261`, Inter, cartes arrondies, barre latérale verte | Toute dominante verte, Inter, la barre latérale colorée, les cartes KPI standard |
| CI-ENERGIES | Aurore radiale orange, bleu et vert, `.glass`, hero sombre vert à lueur orange, dégradés par module, inspiration « Apple » | Dégradés, lueurs, verre dépoli, hero sombre, palette par module, bleu électrique |
| ACS WRAP | Charte ACS Group | Toute charte ACS ou ATS : la DGF n'est pas une marque ACS |
| DGF avant reprise | Starter kit shadcn, Instrument Sans, hero urbain sombre avec voile vert à la connexion | Remplacé intégralement |

## 6. Direction proposée pour DGF : « Registre »

La plateforme est le **registre des financements de l'État**. Le langage visuel emprunte au registre comptable et au rapport institutionnel, pas au tableau de bord SaaS générique.

- Feuille blanche sur fond papier chaud `#FFFCF8`, filets fins en guise de séparateurs, pas d'ombres empilées ni de dégradés.
- Titres en **Source Serif 4** (ton institutionnel, rapport annuel), interface et chiffres en **Public Sans** à chiffres tabulaires.
- Orange `#F47F00` comme **sceau** : action principale, élément actif, repère de section (carré orange). Blanc dominant. Vert réservé aux états validés ou conformes, toujours avec un libellé.
- Élément signature : le **fil du cycle de vie**, les huit statuts du CDC sur une ligne, avec branche « hors trajectoire » pour Suspendu et Prorogé. Il sert de répartition du portefeuille (DG) et de position d'un projet (fiche).
- Les KPI deviennent une **ligne de registre** : bande unique à colonnes séparées par des filets, chiffres en serif, pas de grosses cartes.
- Modules numérotés `01` à `15` comme les articles du CDC, regroupés par lot P1, P2, P3.
- Connexion : feuille de registre réglée, marge orange, la phrase « Chaque financement, de la signature à la clôture ».

Détail des jetons et règles : `DESIGN_SYSTEM.md`.
