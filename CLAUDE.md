# DGF — plateforme de suivi des projets et programmes (POC)

Preuve de concept pour la **Direction Générale des Financements** de Côte d'Ivoire. L'utilisateur opérationnel principal est la **DSEPPP**. Maître d'œuvre : ACS Group.
Source fonctionnelle unique : `Cahier Des Charges fonctionnel -DGF v1.docx` (racine). Ne jamais inventer une règle, un rôle, un délai, une formule ou une intégration absents du CDC : consigner une question dans `docs/analyse/07-questions-a-arbitrer.md`.

## Lire avant de coder

- Avancement et reprise : `docs/project/CLAUDE_PROGRESS.md`
- Exigences et statuts : `docs/project/REQUIREMENTS_TRACEABILITY.md` (mettre à jour le statut et le test à chaque livraison)
- Architecture et décisions : `docs/project/ARCHITECTURE.md`, `docs/project/ARCHITECTURE_DECISIONS.md`
- Interface : `docs/project/DESIGN_SYSTEM.md` et la skill `dgf-design`
- Métier : la skill `dgf-domain`
- Les règles Cursor (`.cursor/rules/`) restent valables et ne sont pas répétées ici

## Pile et conventions

- Laravel 12, Inertia 2, React 19, TypeScript, Tailwind 4. SQLite en local. Pas de nouvelle dépendance sans motif écrit dans les décisions.
- Droits : **toujours** via `App\Support\Access` (`allows($module, $action)`, `projects()` pour le périmètre) et le middleware `module:<clé>,<C|L|M|S|V>`. Masquer un bouton n'est jamais un contrôle.
- L'administrateur général n'a aucun droit `V` sur les données métier. Le DG n'a pas d'interface technique.
- Règles métier dans `app/Services`, contrôleurs minces. Montants en décimal exact avec `App\Support\Money`, jamais en flottant pour une règle.
- Devises : stocker le montant d'origine, le taux, la date du taux et la contre-valeur FCFA. Agréger en FCFA.
- Donnée validée : modification seulement après réouverture motivée (`ProjectRules`). Suppression logique, jamais physique.
- Chaque action sensible écrit `Audit::write(...)`.
- Interface en français ; dates JJ/MM/AAAA, montants avec séparateur et devise (`resources/js/lib/dgf.ts`).
- Données de démonstration fictives, marquées `is_demo` et « démonstration » ; aucune donnée réelle dans le code, les fixtures ou les captures.

## Identité visuelle « Registre »

Orange `#F47F00` et blanc dominants, vert `#009A44` rare et réservé aux états. Texte orange en `dgf-orange-ink`. Bouton principal : fond orange, texte `ink` (le blanc sur orange échoue en AA). Titres en Source Serif 4, interface en Public Sans. Réutiliser `components/dgf/registre.tsx`. Ne pas copier l'apparence de DGPSP ni de CI-ENERGIES.

## Vérifier

```bash
php artisan test          # doit rester au vert ; un test par règle de gestion ou par profil ajouté
npm run build             # doit passer
npx tsc --noEmit          # 3 erreurs connues du starter seulement
```
Commande `/verifier` : tests, build, captures. Ne jamais déclarer un module terminé sans test et sans traversée avec le compte du profil concerné.

## Git et environnements (standard ACS)

Dépôt propre au dossier DGF. Branches `feature/*` ou `fix/*` → `dev` → `preprod` → `main`, sans commit direct sur `preprod` ni `main`. Marqueur `DEV` / `PRÉPROD` hors production. `DGF_DEMO_LOGIN` ne doit jamais valoir `true` en préproduction ni en production. Pas de commande destructive sur la base (`migrate:fresh`) sans accord : le jeu de démo s'ajoute avec `php artisan db:seed --class=DemoPortfolioSeeder`.

À la fin d'une session ou quand le contexte approche sa limite : mettre à jour `docs/project/CLAUDE_PROGRESS.md`.
