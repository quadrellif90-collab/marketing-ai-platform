#!/usr/bin/env bash
set -euo pipefail

: "${SUPABASE_DB_URL:?Set the database connection URL}"
: "${BACKUP_AGE_RECIPIENT:?Set the age public recipient}"
if [[ $# != 1 || "$1" != *.age || -e "$1" ]]; then
  printf '%s\n' 'Usage: bash scripts/backup.sh new-backup.dump.age' >&2
  exit 2
fi
umask 077
partial="$(mktemp "${1}.XXXXXX")"
trap 'rm -f -- "$partial"' EXIT
PGSSLMODE="${PGSSLMODE:-verify-full}" pg_dump --dbname="$SUPABASE_DB_URL" --format=custom --no-owner --no-acl \
  --schema=public --schema=private --schema=auth --schema=storage \
  | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$partial"
test -s "$partial"
ln -- "$partial" "$1"
