#!/bin/sh
# Démarrage du conteneur (Render). Le disque est éphémère : en production la base
# Laravel est externe (DB_URL, PostgreSQL) ; SQLite ne sert qu'aux essais locaux de l'image.
# Exécuté en www-data (USER du Dockerfile) : storage, bootstrap/cache et database lui appartiennent.
set -e
cd /var/www/html
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    touch database/database.sqlite
fi
# Render génère APP_KEY en base64 brut : Laravel attend le préfixe « base64: ».
case "${APP_KEY:-}" in
    ''|base64:*) ;;
    *) export APP_KEY="base64:${APP_KEY}" ;;
esac
php artisan migrate --force --no-interaction
# Environnement de recette : jeu de données peuplé une seule fois, sur base vide.
if [ "${DGF_SEED_DEMO:-false}" = "true" ]; then
    php artisan dgf:seed-demo --no-interaction
fi
php artisan config:cache
php artisan route:cache
php artisan view:cache
exec "$@"
