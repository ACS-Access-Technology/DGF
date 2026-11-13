# Inventaire des exigences — CDC DGF v1.0

Source : `Cahier Des Charges fonctionnel -DGF v1.docx`, version 1.0 du 10/11/2026, émetteur GK. Les identifiants sont ceux du document.

Légende de priorité retenue pour le POC, en attente de confirmation : `O` = obligatoire, `S` = souhaitable. Le CDC ne définit pas cette légende.

## Socle transverse (section V, avant les modules)

Recherche, filtres et tri ; export Excel, CSV et PDF ; pièces jointes dans la GED ; historique qui / quoi / quand / avant / après ; notifications plateforme et courriel ; commentaires et mentions ; respect des droits et du périmètre.

## Lot P1

### ADM — Administration

| Réf. | Priorité | Exigence |
|---|---|---|
| ADM-01 | O | Comptes : créer, modifier, suspendre, désactiver ; import de masse fichier ou LDAP/AD |
| ADM-02 | O | Un ou plusieurs rôles, chacun sur un périmètre |
| ADM-03 | O | Demandes d'accès avec validation hiérarchique |
| ADM-04 | O | Politique de mots de passe ; 2FA obligatoire par rôle |
| ADM-05 | O | Délégation temporaire (intérim) |
| ADM-06 | O | État des habilitations pour la revue semestrielle |
| ADM-07 | O | Référentiels : bailleurs, types de financement, ministères, UGP, secteurs, zones, devises et taux, types de documents, types de courriers |
| ADM-08 | O | Historisation des référentiels (dates de validité) |
| ADM-09 | O | Import / export Excel / CSV des référentiels |
| ADM-10 | O | Circuits : étapes, acteurs, délais, valider, rejeter avec motif, retourner |
| ADM-11 | O | Règles d'alerte |
| ADM-12 | O | Modèles de notifications |
| ADM-13 | O | Journal d'audit consultable et exportable |
| ADM-14 | O | État des sauvegardes, tâches planifiées et interfaces |
| ADM-15 | S | Message d'information ou de maintenance |

### GED

| Réf. | Priorité | Exigence |
|---|---|---|
| GED-01 | O | Plan de classement |
| GED-02 | O | Arborescence type à la création d'un projet |
| GED-03 | O | Nommage dossiers et fichiers |
| GED-04 | O | Versions V1, V2, VF, toutes conservées |
| GED-05 | O | Métadonnées |
| GED-06 | O | Formats autorisés, 100 Mo par défaut |
| GED-07 | O | Dépôt multiple |
| GED-08 | O | Prévisualisation navigateur |
| GED-09 | O | Antivirus avant mise à disposition |
| GED-10 | S | Verrouillage extraction / réintégration |
| GED-11 | O | Lien interne à durée de validité |
| GED-12 | O | Recherche multicritère |
| GED-13 | O | Plein texte et OCR |
| GED-14 | O | Durées de conservation et archives |
| GED-15 | O | Pas de suppression définitive d'un document validé ; suppression logique réversible par l'archiviste |
| GED-16 | O | Empreinte des documents finaux |

### COU — Courriers

| Réf. | Priorité | Exigence |
|---|---|---|
| COU-01 | O | Numéro chronologique et accusé de réception |
| COU-02 | O | Numérisation et OCR |
| COU-03 | O | Catégorie, priorité, confidentialité |
| COU-04 | O | Références associées |
| COU-05 | O | Imputation avec instructions et délai |
| COU-06 | O | Réaffectation historisée |
| COU-07 | O | Lien projet, courrier, dossier |
| COU-08 | O | Notes internes et validations |
| COU-09 | O | Courrier sortant, circuit de visa |
| COU-10 | S | Signature électronique par certificat agréé |
| COU-11 | O | Numérotation et suivi d'envoi |
| COU-12 | O | Tableau de bord des courriers |
| COU-13 | O | Notifications d'imputation, rappel, retard, validation, clôture |
| COU-14 | O | Statistiques de délais |

### PRJ — Projets

| Réf. | Priorité | Exigence |
|---|---|---|
| PRJ-01 | O | Fiche projet unique |
| PRJ-02 | O | Statuts du cycle de vie |
| PRJ-03 | O | Classement et programmes |
| PRJ-04 | O | Vue portefeuille |
| PRJ-05 | O | Parties prenantes |
| PRJ-06 | O | Plusieurs conventions et contrepartie |
| PRJ-07 | O | Fiche convention |
| PRJ-08 | O | Avenants, réallocations, prorogations |
| PRJ-09 | O | Conversion FCFA datée, devise d'origine conservée |
| PRJ-10 | S | Études APS, APD, DAO, EIES |
| PRJ-11 | S | Emprises et indemnisations |
| PRJ-12 | O | Chronogramme des formalités |
| PRJ-13 | O | Conditions préalables |
| PRJ-14 | O | Délai de mise en vigueur |
| PRJ-15 | O | Composantes et activités |
| PRJ-16 | O | PTBA versionné |
| PRJ-17 | O | Taux d'exécution physique pondéré |
| PRJ-18 | O | Cadre logique |
| PRJ-19 | S | Gantt et courbes |
| PRJ-20 | O | Engagements, décaissements, reste |
| PRJ-21 | O | Circuit de la dépense, 12 étapes de référence non nommées |
| PRJ-22 | O | Écarts PTBA |
| PRJ-23 | O | Import des décaissements |
| PRJ-24 | O | Dates limites et rythme nécessaire |
| PRJ-25 | O | Alerte six mois avant la date limite |
| PRJ-26 | O | Registre des risques |
| PRJ-27 | O | Risque de suspension paramétrable |
| PRJ-28 | O | Procédure de clôture douze mois avant l'échéance |
| PRJ-29 | O | Rapport d'achèvement et leçons apprises |
| PRJ-30 | O | Saisie UGP et validation DSEPPP |
| PRJ-31 | O | Fiches de synthèse |

Règles écrites : code unique non modifiable ; un ministère ; au moins une convention ; décaissement rattaché à une convention ; cumul plafonné sauf avenant ; clôture seulement après trois volets et rapport d'achèvement ; donnée validée figée jusqu'à réouverture motivée.

### TDB — Indicateurs

| Réf. | Priorité | Exigence |
|---|---|---|
| TDB-01 | O | Référentiel d'indicateurs |
| TDB-02 | O | Dix indicateurs du référentiel commun |
| TDB-03 | O | Historisation |
| TDB-04 | S | Indicateurs complémentaires sans développement |
| TDB-05 | O | Tableaux de bord par profil |
| TDB-06 | O | Visualisations |
| TDB-07 | O | Filtres et forage |
| TDB-08 | O | Export PDF et Excel / CSV |
| TDB-09 | S | Personnalisation de l'accueil |
| TDB-10 | O | Alertes automatiques |
| TDB-11 | O | Écran d'alertes avec statut |
| TDB-12 | O | Synthèse hebdomadaire |

Indicateurs : 1 taux de décaissement périodique ; 2 taux d'engagement périodique ; 3 taux de décaissement cumulé ; 4 montant total décaissé ; 5 reste à décaisser ; 6 exécution physique PTBA (pondération non précisée) ; 7 recommandations ; 8 cadre logique ; 9 délai de mise en vigueur ; 10 durée du projet (méthode à préciser).

## Lots P2 et P3 — inventoriés, non opérationnels dans cette livraison

PPM-01 à PPM-08, EXO-01 à EXO-08, MIS-01 à MIS-11, REU-01 à REU-06, CAR-01 à CAR-08, RAP-01 à RAP-09, PRE-01 à PRE-04, RH-01 à RH-06, LOG-01 à LOG-04, INF-01 à INF-04. Chaque entrée de navigation porte le statut Planifié et la référence du CDC. Aucune action métier n'est simulée comme terminée.

## Exigences techniques retenues pour le POC

API `/api/v1`, contrôle serveur des droits, mots de passe d'au moins 12 caractères, verrouillage après 5 échecs, session 30 minutes, 2FA obligatoire pour l'administration et les rôles de validation, journal d'audit, suppression logique des données validées, montants en devise d'origine et en FCFA avec taux daté, interface française, dates JJ/MM/AAAA.

Hors de cette livraison, consignés comme dépendances d'infrastructure : PostgreSQL/PostGIS, Redis, MinIO, ClamAV, Tesseract, Gotenberg, LDAP, signature agréée, mode hors connexion, SIGOBE, SIGOMAP, système de la dette, reprise SYGEPP.
