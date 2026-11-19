# DGF — plateforme de suivi des projets et programmes (POC)

Preuve de concept pour la **Direction Générale des Financements** de Côte d'Ivoire. Utilisateur opérationnel principal : la **DSEPPP**. Maître d'œuvre : ACS Group.
Source fonctionnelle unique : `Cahier Des Charges fonctionnel -DGF v1.docx` (racine).

## Règles impératives

- IMPORTANT : ne jamais inventer une règle, un rôle, un délai, une formule ou une intégration absents du CDC. Consigner la question dans `docs/analyse/07-questions-a-arbitrer.md`.
- Ne jamais présenter une intégration (SIGOBE, SIGOMAP, LDAP, signature qualifiée…) comme active. Une simulation est étiquetée « démonstration ».
- Données de démonstration fictives, marquées `is_demo` et « démonstration » ; aucune donnée réelle dans le code, les fixtures, les captures ou les journaux.
- IMPORTANT : aucune commande destructive sur la base (`migrate:fresh`, `db:wipe`) sans accord explicite. Le jeu de démo s'ajoute avec les seeders `Demo*Seeder`, idempotents (ex. `php artisan db:seed --class=DemoPortfolioSeeder`).
- `DGF_DEMO_LOGIN` ne vaut jamais `true` en préproduction ni en production.
- Langue : échanges avec l'utilisateur et interface en français. Un fichier d'instructions destiné à un agent IA s'écrit en anglais, sauf demande contraire.

## Lancer

- `composer run dev` : serveur, file d'attente, journaux et Vite.
- Sans Vite : `php artisan serve`, puis `npm run build` après chaque modification du front.
- Pages blanches : un fichier `public/hot` laissé par un autre projet Vite ; le supprimer.
- Connexion de démonstration : onglet « Démonstration » de la page de connexion (`DGF_DEMO_LOGIN=true` en local uniquement).

## Vérifier

```bash
php artisan test     # doit rester au vert
npm run build        # doit passer
npx tsc --noEmit     # seules 3 erreurs connues du starter : register, reset-password, welcome
```

- Commande `/verifier` : tests, build, captures.
- Un test par règle de gestion ou par profil ajouté. Un module n'est terminé qu'avec son test et une traversée avec le compte du profil concerné.

## Pile et code

- Laravel 12, Inertia 2, React 19, TypeScript, Tailwind 4, SQLite en local. Pas de nouvelle dépendance sans motif écrit dans `docs/project/ARCHITECTURE_DECISIONS.md`.
- Droits : **toujours** via `App\Support\Access` (`allows($module, $action)`, `projects()` pour le périmètre) et le middleware `module:<clé>,<C|L|M|S|V>`. Masquer un bouton n'est jamais un contrôle.
- L'administrateur général n'a aucun droit `V` sur les données métier. Le DG n'a pas d'interface technique.
- Règles métier dans `app/Services` (`Portfolio`, `Mailroom`, `ProjectRules`, `Workflows`…), contrôleurs minces.
- Montants en décimal exact avec `App\Support\Money`, jamais en flottant dans une règle. Devises : stocker le montant d'origine, le taux, la date du taux et la contre-valeur FCFA ; agréger en FCFA.
- Donnée validée : modification seulement après réouverture motivée (`ProjectRules`). Suppression logique, jamais physique.
- Chaque action sensible écrit `Audit::write(...)`.
- Affichage : dates JJ/MM/AAAA, montants avec séparateur et devise, via `resources/js/lib/dgf.ts`.

## Interface

- Identité « Registre » : orange `#E98735` (texte orange `#9C5118`), vert `#27865B` réservé aux états, fond `#F8F7F4`, texte `#273142`. Les jetons de `resources/css/app.css` font foi.
- Bouton principal : fond orange, texte `#273142` (le blanc sur orange échoue en AA). Rayon des boutons : 15 px.
- Réutiliser `resources/js/components/dgf/` (`registre.tsx`, `form.tsx`, `kpi.tsx`, `count-up.tsx`) avant de créer un composant.
- Toute couleur fixe a sa variante `dark:` : chaque page reste lisible en mode sombre.
- Confirmer les actions irréversibles (suppression, validation, rejet). Aucun contrôle décoratif ou sans effet.
- Ne pas copier l'apparence de DGPSP ni de CI-ENERGIES.
- Skills : `dgf-domain` avant toute règle métier, `dgf-design` pour l'identité visuelle. En cas de conflit avec `apple-design`, l'identité DGF prime.

## Documentation

- Reprise : `docs/project/CLAUDE_PROGRESS.md`, à mettre à jour en fin de session ou quand le contexte approche sa limite.
- Exigences : `docs/project/REQUIREMENTS_TRACEABILITY.md` ; mettre à jour le statut et le test à chaque livraison.
- Architecture : `docs/project/ARCHITECTURE.md`, `docs/project/ARCHITECTURE_DECISIONS.md`. Interface : `docs/project/DESIGN_SYSTEM.md`.

## Git

- Standard ACS : `feature/*` ou `fix/*` → `dev` → `preprod` → `main`, sans commit direct sur `preprod` ni `main`. Marqueur `DEV` / `PRÉPROD` hors production. Dépôt propre au dossier DGF.
