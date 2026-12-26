#!/usr/bin/env bash
# Run only against the disposable README PostgreSQL container after Playwright.
set -euo pipefail
umask 077
: "${FIN_ROOT:?Set the disposable absolute test root}"
[[ "$FIN_ROOT" == /tmp/* && "$FIN_ROOT" != *..* ]] || exit 1
export TEST_DATABASE=${TEST_DATABASE:-postgres} FIN_LOCAL_TEST=1
case "$TEST_DATABASE" in postgres|t[0-9]*) ;; *) exit 1 ;; esac
photo=$(docker exec "${TEST_CONTAINER:-fin-test}" psql -U postgres -d "$TEST_DATABASE" -Atc 'select path from receipts limit 1')
test -n "$photo" && test -f "$FIN_ROOT/receipts/$photo" || exit 1
tmp=$(mktemp -d)
export RESTIC_CACHE_DIR=$tmp/cache RESTIC_REPOSITORY=$tmp/repo RESTIC_PASSWORD_FILE=$tmp/key
openssl rand -hex 32 > "$RESTIC_PASSWORD_FILE"
restic init
bash infra/backup.sh backup
bash infra/backup.sh verify
test -s "$FIN_ROOT/backup-status/backup.verified"
