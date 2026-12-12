#!/bin/sh
# Usage (Docker): docker exec -i <mariadb-container> mariadb -uroot -p<password> <database> < scripts/seed-weak-password-user.sql
# Usage (local):  mysql -uroot -p orangehrm_mysql < scripts/seed-weak-password-user.sql
mysql -uroot -proot orangehrm_mysql < "$(dirname "$0")/seed-weak-password-user.sql"
