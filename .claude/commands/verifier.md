---
description: Verify the DGF repository (tests, build, types) and update traceability
---

Run in this order and report the real results, without embellishing:

1. `php artisan test`: number of tests and failures. On failure, show the output and fix only what the current change broke.
2. `npm run build`: success or error.
3. `npx tsc --noEmit`: only the 3 known starter errors (`auth/register.tsx`, `auth/reset-password.tsx`, `welcome.tsx`) are tolerated; any other error is a regression.
4. If screens changed and the app runs on http://127.0.0.1:8000: screenshot the touched pages at 1440 px and 390 px, with an account of each profile concerned, then look at the images.
5. For the requirements touched, update status and test in `docs/project/REQUIREMENTS_TRACEABILITY.md`, then complete `docs/project/CLAUDE_PROGRESS.md`.

Report to the user in French.

$ARGUMENTS
