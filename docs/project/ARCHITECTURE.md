# Architecture

## Pile

| Couche | Retenu | CDC § 6.2 / 6.3 | Écart |
|---|---|---|---|
| Présentation | React 19, TypeScript, Inertia 2, Tailwind 4 | Blade, Alpine, Chart.js, Leaflet | Choix projet (AD-01). Graphiques en SVG/CSS maison ; Leaflet à ajouter avec le module 10 |
| Application | Laravel 12 (PHP 8.4 en local), services métier | Laravel 12+ | — |
| Données | SQLite en local | PostgreSQL 16 + PostGIS | AD-02 : SQL standard, migration prévue avant préproduction |
| Files, cache | `database` | Redis + Horizon | AD-02 |
| Documents | Disque local `storage/app/ged` | MinIO (S3) chiffré | AD-02 |
| OCR, antivirus, PDF | Absents ; antivirus simulé et étiqueté | Tesseract, ClamAV, Gotenberg | AD-08, AD-09 |
| Droits | RBAC maison avec périmètre (`App\Support\Access`) | Spatie Permission | AD-03 |

## Organisation du code

```
app/Support/Access.php        Matrice § 4.14 + périmètres de données : SEULE porte d'entrée des droits
app/Support/Money.php         Arithmétique décimale (brick/math), formats
app/Support/Audit.php, Totp   Journal d'audit, 2FA TOTP
app/Services/                 Règles métier sans HTTP : ProjectRules, Workflows, Alerts, IndicatorCalculator, Ged, Rates
app/Http/Controllers/         Contrôleurs minces, une page Inertia par écran
app/Http/Middleware/EnsureModule   `module:<clé>,<action>` sur chaque groupe de routes
config/dgf.php                Rôles, matrice, statuts, transitions, modules, référentiels
resources/js/components/dgf/  Design system « Registre »
resources/js/lib/dgf.ts       Cycle de vie, formats FR
```

## Modèle (relations clés)

```
Programme 1─n Project n─1 Ministère, UGP, Secteur (referential_items)   zone_ids[] → zones
Project 1─n FinancingAgreement n─1 Bailleur ; is_counterpart = contrepartie de l'État
FinancingAgreement 1─n Amendment (avenant | réallocation | prorogation), Disbursement (commitment | disbursement), PrecedentCondition
Disbursement : amount_original + currency + rate + rate_date + amount_xof (taux daté conservé)
Project 1─n Ptba 1─n Activity ; LogicalIndicator ; Recommendation ; ProjectRisk ; ClosureCheck ; ProjectReport ; Document
Document 1─n DocumentVersion (hash SHA-256)
Correspondence 1─n CorrespondenceAssignment ; 0─1 WorkflowInstance 1─n WorkflowAction
WorkflowDefinition 1─n WorkflowStep (role_code, target_days)
Indicator 1─n IndicatorValue (period, scope)        Alert (code, project, statut, échéance)
User 1─n RoleAssignment (role_code, scope_type, scope_id, starts_on, ends_on, delegated_by)
```

## Règles de calcul

- Tout agrégat multi-conventions se fait en **contre-valeur FCFA** : les décaissements au taux daté de l'opération, les enveloppes au taux en vigueur à la date de calcul. Les deux taux étant différents, le reste à décaisser en FCFA est une estimation, et l'écran le dit.
- Le plafond de décaissement par convention se calcule **en devise d'origine** (montant + avenants), sans effet de change (`ProjectRules::assertDisbursement`).
- Le montant PTBA est exprimé en FCFA (AD-17).

## Sécurité

- Chaque route métier passe `auth`, `twofactor` et `module:<clé>,<action>`. Les listes partent de `Access::projects()`.
- 2FA TOTP pour les rôles marqués `two_factor` ; session de 30 minutes ; verrouillage après 5 échecs (limiteur du starter).
- Connexion directe de démonstration fermée par défaut (`DGF_DEMO_LOGIN`, AD-18).
- Montants en décimal exact (pas de flottants pour les règles ; les flottants servent uniquement à l'affichage des graphiques).
- Points ouverts : en-têtes CSP et HSTS non posés ; API en session web, sans jetons ; `Alerts::digest()` ne filtre pas le périmètre.

## Tâches planifiées (`routes/console.php`)

| Commande | Fréquence | Rôle |
|---|---|---|
| `dgf:alerts` | quotidienne | Recalcule les alertes (6 mois avant la date limite, 12 mois avant la clôture, conditions échues, risque de suspension) |
| `dgf:indicators` | quotidienne, 02 h | Historise les 10 indicateurs par projet (TDB-03) |
| `dgf:digest` | hebdomadaire | Synthèse des alertes (TDB-12) |

Le tableau de bord appelle encore `Alerts::refresh()` à chaque affichage pour rester juste sans planificateur actif en démonstration (dette D-02).

## Environnements (standard ACS)

Branches `dev` → `preprod` → `main`. Un service et une base par environnement, marqueur `DEV` / `PRÉPROD` hors production. La CI (GitHub Actions : tests, couverture ≥ 80 %, build, audit, Trivy, image Docker) **n'est pas encore en place** : le dépôt n'a pas de remote. Voir la feuille de route.
