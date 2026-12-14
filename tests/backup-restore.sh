#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
drill="$(mktemp -d)"
container=''
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null; fi
  rm -rf -- "$drill"
}
trap cleanup EXIT
umask 077

container="$(docker run --detach --network none --env POSTGRES_HOST_AUTH_METHOD=trust "${POSTGRES_DRILL_IMAGE:-postgres:17-alpine}")"
for ((attempt=0; attempt<30; attempt++)); do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null
docker exec "$container" createdb -U postgres source_test
docker exec "$container" createdb -U postgres restore_test
source_db() { docker exec -i "$container" psql -X -U postgres -d source_test -v ON_ERROR_STOP=1 "$@"; }
restore_db() { docker exec -i "$container" psql -X -U postgres -d restore_test -v ON_ERROR_STOP=1 "$@"; }

# Minimal Supabase compatibility for the isolated migration and restore targets.
source_db >/dev/null <<'SQL'
create role anon;
create role authenticated;
create role service_role;
create schema extensions;
create extension pgcrypto with schema extensions;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to authenticated;
create schema storage;
create table storage.objects(id uuid primary key,name text);
insert into storage.objects values ('60000000-0000-4000-8000-000000000001','fixture.txt');
SQL
for migration in "$root"/supabase/migrations/*.sql; do
  source_db < "$migration" >/dev/null
done
for suite in "$root"/tests/*.sql; do
  source_db < "$suite" >/dev/null
  printf 'PostgreSQL 17 suite passed: %s\n' "$(basename "$suite")"
done
# This database is private to the disposable container. Keep its fixtures for the backup drill.
sed '$s/^rollback;$/commit;/' "$root/tests/database.sql" | source_db >/dev/null

age-keygen -o "$drill/recipient.key" >/dev/null 2>&1
export BACKUP_AGE_RECIPIENT="$(age-keygen -y "$drill/recipient.key")"
export SUPABASE_DB_URL='postgresql://postgres@/source_test'
export BACKUP_DRILL_CONTAINER="$container"

# Run the matching pg_dump 17 inside the container over its local socket.
cat > "$drill/pg_dump" <<'DUMP'
#!/usr/bin/env bash
set -euo pipefail
exec docker exec "$BACKUP_DRILL_CONTAINER" pg_dump "$@"
DUMP
chmod 700 "$drill/pg_dump"
PATH="$drill:$PATH" bash "$root/scripts/backup.sh" "$drill/backup.dump.age"

age --decrypt --identity "$drill/recipient.key" "$drill/backup.dump.age" |
  docker exec -i "$container" pg_restore -U postgres --dbname=restore_test \
    --clean --if-exists --no-owner --no-acl --exit-on-error --single-transaction

fingerprint="select json_build_array(
  (select count(*) from auth.users),
  (select count(*) from storage.objects),
  (select count(*) from public.workspaces),
  (select count(*) from public.public_campaigns),
  (select count(*) from public.consent_events where decision='withdrawn'),
  (select count(*) from private.replication_outbox)
);"
before="$(source_db -Atc "$fingerprint")"
after="$(restore_db -Atc "$fingerprint")"
[[ "$before" == "$after" && "$after" == '[3, 1, 2, 2, 1,'* ]]
printf 'PostgreSQL 17 encrypted restore verified: %s\n' "$after"
