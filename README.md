# Plateforme DGF — preuve de concept

Direction Générale des Financements. Le suivi opérationnel est celui de la DSEPPP. Le lot livré est le lot P1 du cahier des charges v1.0. Les modules 6 à 15 s’affichent comme planifiés.

L’analyse est dans `docs/analyse/`. Les écarts et les questions ouvertes y sont consignés.

## Démarrage

```bash
composer install
npm install
npm run build
php artisan migrate --seed
php artisan serve
```

Les comptes de démonstration sont fictifs. Leur mot de passe est la valeur `DEMO_PASSWORD` de `.env.example`. Les rôles soumis au double facteur affichent un code de démonstration sur l’écran de vérification lorsque `APP_DEBUG=true`.

Exemples : `dg@dgf.demo`, `directeur@dgf.demo`, `chef.projet@dgf.demo`, `ugp@dgf.demo`, `ptf@dgf.demo`.

## Vérification

```bash
php artisan test
```
