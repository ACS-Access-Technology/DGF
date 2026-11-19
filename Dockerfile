# Image Docker de la plateforme DGF (Render) : Apache + PHP 8.4, assets Vite compilés à la construction.
# Modèle : ACSPark (standard ACS Group).

FROM node:22-alpine AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.js tsconfig.json components.json ./
COPY resources ./resources
COPY public ./public
RUN npm run build

FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --ignore-platform-reqs
COPY . .
RUN composer dump-autoload --optimize --classmap-authoritative --no-dev

# Version PHP épinglée (comme ACSPark) : jamais d'étiquette flottante.
FROM php:8.4.27-apache
RUN apt-get update \
    && apt-get install -y --no-install-recommends libicu-dev libsqlite3-dev libpq-dev \
    && docker-php-ext-install intl pdo_sqlite pdo_pgsql bcmath opcache \
    && rm -rf /var/lib/apt/lists/* \
    && a2enmod rewrite headers \
    && sed -i "s/^Listen 80$//" /etc/apache2/ports.conf \
    && sed -i 's|^\(\s*Alias /icons/\)|#\1|' /etc/apache2/mods-available/alias.conf
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/dgf.ini

WORKDIR /var/www/html
COPY --from=vendor /app ./
COPY --from=assets /app/public/build ./public/build
RUN rm -f .env .env.* public/hot \
    && chown -R www-data:www-data storage bootstrap/cache database

COPY docker/entrypoint.sh /usr/local/bin/dgf-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/dgf-entrypoint && chmod +x /usr/local/bin/dgf-entrypoint
ENV PORT=8080
EXPOSE 8080
# Conteneur sans privilèges (Trivy DS-0002) : Apache écoute sur 8080.
USER www-data
ENTRYPOINT ["dgf-entrypoint"]
CMD ["apache2-foreground"]
