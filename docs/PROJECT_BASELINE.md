# DGF — Référentiel fonctionnel de base (PROJECT_BASELINE)

Version 1 — 28/11/2026. Décision du maître d'ouvrage : **ce document est la seule référence fonctionnelle et UX du POC** à partir de cette date. Les anciennes spécifications (cahier des charges v1/v2, analyses, PDF DSEPPP, inventaires d'exigences) restent dans le dépôt pour l'historique mais ne servent plus de source fonctionnelle. Le code existant est réutilisé quand il sert cette architecture ; il ne la contredit jamais.

Principe directeur : **un référentiel projet partagé, plusieurs vues autorisées, une seule source d'information.** Une mise à jour faite par un acteur autorisé est visible des autres acteurs autorisés sans ressaisie.

## 1. Socle technique

Laravel 12, Inertia 2, React 19, TypeScript, Tailwind 4, base relationnelle existante (SQLite en local). Interface en français ; dates JJ/MM/AAAA ; montants en FCFA avec, le cas échéant, la devise d'origine. Identité visuelle DGF orange et vert (jetons de `resources/css/app.css`).

## 2. Entrée : connexion par choix de contexte

- Écran de connexion centré sur un sélecteur visuel de quatre contextes : **DSEPPP / DGF**, **UGP**, **PTF / Bailleur**, **Ministère technique**, chacun avec icône et description.
- Après authentification, l'application s'ouvre dans le contexte choisi : tableau de bord, navigation, données, actions, alertes et rapports adaptés.
- Badge de contexte permanent dans la barre supérieure (ex. « UGP – <projet> », « PTF – <bailleur> », « Ministère technique – <ministère> », « DSEPPP – Vue portefeuille ») ; déconnexion en un clic vers le sélecteur.
- **Règle de sécurité** : le contexte est un *sélecteur*, jamais une source de droits. Les droits viennent du compte authentifié, de ses rôles et de ses périmètres (projet, bailleur, ministère, secteur). Un compte non habilité au contexte choisi est refusé. Un compte habilité à plusieurs contextes peut basculer de l'un à l'autre ; seules les affectations du contexte actif s'appliquent. Tout est contrôlé côté serveur (`App\Support\Access`).

Rattachement des rôles aux contextes : DSEPPP / DGF = rôles internes (DG, directeur, sous-directeur, chef de projet, suivi-évaluation, superviseur, archiviste, assistant) ; UGP = `ugp` ; PTF = `ptf` ; Ministère technique = `ministere`. Le superviseur technique (administration de la plateforme) et les rôles d'appui existants (DGMP, acteur de la dépense, prestataire) restent hors du sélecteur.

## 2 bis. Navigation (décision du 28/11/2026)

Barre latérale, sans autre entrée :

- **Pilotage** : Tableau de bord, Alertes.
- **Gestion des projets** (section repliable) : Cartographie, Projets, Passation des marchés et ANO.
- **Gestion des partenaires** (section repliable) : Partenaires, Reporting.
- **Documentation** : GED.

« Projets » ouvre le portefeuille avec, en onglets, tous les écrans de gestion : Préparation et démarrage, Circuit de la dépense, Exonérations et contrepartie, Échéances et clôture ; chaque fiche projet garde ses sections par phase. Les autres écrans (indicateurs, missions, réunions, courriers, administration) restent accessibles depuis les pages qui y renvoient, jamais comme entrées de menu. Configuration : `config/dgf.php` › `menu` et `module_tabs`.

## 3. Module 1 — Tableaux de bord par profil

Quatre tableaux de bord distincts, calculés sur le périmètre du compte :

| Profil | Contenu |
|---|---|
| DSEPPP / DGF | Les indicateurs communs (taux de décaissement et d'engagement de la période, taux de décaissement cumulé, montant décaissé, reste à décaisser, exécution physique pondérée du PTBA, mise en œuvre des recommandations des PTF, délai de mise en vigueur, durée du projet) ; tendances financières ; projets à surveiller ; échéances critiques ; actions administratives en attente ; répartition géographique. Le cadre logique n'est plus affiché (décision du 01/12/2026). |
| UGP | Son projet uniquement : exécution physique et financière, avancement du PTBA, reporting à faire, conditions préalables en attente, marchés et ANO, blocages d'exonération, échéances, demandes à compléter. Bouton **« Saisir l'avancement du mois »**. L'entrée **Passation des marchés et ANO** lui est ouverte, limitée à son projet (décision du 01/12/2026). |
| PTF | Projets financés : conventions, exécution financière, taux de décaissement, performance, ANO en attente, bloc **« ANO en attente de votre réponse »** avec accès au traitement, échéances, recommandations ouvertes. |
| Ministère technique | Projets sous sa tutelle : performance sectorielle, avancement physique, formalités terrain (emprises, EIES), décisions en attente, blocages appelant une action du ministère. |

Un indicateur dont la méthode n'est pas arrêtée s'affiche « méthode à préciser », jamais avec une valeur inventée.

## 4. Module 2 — Centre d'alertes et actions

Alertes générées à partir des données métier, filtrées par périmètre, sans doublon pour une même cause ouverte, fermées automatiquement quand la cause disparaît.

Catégories demandées :
- **Échéances de financement** : alerte 6 mois avant la date limite de décaissement.
- **Marchés et ANO** : ANO sans réponse au-delà de 21 jours (projet, référence, date de demande, responsable, durée écoulée, statut).
- **Circuit de la dépense** : dossier bloqué au-delà du délai cible d'une étape ; exemple : plus de 5 jours ouvrés au Contrôle financier (délai paramétrable par étape).
- **Contrepartie de l'État** : écart ou retard de mobilisation (projet, montant attendu, inscrit, responsable, action).
- **Blocage signalé par l'UGP** sur un ANO ou un dossier d'exonération (voir § 8).

Chaque alerte porte : catégorie, priorité, projet, événement d'origine, responsable, échéance, statut, action recommandée, historique des actions.

Action rapide selon le profil : DSEPPP « Relancer l'acteur » ; UGP « Traiter / mettre à jour » ; PTF « Traiter l'ANO » ; Ministère « Mettre à jour le suivi terrain ». L'action réellement offerte dépend des droits du compte.

## 5. Module 3 — Projets (sous-onglets Projets | Cartographie)

**Fiche projet unique** partagée par tous les acteurs autorisés (mêmes enregistrements, actions et informations sensibles selon les droits), en cinq sections :

- **A. Maturité** : identification, objectifs, institutions responsables, structure d'exécution, études préliminaires (APS, APD, EIES, validité), emprises et indemnisations ; points en retard mis en évidence.
- **B. Mise en vigueur** : check-list visuelle des six conditions préalables au premier décaissement (description, responsable, échéance, statut, pièce, réalisation) et progression ; chaque acteur autorisé met à jour ses conditions. La liste est paramétrable (`config/dgf.php` › `conditions`) ; les libellés fournis sont des exemples à confirmer.
- **C. Finances et exonérations** : conventions, sources, engagements, décaissements, reste à décaisser, contrepartie de l'État, devises, exécution financière ; circuit de la dépense visualisé (administration, statut, entrée, sortie, temps passé, délai cible, pièces). **Dossier d'exonération unique** partagé par cinq administrations (liste paramétrable, `config/dgf.php` › `exemption_administrations`), chacune enregistrant son visa sur le même dossier, avec historique complet. L'UGP y dépose une **demande de décaissement** qui ouvre une DRF (lettre de demande, plan de décaissement, formulaires du bailleur). La DGF valide d'abord la DRF, puis débloque les fonds et les envoie à l'UGP. La demande seule n'est pas un décaissement. Décision du 01/12/2026.
- **D. Marchés et ANO** : plan de passation, procédures, étapes, demandes d'ANO (date, PTF ou acteur responsable, échéance, durée, décision, pièces), chronomètre visible de 21 jours, demandes en retard signalées.
- **E. Clôture et documents** : plan de clôture, date, check-lists opérationnelle, financière et administrative, rapport d'achèvement ; suivi de clôture ouvert automatiquement 12 mois avant la date de clôture ; espace documentaire centralisé du projet.

En plus de ces cinq sections, la fiche garde un onglet « Exécution et PTBA » (activités, risques), alimenté par le reporting de l'UGP.

**Cartographie** : carte interactive de la Côte d'Ivoire limitée au périmètre ; filtres bailleur, secteur, statut, région ; un clic sur un projet ouvre sa fiche ; légende. Les positions sont celles des régions d'intervention (coordonnées indicatives, pas un relevé officiel d'infrastructures).

## 5 bis. Cycle de vie d'un projet (note du maître d'ouvrage du 30/11/2026)

Sept étapes, affichées en frise sur la fiche projet avec l'objectif, les activités et les acteurs de l'étape en cours (`config/dgf.php` › `phases`) :

| Étape | Objectif | Principales activités | Statut(s) |
|---|---|---|---|
| 1. Maturation (identification) | Identifier le besoin et définir l'idée du projet | Études préliminaires, identification des problèmes, analyse des besoins, inscription au portefeuille | En maturation |
| 2. Préparation (formulation) | Concevoir le projet | Études de faisabilité, techniques, économiques, financières, environnementales et sociales ; document de projet | En préparation |
| 3. Évaluation et négociation | Vérifier la viabilité et mobiliser le financement | Missions d'évaluation du bailleur, échanges techniques, négociation des conditions | En évaluation et négociation |
| 4. Approbation et signature | Rendre le financement effectif | Approbation par les instances nationales et le bailleur, signature de l'accord, ratification si nécessaire | En approbation |
| 5. Mise en vigueur (effectivité) | Réunir les conditions pour démarrer | Création de l'UGP, ouverture des comptes, recrutement du personnel clé, conditions préalables au premier décaissement | Signé, En vigueur |
| 6. Exécution et suivi | Réaliser les activités prévues | Passation des marchés, ANO, contrats, décaissements, travaux, suivi-évaluation, audits, missions de supervision | En exécution, Suspendu, Prorogé |
| 7. Clôture et évaluation finale | Achever le projet et mesurer les résultats | Réception définitive, clôture financière, rapport d'achèvement, évaluation des impacts, archivage | En clôture, Clôturé |

Acteurs : **ministère sectoriel** (identifie le besoin, porte le projet) ; **DSEPPP** (accompagne la maturation, suit le portefeuille, coordonne) ; **bailleur** (évalue, finance, délivre les ANO, supervise) ; **UGP** (exécute au quotidien et dépose une DRF auprès de la DGF) ; **DGF** (valide la DRF, puis débloque les fonds et les envoie à l'UGP). Décision du 01/12/2026. Les étapes se franchissent dans l'ordre ; le passage à « Signé » exige les sept points du dossier de maturité validés. Hypothèses : question 33 de `docs/analyse/07-questions-a-arbitrer.md`.

**Suivi des étapes et relances (demande du 30/11/2026).** Chaque activité des sept étapes est suivie avec l'acteur en charge (ministère sectoriel, bailleur, UGP, instances nationales, DSEPPP, DGF), un responsable, une échéance et un statut : onglet « Suivi des étapes » de la fiche projet et vue portefeuille « Projets › Suivi des étapes » (projets × étapes, puis activités par urgence). Une activité non réalisée dont l'échéance approche (préavis [P], 15 jours) ou est dépassée ouvre l'alerte A22 ; « Relancer » notifie l'acteur, compte les relances et les trace. Hypothèses : question 34.

## 6. Module 4 — Partenaires (sous-onglets Acteurs | Recommandations)

- **Acteurs** : annuaire des PTF, UGP, ministères techniques et administrations transversales (DGMP, PGDP, DGI, DGD, autres), avec catégorie, contacts, projets rattachés, responsabilités, actions en attente ; recherche et filtre ; liens vers les projets.
- **Recommandations** : registre unique (audits, missions de supervision PTF, revues, missions institutionnelles) ; référence unique, source, projet, description, porteur nommé, échéance, priorité, statut, preuve de mise en œuvre, historique. Toute recommandation ouverte a un porteur identifié ; retards signalés.

## 7. Module 5 — Reporting et exports

- **UGP** : formulaire mensuel unique : PTBA (réalisé, avancement physique), difficultés, signalement d'un blocage sur un dossier d'exonération ou sur un ANO en attente, pièces jointes. L'UGP choisit un destinataire principal et des copies parmi les comptes déjà liés au projet (DGF, ministère, tutelle, bailleur). L'envoi enregistre ces destinataires, met à jour la fiche projet partagée et déclenche alerte et notifications. Pas de ressaisie.
- **Déclarations** : brouillon puis soumission, avec pièce à la soumission. Une déclaration soumise n'est pas validée d'office : la DSEPPP la vérifie, peut demander un complément et l'auteur peut la renvoyer.
- **Évaluation des cadres** (dans Reporting) : critères et barème configurables (`config/dgf.php`). Les appréciations sont saisies. Une évaluation finalisée est conservée. Les recommandations qu'elle crée entrent dans le registre existant. L'UGP consulte et répond ; elle ne finalise pas sa propre évaluation.
- **Timeline** (onglet de Gestion des projets) : diagramme de Gantt du périmètre, à partir des dates du projet, des étapes et des activités du PTBA.
- **Indicateurs 2025 et 2026** : les deux années se consultent. Les chiffres ajoutés pour les illustrer sont des données simulées (`is_demo`), pas des chiffres officiels.
- **DSEPPP, PTF, ministères** : rapports en un clic selon trois modèles : **Canevas DSEPPP**, **Format bailleur**, **Synthèse ministère** ; aperçu avant téléchargement ; PDF (impression du navigateur) et Excel (CSV) ; historique des rapports générés ; données réelles de l'application, limitées au périmètre. Tant qu'un modèle officiel n'est pas fourni, le rapport est présenté comme un **modèle provisoire**.

## 8. Intégration entre modules

Toutes les vues lisent les mêmes enregistrements. Chaîne attendue :
rapport mensuel UGP → fiche projet à jour ; blocage ANO signalé → alerte pour le PTF responsable → réponse du PTF → statut de l'ANO et blocage levés → alerte fermée → tableau de bord DSEPPP, carte et rapports à jour. Mises à jour de recommandations → fiche projet et indicateurs. Chaque action sensible est tracée (`Audit::write`).

## 9. Scénario de démonstration (obligatoire)

1. **UGP** : sélection du contexte, connexion, badge, tableau de bord de son projet ; Reporting → projet → avancement du mois (PTBA, exécution physique) → signalement d'un ANO en attente ou d'un blocage d'exonération → envoi. Alerte et notification créées.
2. **PTF** : déconnexion, sélection PTF, connexion ; badge, projets financés, nouvelle alerte, ANO en attente ; Centre d'alertes → alerte → fiche projet → ANO → décision → confirmation. Statut de l'ANO et alerte mis à jour, sans intervention d'un administrateur.
3. **DSEPPP** : déconnexion, sélection DSEPPP, connexion ; tableau de bord consolidé ; blocage levé ; fiche projet à jour ; cartographie à jour ; Reporting → rapport consolidé en un clic reflétant les saisies UGP et PTF.

Critères d'acceptation : les 17 étapes du § 16 de la demande du 28/11/2026, sans modification manuelle de la base ni raccourci administrateur. Test automatisé : `tests/Feature/Dgf/BaselineScenarioTest.php`.

## 10. Sécurité

Authentification, contrôle des rôles et des périmètres côté serveur (`Access`, middleware `module:`), filtrage par projet et par institution, droits par action, bascule de contexte contrôlée, historique de validation, journal d'audit, contrôle d'accès aux documents. Comptes de démonstration distincts pour UGP, PTF, DSEPPP et Ministère technique, données synthétiques cohérentes (`is_demo`).

## 11. Réutilisation et écarts (inventaire du 28/11/2026)

| Élément | Existant réutilisé | Écart traité |
|---|---|---|
| Connexion | Sélecteur de 4 contextes, entrée directe locale | Contexte contrôlé côté serveur, refus si non habilité, bascule entre contextes, connexion par identifiants dans le contexte |
| Tableaux de bord | KPI, graphiques, cartes projets | Contenu propre à chacun des 4 profils, dix indicateurs pour la DSEPPP |
| Alertes | Règles A01 à A19, relance, prise en compte, fermeture automatique | Catégories du § 4, actions par profil, historique affiché, alerte de blocage UGP |
| ANO | Demandes, délai 21 jours, alerte | Le PTF répond à ses ANO (droit absent jusqu'ici), chronomètre et traitement dans la fiche |
| Exonérations | Dossiers avec pièces et délai | Dossier unique visé par cinq administrations, historique |
| Conditions préalables | Six conditions par convention | Liste paramétrable |
| Recommandations | Registre, porteur, échéance, statut, preuve | Référence unique, priorité, historique |
| Acteurs | Annuaire par périmètre | Administrations transversales, recherche, filtre, actions en attente |
| Reporting | Saisie PTBA, blocage marché, 3 formats PDF/CSV | Rapport mensuel enregistré (difficultés, pièce, blocage ANO/exonération), aperçu, historique |

## 12. Points ouverts

- Libellés définitifs des six conditions préalables et liste des cinq administrations de l'exonération (valeurs paramétrées à confirmer).
- Modèles officiels des trois rapports (canevas DSEPPP, format BAD, synthèse ministère).
- Méthodes de l'exécution physique pondérée et de la durée du projet.
- Circuit de validation éventuel du rapport mensuel UGP (aujourd'hui appliqué dès l'envoi, tracé).
