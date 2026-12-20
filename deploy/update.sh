#!/usr/bin/env bash
# Обновление сайта на сервере до последней версии из GitHub:
#
#   sudo /srv/pgchurch/deploy/update.sh
#
# Скачивает код, обновляет зависимости бэка, применяет миграции и пересобирает фронт.
set -euo pipefail

APP_DIR=/srv/pgchurch
APP_USER=deploy

step() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

# Всё делается от имени пользователя сайта, чтобы файлы не становились root-овыми. От root — только nginx:
# правила сайта лежат в репозитории (deploy/nginx-site.conf) и применяются после обновления кода.
if [ "$(id -un)" != "$APP_USER" ]; then
    sudo -u "$APP_USER" -H "$0" "$@"

    step "nginx"
    if grep -qs 'deploy/nginx-site.conf' /etc/nginx/sites-available/pgchurch; then
        nginx -t -q || { echo "nginx -t нашёл ошибку в конфиге — nginx не перезагружен, сайт работает по-старому." >&2; exit 1; }
        systemctl reload nginx
    else
        echo "Конфиг nginx записан старой версией install.sh: превью ссылок в мессенджерах, sitemap.xml и robots.txt не работают."
        echo "Запустите install.sh ещё раз с тем же доменом и почтой — он перепишет конфиг nginx, пароли и данные не тронет."
    fi

    printf '\n\033[1;32mСайт обновлён.\033[0m\n'
    exit
fi

cd "$APP_DIR"

step "Код из GitHub"
git pull --ff-only

step "Бэкенд"
docker build --network host -q -t pgchurch-app --build-arg UID="$(id -u)" --build-arg GID="$(id -g)" -f docker/php/Dockerfile .
docker compose run --rm -T app composer install --no-dev --optimize-autoloader --no-interaction --quiet
docker compose up -d
docker compose exec -T app php artisan migrate --force
docker compose exec -T app php artisan db:seed --class=SettingSeeder --force
# Сборник: добавляются только новые песни, правки из админки не затираются.
docker compose exec -T app php artisan songs:import
# Ключи push-уведомлений создаются один раз; существующие команда не трогает.
docker compose exec -T app php artisan push:keys
docker compose exec -T app php artisan optimize

step "Фронтенд"
API_URL=$(grep '^APP_URL=' backend/.env | cut -d= -f2-)
docker run --rm --network host -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD/frontend":/app -w /app \
    -e VITE_API_URL="$API_URL/api/v1" node:22-alpine sh -c 'npm ci --no-audit --no-fund && npm run build'
