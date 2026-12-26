#!/bin/sh
set -eu
umask 077
root=${FIN_ROOT:-/var/lib/fin}
case "$root" in /|''|*/../*|*/..) exit 1;; /*) ;; *) exit 1;; esac
mkdir -p "$root"
[ ! -L "$root" ] && [ "$(stat -c %u "$root")" = "$(id -u)" ] || exit 1
chmod 700 "$root"
[ "$(df -Pk "$root" | awk 'END{print $4}')" -ge 1048576 ] || { echo 'Need 1 GiB free'; exit 1; }
for d in backup-status postgres receipts loans loans/documents reports backups backups/staging config logs tmp; do
  dir=$root/$d
  [ ! -L "$dir" ] || exit 1
  mkdir -p "$dir"
  chmod 700 "$dir"
  [ -w "$dir" ] || exit 1
done
if [ "$(id -u)" = 0 ]; then
  chown 0:0 "$root"/backups "$root"/backups/staging "$root"/backup-status
  chmod 755 "$root"/backup-status
  chown 10001:10001 "$root"/config "$root"/receipts "$root"/loans "$root"/loans/documents "$root"/reports "$root"/logs "$root"/tmp
fi
