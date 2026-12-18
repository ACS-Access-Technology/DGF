# Matrice de traçabilité des exigences

Source : *Cahier des charges fonctionnel et technique — DGF / DSEPPP*, **v2.0 du 16/11/2026**, § V. Les 156 exigences du v2 sont identiques mot pour mot à celles du v1.0 (comparaison scriptée du 23/11/2026) ; seule la numérotation des profils change (§ 4.2, § 4.3, matrice § 4.4).
Le texte de chaque exigence est repris du CDC sans reformulation : **156 exigences fonctionnelles numérotées**.
La matrice est régénérée par script à partir du texte extrait du CDC ; seuls les statuts et tests sont saisis.

Mise à jour : 25/11/2026 (refonte allégée, DT-20 : seuls les modules 1, 4, 5 et 10 et les alertes restent offerts ; les statuts des modules retirés ne décrivent plus la plateforme). Précédente : 23/11/2026 (adaptation au CDC v2). Attention : plusieurs exigences des lots P2 et P3 encore marquées « Planifié » ont été livrées après la création de la matrice (voir `docs/project/CLAUDE_PROGRESS.md`) ; leur statut reste à rejouer ligne à ligne. Première version : 13/11/2026. Remplace `docs/analyse/01-matrice-tracabilite.md` comme référence vivante.

## Lecture

- **Prio.** : `O` / `S` tels qu'écrits dans le CDC (légende non fournie ; hypothèse Obligatoire / Souhaitable, question Q4), puis le lot.
- **Livré (testé)** : comportement couvert par un test automatisé nommé, qui passe.
- **Déclaré livré — à vérifier** : livré lors de la session précédente (Cursor), pas encore rejoué ni couvert par un test. Ne pas le présenter comme recetté.
- **Partiel / Démonstration / Non livré / Planifié** : le motif figure dans la cellule.
- Profil responsable déduit des § 4.3 à 4.14 (C = création, V = validation).
- Contradictions et ambiguïtés : `docs/analyse/07-questions-a-arbitrer.md` (Q1 à Q27 et annexe C du v2) et `ARCHITECTURE_DECISIONS.md`.

## Synthèse

| Statut | Nombre |
|---|---|
| Planifié | 51 |
| Déclaré livré | 42 |
| Livré | 40 |
| Partiel (dont PRJ-05, affichage seul) | 13 |
| Non livré | 9 |
| Démonstration | 1 |

### Module 1 — Administration, sécurité et paramétrage (P1, §5.1)

Profil responsable : Administrateur général. Dépendances : —.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| ADM-01 | Créer, modifier, suspendre et désactiver des comptes ; import en masse des comptes depuis un fichier ou l'annuaire LDAP / AD. | O · P1 | Partiel — import CSV livré, LDAP/AD non connecté | Scénario de recette à écrire |
| ADM-02 | Affecter un ou plusieurs rôles à un utilisateur, chacun sur un périmètre (direction, sous-direction, projet, bailleur, ministère). | O · P1 | Livré (testé) | `BusinessRulesTest::test_external_profiles_only_see_their_scope`<br>`DashboardProfilesTest (4 tests)` |
| ADM-03 | Gérer les demandes d'accès avec circuit de validation hiérarchique. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-04 | Configurer la politique de mots de passe et rendre le double facteur (2FA) obligatoire par rôle. | O · P1 | Livré (testé) — 2FA obligatoire pour administration et validation, DGMP et PTF compris (CDC v2 § 4.1) | `CdcV2Test` — profils de validation |
| ADM-05 | Permettre la délégation temporaire de droits (intérim) avec date de début et de fin. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-06 | Produire l'état des habilitations pour la revue semestrielle. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-07 | Administrer les référentiels : bailleurs, types de financement, ministères, UGP, secteurs, zones administratives, devises et taux de change, types de documents, types de courriers. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-08 | Historiser les référentiels (dates de validité) pour préserver la cohérence des données passées. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-09 | Importer et exporter les référentiels au format Excel / CSV. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-10 | Paramétrer les circuits de validation (étapes, acteurs, délais cibles, actions possibles : valider, rejeter avec motif, retourner pour complément). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-11 | Paramétrer les règles d'alerte (seuils, délais d'anticipation, destinataires, canal). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-12 | Paramétrer les modèles de notifications (courriel et plateforme). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-13 | Consulter et exporter le journal d'audit (connexions, échecs d'authentification, créations, modifications, suppressions, validations, exports). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| ADM-14 | Consulter l'état des sauvegardes, des tâches planifiées et des interfaces (dernier échange, erreurs). | O · P1 | Partiel — tâches locales ; 8 interfaces du § 6.5 listées, aucune connectée | Écran Administration |
| ADM-15 | Afficher un message d'information ou de maintenance à l'ensemble des utilisateurs. | S · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |

### Module 2 — GED (P1, §5.2) — retiré le 25/11/2026 (DT-20)

Profil responsable : Archiviste ; dépôt : chef de projet, S&E, assistant ; V : Dir., S-Dir.. Dépendances : ADM-07.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| GED-01 | Mettre en place un plan de classement par direction, projet, programme ou thématique, avec catégories et sous-catégories. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-02 | Créer automatiquement l'arborescence documentaire type à la création d'un projet. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-03 | Appliquer les règles de nommage : dossiers « Type_Sigle projet_Année début–Année fin » ; fichiers « Type_Sigle projet_AAAA-MM-JJ-Version » ; valeur 0000 lorsque les dates ne sont pas connues. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-04 | Gérer les versions : V1, V2… pour les versions de travail, VF pour la version finale ; conservation de toutes les versions. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-05 | Associer des métadonnées à chaque document (type, projet, auteur, date, confidentialité, mots-clés, durée de conservation). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-06 | Déposer des documents aux formats PDF, DOCX, XLSX, PPTX, TXT, MD, PNG, JPG / JPEG ; taille unitaire maximale paramétrable (100 Mo par défaut). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-07 | Déposer plusieurs fichiers en une seule opération (glisser-déposer). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-08 | Prévisualiser les documents dans le navigateur sans téléchargement. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-09 | Analyser chaque fichier déposé par un antivirus avant mise à disposition. | O · P1 | Démonstration — contrôle simulé étiqueté, pas de ClamAV | Scénario de recette à écrire |
| GED-10 | Verrouiller un document en cours de modification (extraction / réintégration). | S · P1 | Non livré (S) | Scénario de recette à écrire |
| GED-11 | Partager un document par lien interne sécurisé, avec durée de validité. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-12 | Recherche multicritère : mots-clés, auteur, date, type, projet, direction, bailleur. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-13 | Recherche plein texte dans le contenu des documents, y compris des documents numérisés après reconnaissance optique de caractères (OCR). | O · P1 | Non livré — OCR (Tesseract) absent | Scénario de recette à écrire |
| GED-14 | Gérer les durées de conservation par type de document et le passage en archive intermédiaire puis définitive. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-15 | Interdire la suppression définitive d'un document validé ; la suppression logique est tracée et réversible par l'archiviste. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| GED-16 | Calculer et conserver l'empreinte numérique (hash) des documents finaux pour en garantir l'intégrité. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |

### Module 3 — Courriers et e-parapheur (P1, §5.3) — retiré le 25/11/2026 (DT-20)

Profil responsable : Assistant (enregistrement) ; V : DG, Dir., S-Dir.. Dépendances : ADM-10 (circuits), GED.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| COU-01 | Enregistrer les courriers entrants avec attribution automatique d'un numéro unique chronologique et génération d'un accusé de réception. | O · P1 | Livré | tests/Feature/Dgf/CorrespondenceTest.php — numéro unique chronologique, accusé imprimable |
| COU-02 | Numériser les courriers physiques (import depuis scanner ou fichier) avec OCR. | O · P1 | Non livré — OCR absent | Scénario de recette à écrire |
| COU-03 | Catégoriser le courrier (type, expéditeur, objet, projet concerné) et qualifier son niveau de priorité et de confidentialité. | O · P1 | Livré | tests/Feature/Dgf/CorrespondenceTest.php — type, priorité, confidentialité (masquage testé) |
| COU-04 | Gérer les références associées : référence de l'émetteur, référence du cabinet du Ministère, référence DGF, référence DSEPPP, référence de la direction concernée. | O · P1 | Livré | tests/Feature/Dgf/CorrespondenceTest.php — 5 références, clés contrôlées |
| COU-05 | Imputer un courrier à une ou plusieurs directions, sous-directions, services ou agents, avec instructions et délai de traitement. | O · P1 | Livré | tests/Feature/Dgf/CorrespondenceTest.php — imputation multiple, instruction, délai |
| COU-06 | Réaffecter un courrier en cas d'erreur, avec conservation de l'historique. | O · P1 | Livré | tests/Feature/Dgf/CorrespondenceTest.php — motif obligatoire, ligne conservée et chaînée |
| COU-07 | Lier un courrier à un projet, à un autre courrier (réponse, relance) et à un dossier. | O · P1 | Livré partiel — lien projet et courrier ; « dossier » en texte libre | Démo : COU-S lié à COU-E (DemoMailroomSeeder) |
| COU-08 | Faire circuler électroniquement les notes internes et suivre leurs validations. | O · P1 | Livré — notes internes dans le circuit de visa (hypothèse Q19) | tests/Feature/Dgf/CorrespondenceTest.php (circuit commun) |
| COU-09 | Préparer un courrier sortant à partir de modèles, le soumettre à un circuit de visa et de signature paramétrable. | O · P1 | Livré — modèles de démonstration, circuit paramétrable | tests/Feature/Dgf/CorrespondenceTest.php — visa avant envoi |
| COU-10 | Signer électroniquement les courriers par les signataires habilités (certificat délivré par un prestataire agréé). | S · P1 | Non livré (S) — certificat agréé requis | Scénario de recette à écrire |
| COU-11 | Enregistrer les courriers sortants avec numérotation unique et suivi de l'envoi. | O · P1 | Livré | tests/Feature/Dgf/CorrespondenceTest.php — numéro COU-S, mode et référence d’envoi |
| COU-12 | Tableau de bord des courriers : en attente, en cours, en retard, traités ; par direction, service, UGP. | O · P1 | Livré — par structure saisie à l’imputation (Q20) | tests/Feature/Dgf/CorrespondenceTest.php — compteur de retard |
| COU-13 | Notifications d'imputation, rappels d'échéance, alertes de retard, notifications de validation et de clôture. | O · P1 | Livré — notifications in-app ; rappel J-2 paramétrable (Q17) | tests/Feature/Dgf/CorrespondenceTest.php — rappel une fois par jour |
| COU-14 | Statistiques de délais de traitement par structure et par type de courrier. | O · P1 | Livré — délais par structure et par type | Tableau de bord /courriers |

### Module 4 — Projets et programmes (P1, §5.4)

Profil responsable : Chef de projet / UGP ; V : Dir., S-Dir.. Dépendances : ADM-07, ADM-08 (taux), GED-02.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| PRJ-01 | Créer une fiche projet unique : code, intitulé, description, objectifs, programme de rattachement, ministère de tutelle, UGP / agence d'exécution, secteur, zones d'intervention, coût total, dates clés, responsable DSEPPP, statut. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-02 | Gérer le cycle de vie par statuts : en maturation, signé, en vigueur, en exécution, suspendu, prorogé, en clôture, clôturé. | O · P1 | Livré (testé) | `BusinessRulesTest::test_closure_requires_three_components_and_a_completion_report` |
| PRJ-03 | Classer les projets (secteur, type de financement, bailleur, sous-direction, priorité nationale) et gérer les programmes regroupant plusieurs projets. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-04 | Afficher la vue portefeuille globale, filtrable, avec indicateurs clés et alertes par projet. | O · P1 | Livré (testé) — niveau d’attention par projet, filtres serveur combinables (attention, échéance) | `DashboardProfilesTest (4 tests)`, `AttentionTest (6 tests)`, `ProjectPortfolioTest` |
| PRJ-05 | Gérer la cartographie des parties prenantes du projet (acteurs, rôles, contacts). | O · P1 | Affichage livré (onglet Dossier › Acteurs) ; saisie à vérifier | Scénario de recette à écrire |
| PRJ-06 | Rattacher un projet à plusieurs conventions de financement (prêt, don, co-financement) et à la contrepartie de l'État. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-07 | Pour chaque convention : bailleur, numéro, devise, montant, date de signature, date de mise en vigueur, date limite de décaissement, date de clôture, conditions financières. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-08 | Gérer les avenants, réallocations et prorogations avec historique. | O · P1 | Livré (testé) | `BusinessRulesTest::test_an_amendment_raises_the_disbursement_ceiling` |
| PRJ-09 | Convertir automatiquement les montants en FCFA selon le taux de change de référence à la date de l'opération, en conservant le montant en devise d'origine. | O · P1 | Livré (testé) | `BusinessRulesTest::test_indicators_compare_multi_currency_agreements_in_fcfa` |
| PRJ-10 | Suivre les études (APS, APD, DAO, EIES) : statut, date de réalisation, date de validation, ancienneté ; alerte lorsqu'une étude dépasse l'ancienneté paramétrée. | S · P1 | Non livré (S) | Scénario de recette à écrire |
| PRJ-11 | Suivre la libération des emprises et les indemnisations (montants, avancement, blocages). | S · P1 | Non livré (S) | Scénario de recette à écrire |
| PRJ-12 | Générer un chronogramme des formalités dès la signature (ratification, avis juridique, décret, autres conditions). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-13 | Suivre les conditions préalables au premier décaissement : intitulé, responsable, échéance, statut, pièce justificative. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-14 | Calculer automatiquement le délai de mise en vigueur (date de mise en vigueur – date de signature) ; alerter sur les échéances non tenues. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-15 | Décomposer le projet en composantes, activités et sous-activités ; affecter des responsables et des échéances. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-16 | Saisir ou importer le PTBA (modèle Excel normalisé) ; gérer ses révisions et versions ; programmation annuelle et trimestrielle. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-17 | Mettre à jour les taux d'exécution physique des activités, les livrables et les jalons ; calculer le taux d'exécution physique pondéré du PTBA. | O · P1 | Partiel — taux saisis ; agrégat pondéré non calculé (pondération non fixée) | Scénario de recette à écrire |
| PRJ-18 | Suivre le cadre logique : indicateurs de résultat, valeurs de référence, cibles et réalisations. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-19 | Visualiser l'avancement (diagramme de Gantt, courbes prévu / réalisé). | S · P1 | Non livré (S) | Scénario de recette à écrire |
| PRJ-20 | Suivre les engagements, les décaissements par source de financement et par méthode (paiement direct, avance / fonds de roulement, remboursement), et le montant restant à décaisser. | O · P1 | Livré (testé) | `BusinessRulesTest::test_disbursement_cannot_exceed_the_agreement_without_an_amendment`<br>`BusinessRulesTest::test_an_amendment_raises_the_disbursement_ceiling` |
| PRJ-21 | Suivre le circuit de la dépense par étape (12 étapes de référence, paramétrables) avec délai cible, horodatage de chaque étape et alerte de dépassement. | O · P1 | Livré (testé) — dossiers datés par étape, dépassement signalé et alerté ; étapes provisoires (annexe C point 6) | `CdcV2Test` — circuit de la dépense |
| PRJ-22 | Rapprocher le prévisionnel du PTBA et le réalisé ; calculer les écarts budgétaires. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-23 | Importer les données de décaissement depuis les systèmes sources ou les relevés des PTF (fichier ou API). | O · P1 | Partiel — import fichier ; API PTF non connectée | Scénario de recette à écrire |
| PRJ-24 | Suivre les dates limites de décaissement et le solde non décaissé ; projeter le rythme de décaissement nécessaire. | O · P1 | Livré (testé) | `DashboardProfilesTest (4 tests)` |
| PRJ-25 | Alerter au moins six mois avant la date limite de décaissement pour préparer la demande de prorogation et son plan d'action. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-26 | Tenir un registre des risques et points de blocage par projet (nature, criticité, responsable, action corrective, échéance). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-27 | Signaler un projet « à risque de suspension » selon des règles paramétrables (taux de décaissement, délais, recommandations non mises en œuvre). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-28 | Générer une procédure type de clôture planifiée douze mois avant l'échéance (clôtures opérationnelle, financière et administrative) avec liste de contrôle. | O · P1 | Livré (testé) | `BusinessRulesTest::test_closure_requires_three_components_and_a_completion_report` |
| PRJ-29 | Archiver le rapport d'achèvement et les leçons apprises (capitalisation). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-30 | Permettre aux UGP habilitées de saisir leurs données et de déposer leurs rapports périodiques selon des modèles normalisés ; circuit de validation par la DSEPPP. | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| PRJ-31 | Générer les fiches de synthèse et rapports d'avancement par projet (Word, Excel, PDF). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |

### Module 5 — Indicateurs et tableaux de bord (P1, §5.5)

Profil responsable : Chargé de suivi-évaluation ; lecture : tous. Dépendances : PRJ (données), ADM-11.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| TDB-01 | Administrer le référentiel : code, libellé, dimension, définition, formule, unité, périodicité, source, sens d'amélioration, seuils d'alerte. | O · P1 | Partiel — référentiel administrable ; indicateurs 6 et 10 « méthode à arbitrer » | Scénario de recette à écrire |
| TDB-02 | Calculer automatiquement les dix indicateurs du référentiel commun (tableau ci-après) par projet, convention, bailleur, sous-direction, ministère, secteur et pour le portefeuille. | O · P1 | Partiel (testé) — 8/10 calculés ; 6 et 10 non calculables | `BusinessRulesTest::test_indicator_formulas_match_the_specification`<br>`BusinessRulesTest::test_indicators_compare_multi_currency_agreements_in_fcfa` |
| TDB-03 | Historiser les valeurs calculées par période pour permettre les comparaisons et tendances. | O · P1 | Livré — commande planifiée dgf:indicators (non testée) | Scénario de recette à écrire |
| TDB-04 | Permettre l'ajout d'indicateurs complémentaires sans développement (formules sur les données disponibles). | S · P1 | Non livré (S) | Scénario de recette à écrire |
| TDB-05 | Tableaux de bord par profil : Direction générale, Direction, sous-direction, projet, suivi-évaluation . | O · P1 | Livré (testé) — priorité aux alertes (À surveiller), filtres serveur ; classement des priorités à valider (Q22) | `DashboardProfilesTest (4 tests)`, `AttentionTest (6 tests)` |
| TDB-06 | Visualisations : indicateurs synthétiques (KPI), histogrammes, courbes d'évolution, diagrammes circulaires, jauges, tableaux croisés, carte. | O · P1 | Partiel — KPI, histogrammes, barres ; pas de jauge, camembert ni carte | Scénario de recette à écrire |
| TDB-07 | Filtres dynamiques (période, bailleur, secteur, ministère, statut, zone) et navigation du global au détail (forage jusqu'à la fiche projet). | O · P1 | Déclaré livré — à vérifier | Scénario de recette à écrire |
| TDB-08 | Export des tableaux de bord en PDF et des données sous-jacentes en Excel / CSV. | O · P1 | Partiel — PDF par impression, CSV des listes ; pas d’export Excel | Scénario de recette à écrire |
| TDB-09 | Personnalisation de la page d'accueil par l'utilisateur (choix et disposition des widgets). | S · P1 | Non livré (S) | Scénario de recette à écrire |
| TDB-10 | Générer automatiquement les alertes : retards, échéances critiques, dépassements de délais de circuit, seuils d'indicateurs franchis, risques de suspension. | O · P1 | Livré (testé) — alertes projets et processus critiques (ANO, exonération, contrepartie, recommandation, dépense) | `CdcV2Test` — alertes |
| TDB-11 | Centraliser les alertes dans un écran dédié avec statut (nouvelle, prise en compte, traitée) et responsable. | O · P1 | Livré — centre d’alertes : gravité, catégorie, statuts, responsable, lien vers l’écran source | Écran Alertes |
| TDB-12 | Envoyer une synthèse périodique (hebdomadaire) des alertes aux responsables. | O · P1 | Livré (testé) — synthèse filtrée par périmètre (D-01 corrigé) | `CdcV2Test` — synthèse par périmètre |

### Module 6 — Marchés et ANO (P2, §5.6) — retiré le 25/11/2026 (DT-20)

Profil responsable : Chef de projet ; V : S-Dir. ; DGMP, PTF. Dépendances : PRJ, ADM-10.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| PPM-01 | Saisir ou importer le plan de passation des marchés (PPM) de chaque projet et ses révisions. | O · P2 | Livré (testé) — saisie du plan de passation avec dates prévues ; import de fichier non livré | `CdcV2Test` — plan de passation |
| PPM-02 | Paramétrer les procédures (nationale, PTF par bailleur) avec leurs étapes et délais cibles. | O · P2 | Planifié | — |
| PPM-03 | Suivre chaque marché étape par étape (DAO, publication, ouverture, évaluation, attribution, approbation, notification) avec dates prévues et réelles. | O · P2 | Livré (testé) — avancement daté étape par étape, en cycle graphique par marché ; autorité d’approbation calculée selon le montant (02 § 3.3) ; étapes officielles PTF / nationale à paramétrer (PPM-02) | `P2RulesTest::test_the_approval_authority_follows_the_market_amount` |
| PPM-04 | Suivre les demandes d'ANO (DGMP et PTF) : date de demande, date de réponse, décision, délai ; alerte au-delà du délai cible (21 jours par défaut). | O · P2 | Livré (testé) — ANO chronométrés (21 j), réponse par la DGMP ou le PTF, alerte de retard | `CdcV2Test` — réponse par l’autorité ; `P2RulesTest` — retard |
| PPM-05 | Calculer les délais par étape, par procédure et par acteur ; mettre en évidence les goulots d'étranglement. | O · P2 | Livré — écart moyen par étape et délai moyen par autorité | Écran Marchés |
| PPM-06 | Suivre l'exécution des marchés : titulaire, montant, délai contractuel, avenants, avancement physique, décomptes, réceptions. | O · P2 | Livré (testé) — titulaire, montant, avancement physique | `CdcV2Test` — exécution |
| PPM-07 | Enregistrer les points de blocage (défaillance d'entreprise, litiges) et les mesures correctives. | O · P2 | Livré (testé) — blocage et mesure corrective | `CdcV2Test` — exécution |
| PPM-08 | Échanger les données avec SIGOMAP sous réserve d'autorisation (cf. § 6.5). | S · P2 | Planifié | — |

### Module 7 — Exonérations et contrepartie (P2, §5.7) — retiré le 25/11/2026 (DT-20)

Profil responsable : Chef de projet, UGP ; V : S-Dir.. Dépendances : PRJ-16 (PTBA), PPM, ADM-10.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| EXO-01 | Enregistrer les dossiers d'exonération (fiscale, douanière) par projet et par marché : nature, montant, pièces requises, administration concernée (MEFB, DGI, DGD). | O · P2 | Livré (testé) — ouverture par l’équipe projet ou l’UGP | `CdcV2Test` — dossier initié par l’UGP |
| EXO-02 | Suivre les étapes du circuit d'approbation avec délai maximal de traitement et alerte de dépassement. | O · P2 | Livré (testé) — instruction chronométrée, alerte de dépassement ; délai provisoire (Q23) | `CdcV2Test` — alertes |
| EXO-03 | Contrôler la complétude des pièces requises avant transmission (liste de contrôle par type de dossier). | O · P2 | Livré (testé) — transmission bloquée si pièce manquante ; liste provisoire (Q23) | `P2RulesTest::test_an_incomplete_exemption_file_cannot_be_transmitted` |
| EXO-04 | Produire les statistiques de délais par administration et par type de dossier. | O · P2 | Livré — délais moyens par administration | Écran Exonérations |
| EXO-05 | Saisir les besoins de contrepartie mensuels et annuels issus du PTBA. | O · P2 | Livré (testé) — saisie mensuelle du besoin PTBA | `CdcV2Test` — contrepartie |
| EXO-06 | Suivre les inscriptions budgétaires, les mobilisations effectives et les arriérés. | O · P2 | Livré (testé) — inscriptions et mobilisations ; arriérés non distingués | `CdcV2Test` — contrepartie |
| EXO-07 | Rapprocher les besoins du PTBA et les dotations budgétaires ; alerter en cas d'écart. | O · P2 | Livré (testé) — écart besoin / inscription signalé et alerté (Q25) | `CdcV2Test` — alertes |
| EXO-08 | Importer les données budgétaires depuis SIGOBE sous réserve d'autorisation. | S · P2 | Planifié | — |

### Module 8 — Missions et recommandations (P2, §5.8) — retiré le 25/11/2026 (DT-20)

Profil responsable : Chef de projet, S&E, assistant ; V : DG, Dir., S-Dir.. Dépendances : PRJ, GED, TDB (indicateur 7).

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| MIS-01 | Initier une demande de mission (objet, projets concernés, lieu, dates, participants, budget prévisionnel). | O · P2 | Planifié | — |
| MIS-02 | Générer automatiquement l'ordre de mission et le soumettre à validation électronique. | O · P2 | Planifié | — |
| MIS-03 | Suivre le calendrier des missions et leur statut (planifiée, validée, en cours, réalisée, annulée). | O · P2 | Planifié | — |
| MIS-04 | Déposer le rapport de mission ou l'aide-mémoire selon un modèle normalisé. | O · P2 | Planifié | — |
| MIS-05 | Saisir les constats de terrain en mode hors connexion (photos géolocalisées, observations) avec synchronisation ultérieure. | S · P2 | Planifié | — |
| MIS-06 | Enregistrer les recommandations par source (mission DSEPPP, mission de supervision PTF, revue, audit, instance) : libellé, responsable, échéance, priorité. | O · P2 | Partiel — recommandations saisies sur la fiche projet ; module Missions planifié | — |
| MIS-07 | Suivre leur mise en œuvre (non démarrée, en cours, réalisée, abandonnée) avec preuves jointes. | O · P2 | Partiel — statuts de mise en œuvre sur la fiche projet, sans preuve jointe | — |
| MIS-08 | Alerter les responsables à l'approche et au dépassement des échéances. | O · P2 | Livré (testé) — alerte sur recommandation échue ; pas de rappel avant échéance | `CdcV2Test` — alertes |
| MIS-09 | Calculer le taux de mise en œuvre des recommandations (indicateur 7). | O · P2 | Partiel (testé) — calculé comme indicateur 7 | `BusinessRulesTest::test_indicator_formulas_match_the_specification` |
| MIS-10 | Consulter le planning global des missions ; statistiques par agent, projet et type de mission. | O · P2 | Planifié | — |
| MIS-11 | Analyser les coûts des missions (prévu / réalisé). | S · P2 | Planifié | — |

### Module 9 — Réunions et agenda (P2, §5.9) — retiré le 25/11/2026 (DT-20)

Profil responsable : Assistant, chef de projet, S&E ; M : Dir., S-Dir.. Dépendances : MIS-06, GED, SMTP.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| REU-01 | Gérer les agendas individuels et ceux des directions ; visualiser les disponibilités. | O · P2 | Planifié | — |
| REU-02 | Synchroniser les agendas avec la messagerie de l'administration (format iCalendar). | S · P2 | Planifié | — |
| REU-03 | Paramétrer les instances (type, périodicité, composition, projets concernés) et générer leur calendrier. | O · P2 | Planifié | — |
| REU-04 | Planifier une réunion, envoyer automatiquement les convocations, gérer les participants et les réservations de salles. | O · P2 | Planifié | — |
| REU-05 | Rattacher l'ordre du jour, les documents préparatoires et le compte rendu à la réunion. | O · P2 | Planifié | — |
| REU-06 | Enregistrer les décisions et engagements, avec responsable et échéance, et suivre leur réalisation (lien avec le module MIS pour les recommandations). | O · P2 | Planifié | — |

### Module 10 — Cartographie (P2, §5.10)

Profil responsable : Chef de projet, S&E (M) ; lecture : tous. Dépendances : ADM-07 (zones), PostGIS ou fond de carte validé.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| CAR-01 | Localiser les projets et activités par district, région, département, sous-préfecture, commune ou village. | O · P2 | Planifié | — |
| CAR-02 | Saisir des coordonnées GPS (point, tracé linéaire pour les routes et réseaux, zone). | O · P2 | Planifié | — |
| CAR-03 | Localiser les infrastructures et les bénéficiaires. | S · P2 | Planifié | — |
| CAR-04 | Afficher une carte interactive avec navigation, zoom multi-niveaux et affichage des informations associées au clic. | O · P2 | Planifié | — |
| CAR-05 | Gérer les couches SIG : limites administratives (régions, départements, sous-préfectures, communes, villages), zones d'intervention des projets. | O · P2 | Planifié | — |
| CAR-06 | Représenter les montants et indicateurs par zone (cartes choroplèthes, symboles proportionnels). | O · P2 | Planifié | — |
| CAR-07 | Filtrer par projet, programme, bailleur, période, région, type d'intervention, secteur, statut. | O · P2 | Planifié | — |
| CAR-08 | Exporter les cartes en PDF / image et les données géographiques (GeoJSON, Shapefile, CSV) ; imprimer les cartes. | O · P2 | Planifié | — |

### Module 11 — Rapports automatiques (P3, §5.11) — retiré le 25/11/2026 (DT-20)

Profil responsable : S-Dir., chef de projet, S&E, superviseur ; V : DG, Dir., S-Dir.. Dépendances : TDB, GED, génération PDF/Word.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| RAP-01 | Gérer une bibliothèque de modèles : PTBA, canevas DSEPPP, modèles BAD, modèles CAPS, rapports trimestriels, rapports annuels, rapports bailleurs. | O · P3 | Planifié | — |
| RAP-02 | Créer et modifier un modèle (structure, sections, champs dynamiques, tableaux, graphiques) sans développement. | O · P3 | Planifié | — |
| RAP-03 | Pré-remplir automatiquement les rapports avec les données, indicateurs, graphiques et cartes de la plateforme. | O · P3 | Planifié | — |
| RAP-04 | Consolider les données multi-projets (par bailleur, secteur, sous-direction, portefeuille). | O · P3 | Planifié | — |
| RAP-05 | Générer le rapport annuel de suivi de l'exécution des projets. | O · P3 | Planifié | — |
| RAP-06 | Permettre la saisie de commentaires d'analyse avant validation ; circuit de validation du rapport. | O · P3 | Planifié | — |
| RAP-07 | Planifier la génération automatique de rapports récurrents. | S · P3 | Non livré (service worker requis) | — |
| RAP-08 | Exporter en PDF, Word, Excel et CSV. | O · P3 | Planifié | — |
| RAP-09 | Partager de manière sécurisée et archiver automatiquement dans la GED les rapports validés. | O · P3 | Planifié | — |

### Module 12 — Présences (P3, §5.12) — retiré le 25/11/2026 (DT-20)

Profil responsable : S&E, assistant. Dépendances : REU.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| PRE-01 | Émarger numériquement (signature manuscrite sur écran tactile ou validation par compte). | O · P3 | Livré dans Réunions (DT-19) | P3RulesTest, P2RulesTest |
| PRE-02 | Générer des QR codes uniques par participant ou par événement ; valider rapidement les présences et éviter les doublons. | O · P3 | Livré dans Réunions (DT-19) | P2RulesTest |
| PRE-03 | Émarger hors connexion avec synchronisation ultérieure. | S · P3 | Planifié | — |
| PRE-04 | Éditer les listes de présence, suivre les taux de participation, exporter les données. | O · P3 | Livré dans Réunions (DT-19) | P3RulesTest |

### Module 13 — Ressources humaines (P3, §5.13) — retiré le 24/11/2026

Profil responsable : Assistant ; V : Dir., S-Dir.. Dépendances : ADM.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| RH-01 | Créer et mettre à jour les dossiers du personnel (informations administratives, poste, affectation). | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| RH-02 | Visualiser l'organigramme dynamique de la direction. | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| RH-03 | Demander et valider en ligne les congés et permissions ; suivre les soldes et les absences. | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| RH-04 | Suivre les parcours professionnels et l'historique des affectations. | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| RH-05 | Enregistrer les formations suivies et les besoins de formation. | S · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| RH-06 | Suivre les évaluations annuelles. | S · P3 | Retiré (DT-17, décision du 24/11/2026) | — |

### Module 14 — Logistique (P3, §5.14) — retiré le 24/11/2026

Profil responsable : Assistant ; demande : tous ; V : Dir., S-Dir.. Dépendances : ADM-10.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| LOG-01 | Initier une demande de matériel ; validation hiérarchique ; suivi du traitement ; notification du bénéficiaire. | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| LOG-02 | Enregistrer les entrées et sorties ; suivre les niveaux de stock et les consommables ; alerter au seuil minimum ; réaliser les inventaires périodiques. | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| LOG-03 | Enregistrer les véhicules et suivre leurs affectations. | O · P3 | Retiré (DT-17, décision du 24/11/2026) | — |
| LOG-04 | Suivre l'entretien, les assurances et la consommation de carburant. | S · P3 | Retiré (DT-17, décision du 24/11/2026) | — |

### Module 15 — Gestion informatique (P3, §5.15) — retiré le 25/11/2026 (DT-20)

Profil responsable : Tous (tickets) ; traitement : techniciens. Dépendances : ADM.

| Réf. | Exigence (texte du CDC) | Prio. | Statut | Test d’acceptation |
|---|---|---|---|---|
| INF-01 | Créer un ticket (incident, demande) avec catégorie, priorité et capture d'écran ; affecter aux techniciens ; suivre les délais de traitement. | O · P3 | Planifié | — |
| INF-02 | Informer le demandeur à chaque changement de statut ; recueillir sa satisfaction à la clôture. | S · P3 | Planifié | — |
| INF-03 | Inventorier les équipements et suivre leurs affectations. | O · P3 | Planifié | — |
| INF-04 | Suivre les indicateurs de support : temps de résolution, statistiques par catégorie, tableaux de bord techniques. | O · P3 | Planifié | — |

## Règles de gestion du § 5.4

| Règle | Statut | Test |
|---|---|---|
| Code projet unique non modifiable ; un seul ministère de tutelle ; au moins une convention | Déclaré livré — à vérifier | Scénario de recette à écrire |
| Décaissement toujours rattaché à une convention ; cumul ≤ montant sans avenant | Livré (testé) | `test_disbursement_cannot_exceed_the_agreement_without_an_amendment` |
| Clôture : trois volets validés et rapport d’achèvement présent | Livré (testé) | `test_closure_requires_three_components_and_a_completion_report` |
| Donnée validée modifiable seulement après réouverture motivée par un profil habilité | Livré (testé) | `test_validated_project_reopens_only_for_a_validator` |

## Exigences transverses (§ V introduction et § VI)

| Exigence | Source | Statut |
|---|---|---|
| Recherche, filtres et tri sur toutes les listes | § V | Partiel — projets et courriers filtrables ; à généraliser |
| Export Excel, CSV et PDF des listes | § V | Partiel — CSV et impression ; pas d’Excel natif |
| Pièces jointes de tout objet stockées dans la GED | § V | Partiel — projets et courriers |
| Historique avant/après consultable | § V, § 6.4 | Partiel — journal d’audit `before`/`after` ; pas de vue par objet |
| Notifications plateforme et courriel, paramétrables par utilisateur | § V | Partiel — plateforme ; courriel en `log` ; pas de préférences |
| Commentaires et mentions | § V | Partiel — commentaires ; pas de mentions |
| Mot de passe ≥ 12 caractères, historique | § 6.7 | Déclaré livré — à vérifier |
| 2FA TOTP obligatoire pour administration et validation | § 4.1, § 6.7 | Livré — rôles `two_factor` dans `config/dgf.php` |
| Verrouillage après 5 échecs ; session de 30 min | § 6.7 | Livré — limiteur du starter (5) et `SESSION_LIFETIME=30` ; non testé |
| Droits contrôlés côté serveur, API et exports compris | § 6.7 | Livré — middleware `module:` et `Access::projects()` ; périmètre testé |
| API REST /api/v1 documentée OpenAPI 3, jetons applicatifs | § 6.5 | Partiel — 4 routes en session web ; pas d’OpenAPI ni de jetons |
| PWA et mode hors connexion | § 6.1, § 6.8 | Non livré |
| Rapports et exports volumineux asynchrones | § 6.8 | Non livré — file `database` configurée, aucun job |
| Devise d’origine et contre-valeur FCFA au taux daté | § 3.4, § 6.4 | Livré (testé) — `test_indicators_compare_multi_currency_agreements_in_fcfa` |
| WCAG 2.1 AA sur les écrans principaux | § 6.9 | Partiel — contrastes calculés dans le design system ; audit complet non fait |
| Couverture de tests ≥ 70 % sur règles et calculs | § 6.10 | Mesurée en CI (seuil ACS 80 %) ; non mesurée en local |

## Apports du CDC v2 hors exigences numérotées

| Point du v2 | Statut | Test |
|---|---|---|
| § 2.4 — 8 indicateurs de réussite du projet | Livré (testé) — 3 mesurés, 5 déclarés non mesurables avec la raison | `CdcV2Test::test_success_indicators_are_measured_or_declared_not_measurable` |
| § 4.3 — droits principaux des profils externes | Livré (testé) — UGP (exonérations), DGMP et PTF (ANO), acteur de la dépense (circuit), PTF limité aux rapports validés | `CdcV2Test` (4 tests) |
| § 6.5 — interfaces envisagées | Affiché — Administration › Interfaces, statut CDC et « non connecté » | — |
| § 6.3 — socle technique | Écart signalé (AD-27) | — |
| Annexe C — 10 points en suspens | Reportés avec l'hypothèse du POC | `docs/analyse/07-questions-a-arbitrer.md` |
| Note du 30/11/2026 — cycle de vie en sept étapes | Livré (testé) — statuts, frise, passage dans l'ordre | `StartupAndActorsTest::test_the_project_sheet_shows_the_seven_steps_of_the_life_cycle_with_the_current_one` |
| Demande du 30/11/2026 — suivi de toutes les étapes, préavis et relances des acteurs (A22) | Livré (testé) — onglet « Suivi des étapes » (portefeuille et fiche), alerte A22, relance notifiée et tracée | `StepFollowUpTest` (4 tests) |
| Maquette statique — délais et seuils [P], délai par étape du circuit de la dépense (§ 4) | Livré (testé) — Administration › « Délais et seuils », « Circuits de la dépense » | `MockupIntegrationTest::test_the_administrator_sets_a_parameter_and_a_circuit_delay` |
| Maquette statique — escalade d'une alerte et suite donnée (Q35) | Livré (testé), hypothèse | `MockupIntegrationTest::test_an_officer_escalates_an_alert_and_the_hierarchy_gives_a_follow_up` |
| Maquette statique — prorogation : avis motivé puis décision (Q36) | Livré (testé), hypothèse | `MockupIntegrationTest::test_a_prorogation_needs_a_reasoned_opinion_before_the_decision` |
| Maquette statique — déclarations mensuelles reçues / non reçues (Q37) | Livré (testé) — Reporting | `MockupIntegrationTest::test_the_dseppp_sees_which_ugp_reported_last_month` |
| Demande du 30/11/2026 — tableau de bord de la maquette pour tous les profils (décisions, état des projets, situation d'ensemble, calendrier, bailleurs) | Livré — `App\Services\Overview` | `MockupIntegrationTest::test_every_profile_gets_the_mockup_dashboard` |
| Demande du 30/11/2026 — FCFA seule devise, données réalistes (`DemoRealismSeeder`) | Livré | `MockupIntegrationTest::test_the_platform_keeps_one_currency_the_fcfa` |
| Demande du 30/11/2026 — statuts calculés (cycle de vie, circuit, clôture), Q38 | Livré | `StartupAndActorsTest`, `MockupIntegrationTest` (circuit, clôture) |
| Demande du 30/11/2026 — carte, rapports, liste des projets et onglet Bailleurs de la maquette | Livré | `MockupIntegrationTest::test_the_project_list_shows_the_state_and_the_partners_list_the_donors` |

## Demandes propriétaire du 01/12/2026 (session KPI / tableau de bord / rôle Directeur DSEPPP)

| Demande | Réalisation | Test |
|---|---|---|
| KPI à jour en temps réel par rapport aux projets | `Alerts::markStale` sur `eloquent.saved/deleted: *` + middleware `RefreshAlerts` (recalcul paresseux à la 1re requête GET/HEAD après changement) ; `Alerts::STALE_KEY`, `Alerts::ensureFresh()`, `Alerts::refresh()` efface le drapeau ; `Alerts::refresh()` retiré du `DashboardController`. | `SpecificationRulesTest`, `StepFollowUpTest`, `tests/TestCase::setUp` |
| Textes du tableau de bord justifiés / ancrés (formules, tooltips, login) | `app/Services/Overview`, `components/dgf/overview.tsx`, `resources/js/pages/dashboard.tsx`, `resources/js/pages/auth/login.tsx`, `components/dgf/entry-canvas.tsx`. | `MockupIntegrationTest`, `AttentionTest` |
| Supprimer le bloc « Mes projets : l'argent suit-il le calendrier ? » | `CalendarCard`, `Overview::calendar`, prop `overview.calendar`, `calendar()` supprimés. | `MockupIntegrationTest` |
| Supprimer « Aucune alerte en retard » partout | état « Dans les délais » : « Aucune alerte de gravité moyenne ou haute ». | `MockupIntegrationTest` |
| Supprimer la description de l'onglet « Prorogation à décider » / « prorogation à décider » | `intro` vide + rendu conditionnel `current?.intro`. | `MockupIntegrationTest` |
| « Voir les indicateurs » sur le globe ; globe rotatif 360° | `components/dgf/globe.tsx` `GlobeAction`, `PageHead` `globe`, `@keyframes dgf-globe-turn`, `prefers-reduced-motion`. | build + tsc |
| Majorité des projets en bonne situation | données de démo (≤ 1 retard PRJ-09) + `DemoStepsSeeder` ordonné. | `MockupIntegrationTest` (majorité « dans les délais/à surveiller ») |
| Rôle « Directeur DSEPPP » (nouveau profil complet, maquette `vues/responsable/*`, Mariam Diabaté), vue de toutes les zones | `config/dgf.php` `roles.directeur_dseppp`, `matrix`, `global_roles`, `contexts.dseppp`, `DashboardController` profil `directeur`, `DgfSeeder` `directeur.dseppp@dgf.demo`, accès rapide, cartographie toutes zones. | `DsepppRightsTest`, `StartupAndActorsTest`, `ProfileJourneyTest` |
| Étape déjà validée ou passée : plus de modification dans « Suivi des étapes » | `Steps::isLocked`, `updateStep`/`completeStep`/`remindStep` 422, `canAct`, `StepRow` chip « Étape verrouillée ». | `StepFollowUpTest` |
| Cartographie : fond OpenStreetMap par défaut | `ProjectMap` `fond='osm'`. | build + tsc |
| Toutes les dates du POC logiques et cohérentes | `DemoStepsSeeder` ancrage + ordre monotone + bornes signature/mise en vigueur. | `StepFollowUpTest`, `MockupIntegrationTest`, probe seed fraîche |

---

