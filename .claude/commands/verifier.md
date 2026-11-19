---
description: Vérifie le dépôt DGF (tests, build, types) et met à jour la traçabilité
---

Exécute dans l'ordre et rapporte les résultats réels, sans rien embellir :

1. `php artisan test` : nombre de tests et d'échecs. En cas d'échec, montre la sortie et ne corrige que ce que le changement en cours a cassé.
2. `npm run build` : succès ou erreur.
3. `npx tsc --noEmit` : seules les 3 erreurs connues du starter (`auth/register.tsx`, `auth/reset-password.tsx`, `welcome.tsx`) sont tolérées ; toute autre erreur est une régression.
4. Si des écrans ont changé et que l'application tourne sur http://127.0.0.1:8000 : capture à 1440 px et 390 px des pages touchées, avec un compte de chaque profil concerné, puis regarde les images.
5. Mets à jour, pour les exigences touchées, le statut et le test dans `docs/project/REQUIREMENTS_TRACEABILITY.md`, puis complète `docs/project/CLAUDE_PROGRESS.md`.

$ARGUMENTS
