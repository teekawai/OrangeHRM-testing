#!/bin/bash
# Tự động cài OrangeHRM (CLI installer) ở lần chạy đầu, sau đó chạy Apache.
set -euo pipefail

APP=/var/www/html
CONF="$APP/lib/confs/Conf.php"

DB_HOST="${DB_HOST:-db}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-orangehrm}"
DB_ROOT_PASSWORD="${DB_ROOT_PASSWORD:-root}"

echo "[orangehrm] Chờ database ${DB_HOST}:${DB_PORT} ..."
for i in $(seq 1 90); do
  if mysqladmin ping -h"$DB_HOST" -P"$DB_PORT" -uroot -p"$DB_ROOT_PASSWORD" --silent 2>/dev/null; then
    break
  fi
  sleep 2
done

if [ ! -f "$CONF" ]; then
  echo "[orangehrm] Chưa cài đặt -> chạy CLI installer"
  if mysql -h"$DB_HOST" -P"$DB_PORT" -uroot -p"$DB_ROOT_PASSWORD" -e "USE \`$DB_NAME\`" 2>/dev/null; then
    echo "[orangehrm] DB '$DB_NAME' đã tồn tại nhưng thiếu lib/confs/Conf.php."
    echo "[orangehrm] Hãy reset bằng: docker compose down -v && docker compose up -d"
    exit 1
  fi

  cat > "$APP/installer/cli_install_config.yaml" <<YAML
database:
  hostName: ${DB_HOST}
  hostPort: ${DB_PORT}
  databaseName: ${DB_NAME}
  privilegedDatabaseUser: root
  privilegedDatabasePassword: '${DB_ROOT_PASSWORD}'
  useSameDbUserForOrangeHRM: y
  orangehrmDatabaseUser: ~
  orangehrmDatabasePassword: ~
  isExistingDatabase: n
  enableDataEncryption: n
organization:
  name: '${ORG_NAME:-OrangeHRM Testing}'
  country: ${ORG_COUNTRY:-VN}
instance:
  baseUrl: ${BASE_URL:-~}
admin:
  adminUserName: '${ADMIN_USERNAME:-Admin}'
  adminPassword: '${ADMIN_PASSWORD:-Admin@Ohrm2026}'
  adminEmployeeFirstName: ${ADMIN_FIRSTNAME:-System}
  adminEmployeeLastName: ${ADMIN_LASTNAME:-Admin}
  workEmail: ${ADMIN_EMAIL:-admin@example.com}
  contactNumber: ~
  registrationConsent: false
license:
  agree: y
YAML
  chown www-data:www-data "$APP/installer/cli_install_config.yaml"

  su -s /bin/bash www-data -c "cd $APP && php installer/cli_install.php"

  if [ ! -f "$CONF" ]; then
    echo "[orangehrm] Cài đặt thất bại, xem log ở trên / src/log"; exit 1
  fi

  echo "[orangehrm] Ẩn các module ngoài phạm vi (Time, Recruitment, Performance, ...)"
  mysql -h"$DB_HOST" -P"$DB_PORT" -uroot -p"$DB_ROOT_PASSWORD" "$DB_NAME" < /opt/orangehrm/post-install.sql

  rm -f "$APP/installer/cli_install_config.yaml"
  rm -rf "$APP"/src/cache/*
  echo "[orangehrm] Cài đặt xong. Đăng nhập: ${ADMIN_USERNAME:-Admin} / ${ADMIN_PASSWORD:-Admin@Ohrm2026}"
fi

chown -R www-data:www-data "$APP/src/cache" "$APP/src/log" "$APP/src/config" "$APP/lib/confs"
exec "$@"
