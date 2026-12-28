# Money 27 · Fin

The owner-approved release is [5488e1ecc288abfe81930958c4a312b636461bb6](https://github.com/Kenmw/money-27/commit/5488e1ecc288abfe81930958c4a312b636461bb6). [Fin checks](https://github.com/Kenmw/money-27/actions/runs/52360012201) cover the application and three release images. See [HANDOFF.md](HANDOFF.md) for deployment evidence, backup timing and rollback.

Fin is a single-owner personal finance app. The [production site](https://mn.alipati.online) and [test site](https://tests.alipati.online) run on separate machines. Use fictional records and independent credentials for testing. Confirm the hostname before entering a password, uploading a document or configuring a provider.

## Everyday use

- Plan in MWK under Budget → Month. Each financial month starts on the 25th and ends on the 24th in Africa/Blantyre. Enter or paste named fixed bills, flexible expenses, expected income and savings. Repeating rows generate planned occurrences. Edit one month or future occurrences. Week, Quarter and Year are derived views.
- Saving a plan leaves balances unchanged. Record or link a payment to see actuals, outstanding amounts and variance. A reversal restores the relevant commitment. An overdue bill can be waived or rescheduled. Goal targets remain reminders until confirmed for the month. Unreceived income is unavailable and only the fee on an internal transfer is spending.
- Mobile Home hides income. Check Income or Budget for full details. Manual entries work without AI. Add a description, check Sync after offline entry and keep the originating browser storage until everything posts. Device eviction can destroy pending data. Review reports, receipts, loans and account activity before correcting a posting.

## Local development
Use Node 24.22.3, npm, Docker and Linux. From the project root in Bash, use a fresh disposable database and private directory. Trust authentication is for isolated local tests only.
```sh
export FIN_ROOT="$(mktemp -d)" ORIGIN=http://127.0.0.1:3000
export DATABASE_URL=postgres://postgres@127.0.0.1:5438/postgres
docker run -d --name fin-test -e POSTGRES_HOST_AUTH_METHOD=trust -p 127.0.0.1:5438:5432 postgres:17-alpine
sh infra/install.sh
npm ci
npm run lint && npm run check && npm test && npm run build
node apps/api/migrate.ts
npm start &
api=$!
curl --retry 10 --retry-connrefused -f "$ORIGIN/api"
```
Choose either manual setup with `cat "$FIN_ROOT/config/setup"` and the exact origin above, or automated setup with `npx playwright install --with-deps chromium webkit && npx playwright test`. Tests create a random owner and spend synthetic money. Use a new database for each run. Stop the app with your shell's foreground job control and stop the disposable database with `docker stop fin-test`. Rebuild after UI changes. Run the API from repository root for migrations and static assets.

### Test offline purchases across devices

After the production build and browser installation, run `npx playwright test tests/devices.spec.ts --workers=1` for the two directions alone. The full `npx playwright test` command also runs them. Each direction creates its own disposable PostgreSQL 17 container, temporary files and loopback HTTPS server. It uses Docker, OpenSSL, Node and the installed Chromium and WebKit engines. No owner credentials, production configuration or external site are needed.

The test simulates 12 days remaining in the current financial month, signs in three separate browser sessions and queues one MWK 12,500 purchase. It checks the other phone and desktop after two failed replies, retries and an API restart. It also exercises offline file repair. Screenshots are written under the ignored `test-results/` folder. For physical installation checks use the [iPhone 13 and Redmi 12C checklist](docs/PHONE-ACCEPTANCE.md).

## Release procedure

Use independent test and production projects, roots, databases, certificates and secrets. Get the owner's explicit approval for each production release. Run the installer only against the intended data directory. Allow only HTTPS for the app and restrict SSH to administrators. Do not publish PostgreSQL or the app port.

1. Use an exact reviewed Git commit and its passing Fin checks. Verify the downloaded artifact ZIP digest and inner archive SHA-256 against GitHub Actions before loading the images. Verify all three image IDs and revision labels. The temporary workflow artifact expires after two days. Retain verified images for rollback. A later rebuild must be rescanned.
2. In a private deployment directory create a mode 600 `.env` using `.env.example`. Set DOMAIN to the bare hostname, COMPOSE_PROJECT_NAME to the isolated project, FIN_TAG to the full image commit SHA and FIN_ROOT to its own absolute directory. Generate independent random hex values with `openssl rand -hex 32` for POSTGRES_PASSWORD and FIN_APP_PASSWORD. Keep them out of logs and shell history. For local-only backup operation set FIN_OFFSITE_DEFERRED=true. Do not copy test credentials or records to production.
3. Before an upgrade stop writes, take an encrypted backup and verify an isolated restore. Keep the original database, private files and images intact. Restore to an independent target before migrations. For a fresh installation start with empty storage. In an administrator shell export the same FIN_ROOT as in the environment file and run these commands from the release directory with verified images already loaded.

```sh
sh infra/install.sh
docker compose config -q
docker compose up -d --wait --no-build db
docker compose run -T --rm --pull never --no-deps migrate
docker compose up -d --no-build --no-deps app
```

4. Verify schema, ledger and files before switching traffic. The app checks schema at startup and uses a separate restricted database login. After private checks pass, run `docker compose up -d --no-build --no-deps proxy` on the authorized host. Verify HTTPS, authentication, headers, balances and restart persistence. For an empty installation read the one-use setup code privately from FIN_ROOT/config/setup and pick a unique 15–256 character password. An upgrade must retain the existing owner and show no setup prompt.
5. During a write freeze rehearse rollback by stopping the new proxy and app and starting their predecessors with the untouched database and files. If any new writes exist, preserve both states and reconcile them before a switch. Never downgrade a migrated database in place.

## Recovery and settings

- In More → Settings → Security and privacy, use a dedicated Gmail address and a separate [Google app password](https://support.google.com/accounts/answer/185833) for this installation, or configure the mail relay through environment variables. Google requires 2-Step Verification for app passwords. Confirm the inbox code and authenticator before relying on recovery. A reset requires both a temporary link and a fresh authenticator code. Revoke obsolete app passwords.
- Administrator fallback from the correct deployment directory requires privileged VM access. Feed a new password via standard input to `docker compose exec -T app node apps/api/server.ts --recover` from a private, hidden prompt. Append `--clear-authenticator` only to remove lost enrollment. The command revokes sessions. Never put passwords on the command line.
- Under More → Settings → AI provider choose OpenAI or OpenRouter. Enter a dedicated key, load account models, select image-capable candidates for receipts and loans, then use **Test vision and activate**. A fictional receipt checks the selected models and may incur a charge. Check the active model and usage before processing a private document. For a model-only change leave the key blank. Failed validation preserves working settings. Share only the sanitized status and error category for diagnosis. Always review suggestions before posting.
- In Settings → Storage and recovery, check both the most recent backup and the restore timestamp. Configure the project-specific systemd service with a private environment file containing FIN_ROOT, COMPOSE_PROJECT_NAME, RESTIC_REPOSITORY and RESTIC_PASSWORD_FILE. Keep a separately recoverable copy of the Restic key outside the backup set. Initialize a fresh encrypted repository once. Run `bash infra/backup.sh backup` and `bash infra/backup.sh verify` from the deployment directory under that environment. The script briefly stops the app for consistency, keeps the dump in memory and checks the restored file manifest and database state.
- Enable project-specific copies of the daily 03:00 backup and first-of-month 05:00 verification timers in Africa/Blantyre. Keep five local snapshots. Off-site transfer is deferred. A local backup alone cannot recover loss of the VM. For later off-site setup use a restricted SFTP account, pinned host key and independent key custody, then verify an actual restore. Leave the weekly timer disabled until configured.
