# AGENTS.md — DGF platform

Laravel 12 + Inertia 2 + React 19/TypeScript + Tailwind 4, single app, SQLite locally. Built for Côte d'Ivoire's Direction Générale des Financements (operational user: DSEPPP). UI and user-facing copy are French; reply to the user in French.

## Sources of truth

- `docs/PROJECT_BASELINE.md` is the only functional/UX reference (owner decision 28/11/2026). The CDC `.docx`, `docs/specifications/` and `docs/analyse/` are history only.
- `CLAUDE.md` (root) restates the same project rules in more detail; keep it in sync when conventions change. It is not loaded by this harness.
- `README.md` is stale (old account/project counts, "modules 6–15 planned"); do not trust it over the baseline. Current state: `docs/project/CLAUDE_PROGRESS.md`.
- Never invent a rule, role, deadline, formula or integration. If the baseline is silent, add the question to `docs/analyse/07-questions-a-arbitrer.md`.
- Nothing external is live (SIGOBE, SIGOMAP, LDAP, qualified signature…). Label simulations « simulé » / « non connecté ».

## Commands

```bash
composer run dev                 # artisan serve + queue:listen + Vite (concurrently)
php artisan serve                # without Vite; run npm run build after every front-end change
php artisan test                 # full suite (Feature tests, in-memory SQLite)
php artisan test --filter=AttentionTest        # one class / one test by name
npm run build                    # required for Inertia pages used by tests and for the browser
npx tsc --noEmit                 # only 3 known starter errors are tolerated: auth/register, auth/reset-password, welcome
npm run lint                     # eslint --fix (mutates files)
npm run format                   # prettier --write (4 spaces, 150 cols, single quotes)
vendor/bin/pint                  # PHP style
```

Delivery order: `php artisan test` → `npm run build` → `npx tsc --noEmit`. CI additionally runs `php artisan test --coverage --min=80`, `composer audit`, `npm audit --omit=dev --audit-level=high`, Trivy and a Docker smoke test on `/login` (PHP 8.4, Node 22).

Blank page in the browser: delete a leftover `public/hot` from another Vite project.

## Architecture map

- Thin controllers (`app/Http/Controllers`); business rules in `app/Services`, permissions in `app/Support/Access`, formatting in `app/Support/Money`. A rule belongs in a service, never in a controller or JSX.
- `config/dgf.php` drives roles, the permission matrix, contexts, `menu`, `module_tabs`, statuses, transitions, phases and alert parameters. Change config/services instead of hardcoding menus, status flows or role checks in React.
- All routes are in `routes/web.php`, grouped by `module:<key>,<C|L|M|S|V>` middleware (`EnsureModule`; `L|C` means either right). Every scope-sensitive query, list, export and notification starts from `Access::for($user)->projects()`.
- Permissions: hiding a button is not a control — enforce on the server through `Access::allows()` / the `module` middleware. The platform administrator has no `V` right on business data; the DG has no technical interface; Administration is the administrator's only module.
- Shared Inertia props (`navigation`, `moduleTabs`, `context`, `contexts`, `flash`) come from `HandleInertiaRequests`. Menu icons live in `resources/js/lib/modules.ts`.
- Alerts live in `App\Services\Alerts` (A01–A18, severity by how far the target delay is overrun); thresholds are `[P]` parameters in `App\Models\Parameter`.
- Scheduled commands: `php artisan dgf:alerts` (daily), `dgf:digest` (weekly), `dgf:indicators` (daily 02:00).
- Amounts: exact decimals through `App\Support\Money`, never floats. Dates DD/MM/YYYY and amounts through `resources/js/lib/dgf.ts`.
- Sensitive actions call `Audit::write(...)`. Validated data changes only through a reasoned reopening (`ProjectRules`). Deletes are soft.
- No new dependency without a written reason in `docs/project/ARCHITECTURE_DECISIONS.md`.

## Data and tests

- `.env` exists locally; database is `database/database.sqlite`. First run: `php artisan migrate --seed`. To add the portfolio to an existing DB: `php artisan db:seed --class=DemoPortfolioSeeder` (idempotent).
- Never run `migrate:fresh`, `db:wipe` or any destructive command. Migrations are additive. Demo data is fictitious and flagged `is_demo`; no « démo », « fictif », « POC » wording or `DEMO` prefix may reach the UI, record labels, PDFs or deliverables.
- Demo sign-in needs `DGF_DEMO_LOGIN=true` locally only (never preprod/prod); « Accès rapide » tab of the login page; password in `DEMO_PASSWORD`. It lists the six profiles of the static mock-up, then the PTF and ministry contexts open in one click.
- Tests are Feature tests using `RefreshDatabase` and `$this->seed(DatabaseSeeder::class)` in `setUp`; `tests/Unit` contains only the starter example — the owner asked for no new unit tests. Put new scenarios in `tests/Feature/Dgf/`, one per business rule or profile; a module is done only with its test and a walkthrough using that profile's account.
- The full suite has shown order/date-sensitive failures (e.g. `AttentionTest` menu assertion, `StartupAndActorsTest` reminder). Rerun a failing test alone and the suite again before calling it a regression.
- When a screen changes, check it at 1440 px and 390 px, light and dark, with the account of each profile concerned.

## Interface rules that differ from defaults

- Frozen: `resources/js/pages/auth/login.tsx` and `resources/js/components/dgf/entry-canvas.tsx` (Plateau day/night slideshow). Do not redesign without an explicit request.
- Tokens in `resources/css/app.css` are authoritative: Plus Jakarta Sans, background `#ECEEEC`, white cards with 5 px radius (`.dgf-panel`), orange `#E98735`, green `#27865B`, ink `#273142`. Orange primary buttons use ink text (white on orange fails AA); radius is 5 px (15 px only on the frozen sign-in page). Every fixed colour needs its `dark:` variant.
- Reuse `resources/js/components/dgf/` (`registre.tsx`, `form.tsx`, `kpi.tsx`, `count-up.tsx`, `module-tabs.tsx`…) before creating a component.
- DGF logo: always the colour `public/brand/dgf.png`; on a dark or orange background put it on a white plate.
- No decorative or no-op control; confirm irreversible actions (delete, validate, reject). Do not imitate DGPSP or CI-ENERGIES.

## Workflow

- ACS GitFlow: `feature/*` or `fix/*` cut from an up-to-date `dev`; finished work merges into `dev`; `dev → preprod → main` are reviewed PRs only. Never commit directly to `preprod` or `main`.
- Before any commit/PR, load the `acs-dev-guard` skill. Load `dgf-domain` before changing a business rule, `dgf-design` for visual identity.
- Update `docs/project/CLAUDE_PROGRESS.md` at the end of a session and `docs/project/REQUIREMENTS_TRACEABILITY.md` for each delivered requirement.
- User-facing docs: `docs/guide/`. The static mock-up (independent HTML, not loaded by the app, ignored by lint) is in `docs/maquette-statique/`.
