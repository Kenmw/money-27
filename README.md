# Fin
Fin is a single-owner MWK finance application in active development. Use synthetic data until recovery and security reviews are complete. Financial months run from the 25th through the 24th in Africa/Blantyre.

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

### Test offline purchases across devices

After the production build and browser installation, run `npx playwright test tests/devices.spec.ts --workers=1` for the two directions alone. The full `npx playwright test` command also runs them. Each direction creates its own disposable PostgreSQL 17 container, temporary files and loopback HTTPS server. It uses Docker, OpenSSL, Node and the installed Chromium and WebKit engines. No owner credentials, production configuration or external site are needed.

The test simulates 12 days remaining in the current financial month, signs in three separate browser sessions and queues one MWK 12,500 purchase. It checks the other phone and desktop after two failed replies, retries and an API restart. It also exercises offline file repair. Screenshots are written under the ignored `test-results/` folder. For physical installation checks use the [iPhone 13 and Redmi 12C checklist](docs/PHONE-ACCEPTANCE.md).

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
Set DOMAIN to the bare DNS name. Use hex for the database password. If changing FIN_ROOT pass the same absolute dedicated path to the installer with sudo env. The installer requires 1 GiB free and preserves existing files. PostgreSQL initializes its directory on first launch. The app applies numbered SQL migrations under a transaction lock. Wait for startup before reading the code. Visit the HTTPS site, create the owner with a unique 12–256 character password, confirm defaults, add cash and set the annual target. The setup code disappears after use. Follow the [phone installation steps](docs/PHONE-ACCEPTANCE.md) in Safari on iPhone 13 or Chrome on Redmi 12C. Sign in from the installed icon while online. In **More → Sync → Installation help**, confirm **Ready on this device** and test a fresh offline launch.

## Operations
- **Recovery** — Restrict VM access. In Bash run `sudo -v`, then `read -rs -p 'New password ' pw`, then `printf '%s' "$pw" | sudo docker compose exec -T app node apps/api/server.ts --recover` and `unset pw`. Use 12–256 characters without trailing whitespace. This invalidates existing sessions. For local use pipe to node directly.
- **Backup before upgrade** — Stop writes with `sudo docker compose stop proxy app`. In a private directory outside the checkout run `umask 077` and from the checkout redirect `sudo docker compose exec -T db pg_dump -U fin -Fc fin > "$HOME/fin-$(date +%s).dump"`. Verify success. Archive config, receipts, loans, reports and .env with ownership preserved. Encrypt and store off-host with independent key custody. Never copy live PostgreSQL files as a backup.
- **Upgrade** — Record the previous revision, switch to a reviewed release and run the installer again followed by `sudo docker compose up -d --build`. Check logs, HTTPS login, totals and a restart. Keep PostgreSQL on major 17 until a separately tested upgrade.
- **Rollback and disaster recovery** — Keep the failed instance stopped and intact. Provision an isolated host with the prior revision and original secrets. Install directories, restore private files, start only db and wait for health. Into its empty database run `sudo docker compose exec -T db pg_restore -U fin -d fin --exit-on-error --single-transaction < snapshot.dump`. Start app, reset owner credentials to revoke restored sessions, verify migrations, balances, actuals and file checksums before reconnecting traffic. Reconcile any later entries separately. Never test against live data.
- **Troubleshooting** — Inspect `sudo docker compose logs --tail=80 app db proxy` privately. For 403 check exact origin and HTTPS. For 429 wait one minute. For 502 check database health, directory ownership and migrations. Changing .env alone cannot rotate an initialized database password. For certificate failures verify DNS and direct TCP 443 reachability.

See [roadmap](docs/ROADMAP.md) and [progress](docs/progress.md). Proposed later defaults include recurring confirmation, a three-day closing grace period and separating principal from interest and charges.

## Optional recovery jobs
Use a trusted root-owned checkout at /opt/fin and the default data root. Install Restic 0.18 or compatible, OpenSSH client, GNU utilities, Docker Compose and systemd. On a separate VM create a dedicated SFTP identity with access only to a private repository. Configure a root SSH host alias with IdentityFile, BatchMode yes, IdentitiesOnly yes, StrictHostKeyChecking yes and a dedicated UserKnownHostsFile. Verify the server key fingerprint independently before pinning it. Never accept a changed key automatically.

Create /etc/fin/backup.env mode 0600 with RESTIC_REPOSITORY=sftp:fin-backup:/repository and RESTIC_PASSWORD_FILE=/etc/fin/restic-password. Generate an independent high-entropy password, protect the file with mode 0600 and escrow a copy separately from the VM and snapshots. Escrow .env, SSH recovery instructions and domain settings separately. Do not enable FIN_LOCAL_TEST on a VM. Load both variables in a root shell. Only for an empty new dedicated repository run `restic init`. Check `restic snapshots` before enabling jobs.
```sh
sudo install -m 644 infra/fin-*.timer infra/fin-recovery@.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start fin-recovery@backup.service
sudo systemctl start fin-recovery@verify.service
sudo systemctl enable --now fin-backup.timer fin-verify.timer
sudo systemctl list-timers fin-*
```
Backups stop the application during dump, file hashing and upload. Plan downtime on Mondays at 03:00 Blantyre. The job restarts the app, retains eight weekly and twelve monthly snapshots, then checks repository integrity. Staging contains plaintext, so encrypt local disks. On the first day of each month at 05:00 the verifier restores under a fresh private backups directory and compares checksums, migrations and balances in an isolated temporary PostgreSQL 17 container. Provide enough free disk and RAM for a complete restore. Failed drills may leave private temporary files. Investigate service logs, disk usage and application availability after any interruption. For optional failure notifications configure a trusted local sendmail-compatible relay and set FIN_ALERT_EMAIL in backup.env. No financial details are included. Without a relay monitor the dashboard and systemd journal.

For disaster recovery use `restic restore SNAPSHOT_ID --target /new/private/recovery --verify` on a separate host. Verify backups/staging/checksums from the restored directory, then use the earlier recovery procedure with backups/staging/fin.dump. Restore receipts, reports and loans with ownership for UID 10001. Do not enable live traffic during a drill.

## Using Fin
- Setup collects an annual target. Set category limits directly or enter annual category amounts under Monthly budget. Blank quarters receive a quarter share with residual cents assigned deterministically. Explicit monthly overrides survive reallocation. A parent includes child spending. Do not sum child and parent rows together. Fixed allocations reserve unpaid balances. Daily allowance rounds down to cents and excludes Savings accounts. Category limits do not roll over.
- Use a separate Savings account for each pool of reserved cash. Select a goal on transfers into that account or select withdrawal for transfers out. Link cards by nickname only. Confirm recurring pay manually. Reversing a posted entry creates an opposite movement. Late income and refunds can use an earlier budget date while preserving cash dates. Locked periods need a reason for a one-hour reopening.
- Financial history shows the last 13 periods. Category usage includes current CSV and Excel downloads. The API process rebuilds previous financial months with posted entries on startup and hourly. Download completed files from the same panel. CSV lists cash movements by payment date and includes transfer legs. Use category reporting for spending. XLSX uses literal string cells for safety and decimal fidelity.
- Offline entry uses IndexedDB on the current browser. Account names and category choices are stored locally until sign-out. Unsynced entries and photos can remain through logout. Use a private device with a passcode. iOS may evict local data. Reopen online, sign in, confirm synchronization and verify Activity before clearing storage. The service worker caches only the public app shell. Private originals accept supported JPEG, PNG, WebP and decodable HEIF images up to 12 MB and 50 megapixels. Use JPEG when HEIC decoding fails. Upload follows expense posting. Check Activity before repeating a failed upload.
- Compare loans using positive payments and one net disbursement. Include all charges paid over time in the schedule, with one ISO date and MWK amount per line. Enter net proceeds after withheld costs. Comparison offers should have zero outstanding. For real debts, record actual principal owed and include available borrowed cash in the account balance. Posting a payment reduces cash and principal. Interest and charges count as expenses.

## Optional vision provider
Leave all VISION fields empty for manual use. To enable AI, set VISION_HOST to one trusted HTTPS host without a scheme. Recreate the app container. Enter the OpenAI-compatible chat completions URL, model, provider name and key in AI provider settings. A test prompt may incur usage charges. The stored key uses AES-256-GCM. Escrow config/vision.key independently of the database. Restic excludes this file and .env. Restore both from secure custody or enter a replacement key. Environment VISION_URL, VISION_MODEL and VISION_KEY are optional fallback settings, including after removing a saved provider. Use an outbound firewall to restrict access to approved destinations. Only explicit processing sends an image copy. Review every suggested field. For loan images enter outstanding principal separately. Document extraction accepts a single image and does not retain loan originals. For receipts verify quantities, unit prices and totals. Discard unreliable suggestions and use manual entry when necessary. The ledger computes amounts independently.

## Local recovery test
With Restic, OpenSSL and the disposable fin-test container running after the browser test, run `bash tests/recovery.sh` in the same shell. It validates a fixture receipt, creates a private temporary local encrypted repository, performs backup and restores to an isolated PostgreSQL container. This leaves test-only files in /tmp. Set TEST_DATABASE when using a separate disposable t-number database. Use a dedicated development machine. The recovery test does not exercise network storage or notifications.
