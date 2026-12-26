# Fin
Single-owner MWK cash tracking. Milestone 1 preview. The annual target and current monthly category limits are independent. Expenses change cash immediately. Monthly actuals use the Blantyre purchase date from the 25th through the 24th. Earlier purchases affect cash but have no historical viewer yet. AI, email and remote backups are pending. Use synthetic data until recovery and security reviews are complete.

## Local development
Use Node 24.22.3, npm, Docker and Linux. From the project root in Bash, use a fresh disposable database and private directory. Trust authentication is for isolated local tests only.
```sh
export FIN_ROOT="$(mktemp -d)" ORIGIN=http://127.0.0.1:3000
export DATABASE_URL=postgres://postgres@127.0.0.1:5438/postgres
docker run -d --name fin-test -e POSTGRES_HOST_AUTH_METHOD=trust -p 127.0.0.1:5438:5432 postgres:17-alpine
sh infra/install.sh
npm ci
npm run lint && npm run check && npm test && npm run build
npm start &
api=$!
curl --retry 10 --retry-connrefused -f "$ORIGIN/api"
```
Choose either manual setup with `cat "$FIN_ROOT/config/setup"` and the exact origin above, or automated setup with `npx playwright install --with-deps chromium webkit && npx playwright test`. Tests create a random owner and spend synthetic money. Use a new database for each run. Stop the app with your shell's foreground job control and stop the disposable database with `docker stop fin-test`. Rebuild after UI changes. Run the API from repository root for migrations and static assets.

## Ubuntu 24.04 LTS deployment guide
For an authorized future installation, use Docker Engine and Compose v2 from [Docker's Ubuntu repository](https://docs.docker.com/engine/install/ubuntu/). Use a dedicated VM, patch it, restrict SSH to administrators with keys and permit public TCP 443 only for the application. Point the domain A record and any AAAA record directly to this host. Caddy needs outbound ACME access and inbound TLS-ALPN validation. Check time sync, local disk capacity and that UID 10001 is reserved. These instructions assume rootful Docker and the default data path.

From a trusted release checkout outside /var/lib/fin, as the VM administrator, run the following once. Keep .env private and preserve it across upgrades.
```sh
umask 077
test -e .env || sed "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$(openssl rand -hex 32)/" .env.example > .env
chmod 600 .env
nano .env
sudo sh infra/install.sh
sudo docker compose config -q
sudo docker compose up -d --build
sudo docker compose ps
sudo cat /var/lib/fin/config/setup
```
Set DOMAIN to the bare DNS name. Use hex for the database password. If changing FIN_ROOT pass the same absolute dedicated path to the installer with sudo env. The installer requires 1 GiB free and preserves existing files. PostgreSQL initializes its directory on first launch. The app applies numbered SQL migrations under a transaction lock. Wait for startup before reading the code. Visit the HTTPS site, create the owner with a unique 12–256 character password, confirm defaults, add cash and set the annual target. The setup code disappears after use. On iPhone use Safari over HTTPS and Share → Add to Home Screen for a shortcut. Offline use is pending.

## Operations
- **Recovery** — Restrict VM access. In Bash run `sudo -v`, then `read -rs -p 'New password ' pw`, then `printf '%s' "$pw" | sudo docker compose exec -T app node apps/api/server.ts --recover` and `unset pw`. Use 12–256 characters without trailing whitespace. This invalidates existing sessions. For local use pipe to node directly.
- **Backup before upgrade** — Stop writes with `sudo docker compose stop proxy app`. In a private directory outside the checkout run `umask 077` and from the checkout redirect `sudo docker compose exec -T db pg_dump -U fin -Fc fin > "$HOME/fin-$(date +%s).dump"`. Verify success. Archive config, receipts, loans, reports and .env with ownership preserved. Encrypt and store off-host with independent key custody. Never copy live PostgreSQL files as a backup.
- **Upgrade** — Record the previous revision, switch to a reviewed release and run the installer again followed by `sudo docker compose up -d --build`. Check logs, HTTPS login, totals and a restart. Keep PostgreSQL on major 17 until a separately tested upgrade.
- **Rollback and disaster recovery** — Keep the failed instance stopped and intact. Provision an isolated host with the prior revision and original secrets. Install directories, restore private files, start only db and wait for health. Into its empty database run `sudo docker compose exec -T db pg_restore -U fin -d fin --exit-on-error --single-transaction < snapshot.dump`. Start app, reset owner credentials to revoke restored sessions, verify migrations, balances, actuals and file checksums before reconnecting traffic. Reconcile any later entries separately. Never test against live data.
- **Troubleshooting** — Inspect `sudo docker compose logs --tail=80 app db proxy` privately. For 403 check exact origin and HTTPS. For 429 wait one minute. For 502 check database health, directory ownership and migrations. Changing .env alone cannot rotate an initialized database password. For certificate failures verify DNS and direct TCP 443 reachability.

See [roadmap](docs/ROADMAP.md) and [progress](docs/progress.md). Proposed later defaults include recurring confirmation, a three-day closing grace period and separating principal from interest and charges.
