#!/usr/bin/env bash
set -euo pipefail
umask 077
root=${FIN_ROOT:?}
[[ $root = /* && $root != / && $(realpath "$root") = "$root" ]]
: "${RESTIC_REPOSITORY:?}" "${RESTIC_PASSWORD_FILE:?}"
case "$RESTIC_REPOSITORY" in
  /*) ;;
  sftp:*) ;;
  *) exit 1 ;;
esac
case "${1:-}" in backup|verify|offsite) job=$1 ;; *) exit 2 ;; esac
exec 9>"$root/backups/job.lock"
flock -n 9
status="$root/backup-status/backup"
query="select id,balance from balances order by id;select name from migrations order by name;select count(*),sum(value) from postings;select count(*) from journal;select count(*) from receipts;"
paused=false
container=
work=$(mktemp -d /dev/shm/fin.XXXXXXXXXX)
cleanup(){
  result=$?
  trap - EXIT
  if [[ $paused == true ]]; then docker compose start app || result=1; fi
  if [[ -n $container ]]; then docker stop "$container" >/dev/null || result=1; fi
  if [[ $work == /dev/shm/fin.?????????? ]]; then find "$work" -depth -delete || result=1; fi
  if [[ $result != 0 ]]; then date -Is > "$status.$job-failed"; fi
  exit "$result"
}
trap cleanup EXIT
trap 'exit 1' TERM INT HUP
[[ $(stat -f -c %T "$work") == tmpfs ]]
export RESTIC_CACHE_DIR="$work/cache"
mkdir "$work/staging"
if [[ ${FIN_LOCAL_TEST:-} == 1 ]];then
  [[ $root == /tmp/* ]]
  db=(docker exec "${TEST_CONTAINER:?}")
  user=postgres
  database=${TEST_DATABASE:?}
else
  [[ -n ${COMPOSE_PROJECT_NAME:-} && -f .env ]]
  db=(docker compose exec -T db)
  user=fin
  database=fin
  [[ $(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Source}}{{end}}{{end}}' "$(docker compose ps -q db)") == "$root/postgres" ]]
fi
case "$job" in
backup)
  if [[ ${FIN_LOCAL_TEST:-} != 1 ]];then
    cp -- .env "$work/staging/compose.env"
    paused=true
    docker compose stop app
  fi
  "${db[@]}" pg_dump -U "$user" -Fc "$database" > "$work/staging/fin.dump"
  "${db[@]}" psql -XAt -v ON_ERROR_STOP=1 -U "$user" -d "$database" -c "$query" > "$work/staging/state"
  (cd "$root" && find config receipts loans/documents reports -type f -print0 | sort -z | xargs -0 -r sha256sum > "$work/staging/checksums")
  (cd "$work" && restic backup --quiet --tag fin staging "$root/config" "$root/receipts" "$root/loans/documents" "$root/reports")
  if [[ $paused == true ]]; then docker compose start app; paused=false; fi
  restic check --quiet
  restic forget --quiet --tag fin --keep-last 5 --prune
  date -Is > "$status.success"
  ;;
offsite)
  [[ ${FIN_OFFSITE_REPOSITORY:?} == sftp:* ]]
  : "${FIN_OFFSITE_PASSWORD_FILE:?}"
  snap=$(restic snapshots --latest 1 --tag fin --json | python3 -c 'import json,sys; a=json.load(sys.stdin); assert len(a)==1; print(a[0]["id"])')
  remote=(restic --repo "$FIN_OFFSITE_REPOSITORY" --password-file "$FIN_OFFSITE_PASSWORD_FILE")
  "${remote[@]}" copy --from-repo "$RESTIC_REPOSITORY" --from-password-file "$RESTIC_PASSWORD_FILE" "$snap"
  "${remote[@]}" check
  "${remote[@]}" forget --tag fin --keep-weekly 8 --keep-monthly 12 --prune
  date -Is > "$status.offsite"
  ;;
verify)
  target="$work/restore"
  restic restore latest --tag fin --target "$target" --verify --quiet
  if [[ -s "$target/staging/checksums" ]]; then
    (cd "$target$root" && sha256sum --quiet -c "$target/staging/checksums")
  else
    test -f "$target/staging/checksums"
    test -z "$(find "$target$root" -type f -print -quit)"
  fi
  if [[ ${FIN_LOCAL_TEST:-} != 1 ]]; then test -s "$target/staging/compose.env"; fi
  restore_image=postgres:17-alpine
  if [[ ${FIN_LOCAL_TEST:-} != 1 ]]; then
    restore_image=$(docker inspect --format '{{.Image}}' "$(docker compose ps -q db)")
  fi
  container=$(docker run -d --rm --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust "$restore_image")
  for i in {1..60};do
    docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null && break
    sleep 1
  done
  docker exec -i "$container" pg_restore --no-owner --no-acl -U postgres -d postgres --exit-on-error < "$target/staging/fin.dump"
  docker exec "$container" psql -XAt -v ON_ERROR_STOP=1 -U postgres -c "$query" | cmp - "$target/staging/state"
  date -Is > "$status.verified"
  ;;
esac
