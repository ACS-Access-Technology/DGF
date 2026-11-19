# Plateforme DGF — preuve de concept

Direction Générale des Financements. Le suivi opérationnel est celui de la DSEPPP. Le lot livré est le lot P1 du cahier des charges v1.0. Les modules 6 à 15 s’affichent comme planifiés.

Documentation de référence : `docs/project/` (vue d’ensemble, traçabilité des 156 exigences, architecture, design system « Registre », feuille de route, point de reprise). Analyse initiale et questions à arbitrer : `docs/analyse/`.

## Démarrage

```bash
composer install
npm install
npm run build
php artisan migrate --seed
php artisan serve
```

Le seeder crée 14 comptes fictifs et 18 projets fictifs. Sur une base existante, `php artisan db:seed --class=DemoPortfolioSeeder` ajoute le portefeuille sans rien effacer.

La connexion directe aux profils de démonstration exige `DGF_DEMO_LOGIN=true` (local uniquement, jamais en préproduction ni en production). Les comptes de démonstration sont fictifs. Leur mot de passe est la valeur `DEMO_PASSWORD` de `.env.example`. Les rôles soumis au double facteur affichent un code de démonstration sur l’écran de vérification lorsque `APP_DEBUG=true`.

Exemples : `dg@dgf.demo`, `directeur@dgf.demo`, `chef.projet@dgf.demo`, `ugp@dgf.demo`, `ptf@dgf.demo`.

## Vérification

```bash
php artisan test
```
