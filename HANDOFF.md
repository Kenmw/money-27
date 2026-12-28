# Money 27 · approved release · 28 December 2026

This supersedes the earlier pause notes. The owner approved the iPhone-tested release for production and GitHub main. The immutable application and image revision is [5488e1ecc288abfe81930958c4a312b636461bb6](https://github.com/Kenmw/money-27/commit/5488e1ecc288abfe81930958c4a312b636461bb6) on `feature/fin-core-rc1`. The release documentation commit changes README.md and HANDOFF.md only. Use the build SHA for FIN_TAG. The main branch fast-forward starts at d506dc7 and preserves all history.

## Environments and data

| Environment | Project | Source | Persistent root |
| --- | --- | --- | --- |
| [Production](https://mn.alipati.online) | fin-prod | /opt/fin-prod | /var/lib/fin-prod |
| Original production rollback | fin | /opt/fin | /var/lib/fin |
| [Staging](https://tests.alipati.online) on its own VM | fin-test-rc | /opt/fin-test-rc | /var/lib/fin-test-rc |

Use a dedicated SSH profile and confirm hostname, origin and database mount before administrative work. Only the proxy publishes HTTPS. Production reuses its own TLS volume. Its database credentials are newly generated, with a separate migration role and restricted app login. The existing production owner and private state come exclusively from production. Never seed it from staging. Keep all .env files, setup codes, attachments, mail credentials and encryption keys out of Git and logs.

## Release evidence

- [Fin checks 52360012201](https://github.com/Kenmw/money-27/actions/runs/52360012201) passed lint, TypeScript, formatting, build, 21 unit tests, three Chromium/WebKit tests, the restricted-role exercise, encrypted restore and image jobs. CI tested OpenAI activation and both extraction workflows against a synthetic provider that rejects the legacy schema, without a ledger write. The owner subsequently confirmed the staged release worked on iPhone.
- The production host verified both archive SHA-256 values and matched the image revision labels and configuration digests to [the image job](https://github.com/Kenmw/money-27/actions/runs/52360012201/job/161949231359). The Trivy gate covers fixable high and critical findings. Keep the private verified archive for rollback. A future rebuild needs a new scan.
- Production's prior app source, migrations and dependency lock matched d506dc7. The previous production project and rollback image tags are retained. Pre-upgrade production Restic snapshot `b2a58faa` was verified by isolated restore on 28 December at 19:26 UTC. The production backup contains the database, private files, keys and environment. Keep independent custody of its password.
- Migration 013 adds request history and indexes, 014 adds opaque IDs and goal links, 015 bridges category limits and forecasts to the worksheet, 016 supports providers and recovery, 017 adds waivers and login limits, 018 reschedules overdue bills and 019 stores the encrypted Gmail credential. Compare old records, balances, plan counts and owner lock before switching. Keep the original database untouched.

```
ZIP      793c9260e4910342c24e15c9bfde139d50cbf5ae16c708d01795804ede57266e
Archive  b8154d618ccee21508b68dc26ca06d75510ebd301c8d96d2cab02f950df58d3d
App      8a9c93703eede083df910d7ccee5f07373c2b4751207f1b005ee16d86472bba7
DB       1dfc3f2ffba33bd590fe1fcc6cc041af51556ca5703b9473865e023f0e1b1d6f
Proxy    8508ef8009f397a81ec81eca1ef024317cc8daa94dfa0d378d39d9f514153e83
```

## Production switch results

The separate production copy passed the migration and ledger checks. Restic snapshot `5c66458f` of the upgraded database and private state was restored and verified in isolation on 28 December at 19:29 UTC. No staging data or credentials were transferred. The cutover compared the existing rows, owner, balances, postings, ledger counts, imported budgets and source write counters before exposing the new service. The original app and proxy are stopped. The prior database and private storage remain available for rollback.

All three production containers use the release SHA above. The public mobile sign-in page, setup lock, HTTPS and HSTS passed. Anonymous reports, receipts, archive and AI requests returned 401. Cross-origin writes returned 403. The release kept the original owner credentials. A production rollback was not exercised. Keep the old state until the owner has verified the release.

Production timers are enabled. The first daily run is due 29 December 2026 at 03:00 Blantyre and the next monthly verification is due 1 January 2027 at 05:00. Initial service runs passed. Use `systemctl start fin-prod@backup.service` and `systemctl start fin-prod@verify.service` for an authorized manual run. Avoid concurrent jobs. Keep an independently protected copy of the production Restic password before relying on local backups for disaster recovery.

## Owner review

1. Sign in to production with the existing owner. Check accounts, balances, history and imported budgets before posting. Do not repeat setup. If a setup wizard appears unexpectedly stop and check the host and database.
2. Use Budget → Month for MWK rows. The month runs from the 25th through the 24th in Africa/Blantyre. Week, Quarter and Year are derived. Plans never move cash. Link payments, review partial balances and variances, and confirm savings commitments monthly. Avoid adding duplicate plans on top of imported limits.
3. Verify mobile income privacy and Sync. Keep pending entries and photos on the original device until posted. Never clear storage to fix an unsent purchase.
4. More → Settings → AI provider supports OpenRouter and OpenAI. Enter a production key privately, load models, select receipt and loan models, then use **Test vision and activate**. Check status and usage. Model discovery alone does not establish vision support. Failed validation retains the previous configuration. OpenAI uses max_completion_tokens and store=false. Never share provider payloads or auto-post suggestions.
5. Under Security and privacy, verify the production Gmail inbox and authenticator separately. Resets require a fresh TOTP and temporary one-use email link. No long-lived recovery codes. See [README](README.md) for secure administrator fallback, initial setup, manual entry and offline guidance. Production owner sign-in, live provider calls and mail delivery are owner checks.

## Operations and rollback

- Use a privileged shell in the intended project. Check `docker compose ps`, `docker compose logs --since 15m --tail 80 app proxy` and `journalctl -u fin-prod@backup.service -u fin-prod@verify.service --since today` locally. Redact personal details before sharing. Do not dump the environment, cookies, requests or database rows.
- Check `systemctl list-timers 'fin-prod*'` and Storage and recovery. Local encrypted backup is daily at 03:00 Blantyre with five retained sets. The isolated verification runs on the first of the month at 05:00. Backup briefly stops the app and uses temporary memory for the dump. The original rollback repository is separate. Off-site transfer remains deferred. Loss of this VM can destroy local backups.
- Before rolling back, freeze writes and protect the new state. Compare all changes since promotion. If writes diverged, reconcile in isolation before exposing either copy. Never apply reverse SQL to the upgraded database. If safe, stop fin-prod proxy and app, start the original fin database, app and proxy from /opt/fin and verify HTTPS, owner lock, ledger and private files. Adjust timers to the active project and preserve both copies. Do not automatically promote any follow-up from staging.
