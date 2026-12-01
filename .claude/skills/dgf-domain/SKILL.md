---
name: dgf-domain
description: DGF/DSEPPP business rules, profiles, lifecycle, financing and alert rules from the official CDC. Use before implementing or changing any DGF module, permission, workflow, indicator, alert or demo data.
---

# DGF business domain (from CDC v2.0, 16/11/2026)

Source of truth: `Cahier Des Charges fonctionnel et technique -DGF v2.docx` (requirements identical to v1; sections renumbered: internal profiles § 4.2, external § 4.3, matrix § 4.4; open points in annex C). Requirement IDs and status: `docs/project/REQUIREMENTS_TRACEABILITY.md`. Open questions: `docs/analyse/07-questions-a-arbitrer.md`. If the CDC is silent, add a question there; never invent the rule.

## Institutions
- DGF = strategic level (Directeur Général). DSEPPP = operational M&E directorate (Directeur, sous-directeurs, chargés). DSI/DSEPPP = administrator, **no business validation**.
- External profiles (UGP, acteur de la dépense, DGMP, ministère/MPD, PTF) are designed but their activation is a cadrage decision; scope is limited to their project, assigned projects, sector or donor.

## Rights
- Matrix § 4.4 (internal) and § 4.3 « Droits principaux » (external) live in `config/dgf.php` (`matrix`, `external_roles`). Actions: C L M S V. Module 15 « C » = create a ticket only.
- Data scope per role assignment: global, project, donor, ministry, sector (`App\Support\Access::projects()`). Every list, aggregate, export and notification must start from it.
- 2FA mandatory for administration and validation profiles, DGMP and PTF included (they answer ANO).
- ANO answers: DGMP for national ANO, PTF for its own, or an internal V role transcribing (`MarketController::canAnswer`).

## Project lifecycle (PRJ-02)
en_maturation → en_preparation → en_negociation → en_approbation → signe → en_vigueur → en_execution → (suspendu | proroge) → en_cloture → cloture. The seven steps (Maturation, Préparation, Évaluation et négociation, Approbation et signature, Mise en vigueur, Exécution et suivi, Clôture et évaluation finale) and the actors come from the owner's note of 30/11/2026 (`docs/PROJECT_BASELINE.md` § 5 bis, `config/dgf.php` › `phases`). « Not signed yet » means `ProjectRules::PRE_SIGNATURE` (TS `isPreSignature`), never `status === 'en_maturation'`. Signing requires the seven maturity points validated.

## Business rules § 5.4 (non-negotiable)
1. Unique, non-editable project code; exactly one supervising ministry; at least one agreement.
2. Every disbursement belongs to an agreement; cumulative disbursements ≤ agreement amount + registered amendments (`ProjectRules::assertDisbursement`).
3. `cloture` requires the three closure components (opérationnel, financier, administratif) validated + completion report.
4. Validated data changes only after a justified reopening by an authorised profile.

## Money
Original currency (EUR, USD, UC, DTS, JPY…) + dated rate + FCFA equivalent stored on each movement. Aggregate in FCFA. PTBA amounts in FCFA (AD-17, to confirm).

## Alerts (ADM-11, PRJ-25, PRJ-27, PRJ-28, TDB-10)
- Disbursement deadline: at least **6 months** ahead (rule `decaissement_6_mois`, 180 days).
- Closure procedure: **12 months** before closing date.
- Overdue precedent conditions; suspension risk below a configurable cumulative disbursement threshold.
- Lot P2 alerts (`Alerts::processAlerts`): ANO beyond **21 days** (PPM-04), exemption beyond its max delay (EXO-02), counterpart budget below need (EXO-07), overdue recommendation (MIS-08), expenditure step beyond target (PRJ-21). Digest is per user scope.
- § 2.4 success indicators: `App\Services\SuccessIndicators`; never estimate an unmeasurable one.

## Common indicators (Commission 2, Assinie)
IND-01 to IND-10 in `IndicatorCalculator`. IND-06 (weighted PTBA physical rate) and IND-10 (project duration) are **not computable**: the CDC leaves the method open. Never display a made-up value for them.

## Workflows (ADM-10)
Steps with role, target delay; actions valider, rejeter (reason mandatory), retourner pour complément (reason mandatory), réaffecter; full history in `workflow_actions`. Reuse `workflow_*` tables for missions, reports, exemptions, leave requests.

## Not connected (never claim otherwise)
SIGOBE, SIGOMAP, debt system, PTF portals, LDAP/AD, qualified e-signature, OCR, antivirus (simulated, labelled), SYGEPP migration.
