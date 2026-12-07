# ---------- Stage 1: build Vue 3 frontend ----------
FROM node:20-bookworm AS frontend
WORKDIR /build
# Repo dùng Yarn 4 (yarnPath trong .yarnrc.yml) -> gọi trực tiếp file release đi kèm repo
ENV YARN="node .yarn/releases/yarn-4.1.0.cjs"
COPY app/src/client/package.json app/src/client/yarn.lock app/src/client/.yarnrc.yml ./src/client/
COPY app/src/client/.yarn ./src/client/.yarn
RUN cd src/client && $YARN install --immutable
COPY app/src/client ./src/client
RUN mkdir -p web && cd src/client && $YARN build

# ---------- Stage 2: PHP dependencies ----------
# Không chạy composer scripts ở đây (chúng gọi ../bin/console, cần đủ extension PHP);
# Doctrine proxy được tạo ở stage runtime.
FROM composer:2 AS backend
WORKDIR /build/src
COPY app/src/composer.json app/src/composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader \
      --prefer-dist --ignore-platform-reqs
COPY app/ /build/
RUN rm -rf client && composer dump-autoload --no-dev --no-scripts --optimize --ignore-platform-reqs

# ---------- Stage 3: runtime (PHP 8.3 + Apache) ----------
FROM php:8.3-apache-bookworm

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        libfreetype6-dev libjpeg62-turbo-dev libpng-dev libzip-dev libldap2-dev libicu-dev \
        mariadb-client unzip; \
    docker-php-ext-configure gd --with-freetype --with-jpeg; \
    docker-php-ext-configure ldap --with-libdir=lib/$(uname -m)-linux-gnu/; \
    docker-php-ext-install -j"$(nproc)" gd intl pdo_mysql zip ldap opcache; \
    rm -rf /var/lib/apt/lists/*; \
    a2enmod rewrite headers; \
    mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"; \
    { echo 'upload_max_filesize=8M'; echo 'post_max_size=8M'; echo 'memory_limit=512M'; \
      echo 'opcache.memory_consumption=128'; echo 'opcache.max_accelerated_files=10000'; \
      echo 'opcache.revalidate_freq=60'; } > /usr/local/etc/php/conf.d/orangehrm.ini

WORKDIR /var/www/html
COPY --chown=www-data:www-data app/ ./
RUN rm -rf src/client installer/client/node_modules
COPY --from=backend  --chown=www-data:www-data /build/src/vendor ./src/vendor
COPY --from=frontend --chown=www-data:www-data /build/web/dist   ./web/dist

# Tạo Doctrine proxy (việc mà composer post-autoload-dump làm ở bản gốc)
RUN su -s /bin/sh www-data -c "php bin/console orm:generate-proxies && php bin/console cache:clear"

COPY docker/entrypoint.sh /usr/local/bin/orangehrm-entrypoint
COPY docker/post-install.sql /opt/orangehrm/post-install.sql
RUN chmod +x /usr/local/bin/orangehrm-entrypoint \
 && mkdir -p src/cache src/log src/config lib/confs \
 && chown -R www-data:www-data src/cache src/log src/config lib/confs installer

ENTRYPOINT ["orangehrm-entrypoint"]
CMD ["apache2-foreground"]
