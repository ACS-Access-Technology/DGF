# DGF — project and programme monitoring platform (POC)

Proof of concept for Côte d'Ivoire's **Direction Générale des Financements** (DGF). Main operational user: the **DSEPPP**. Prime contractor: ACS Group.
Single functional source since 28/11/2026 (owner decision): `docs/PROJECT_BASELINE.md`. The former CDC (`Cahier Des Charges fonctionnel et technique -DGF v2.docx`), `docs/specifications/` and the analyses stay in the repo for history only and no longer define features. User guide: `docs/guide/`.

## Mandatory rules

- IMPORTANT: never invent a rule, role, deadline, formula or integration that `docs/PROJECT_BASELINE.md` does not state. Log the question in `docs/analyse/07-questions-a-arbitrer.md`.
- Never present an integration (SIGOBE, SIGOMAP, LDAP, qualified signature…) as live. A simulation is labelled « simulé » or « non connecté ».
- Demo data is fictitious and flagged `is_demo`; no real data in code, fixtures, screenshots or logs. Owner decisions (20/11 and 23/11/2026): no « démonstration », « fictif » or « POC » wording and no `DEMO` code prefix anywhere in the UI, record labels, PDFs, video or deliverable names; nothing should feel like a proof of concept (`DemoLabelsSeeder` strips leftovers).
- IMPORTANT: no destructive database command (`migrate:fresh`, `db:wipe`) without explicit approval. Demo data is added with the idempotent `Demo*Seeder` seeders (e.g. `php artisan db:seed --class=DemoPortfolioSeeder`).
- `DGF_DEMO_LOGIN` is never `true` in preproduction or production.
- Language: talk to the user and write the UI in French. Instruction files meant for an AI agent are written in English unless asked otherwise.

## Run

- `composer run dev`: server, queue, logs and Vite.
- Without Vite: `php artisan serve`, then `npm run build` after every front-end change.
- Blank pages: a `public/hot` file left by another Vite project; delete it.
- Demo sign-in: « Accès rapide » tab of the login page (`DGF_DEMO_LOGIN=true` locally only), the six profiles of the static mock-up (`docs/maquette-statique`, owner request of 01/12/2026), then the PTF and ministry contexts, which enter in one click.
- Screens and rules follow `docs/specifications/` (two DSEPPP PDFs, priority over the CDC for screens; plan and progress in `PLAN.md`). Menu in `config/dgf.php` `menu`: six modules under « Projets » (DT-22, DT-24), tabs in `module_tabs`, no module number shown (DT-22). Seven demo projects (`DemoScopeSeeder::KEEP`), including one in maturation and one signed but not in force (`DemoStartSeeder`). Administration is for the platform administrator only (DT-21).
- Alerts: `App\Services\Alerts` (A01 to A18, severity by overrun of the target delay); parameters [P] in `App\Models\Parameter`.

## Verify

```bash
php artisan test     # must stay green
npm run build        # must pass
npx tsc --noEmit     # only the 3 known starter errors: register, reset-password, welcome
```

- `/verifier` command: tests, build, screenshots.
- One test per business rule or per profile added. A module is done only with its test and a walkthrough with the account of the profile concerned.

## Stack and code

- Laravel 12, Inertia 2, React 19, TypeScript, Tailwind 4, SQLite locally. No new dependency without a written reason in `docs/project/ARCHITECTURE_DECISIONS.md`.
- Permissions: **always** through `App\Support\Access` (`allows($module, $action)`, `projects()` for the scope) and the `module:<key>,<C|L|M|S|V>` middleware. Hiding a button is never a control.
- The general administrator has no `V` right on business data. The DG has no technical interface.
- Business rules live in `app/Services` (`Portfolio`, `Mailroom`, `ProjectRules`, `Workflows`…); controllers stay thin.
- Amounts in exact decimal with `App\Support\Money`, never floats in a rule. Currencies: store the original amount, the rate, the rate date and the FCFA equivalent; aggregate in FCFA.
- Validated data: changed only after a reasoned reopening (`ProjectRules`). Soft delete, never physical.
- Every sensitive action calls `Audit::write(...)`.
- Display: dates DD/MM/YYYY, amounts with separator and currency, through `resources/js/lib/dgf.ts`.

## Interface

- Sign-in / landing page is frozen (owner decision 30/11/2026): keep `resources/js/pages/auth/login.tsx` and `resources/js/components/dgf/entry-canvas.tsx` as they are, with the day/night photo slideshow of the Plateau (`public/brand/slides/`, credits on screen). No redesign without an explicit request.
- DGF logo: always the official colour file `public/brand/dgf.png`, in every theme and in the video; on a dark or orange background put it on a white plate. Never a white or monochrome version.
- Visual of the static mock-up `docs/maquette-statique` (owner decision 30/11/2026, replaces the « Registre » look of 25/11): Plus Jakarta Sans everywhere (titles included), page background `#ECEEEC`, white cards with 5 px radius (`.dgf-panel`), relief icon squares (`.dgf-ico`), selected menu entry and tab in green relief (`dgf-selected`), orange page band with the green wave and actions inside it on the right. Palette unchanged: orange `#E98735` (orange text `#9C5118`), green `#27865B`, text `#273142`. The tokens in `resources/css/app.css` are authoritative. Content and features stay those of the platform.
- Primary button: orange background, `#273142` text (white on orange fails AA, so the band titles stay ink). Button radius: 5 px (15 px only on the frozen sign-in page).
- Reuse `resources/js/components/dgf/` (`registre.tsx`, `form.tsx`, `kpi.tsx`, `count-up.tsx`) before creating a component.
- Every fixed colour has its `dark:` variant: every page stays legible in dark mode.
- Confirm irreversible actions (deletion, validation, rejection). No decorative or no-op control.
- Do not copy the look of DGPSP or CI-ENERGIES.
- Skills: `dgf-domain` before any business rule, `dgf-design` for the visual identity. If they conflict with `apple-design`, the DGF identity wins.

## Documentation

- Handover: `docs/project/CLAUDE_PROGRESS.md`, updated at the end of a session or when the context nears its limit.
- Requirements: `docs/project/REQUIREMENTS_TRACEABILITY.md`; update status and test at every delivery.
- Architecture: `docs/project/ARCHITECTURE.md`, `docs/project/ARCHITECTURE_DECISIONS.md`. Interface: `docs/project/DESIGN_SYSTEM.md`.

## Git

- ACS standard: `feature/*` or `fix/*` → `dev` → `preprod` → `main`, no direct commit to `preprod` or `main`. No environment badge in the header (owner request of 02/12/2026: the dotted « DEV » marker is removed). Remote: `ACS-Access-Technology/DGF` (private).
