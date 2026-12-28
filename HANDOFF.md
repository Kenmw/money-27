# Money 27 · core release candidate handoff · 28 December 2026

**Paused at the owner's usage limit. The candidate has not been deployed. Staging health is unconfirmed. Do not promote.** The owner approved Phase 2 through staging only. Leave production, main and the baseline branch untouched. The owner will test and handle any production promotion personally.

## Resume here

- Use the isolated `fin-rc` checkout on [feature/fin-core-rc1](https://github.com/Kenmw/money-27/tree/feature/fin-core-rc1). Last implementation SHA is [d9505623af2256ca15bfabe09f34090d95132b9c](https://github.com/Kenmw/money-27/commit/d9505623af2256ca15bfabe09f34090d95132b9c). The handoff commit changes documentation only. Run `git status -sb`, `git rev-parse HEAD` and check the remote branch before continuing. Preserve any newer work.
- Verified baseline on `feature/fin-responsive-pwa` was `50853dae5f6b42f03ad517485002401df448dbcc` with [passing checks](https://github.com/Kenmw/money-27/actions/runs/52236400620). The original staging source and 52 checked files matched this baseline before the lab work. No RC migration, switch of public traffic or change to the original staging application configuration was performed.
- **First check the test VM.** The site previously returned HTTPS 200. During an isolated Docker build of `ff801ff` the VM became intermittently unreachable. At about 12:10 UTC the TCP ports accepted connections but HTTPS timed out after 15 seconds and SSH returned no useful status. The VM had about 1 GB RAM and no swap. Memory pressure is plausible, unconfirmed. The remote build outcome and any remaining lab containers are unknown.
- Confirm the saved test SSH host key, DNS, test container origin and test database mount before any writes. Check VM health, kernel OOM events, disk, Docker build activity, the lab build log, container health and external HTTPS. If SSH is unavailable use the authorized **test** console. Recover the original test service first. Avoid forced reboot, broad Docker cleanup, destructive database commands or guessing a host. Inspect lab resources before removing any. Keep the original volumes and encrypted backup.

## Evidence at pause

| Check | Result |
| --- | --- |
| [41784cd](https://github.com/Kenmw/money-27/actions/runs/52289619906) | Green before the new image gate. Includes 19 unit tests, browser automation, restricted-role tests, recovery and provider fixtures. |
| [ff801ff](https://github.com/Kenmw/money-27/actions/runs/52290643146) | Application checks passed. Image scan uncovered runtime OS and npm findings. |
| [d950562](https://github.com/Kenmw/money-27/actions/runs/52291078972) | Test job passed including lint, types, unit, build, Chromium and WebKit, restricted-role release checks and isolated restore. [Image job failed](https://github.com/Kenmw/money-27/actions/runs/52291078972/job/161714537399). The patched app runtime passed the scan for fixable high and critical findings. PostgreSQL and Caddy still failed. |
| Real staging backup | An encrypted pre-upgrade snapshot was made at about 11:31 UTC and restored successfully into disposable PostgreSQL around 11:34 UTC. Checked migrations, ledger, record counts and the empty private file manifest. Take and verify a fresh snapshot immediately before any migration. |
| Staging and devices | A memory-limited baseline build and 14 tests ran on the VM. Full RC browser tests on the VM, restart, rollback, final HTTPS, physical phones and live integrations remain unverified. |

## Agreed behavior and saved implementation

- Preserve the dashboard. Edit named MWK rows in Month only. Derive Week, Quarter and Year from the same plan. Start with 25 December 2026 through 24 January 2027 in Africa/Blantyre. Explicit repeating rules generate planned occurrences automatically. Keep one-offs, month overrides and prior actuals separate. Check month-end clamping and late unpaid fixed commitments.
- Goal targets are reminders until confirmed each month. Reserve outstanding fixed bills and confirmed savings once. Exclude savings balances and unreceived income from spendable cash. Saving a row creates no cash movement. Posted allocations, partial payments, settlements and reversals drive actuals. See `apps/api/worksheet.ts`, `apps/web/Worksheet.tsx` and migrations 015–017. Check legacy limit and forecast overlaps and parent residuals against a restored test copy.
- Expense descriptions work online and offline. Mobile Home hides income including recent receipts of income. New pending data uses an origin-bound non-extractable browser key. Legacy pending entries must survive upgrade. Do not clear browser storage to fix sync. Browser eviction and compromise of the same origin remain risks.
- The migration command is now explicit and the app uses a restricted database login. Follow `compose.yaml`, `apps/api/migrate.ts` and the CI workflow. Older README deployment instructions need updating before use. Preserve append-only ledger permissions and transaction locks.
- Authenticator enrollment uses reauthentication and encrypted secret storage. Recovery requires a verified one-use email link **and** TOTP. Keep the secure VM admin fallback. No permanent recovery codes. Test expiry, reuse, throttling, session revocation and trusted proxy behavior again over staging HTTPS.
- More → Settings → AI has provider discovery, encrypted key reuse, validation with a fictional receipt and protection of working settings on failure. CI uses controlled mail and provider fixtures. Live SMTP, verified mail delivery and provider account access still need secure test configuration. Never print credentials or send real receipts during verification.

## Remaining release gates in order

1. Restore confidence in staging health as above. Resolve PostgreSQL Alpine package and bundled Go utility findings and Caddy OS and Go module findings using supported patched images. Rebuild and scan all three actual images. Record digests. Keep the security gate enabled. Prefer building off the small VM and verifying the artifact digest before use.
2. Run all checks on the exact candidate SHA. Follow [Fin checks](.github/workflows/checks.yml) with a disposable PostgreSQL 17 database and synthetic data. On staging isolate the lab database and app from the original project. Use a workstation browser through a loopback-only SSH tunnel for `tests/release.ts`. Keep database and API ports private. Avoid running a browser and heavy builds together on the VM.
3. Recheck opening balances, K12,000 planned versus K14,000 paid yielding K2,000 over and one expense, K5,000 internal transfer with only K400 fee spent, expected income, partial and late payments, waivers, rescheduling, reversals, duplicate retries, savings confirmation, category rollups and future template edits. Check offline retry, manual entry with AI unavailable, failed receipt and model validation, unauthorized access, CSRF, session expiry, logs, upload limits and HSTS. Verify the signed-in UI as well as the API.
4. Back up and restore the actual staging state again using `infra/backup.sh`. Keep the repository password separately recoverable. Configure and verify five daily local restore sets and weekly encrypted full off-site backups with eight weekly and twelve monthly copies retained. The owner accepts up to seven days of off-site loss. Coordinate the sleeping Google VM's 30-minute weekly window, verify host identity, check actual completion and perform a remote restore drill. Timers and off-site delivery are unverified. Never retain a plaintext dump on disk.
5. Use a separate test Compose project with independent credentials, storage and database. Quiesce original test writes, stream the final test database copy privately and copy its private data. Apply additive migrations only to that copy. Compare ledger balances, rows, attachments and setup state. Start the candidate privately and verify it before switching test traffic. Keep the original test project intact.
6. Rehearse rollback while writes are frozen. Stop the candidate proxy and app, restart the original test app and proxy against their original storage, then verify HTTPS and balances. Stop if any writes have diverged and reconcile before switching. After a successful rehearsal return to the candidate on staging only. Verify restart persistence, HTTPS, login and backup timers. Update README, phone checklist and this handoff with final SHA, deployment proof and risks. Stop for the owner's review.

## Owner phone checks after staging is healthy

Use fictional data. Check cold Home Screen launch, mobile income privacy and Income visibility. Enter a described purchase offline, reconnect and confirm exactly one posting on both devices. Check a receipt failure and manual retry. Pay a planned bill in parts, reverse it, confirm a savings reminder and compare safe-to-spend. Change next month and recheck this month's actuals. Browser simulation does not establish physical iPhone behavior.

---

## Archived baseline notes · superseded by the RC status above

Work paused at the owner's request on `feature/fin-responsive-pwa` in `Kenmw/money-27`. The branch starts at `d506dc7`. The design boards and [site map](docs/FIN-SITE-MAP.md) are in `bd9a055`. The original implementation is in `dc20e07`. This checkpoint saves the offline sync fixes, device tests and [phone checklist](docs/PHONE-ACCEPTANCE.md). No deployment or merge was performed.

## Saved work

- `apps/web/` contains the responsive React app, phone-first expense entry, desktop dashboard, budgets, ledger, accounts, goals, income, borrowing, reports, settings and device sync. The manifest, icons, font and service worker are local. Only public shell assets enter the service worker cache.
- `apps/api/`, `packages/domain/budget.ts` and migrations `013.sql` and `014.sql` add transaction details and period history, atomic budget changes, allocations that respect overrides, and optional savings account links. Keep the numbered migrations in order.
- `tests/flow.spec.ts`, `tests/mobile.ts` and `tests/planning.test.ts` cover the revised workflow and failure handling. The data used during testing was synthetic.
- `apps/web/OfflineCheck.tsx` and `shell.ts` check whether the public files and local lists needed for offline entry are available. **More → Sync → Installation help** offers a repair for missing files. `main.tsx` and `Offline.tsx` keep Retry disabled through the full refresh and distinguish an unreadable queue from an empty one.
- `tests/devices.spec.ts`, `tests/phone-api.ts` and `tests/phone-fixture.ts` run both purchase directions on isolated loopback HTTPS. An earlier Docker port conflict led to selecting a free local port for each test database.

## Passed checks

[Fin checks for `dc20e07`](https://github.com/Kenmw/money-27/actions/runs/52203105916) passed on GitHub.

The final run used fresh disposable PostgreSQL 17, a temporary `FIN_ROOT` and loopback origins. The [README](README.md) contains the setup commands. The local test server and temporary database were stopped after the run.

1. `sh infra/install.sh` twice, `npm run lint`, `npm run check`, `npm test` (14 of 14) and `npm run build` passed.
2. `node apps/api/server.ts` and `npx playwright test` passed all three scenarios in 1.6 minutes. The main flow passed in 41 seconds and exercised Chromium and WebKit, owner setup, purchase totals on a second browser, duplicate review, offline reload, reconnect, session loss, attachment retries, a dropped save response, simulated full IndexedDB storage, stale budget moves and protected exports.
3. The other two scenarios simulated an iPhone 13 in WebKit and a Redmi 12C in Chromium. Each phone originated one offline MWK 12,500 grocery purchase in a separate run. Both passed offline reload, lost responses, retry without duplication, second-phone and desktop refresh, API restart and offline file repair. The daily allowance fell from MWK 32,450 to MWK 31,408.33.
4. `bash tests/recovery.sh` passed an isolated Restic backup and restore. The database dump, state, three receipt files and CSV/XLSX reports verified.
5. A separate local Playwright layout sweep checked 56 routes and states per viewport at 390 × 844, 360 × 740, 320 × 570 and 800 × 360. Simulated insets left the Save button above the gesture area. These checks used browser simulations.

## Outstanding issues and verification

- GitHub Actions for this checkpoint remains unverified. The green run linked above covers the preceding commit.
- No physical iPhone 13 or Redmi 12C install was tested. Actual Safari and Chrome home-screen launch, camera access, HEIC decoding and storage eviction need device checks over HTTPS.
- Sync is foreground-based. A pending item remains on the originating device until a signed-in retry succeeds. Clearing browser storage can remove it.
- The site map is a design plan. Some states share screens. Expense outcomes use confirmation messages and Sync. Corrections use a reversal followed by a separate replacement. Loan import handles images. Live AI, email, remote backups and production operation were not tested.

## Exact next step

Open [GitHub Actions for this branch](https://github.com/Kenmw/money-27/actions?query=branch%3Afeature%2Ffin-responsive-pwa) and verify **Fin checks** for the newest commit against its SHA. If it fails, reproduce the first failing step on disposable PostgreSQL 17. If it passes, follow [Install and check each phone](docs/PHONE-ACCEPTANCE.md#install-and-check-each-phone) on an authorized HTTPS test instance with synthetic data. Start by installing Fin from Safari on the iPhone 13 and Chrome on the Redmi 12C. Verify **Ready on this device** and cold offline launch on each before running the grocery scenario. No test site was deployed.
