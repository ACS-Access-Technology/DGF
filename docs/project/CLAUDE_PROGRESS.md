# Point de reprise — Claude Code

## 18/11/2026 — état

Fait et commité (branche `feature/design-system-dgf`, 58 tests au vert) :
- Barre latérale blanche à icônes (repli, badges, carte d'aide, survol orange/vert alterné, variante sombre lumineuse) ; plus d'icône IA ; grades du cycle de vie foncés.
- Indicateurs refaits (`IndicatorController` + `pages/indicateurs/index.tsx`, `IndicatorsTest`) : 8 filtres, vues financière/opérationnelle, jauges, prévu/réalisé, courbe cumulée, carte de chaleur, comparaisons, forage, référentiel avec historique, CSV filtré, PDF par impression.
- Courriers refaits (`App\Services\Mailroom`, migration `2026_11_18_200000`, `DemoMailroomSeeder`, `CorrespondenceTest`) : registres, tableau de bord, imputation multiple, réaffectation motivée, traitement par agent, visa, modèles, envoi, accusé imprimable, rappels `dgf:courriers`. Hypothèses Q17 à Q21.
- Palette adoucie (orange `#E98735`/`#F19A50`, vert `#27865B`, fond `#F8F7F4`, texte encre sur orange pour l'AA). **Ne pas revenir au brun foncé, ne pas tout passer en blanc** (demande explicite).
- Débordements : détecteur automatique `overflow.cjs` (scratchpad) ; aucune page du menu ne déborde à 1920/1600/1366/1024/768/390.
- Modules 10 (cartographie), 11 à 15 (rapports, présences, RH, logistique, informatique) réels : migration `2026_11_18_100000`, contrôleurs, `DemoP3Seeder`, `P3RulesTest`.
- Service partagé `App\Services\Portfolio` (chiffres par projet) utilisé par le tableau de bord et Projets.
- Projets : nouvel écran portefeuille + répertoire (cartes/tableau, 8 filtres serveur, tri, pagination, export CSV filtré), `ProjectPortfolioTest`.

**Reste de la demande « quatre modules » (à faire dans cet ordre) :**
1. Projets : fiche projet en onglets (aperçu, conventions + composition du financement, PTBA, exécution financière, conditions, risques, documents/parties prenantes/courriers liés, clôture, frise du cycle de vie). Le serveur (`ProjectController@show` et actions) existe ; seule `pages/projets/show.tsx` (244 lignes, ancien style) est à refaire.
2. ~~Indicateurs~~ (fait) : filtres (période, projet, programme, bailleur, ministère, secteur, statut, zone), vues financière/opérationnelle, courbes, cartes de chaleur, forage bailleur → convention → projet → décaissements, référentiel avec historique, exports PDF/Excel/CSV. Indicateurs 6 et 10 restent « méthode à arbitrer ».
3. ~~Courriers~~ (fait) : registres entrant/sortant/interne, accusé de réception, références multiples (COU-04), imputation multiple et réaffectation historisée, notes internes avec circuit, modèles, suivi d'envoi, tableau de bord et délais par service, notifications (imputation, échéance, retard, validation, clôture). Pas de signature qualifiée (COU-10 : prestataire agréé requis).
4. Alertes : sévérité, catégories (projet, financement, marchés/ANO, courriers, indicateurs, recommandations), détail avec historique, affectation, action corrective, statuts nouvelle/prise en compte/traitée, unicité, synthèse hebdomadaire **filtrée par périmètre** (corrige le défaut D-01) avec journal des envois.
5. Intégrations croisées et traversée finale par profil.

Points ouverts : `npm audit` signale 24 vulnérabilités héritées du starter (à traiter avant la préproduction) ; niveaux administratifs de la carte limités aux régions (pas de contours départementaux libres en local) ; mode hors connexion (PRE-03, MIS-05) non fait.

## Session 1 (suite), 13/11/2026 — demandes de l'utilisateur encore ouvertes

Faites et commitées : connexion (photo aérienne CC0 du Plateau, logo blanc transparent, couleurs CI, profils de démo en cartes, accès vérifiés pour les 14 profils, 419 et 2FA fiabilisés) ; plateforme dans les couleurs de la connexion (orange profond légèrement désaturé, à ne pas éclaircir davantage), icônes de modules (`resources/js/lib/modules.ts`), trajectoire en chevrons, portefeuille limité à 10 lignes avec « Voir plus ».

**À faire, dans cet ordre (demandé explicitement) :**
1. Pages hors tableau de bord encore plates : appliquer `PageHead` (icône de module) et panneaux arrondis à Projets (liste, fiche), Courriers, Indicateurs, Alertes, Notifications, Recherche.
2. **Administration** : refonte complète (cohérence, onglets, cartes, pas de formulaires empilés).
3. **GED** : visuel innovant (arborescence, vignettes par type, aperçu, versions, partage).
4. **Modules P2 (6–10) et P3 (11–15) vides** : les implémenter réellement à partir du CDC (§ 5.6 à 5.15). Modèles, migrations, seeders de démonstration, pages avec règles métier (ANO 21 jours, exonérations, contrepartie, missions et ordres de mission, réunions et décisions, cartographie, rapports, présences QR, RH congés, logistique stocks, tickets). Données par défaut générées et étiquetées démonstration.
5. Photo de connexion : l'utilisateur voulait la Tour F visible dans une vue globale ; aucune photo libre trouvée ne combine les deux (la vue retenue est prise depuis la Tour F). Demander une photo officielle si besoin.

## État au 13/11/2026 (fin de session 1)

Branche `feature/design-system-dgf` (depuis `dev`), dépôt local propre au projet, sans remote.

### Fait

- Reprise : inventaire, lecture intégrale du CDC (156 exigences), revue de DGPSP, CI-ENERGIES et WRAP.
- Sécurité : `/connexion-directe` fermée par défaut (`DGF_DEMO_LOGIN`) ; test `DemoLoginTest`.
- Calcul : indicateurs 1 à 5 en contre-valeur FCFA (cumul de devises corrigé) ; test multi-devises.
- `DemoPortfolioSeeder` : 16 projets fictifs supplémentaires, additif et idempotent.
- Design system « Registre » : jetons, polices locales, composants `components/dgf/registre.tsx`.
- Barre latérale par lot, en-tête (environnement, alertes, notifications), connexion.
- Tableaux de bord par profil (`DashboardController`, `pages/dashboard.tsx`) ; test `DashboardProfilesTest`.
- Commande planifiée `dgf:indicators`.
- Documentation `docs/project/*`, `CLAUDE.md`, `.claude/`.

### Fichiers principaux modifiés

`app/Http/Controllers/DashboardController.php`, `app/Services/IndicatorCalculator.php`, `app/Support/Access.php`, `app/Http/Middleware/HandleInertiaRequests.php`, `app/Http/Controllers/Auth/AuthenticatedSessionController.php`, `config/dgf.php`, `routes/console.php`, `database/seeders/DemoPortfolioSeeder.php`, `resources/css/app.css`, `resources/js/{lib/dgf.ts,components/dgf/registre.tsx,components/app-sidebar*.tsx,components/app-logo.tsx,pages/dashboard.tsx,pages/auth/login.tsx}`, `resources/views/app.blade.php`.

### Vérifications exécutées

- `php artisan test` : 39 tests, 165 assertions, tous au vert.
- `npm run build` : OK.
- `npx tsc --noEmit` : 3 erreurs **préexistantes** dans des fichiers du starter non touchés (`auth/register.tsx`, `auth/reset-password.tsx`, `welcome.tsx`).
- Captures Playwright (Chromium local) : connexion, tableau de bord DG en 1440 px et 390 px, Chef de projet, S&E.

### Défauts et dettes ouverts

| ID | Constat | Où |
|---|---|---|
| D-01 | `Alerts::digest()` notifie à chacun le total global des alertes, sans filtrer son périmètre | `app/Services/Alerts.php` |
| D-02 | `Alerts::refresh()` écrit à chaque affichage du tableau de bord | `DashboardController` (commentaire `shortcut:`) |
| D-03 | `TwoFactorController::confirm` renvoie un 422 brut au lieu d'une erreur de formulaire | `app/Http/Controllers/TwoFactorController.php` |
| D-04 | Écrans projets, documents, courriers, administration, alertes et indicateurs encore à l'ancien style, avec des props `any` | `resources/js/pages/*` |
| D-05 | 3 erreurs TypeScript préexistantes du starter | voir ci-dessus |
| D-06 | Pas de remote, pas de CI | — |
| D-07 | `public/hot` obsolète pointait vers un serveur Vite d'un autre projet : déplacé. Relancer `npm run dev` le recrée | — |
| D-08 | 58 exigences P1 « déclaré livré » non rejouées | `REQUIREMENTS_TRACEABILITY.md` |

### Prochaines tâches concrètes

1. Refondre la fiche projet (`pages/projets/show.tsx`, 244 lignes) avec `LifecycleThread`, `ExecutionBar` par convention et sections typées.
2. Refondre la liste des projets ; ajouter les filtres bailleur et région.
3. Corriger D-01 avec un test de périmètre.
4. Écrire les tests des règles de gestion § 5.4 restantes.
5. Créer le dépôt GitHub et la CI après accord de l'utilisateur.

## Commandes utiles

```bash
php artisan test
npm run build
php artisan db:seed --class=DemoPortfolioSeeder   # additif, sur une base existante
php artisan dgf:alerts && php artisan dgf:indicators
```
