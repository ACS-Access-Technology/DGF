# Architecture de données — lot P1

Cible institutionnelle ultérieure : PostgreSQL 16 et PostGIS (section 6.4). Le POC local utilise SQLite avec des types portables : entiers, textes, décimaux en texte numérique Laravel, dates, JSON. Pas de fonction SQL propre à SQLite dans les règles métier. Les montants sont calculés en PHP avec des décimales, pas en flottant brut pour les contrôles de plafond.

## Entités

- `users` : compte, verrouillage, drapeau démo. Le 2FA est celui de Fortify.
- `roles`, `permissions`, `role_permission`, `role_assignments` : rôle et périmètre (`global`, `project`, `donor`, `ministry`, `sector`).
- `access_requests` : demande d'accès et décision.
- `delegations` : intérim daté.
- `referential_items` : type, code, libellé, `valid_from`, `valid_to`, métadonnées. Types : bailleur, type_financement, ministere, ugp, secteur, zone, devise, type_document, type_courrier.
- `exchange_rates` : devise, taux vers FCFA, date d'effet.
- `programmes`, `projects`, `project_stakeholders`.
- `financing_agreements`, `amendments`, `disbursements`.
- `expenditure_steps` paramétrables, `expenditure_events` horodatés.
- `precedent_conditions`, `ptbas`, `activities`, `logical_indicators`, `project_risks`, `closure_checks`.
- `documents`, `document_versions`, `document_links`.
- `workflow_definitions`, `workflow_steps`, `workflow_instances`, `workflow_actions`.
- `correspondences`, `correspondence_assignments`.
- `indicators`, `indicator_values`, `alerts`, `alert_rules`.
- `comments`, `audit_logs`, `notifications`, `announcements`.

## Intégrité

- `projects.code` unique et non modifié après création.
- Un projet référence un ministère et au moins une convention avant d'être enregistré comme complet. La création du POC exige les deux.
- `disbursements.agreement_id` obligatoire.
- Suppression logique (`deleted_at`) sur les fiches validées, les documents et les courriers. Pas de suppression physique d'un document validé.
- Document final : empreinte SHA-256 stockée sur la version.

## Nommage documentaire (GED-03)

Dossier : `Type_Sigle_AnneeDebut-AnneeFin`, ou `0000` si la date est inconnue.
Fichier : `Type_Sigle_AAAA-MM-JJ-Version`.

## API

Routes `/api/v1` authentifiées par session Sanctum du starter pour les ressources P1 en lecture : projets, conventions, indicateurs, alertes. Documentées dans `docs/api/v1.md`.
