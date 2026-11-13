# Implementation prompt for Cursor (use Plan, then Agent)

Implement only the specific phase or feature that the user has approved from `docs/analysis/POC_IMPLEMENTATION_PLAN.md`.

Before editing:
1. Re-read the relevant approved requirement and its exact source document/page/section.
2. Inspect the current implementation and identify reusable routes, components, services, models, validators, and tests.
3. State the exact files you intend to modify and the behavior that will change.
4. Identify permissions, validation, audit-trail implications, failure states, and acceptance tests for this change.

Implementation requirements:
- Follow the existing stack, architecture, naming, and established project conventions.
- Implement the complete user journey, not just the visible interface. Ensure backend/API authorization and validation where applicable.
- Keep the change focused. Do not refactor unrelated modules or alter unrelated design patterns.
- Do not create fake integrations. Clearly label any POC simulation and use synthetic data.
- Ensure every visible button, link, dropdown, form, filter, modal, and table action has a working and appropriate behavior.
- Include loading, empty, success, error, and unauthorized states where relevant.
- Preserve traceability for consequential actions in accordance with documented requirements.
- Add or update relevant tests and documentation.

Verification before completion:
1. Run the most relevant automated tests.
2. Run lint, type-check, and production build where available.
3. Check the main user journey and role restrictions for the feature.
4. Review the Git diff for unintended changes, leaked secrets, temporary files, or unrelated formatting.
5. Report the source requirements implemented, files changed, tests and commands run, results, known limitations, and questions still requiring DGF validation.

Do not claim completion for checks that were not run. Do not deploy, reset databases, delete records, or run destructive commands without explicit approval.
