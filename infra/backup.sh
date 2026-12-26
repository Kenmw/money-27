#!/usr/bin/env bash
set -euo pipefail
umask 077
root=${FIN_ROOT:-/var/lib/fin}
: "${RESTIC_REPOSITORY:?}" "${RESTIC_PASSWORD_FILE:?}"
case "$RESTIC_REPOSITORY" in
  sftp:*) : ;;
  *) [[ ${FIN_LOCAL_TEST:-} == 1 && "$RESTIC_REPOSITORY" == /tmp/* ]] || exit 1 ;;
esac
case "${1:-}" in backup|verify) job=$1 ;; *) exit 2 ;; esac
exec 9>"$root/backups/job.lock"
flock -n 9
stage="$root/backups/staging"
status="$root/backup-status/backup"
query="select id,balance from balances order by id;select name from migrations order by name;"
paused=false
container=
cleanup(){
  result=$?
  if [[ $paused == true ]]; then docker compose start app || result=1; fi
  if [[ -n $container ]]; then docker stop "$container" >/dev/null || result=1; fi
  if [[ $result != 0 ]]; then
    date -Is > "$status.$job-failed"
    if [[ ${FIN_LOCAL_TEST:-} != 1 && ${FIN_ALERT_EMAIL:-} =~ ^[[:alnum:]_.+%-]+@[[:alnum:].-]+$ ]]; then
      printf 'To: %s\nSubject: Fin recovery job failed\n\nCheck the recovery service journal on your VM.\n' "$FIN_ALERT_EMAIL" | /usr/sbin/sendmail -t -oi || true
    fi
  fi
  exit "$result"
}
trap cleanup EXIT
case "${1:-}" in
backup)
  if [[ ${FIN_LOCAL_TEST:-} == 1 ]];then
    db=(docker exec "${TEST_CONTAINER:-fin-test}")
    user=postgres
    database=${TEST_DATABASE:?}
  else
    db=(docker compose exec -T db)
    user=fin
    database=fin
    paused=true
    docker compose stop app
  fi
  "${db[@]}" pg_dump -U "$user" -Fc "$database" > "$stage/fin.dump"
  "${db[@]}" psql -XAt -v ON_ERROR_STOP=1 -U "$user" -d "$database" -c "$query" > "$stage/state"
  cd "$root"
  find receipts loans/documents reports backups/staging/fin.dump backups/staging/state -type f -print0 | sort -z | xargs -0 sha256sum > "$stage/checksums"
  cd - >/dev/null
  (cd "$root" && restic backup --tag fin backups/staging receipts loans/documents reports)
  if [[ $paused == true ]]; then docker compose start app; paused=false; fi
  restic forget --tag fin --keep-weekly 8 --keep-monthly 12 --prune
  restic check
  date -Is > "$status.success"
  ;;
verify)
  target=$(mktemp -d "$root/backups/drill.XXXXXXXX")
  restic restore latest --tag fin --target "$target" --verify
  cd "$target"
  sha256sum -c backups/staging/checksums
  container=$(docker run -d --rm --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
  for i in {1..60};do
    docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null && break
    sleep 1
  done
  docker exec -i "$container" pg_restore --no-owner --no-acl -U postgres -d postgres --exit-on-error < backups/staging/fin.dump
  docker exec "$container" psql -XAt -v ON_ERROR_STOP=1 -U postgres -c "$query" | cmp - backups/staging/state
  cd /
  find "$target" -depth -delete
  date -Is > "$status.verified"
  ;;
*) exit 2 ;;
esac
