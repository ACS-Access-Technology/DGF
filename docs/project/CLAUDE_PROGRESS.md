# Point de reprise — Claude Code

## 02/12/2026 — circuits, timeline, statuts calculés, PRJ-01 retiré (non commité)

- PRJ-01 « Désenclavement des pistes rurales du Nord » retiré (suppression logique via `DemoScopeSeeder::KEEP`) ; compte UGP (Hervé Kouamé), acteur de la dépense et DGMP rattachés à PRJ-02, ministère à PRJ-14, dossier d'exonération EXO-2026-0007 déplacé sur PRJ-02. 28 tests échouent car ils utilisent PRJ-01 ou attendent l'ancienne quantité d'alertes : à reprendre par opencode.
- Données : 10 projets sur 11 dans les délais, PRJ-09 seul en retard (`DemoRealismSeeder::onSchedule`, `stepCalendar`) ; plus de PTBA avant la mise en vigueur (`DemoYearsSeeder`).
- Préparation et démarrage : statuts calculés (point de maturité validé par date + justificatif ; condition levée par sa date ou non applicable).
- Circuits de la dépense sans défilement horizontal, cibles calculées ; timeline : barre du projet depuis la première étape, reste à courir et fin prévue marqués ; KPI de la fiche et du portefeuille avec la même barre (`MeterBar`) ; alertes : « Relance envoyée le … », « Prendre en compte » retiré ; Suivi des étapes limité aux 10 plus urgentes par onglet ; badge « DEV » retiré.

## 01/12/2026 — mise en vigueur, décaissements, dix alertes

- L’onglet Mise en vigueur de la fiche plantait (`children is not defined`) : le panneau Financement affiche maintenant le contenu qu’on lui passe. Un cofinancement ne recopie plus les six conditions : une ligne par catégorie.
- Le graphique « Décaissements par mois » occupe la hauteur de sa carte, au même niveau que les prochaines échéances.
- Le badge, le tableau de bord et le centre d’alertes publient au plus dix alertes ouvertes, une par cas. La liste est de nouveau une colonne de cartes complètes ; le compte d’un filtre est celui des cartes affichées.
- Dossiers d’exonération : chaque visa tient sur une ligne, la date n’est plus coupée. Les cartes passent à deux colonnes au plus.

## 01/12/2026 — grands écrans, montants, étapes

- La carte « décision » et l’état du portefeuille ont la même hauteur dès qu’elles sont côte à côte ; l’onglet vide s’agrandit pour la remplir. À partir de 1600 px, le centre d’alertes passe sur deux colonnes. Le centre d’alertes passe sur deux colonnes et utilise la largeur de la page. Les onglets passent à la ligne au lieu d’être coupés, y compris « Mise en vigueur ».
- Un montant complet s’écrit avec un point de milliers : 1.522.544.433.
- Une étape postérieure à la phase en cours est grisée et refusée (422) tant que cette phase n’est pas validée.

## 01/12/2026 — carte décision du tableau de bord

- La carte « décision vous attend » ne s’étire plus à la hauteur des anneaux du portefeuille. Elle s’arrête au contenu, le grand aplat blanc sous l’unique ligne disparaît.

## 01/12/2026 — un projet, une région

- Un projet qui intervient dans plusieurs zones n’est plus compté une fois par zone. La carte et la répartition géographique le placent dans sa première zone localisée. Le total des régions est donc le nombre de projets affichés, et la somme des montants régionaux rejoint le total du portefeuille.

## 01/12/2026 — bailleurs, bouton DRF, carte plus fournie

- Le bailleur n’a plus la section Gestion des partenaires (partenaires, reporting, évaluation). Il suit les activités et les dépenses de ses projets. L’évaluation des cadres est réservée aux comptes internes de la DGF.
- Finances : le bouton « Demande de décaissement adressée à la DGF » est à droite des sous-onglets. Le formulaire s’ouvre dessous.
- La carte réaffiche six projets supplémentaires (PRJ-04, 05, 07, 13, 14, 16) pour remplir davantage de régions. Les tranches suivent les montants de ces projets.

## 01/12/2026 — carte flottante, marchés UGP, DRF

- Cartographie : panneau repliable « Carte des projets » sur la carte (découpage, couleur, états, portefeuille, bailleur, bilan), encart de survol, barre d’outils (tableau, fonds, plein écran, impression), volet de détail. Fonds : sans fond, OpenStreetMap, OpenTopoMap. Pas d’imagerie satellite.
- L’UGP a l’entrée « Passation des marchés et ANO », en lecture, limitée à son projet.
- Finances : bouton « Demande de décaissement ». La DRF joint la lettre, le plan et les formulaires. La DGF valide, puis « Débloquer les fonds et les envoyer à l’UGP » enregistre le décaissement. La demande seule n’en crée pas.

## 01/12/2026 — cartographie, portefeuille et couleurs

- Le filtre Portefeuille propose Afrique, Europe, Asie et Amériques, selon le continent du bailleur. Il réduit les projets et la liste des bailleurs.
- « Colorer les zones selon » reprend les cinq teintes et les tranches de la maquette (`#feedde` à `#a63603`). Sans fond, l’aplat est plein ; avec un fond, il reste le même dégradé, plus transparent. La légende indique les bornes et « Aucun projet ».

## 01/12/2026 — répétitions des cofinancements

- Mise en vigueur, échéances, tableau de bord et alertes n’affichent plus le même projet une fois par convention recopiée. Une condition préalable n’ouvre qu’une alerte A01 par projet. Le compteur de conditions du tableau de bord compte chaque condition une fois.
- Préparation : la ligne des études ne répète plus les sept points, et le statut n’est plus écrit au-dessus de la liste qui le porte déjà. Contrepartie : le taux d’inscription n’est plus une tuile en plus de la note du montant inscrit.

## 01/12/2026 — écrans larges et fiche projet

- À partir de 1 600 px (moniteur, écran de présentation), les pages occupent la largeur et les écarts entre cartes passent à 8 px. En dessous, la colonne de 1 400 px ne change pas.
- Création de projet : « Convention initiale » est un titre dans la carte, plus une légende qui débordait. Identité et rattachement sont côte à côte, la convention sur toute la largeur.

## 01/12/2026 — bande Indicateurs, note finale, membres d’UGP

- Les filtres de période, l’export et le PDF des indicateurs sont sous la bande orange, qui ne coupe plus le titre.
- L’évaluation des cadres a une note finale saisie (même barème). Les membres de l’UGP du projet (compte et personnes de la fiche) se cochangent. La finalisation exige la note et au moins un membre.

## 01/12/2026 — destinataires, années, déclarations, évaluation, timeline

- Le rapport mensuel UGP exige un destinataire principal choisi parmi les comptes liés au projet (`ReportRecipients`). Les copies sont distinguées. L’envoi notifie et conserve l’historique.
- Indicateurs : boutons 2025 et 2026, bandeau « Données simulées », comparaison IND-01 / IND-06 / décaissé. `DemoYearsSeeder` ajoute PTBA, taux physiques, rapports et un petit décaissement sous plafond, hors mois courant.
- « Goulots d’étranglement » retiré de l’écran Marchés. Le délai moyen des ANO reste dans la liste des avis.
- Déclarations : brouillon, soumission, vérification, renvoi. Pas de validation automatique.
- Reporting → Évaluation des cadres : critères et barème dans `config/dgf.php`, brouillon ou finalisation avec pièce, recommandations dans le registre existant, réponse UGP.
- Gestion des projets → Timeline : Gantt du périmètre (projet, étapes, activités), filtres, échelles mois / trimestre / année.

## 01/12/2026 — bailleurs, BID

- La BID est nommée « Banque islamique de développement ». S’y ajoutent la Banque africaine de développement, la Banque mondiale, l’AFD et la BOAD.
- Chaque nouveau financement est une convention du projet, en FCFA, avec le même calendrier que la convention principale. Le décaissement reste sous le plafond ; un projet signé ou en maturation n’a pas de décaissement. `DemoDonorsSeeder`, idempotent.

## 01/12/2026 — indicateurs cliquables, bailleurs, justificatifs, négociation, demandes UGP

- Les trois états du tableau de bord ouvrent `/projets` filtré (Dans les délais, À surveiller, En retard). Le filtre se retire. Chaque bailleur de « Projets par bailleur » se déplie sur les mêmes conventions que le module Partenaires.
- « Avant la signature » : colonnes Statut et Responsable. Chaque point a son bouton Importer. Valider un point sans pièce est refusé côté serveur (`updateMaturity`).
- Bandes colorées à gauche retirées des alertes et des courriers. L’en-tête gagne du padding. Le formulaire de fiche est regroupé (identité, rattachement, convention) sans changer les champs.
- Onglet « Démarrage » renommé « Mise en vigueur ». L’activité « Échanges techniques » n’est plus créée ni affichée. Nouvel onglet « Évaluation et négociation » (cinq sujets, historique sur la fiche, même convention).
- Exécution : les tirages sont les mouvements déjà enregistrés. L’UGP envoie une « Demande de décaissement » à la DGF (`disbursement_requests`) ; elle ne peut pas enregistrer un mouvement. Une demande ne crée pas de décaissement. Chaque changement de statut exige une pièce.

## 01/12/2026 — espacements, reporting UGP, cadre logique

- Les pages et les cartes sont resserrées (écart 12 px, en-tête et cartes moins hauts).
- Reporting UGP : les montants décimaux ne bloquent plus l’envoi (« Saisir l’avancement du mois » ouvre `#saisie`). L’erreur s’affiche si l’envoi est refusé.
- Le cadre logique n’est plus affiché (fiche, indicateurs, tableau de bord, rapports). IND-08 reste calculé en base, hors écran.

## 01/12/2026 — tableau de bord et circuit de la dépense

- Le bloc « Projets du portefeuille » (cartes des projets) est retiré de tous les tableaux de bord. L’état par secteur du Directeur DSEPPP reste.
- Circuit de la dépense : les deux colonnes ne se chevauchent plus. Chaque dossier fait défiler ses étapes dans la carte (`min-w-0`, étapes en largeur fixe).

## 01/12/2026 — en-tête, zones, circuits, conditions, exonérations

- Le globe de `PageHead` est dans la rangée, à gauche des boutons : il ne recouvre plus « Exporter » ni « Rapport harmonisé ».
- Cartographie : tableau « Projets par zone » sous la carte (districts, régions, sous-préfectures).
- Le libellé du rôle `directeur` est « Directeur DSEPPP ».
- Une condition déjà satisfaite (`satisfaite` ou `levee`) ne change de statut qu’avec un justificatif versé en GED (`updateCondition`).
- Circuit de la dépense : national (orange, État) et PTF (vert, bailleur) côte à côte, étapes affichées.
- Exonérations : chaque pièce indique son ressort ; une direction ne coche pas une pièce qui n’est pas la sienne (l’UGP constitue le dossier). Les visas hors DSEPPP sont nommés.
- Indicateurs : carte « Par projet » retirée. Marchés : l’étape actuelle est écrite sur chaque ligne. Suivi d’exécution : graphique « Avancement physique / délai consommé » retiré.

## 01/12/2026 — KPI temps réel, textes du tableau de bord, rôle Directeur DSEPPP, étapes verrouillées, carte OSM, dates POC

- **KPI en temps réel** : les mutations de modèles marquent le moteur d'alertes « périmé » (`Alerts::markStale`, écouteurs `eloquent.saved/deleted: *`, `Alert` et `JobRun` ignorés) ; le middleware `app/Http/Middleware/RefreshAlerts.php` (premier du groupe `web`) recalcule `Alerts::ensureFresh()` paresseusement à la première requête GET/HEAD après changement ; `Alerts::refresh()` efface le drapeau. `App\Services\Alerts::refresh()` retiré du `DashboardController`. Reset du cache en `tests/TestCase::setUp`. `Alerts::refresh()` explicite conservé dans `App\Services\Blockers`.
- **Tableau de bord** : bloc « Mes projets : l'argent suit-il le calendrier ? » retiré (`CalendarCard`, `Overview::calendar`, prop `overview.calendar`, test `MockupIntegrationTest` adapté). Mention « Aucune alerte en retard » retirée (état « Dans les délais » : « Aucune alerte de gravité moyenne ou haute »). Intro de l'onglet « Prorogations à décider » supprimée (`Overview`, rendu conditionnel du bloc `intro`). **Globe** : `components/dgf/globe.tsx` `GlobeAction`, `PageHead` accepte `globe`, le globe tourne 360° (`@keyframes dgf-globe-turn`, `prefers-reduced-motion` respecté), bouton « Voir les 10 indicateurs » déplacé sur le globe. Tous les textes KPI ancrés (formules, tooltips, libellés).
- **Majorité des projets en bonne situation** : données de démo déjà réalistes (≤ 1 projet en retard, PRJ-09 ; `DemoRealismSeeder`, `DemoStepsSeeder`) ; test `MockupIntegrationTest` vérifie majorité « dans les délais/à surveiller ».
- **Rôle `directeur_dseppp` « Directeur DSEPPP »** (`config/dgf.php`, profil complet de la maquette, portée globale `global_roles`, toutes les zones administratives, 2FA, mêmes droits que « Responsable DSEPPP », tableau de bord `directeur`, contexte `dseppp`, accès rapide `directeur.dseppp@dgf.demo`, seed `DgfSeeder`). Non externe. Test `DsepppRightsTest`.
- **Étapes verrouillées** (`app/Services/Steps::isLocked`, contrôleur + UI `StepRow`, test `StepFollowUpTest`) : une étape déjà validée (réalisée / non applicable / datée) ou passée ne peut plus être modifiée (`updateStep`, `completeStep`, `remindStep` → 422 ; `canAct` faux ; chip « Étape verrouillée »).
- **Cartographie** : fond OpenStreetMap par défaut (`ProjectMap`, « Sans fond » reste pour hors-ligne).
- **Cohérence des dates POC** : `DemoStepsSeeder` ancre les dates des étapes passées sur la timeline réelle (pas d'inversion, phase ≤ 3 ≤ signature, phase ≥ 4 ≥ mise en vigueur, ordre monotone, jamais futur). `PR-J0015` n'existe pas dans les seeders.
- Vérifications : 120 tests verts (1 517 assertions), `npm run build` OK, `npx tsc --noEmit` limité aux 3 erreurs starter connues.


## 01/12/2026 — hiérarchie du menu, preuves d'étape, dépendances (fusionné dans `dev`)

- Menu latéral : les groupes « Gestion des projets », « Gestion des partenaires », « Documentation » (et « Pilotage ») deviennent des titres de section assumés — bandeau clair, petites capitales, barre d'accent propre à chaque groupe — nettement distincts des liens-onglets en dessous (icône, casse de phrase, survol et actif vert). (`components/app-sidebar.tsx`)
- Étapes : une activité se déclare réalisée uniquement par `POST /etapes/{step}/realisation` avec sa date et son justificatif obligatoire (GED) ; `updateStep` ne pose plus `done_on`. Tests `StepFollowUpTest` et `StartupAndActorsTest` alignés sur ce flux (date future et pièce manquante refusées).
- Aucun changement de statut à la main : `ProjectController::transition` renvoie 422 ; le statut suit `ProjectRules::advance` (activités de l'étape, mise en vigueur, clôture) et les demandes validées (suspension, prorogation, annulation).
- Dépendances : `symfony/routing` 7.4.24, `symfony/mailer` 7.4.24, `symfony/http-kernel` 7.4.25 — `composer audit` sans avis (CVE-2026-133743, 746, 751, 754, 755).
- Vérifications : 118 tests verts (1 479 assertions), `npm run build` OK, `npx tsc --noEmit` limité aux 3 erreurs connues des pages starter, `npm audit` 0 vulnérabilité.
- Reste ouvert : couverture ≥ 80 % non mesurable en local (pcov absent, job CI dédié), Trivy/DAST non lancés en local, `vendor/bin/pint --test` non conforme sur l'existant (le job CI formate sans contrôler).

## 01/12/2026 — profils de la maquette, vues par profil, Indicateurs au menu (non commité)

- Rôles renommés selon la maquette (`config/dgf.php` › `roles`) : Administrateur, Direction générale, Responsable DSEPPP, Chargé de suivi (chef_projet), Contrôleur financier (acteur_depense, rangé dans le contexte DGF), Coordonnateur d’UGP. Personnes de la maquette posées par `DemoStartSeeder::NAMES` (Ibrahim Touré = UGP de PRJ-01). Accès rapide réduit à ces profils + PTF et Ministère.
- Connexion : hors DGF, un clic sur le contexte entre directement (compte préconfiguré unique, local seulement).
- Menu par profil (`as`, `to`, `hide`, `own_project` dans `menu`, lus par `Access::navigation`) : UGP « Mon projet » vers sa fiche, Ministère « Projets du secteur », Contrôleur « Dossiers à viser » ; Partenaires masqué pour eux. Entrée « Indicateurs » ajoutée.
- Titres du bandeau orange en blanc (`PageHead`) : demande explicite, contraste AA non atteint (≈2,6:1, ombre portée ajoutée).
- Reporting : « Télécharger » à côté du PDF et sur chaque rapport produit (`?telecharger=1`) : vrai fichier PDF par `dompdf/dompdf` 3.1 (AD-31) ; le CSV reste en CSV.
- Relance UGP : le compte UGP du projet reçoit les relances d’un membre de son unité (`Alerts::reminderRecipients`), plus seulement par son nom.

## 30/11/2026 (suite) — tableau de bord, carte et rapports de la maquette ; FCFA ; statuts calculés (non commité)

- Tableau de bord unique pour tous les profils (`App\Services\Overview`, `components/dgf/overview.tsx`) : décisions en attente (escalades, prorogations, bloqués, à surveiller), état des projets, situation d'ensemble, dix indicateurs conservés, calendrier, échéances, projets par bailleur.
- FCFA seule devise : validation `in:XOF`, saisie de devise retirée, onglet « Taux de change » retiré ; `DemoRealismSeeder` convertit les conventions et rend les données réalistes (1 projet en retard : PRJ-09 ; PRJ-06 avec prorogation à aviser).
- Statuts calculés (Q38) : `ProjectRules::advance`, `Steps::statusFor`, `ExpenditureCircuit::rolesFor`, pièce obligatoire pour un élément de clôture.
- Carte de la maquette en Leaflet (`components/dgf/project-map.tsx`, `public/geo/`, AD-30) ; rapports au format de la maquette ; liste des projets en tableau avec état et prochaine échéance ; onglet « Partenaires › Bailleurs ».
- Suites : le maître d'ouvrage a demandé de ne plus écrire de tests unitaires.

## 30/11/2026 — intégration des manques de la maquette statique (non commité)

- Comparaison `docs/maquette-statique` (51 écrans, 6 profils) / plateforme. Le design actuel est conservé ; aucune entrée de menu ajoutée (§ 2 bis).
- Administration : onglets « Délais et seuils » (paramètres [P], `AdminController::updateParameter`) et « Circuits de la dépense » (délai par étape, `updateCircuitStep`), audités.
- Alertes : « Escalader » (profils internes hors direction) et « Donner suite » (directeur, sous-directeur, DG), onglet « Escalades en attente » (`Alerts::escalate`, `answerEscalation`) — Q35.
- Échéances : avis motivé avant décision d'une prorogation, le DG décide les prorogations (`ProjectRules::giveOpinion`, `ProjectController::canDecide`) — Q36.
- Reporting : déclarations mensuelles reçues / non reçues du mois écoulé pour la DSEPPP — Q37 (liste de ce qui n'est pas repris).
- Migration additive `2026_11_30_200000_escalation_and_prorogation_opinion` (appliquée en local). 112 tests verts, build OK, tsc 3 erreurs connues. Vu à l'écran : onglets d'administration, centre d'alertes du chef de projet.

## 28/11/2026 — nouveau référentiel fonctionnel `docs/PROJECT_BASELINE.md` (non commité)

- Décision du maître d'ouvrage : `docs/PROJECT_BASELINE.md` devient la seule référence fonctionnelle ; le CDC et les spécifications restent pour l'historique (CLAUDE.md mis à jour).
- Contexte de connexion : 4 contextes (`config/dgf.php` › `contexts`) ; choix du contexte puis identifiants ; refus si le compte n'en détient pas les rôles ; bascule `POST /contexte` ; seules les affectations du contexte actif s'appliquent (`Access::activeContext`, `assignments`). Badge et sélecteur dans la barre supérieure.
- Tableaux de bord distincts (`App\Services\Dashboards`) : DSEPPP (10 indicateurs via `IndicatorCalculator::consolidated`, régions, actions en attente), UGP (conditions, ANO avec chrono 21 j, exonérations, rapport du mois), PTF (ANO à traiter avec réponse, conventions, recommandations), Ministère (formalités terrain, blocages, décisions).
- Référentiel partagé (migration `2026_11_28_100000`) : `monthly_reports`, `project_blockers` (service `Blockers`, alertes A20/A21, levée par la réponse ANO ou la décision d'exonération), `exemption_reviews` (dossier unique visé par les 5 administrations de `exemption_administrations`, service `Exemptions`), `recommendations.reference`.
- Droits corrigés : le PTF répond à ses ANO, la DGMP aux ANO nationaux (`MarketController::canAnswer`) ; le ministère met à jour EIES et emprises (`ProjectRules::fieldPoints`) ; « Relancer l'acteur » réservé aux profils internes.
- Centre d'alertes : catégories, action recommandée, historique, action rapide par contexte (`Alerts::CATEGORIES`, `RECOMMENDED`, `quickAction`). Fiche projet : ANO avec chrono et réponse, blocages, visas d'exonération, circuit de la dépense étape par étape. Partenaires : annuaire avec administrations transversales (`administrations`), recherche, filtre, actions en attente. Recommandations : référence, priorité, porteur obligatoire, historique. Reporting : rapport mensuel UGP (PTBA, difficultés, pièce, blocage), 3 modèles provisoires par contexte, aperçu, historique.
- Données : `DemoBaselineSeeder` (formalités terrain, dossier d'exonération EXO-2026-0007 de PRJ-01, visas, références).
- Vérifié : 100 tests verts dont `BaselineScenarioTest` (scénario UGP → PTF → DSEPPP de bout en bout), build OK, tsc 3 erreurs connues. Non vérifié à l'écran (navigateur indisponible en fin de session).
- À trancher : libellés des 6 conditions et liste des 5 administrations (paramétrés), modèles officiels des rapports, circuit de validation du rapport mensuel ; saisie de test « Eos saepe ut eligend » (dossier de dépense de 2014 sur PRJ-01) à supprimer ou non.

## 26/11/2026 — refonte sur les spécifications DSEPPP (non commité, remplace la refonte allégée du 25/11)

- Référence : `docs/specifications/01-Partie-Projets.pdf` et `02-Execution-Pilotage.pdf` ; avancement coché dans `docs/specifications/PLAN.md` (reste : exonérations, passation, indicateurs, écran Paramètres, A14).
- Perte à signaler : le 25/11, la suppression des modules hors périmètre a effacé des modifications non commitées des sessions du 19 au 25/11 (courriers des UGP, saisie du plan de passation, ouverture d'exonération, circuit de la dépense v1, présences fusionnées dans Réunions, `DemoV2Seeder`). Ces modules sont revenus dans leur version commitée (`2fc39e8`) puis ont été repris selon les spécifications. Rejeu des transcriptions abandonné (modifications faites par scripts shell non rejouables fidèlement).
- Menu (DT-22, DT-24) : Pilotage · Projets (6 modules : Portefeuille, Préparation et démarrage, Circuit de la dépense, Exonérations et contrepartie de l’État, Marchés, Échéances et clôture) · Suivi des acteurs · Outils. Aucun numéro de module. Administration réservée à l'administrateur (DT-21).
- Migrations additives `2026_11_26_100000/110000/120000` ; paramètres [P] (`App\Models\Parameter`, `ParameterSeeder`) ; moteur d'alertes réécrit (`App\Services\Alerts`, A01 à A18 sauf A14) ; circuit de la dépense 12 étapes (`App\Services\ExpenditureCircuit`) ; 6 conditions créées à la signature (`FinancingAgreement::booted`) ; circuit de suspension / prorogation validé (`StatusRequest`, `ProjectRules::decideStatusRequest`) ; fiche projet refaite (phases et manques, validation avec champs manquants, 4 cartes, actions en attente, sous-onglets du financement).
- Écrans transverses : `ProjectModuleController` + `pages/projets/modules/*`. Démo : `DemoSpecificationsSeeder` (idempotent).
- Vérifié : 67 tests verts (dont `SpecificationRulesTest`, 9 critères de recette), build OK, tsc 3 erreurs connues ; captures directeur et chef de projet.
- Base sauvegardée avant migrations : scratchpad de session (`database-before-specs.sqlite`).
- Suite (26/11) : clôture exigeant 100 % d'exécution financière et physique (`ProjectRules::closureRates`), date d'ouverture et temps restant (`closureOpensOn`), boutons des actions en attente reliés au vrai statut, commentaire vidé après publication ; DT-23 (création de projet et GED pour la DSEPPP : modification des informations, remplacement par nouvelle version, suppression logique) ; codes d'exigence retirés des écrans. 71 tests verts.

## 25/11/2026 (soir) — refonte allégée, DT-20 (non commité)

- Demande du propriétaire : plus aucune mention POC / CDC / données fictives à l'écran, fond blanc, prise en main allégée, modules de base de la DSEPPP seulement, 5 projets (un par type), carte inchangée.
- Menu : Tableau de bord, Projets, Indicateurs, Cartographie, Alertes, Administration (liste plate, sans lots, numéros, sous-menu ni carte « ticket »). Recherche globale retirée.
- Retirés (routes, contrôleurs, pages, tests ; tables conservées) : GED (sauf dépôt `POST /documents` et téléchargement `versions/{id}/fichier` depuis la fiche projet), Courriers, Marchés/ANO, Exonérations, Missions, Réunions/présences, Rapports, Informatique, circuit de la dépense, indicateurs de réussite § 2.4, seeders P2/P3/V2/Mailroom. `Alerts::processAlerts` supprimé : seules les règles décaissement, condition, suspension et clôture produisent des alertes.
- Écrans refaits : tableau de bord (4 KPI, cartes projet `components/dgf/project-card.tsx`, décaissements mensuels, échéances), Projets (cartes + export), fiche projet (5 onglets sans sous-onglets, 6 derniers mouvements par convention), Indicateurs (une vue, filtre de période, IND-06/10 masqués), Alertes (ouvertes / traitées), Administration (Comptes, Référentiels, Taux, Annonce).
- Données : `DemoScopeSeeder` garde PRJ-01 (Routes), PRJ-02 (Santé), PRJ-03 (Éducation, prorogé), PRJ-06 (Eau), PRJ-10 (Agriculture, en clôture) ; les autres sont en suppression logique. Sauvegarde de la base avant l'opération : scratchpad de session (`database-before-refonte.sqlite`).
- Accès rapide : 6 profils internes (admin, DG, directeur, sous-directeur, chef de projet, suivi-évaluation).
- Vérifié : 48 tests verts, build OK, tsc 3 erreurs connues ; captures 1440 px (directeur, admin, chef de projet), 390 px et sombre.
- Restes connus : les affectations des profils à des projets supprimés restent en base (compteur « Projet ×9 » dans Administration) ; écart entre IND-01 portefeuille et IND-01 par projet hérité du calcul existant, non revu.

## 25/11/2026 — périmètre DSEPPP (non commité)

- Module 12 (Présences) fusionné dans Réunions (DT-19) : `AttendanceController` et `pages/presences/index.tsx` supprimés, actions dans `MeetingController` (`attend`, `validateSheet`, `exportSheet`) sous droits `reunions`, composant `AttendanceSheet` dans `pages/reunions/index.tsx` (QR généré localement, validation confirmée). QR : `/reunions/emargement/{jeton}`. 72 tests verts.
- Photos de connexion : essai des photos de la DGF (dgf.gouv.ci) annulé à la demande de l'utilisateur (25/11) ; retour aux photos Wikimedia du Plateau, jour en clair, nuit en sombre.

## 24/11/2026 — décisions du maître d'ouvrage et film module par module (non commité)

- Modules 13 (RH) et 14 (Logistique) retirés : routes, contrôleurs, pages, modèles, droits, icônes, données du `DemoP3Seeder` et tests. Tables conservées en base (aucune commande destructive). DT-17.
- UGP : droits « CL » sur Courriers. Un courrier créé par une UGP entre au registre d'arrivée de la DGF (numéro, accusé, imputation DSEPPP), projet obligatoire et dans son périmètre ; un profil externe ne voit plus les courriers sans projet. Test `test_ugp_sends_its_mail_to_the_dgf_within_its_projects_only`. DT-18.
- Film `docs/demo-video/DGF_Presentation_Modules.mp4` (2 min) : un chapitre par module du document DSEPPP « Compréhension métier… » (problème puis écran réel), plus les courriers des UGP. Montage dans `source/timeline.js` (liste `chapters`).
- Film révisé (24/11 après-midi) : cartes « Le module » (ce que fait le module) au lieu de « Le problème » ; une phrase complète par plan, synthèse par phrase entière, accélération ≤ ×1,05 (aucune utilisée) ; 119,6 s. Prises humaines : `<id>-carte.wav` / `<id>-solution.wav`. Script mis à jour dans `DGF_Script_VoixOff.md` et le document partagé. `synccheck.py` est resté sur l'ancien film de 90 s (non adapté).
- Vérifié : `php artisan test` 72 verts, `npm run build` OK, `tsc` 3 erreurs connues.

## 23/11/2026 — adaptation au CDC v2.0 (non commité, branche `feature/design-system-dgf`)

- CDC v2 copié à la racine. Comparaison scriptée : 156 exigences et matrice identiques au v1 ; le v2 ajoute § 2.4, § 4.3 (droits externes), § 6 (technique), annexe C.
- Profils externes (§ 4.3) : `config/dgf.php` `external_roles` + matrice ; `Access::isExternal()`, `hasRole()`. DGMP et PTF en 2FA. ANO répondu par l'autorité (`MarketController::canAnswer`). PTF : marchés, missions de ses projets, rapports validés seulement.
- Marchés : saisie du plan de passation (`POST /marches`), exécution et blocage (`POST /marches/{id}/execution`).
- Exonérations : ouverture de dossier (`POST /exonerations`, UGP compris), saisie de la contrepartie (`POST /exonerations/contrepartie`). Pièces et délai provisoires `dgf.exemptions` (Q23).
- Circuit de la dépense (PRJ-21) : migration additive `2026_11_23_100000`, `App\Services\ExpenditureCircuit`, `ExpenditureController`, page `projets/circuit-depense`, sous-menu Projets.
- Alertes : `Alerts::processAlerts` (ANO, exonération, contrepartie, recommandation, dépense) ; synthèse par périmètre (D-01 corrigé) ; centre d'alertes refait (gravité, catégorie, statuts, lien source).
- Indicateurs : onglet « Réussite du projet » (`App\Services\SuccessIndicators`, § 2.4).
- Administration : interfaces du § 6.5 avec statut CDC.
- En-tête `PageHead` : fond « graphique de décaissement » (prévu / décaissé, courbe cumulée, jauge F CFA). L'utilisateur a refusé la ligne « République de Côte d'Ivoire… » : ne pas la remettre.
- `DemoV2Seeder` (idempotent) : 2FA DGMP / PTF, un ANO en attente pour chacun, 4 dossiers de dépense fictifs.
- Guide utilisateur : `docs/guide/` (démarrage, 14 profils, 15 modules, problèmes DGF → réponses).
- Tests : `CdcV2Test` (8) ; `P2RulesTest` adapté (le PTF voit désormais les marchés de ses projets). 73 tests au vert.
- Reste : rejouer les statuts P2/P3 « Planifié » de la matrice ; demande « lien public » en attente de décision (hébergement Render/Neon selon le standard ACS, ou tunnel temporaire).
- Vidéo de présentation 90 s : `docs/demo-video/` (`DGF_Demo_90s.mp4`, voix off Piper `fr_FR-siwis-medium` comme CI-ENERGIES via `source/voice.py`, sous-titres calés sur la voix, décalage mesuré 10 ms). Le partage LAN se fait sur http://<IP>:8000 (Wi-Fi en réseau privé).
- Décision du propriétaire (23/11) : aucune mention « fictif », « démonstration », « POC » ni préfixe `DEMO` (codes devenus `PRJ-01`, `MP-001`, `EXO-2026-0001`…) ; `DemoLabelsSeeder` étendu, seeders et tests alignés. Logo DGF toujours en couleur (`dgf.png`), sur pastille blanche en sombre / sur orange. Sauvegarde de la base avant nettoyage dans le scratchpad de session.

## 18/11/2026 — état

Fait et commité (branche `feature/design-system-dgf`, 58 tests au vert) :
- Barre latérale blanche à icônes (repli, badges, carte d'aide, survol orange/vert alterné, variante sombre lumineuse) ; plus d'icône IA ; grades du cycle de vie foncés.
- Indicateurs refaits (`IndicatorController` + `pages/indicateurs/index.tsx`, `IndicatorsTest`) : 8 filtres, vues financière/opérationnelle, jauges, prévu/réalisé, courbe cumulée, carte de chaleur, comparaisons, forage, référentiel avec historique, CSV filtré, PDF par impression.
- Courriers refaits (`App\Services\Mailroom`, migration `2026_11_18_200000`, `DemoMailroomSeeder`, `CorrespondenceTest`) : registres, tableau de bord, imputation multiple, réaffectation motivée, traitement par agent, visa, modèles, envoi, accusé imprimable, rappels `dgf:courriers`. Hypothèses Q17 à Q21.
- Palette adoucie (orange `#E98735`/`#F19A50`, vert `#27865B`, fond `#F8F7F4`, texte encre sur orange pour l'AA). **Ne pas revenir au brun foncé, ne pas tout passer en blanc** (demande explicite).
- Débordements : détecteur automatique `overflow.cjs` (scratchpad) ; aucune page du menu ne déborde à 1920/1600/1366/1024/768/390.
- Modules 10 (cartographie), 11 à 15 (rapports, présences, RH, logistique, informatique) réels : migration `2026_11_18_100000`, contrôleurs, `DemoP3Seeder`, `P3RulesTest`.
- Service partagé `App\Services\Portfolio` (chiffres par projet) utilisé par le tableau de bord et Projets.
- Projets : nouvel écran portefeuille + répertoire (cartes/tableau, 8 filtres serveur, tri, pagination, export CSV filtré), `ProjectPortfolioTest`.

**Reste de la demande « quatre modules » (à faire dans cet ordre) :**
1. Projets : fiche projet en onglets (aperçu, conventions + composition du financement, PTBA, exécution financière, conditions, risques, documents/parties prenantes/courriers liés, clôture, frise du cycle de vie). Le serveur (`ProjectController@show` et actions) existe ; seule `pages/projets/show.tsx` (244 lignes, ancien style) est à refaire.
2. ~~Indicateurs~~ (fait) : filtres (période, projet, programme, bailleur, ministère, secteur, statut, zone), vues financière/opérationnelle, courbes, cartes de chaleur, forage bailleur → convention → projet → décaissements, référentiel avec historique, exports PDF/Excel/CSV. Indicateurs 6 et 10 restent « méthode à arbitrer ».
3. ~~Courriers~~ (fait) : registres entrant/sortant/interne, accusé de réception, références multiples (COU-04), imputation multiple et réaffectation historisée, notes internes avec circuit, modèles, suivi d'envoi, tableau de bord et délais par service, notifications (imputation, échéance, retard, validation, clôture). Pas de signature qualifiée (COU-10 : prestataire agréé requis).
4. Alertes : sévérité, catégories (projet, financement, marchés/ANO, courriers, indicateurs, recommandations), détail avec historique, affectation, action corrective, statuts nouvelle/prise en compte/traitée, unicité, synthèse hebdomadaire **filtrée par périmètre** (corrige le défaut D-01) avec journal des envois.
5. Intégrations croisées et traversée finale par profil.

Points ouverts : `npm audit` signale 24 vulnérabilités héritées du starter (à traiter avant la préproduction) ; niveaux administratifs de la carte limités aux régions (pas de contours départementaux libres en local) ; mode hors connexion (PRE-03, MIS-05) non fait.

## Session 1 (suite), 13/11/2026 — demandes de l'utilisateur encore ouvertes

Faites et commitées : connexion (photo aérienne CC0 du Plateau, logo blanc transparent, couleurs CI, profils de démo en cartes, accès vérifiés pour les 14 profils, 419 et 2FA fiabilisés) ; plateforme dans les couleurs de la connexion (orange profond légèrement désaturé, à ne pas éclaircir davantage), icônes de modules (`resources/js/lib/modules.ts`), trajectoire en chevrons, portefeuille limité à 10 lignes avec « Voir plus ».

**À faire, dans cet ordre (demandé explicitement) :**
1. Pages hors tableau de bord encore plates : appliquer `PageHead` (icône de module) et panneaux arrondis à Projets (liste, fiche), Courriers, Indicateurs, Alertes, Notifications, Recherche.
2. **Administration** : refonte complète (cohérence, onglets, cartes, pas de formulaires empilés).
3. **GED** : visuel innovant (arborescence, vignettes par type, aperçu, versions, partage).
4. **Modules P2 (6–10) et P3 (11–15) vides** : les implémenter réellement à partir du CDC (§ 5.6 à 5.15). Modèles, migrations, seeders de démonstration, pages avec règles métier (ANO 21 jours, exonérations, contrepartie, missions et ordres de mission, réunions et décisions, cartographie, rapports, présences QR, RH congés, logistique stocks, tickets). Données par défaut générées et étiquetées démonstration.
5. Photo de connexion : l'utilisateur voulait la Tour F visible dans une vue globale ; aucune photo libre trouvée ne combine les deux (la vue retenue est prise depuis la Tour F). Demander une photo officielle si besoin.

## État au 13/11/2026 (fin de session 1)

Branche `feature/design-system-dgf` (depuis `dev`), dépôt local propre au projet, sans remote.

### Fait

- Reprise : inventaire, lecture intégrale du CDC (156 exigences), revue de DGPSP, CI-ENERGIES et WRAP.
- Sécurité : `/connexion-directe` fermée par défaut (`DGF_DEMO_LOGIN`) ; test `DemoLoginTest`.
- Calcul : indicateurs 1 à 5 en contre-valeur FCFA (cumul de devises corrigé) ; test multi-devises.
- `DemoPortfolioSeeder` : 16 projets fictifs supplémentaires, additif et idempotent.
- Design system « Registre » : jetons, polices locales, composants `components/dgf/registre.tsx`.
- Barre latérale par lot, en-tête (environnement, alertes, notifications), connexion.
- Tableaux de bord par profil (`DashboardController`, `pages/dashboard.tsx`) ; test `DashboardProfilesTest`.
- Commande planifiée `dgf:indicators`.
- Documentation `docs/project/*`, `CLAUDE.md`, `.claude/`.

### Fichiers principaux modifiés

`app/Http/Controllers/DashboardController.php`, `app/Services/IndicatorCalculator.php`, `app/Support/Access.php`, `app/Http/Middleware/HandleInertiaRequests.php`, `app/Http/Controllers/Auth/AuthenticatedSessionController.php`, `config/dgf.php`, `routes/console.php`, `database/seeders/DemoPortfolioSeeder.php`, `resources/css/app.css`, `resources/js/{lib/dgf.ts,components/dgf/registre.tsx,components/app-sidebar*.tsx,components/app-logo.tsx,pages/dashboard.tsx,pages/auth/login.tsx}`, `resources/views/app.blade.php`.

### Vérifications exécutées

- `php artisan test` : 39 tests, 165 assertions, tous au vert.
- `npm run build` : OK.
- `npx tsc --noEmit` : 3 erreurs **préexistantes** dans des fichiers du starter non touchés (`auth/register.tsx`, `auth/reset-password.tsx`, `welcome.tsx`).
- Captures Playwright (Chromium local) : connexion, tableau de bord DG en 1440 px et 390 px, Chef de projet, S&E.

### Défauts et dettes ouverts

| ID | Constat | Où |
|---|---|---|
| D-01 | `Alerts::digest()` notifie à chacun le total global des alertes, sans filtrer son périmètre | `app/Services/Alerts.php` |
| D-02 | `Alerts::refresh()` écrit à chaque affichage du tableau de bord | `DashboardController` (commentaire `shortcut:`) |
| D-03 | `TwoFactorController::confirm` renvoie un 422 brut au lieu d'une erreur de formulaire | `app/Http/Controllers/TwoFactorController.php` |
| D-04 | Écrans projets, documents, courriers, administration, alertes et indicateurs encore à l'ancien style, avec des props `any` | `resources/js/pages/*` |
| D-05 | 3 erreurs TypeScript préexistantes du starter | voir ci-dessus |
| D-06 | Pas de remote, pas de CI | — |
| D-07 | `public/hot` obsolète pointait vers un serveur Vite d'un autre projet : déplacé. Relancer `npm run dev` le recrée | — |
| D-08 | 58 exigences P1 « déclaré livré » non rejouées | `REQUIREMENTS_TRACEABILITY.md` |

### Prochaines tâches concrètes

1. Refondre la fiche projet (`pages/projets/show.tsx`, 244 lignes) avec `LifecycleThread`, `ExecutionBar` par convention et sections typées.
2. Refondre la liste des projets ; ajouter les filtres bailleur et région.
3. Corriger D-01 avec un test de périmètre.
4. Écrire les tests des règles de gestion § 5.4 restantes.
5. Créer le dépôt GitHub et la CI après accord de l'utilisateur.

## Commandes utiles

```bash
php artisan test
npm run build
php artisan db:seed --class=DemoPortfolioSeeder   # additif, sur une base existante
php artisan dgf:alerts && php artisan dgf:indicators
```

## 20/11/2026 — Tableau de bord et module Projets orientés alertes

- `App\Services\Attention` : points d'attention dérivés des alertes ouvertes (règles paramétrées), risques signalés, recommandations et activités PTBA échues, statut ; niveaux critique / haute / moyenne / information (proposition d'affichage, Q22) ; filtres partagés dashboard + Projets (`Attention::filter`), statut d'échéance (`deadlineStatus`, délai d'anticipation de la règle `decaissement_6_mois`).
- Tableau de bord : barre de filtres (période, ministère, bailleur, statut ; secteur, zone en avancé), 5 KPI, « À surveiller · actions prioritaires », « Mes actions en attente », exécution + tendance, répartition des risques, cycle de vie ; analyse détaillée repliée.
- Projets : bandeau 5 chiffres, « Projets nécessitant une attention », filtres (dont niveau d'attention et date limite), répertoire en tableau par défaut (cartes en option), répartition repliée. Filtres mémorisés en sessionStorage pour le retour depuis la fiche.
- Fiche projet : synthèse (physique, financier, date limite, risques, actions en attente, cycle de vie) puis 5 onglets avec sous-onglets (Financement, Exécution et suivi, Dossier, Clôture) ; affiche enfin conditions préalables et acteurs ; confirmations sur validation de fiche et de volet de clôture.
- Composants : `components/dgf/filters.tsx` (FilterBar), `components/dgf/attention.tsx`, `Disclosure` dans `registre.tsx`. Tests : `AttentionTest` (6). Non vérifié dans un navigateur (extension déconnectée).
- Docker local : `compose.yaml` avec `SESSION_COOKIE=dgf_docker_session` et `DGF_DEMO_LOGIN=true` (local uniquement).
