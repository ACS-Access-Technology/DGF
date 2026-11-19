#!/bin/sh
# Démarrage du conteneur (Render). Le disque est éphémère : en production la base
# Laravel est externe (DB_URL, PostgreSQL) ; SQLite ne sert qu'aux essais locaux de l'image.
# Exécuté en www-data (USER du Dockerfile) : storage, bootstrap/cache et database lui appartiennent.
set -e
cd /var/www/html
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    touch database/database.sqlite
fi
php artisan migrate --force --no-interaction
php artisan config:cache
php artisan route:cache
php artisan view:cache
exec "$@"
