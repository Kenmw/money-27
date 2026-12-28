## Staging OpenAI compatibility fix from 5ca42c7

OpenAI Chat Completions now uses max_completion_tokens and store=false. Retry only an explicit rejection of reasoning_effort without that option. Short safe provider errors exclude response text. Run security.test.ts and the synthetic activation, receipt and loan fixtures in the restricted-role CI test. Live proof requires the owner to retry activation. No schema change.

# Milestone 1 • local vertical slice
Base origin/main 41756f6 contained FIN-CODEX.md only. No production deployment, remote writes, financial data or external integrations.

## Implemented
- AGENTS.md and docs/ROADMAP.md define gates. apps/web uses React, Vite and CSS. apps/api uses Fastify and postgres.js with transactional migration tracking in migrations/001.sql. These lighter alternatives to Nest, Prisma and Tailwind keep the first slice small. packages/domain owns local boundaries and decimal validation. PostgreSQL NUMERIC owns arithmetic.
- Private storage, one-owner bootstrap, Argon2id, throttled login, hashed session IDs, logout, same-origin CSRF checks, resumable defaults, categories and cash accounts. Annual target, monthly limits, quick purchase, derived cash and actuals. Optional selections persist as reminders only. No private document routes.
- infra, Dockerfile, compose.yaml, .env.example, README.md and .github/workflows/checks.yml cover setup and checks. npm lockfile pins dependencies.

## Local checks
Used README local commands and a second disposable database created with `docker exec fin-test createdb -U postgres trial`. Ran `sh infra/install.sh` twice, `npm ci --offline`, `npm run lint`, `npm run check`, `npm test` (2 passed), `npm run build`, `npx playwright test` (1 passed). WebKit required locally extracted Debian libraries and PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 because the system library scan missed them. Both browser engines actually ran. Reviewed synthetic screenshots under test-results (ignored).
- Chromium created owner, resumed after reload, funded Wallet with 500.10, set target and 100 limit. Chromium and WebKit each posted 20.05 on 390×844 and verified desktop totals at 1440×900. Tested unauthorized writes, CSRF, spent setup code, negative amount and concurrent duplicate ID.
- Stopped local API, ran `docker restart fin-test`, `sh infra/install.sh`, `node apps/api/server.ts`. Queried dashboard and verified 459.99 cash, 40.11 actual, 59.89 remaining including one duplicate-safe 0.01 debit. Piped a generated password to `node apps/api/server.ts --recover`, signed in and rechecked balance. Compose config validation passed with dummy environment.
- Docker build could not access npm directly. Used a temporary Dockerfile with a local npm cache bind and offline flags via `docker build --build-context npmcache=/tmp/npm -f /tmp/Dockerfile.offline -t fin-local .`. Fixed non-root source permissions. Container attached to fin-test network with temporary writable directories served HTTP 200 and returned setup false against trial. Standard internet build, full Compose volumes, Caddy TLS, Ubuntu VM, real iPhone and hosted Actions remain unverified.

## Resume here
Finish M1 release checks on an isolated Ubuntu test host. Exercise installer reruns with populated bind mounts and Caddy, verify HTTPS cookie and session expiry, test rate limiting and recovery in CI. Optional services need actual configuration flows in M5/M7. No file access is exposed. Rate limiting behind Caddy currently shares one proxy address. The annual target is a single current value, no distribution or historical versions. Refresh to see changes from another device. Request IDs survive immediate retries only in the same page. No automated backups or validated restore yet.
Next implementation is M2 migration 002. Backfill immutable opening and expense postings with unique request references and reconciliation tests before enabling transfers. Keep the M1 browser path passing.

## M2 increment
Migration 002 reconciled trial to 459.99 and 40.11. README checks passed including both layouts and ledger integration in tests/flow.spec.ts. Linked payment options use underlying accounts. Remaining work includes recurring confirmations, income source reuse, category hierarchy and lifecycle, refund attribution, stronger goal constraints and historical net worth.

## M3 increment
Migration 003, budget.ts and planning.ts passed README checks and both browser sizes. Annual category allocations distribute into adjustable quarters and months. One-hour audited reopening and 3-day locks tested. Outstanding: subcategory limits, full budget version browsing, parent excess display and rebuilding reports.

## M4 increment
Migration 004 deduplicates reached thresholds on dashboard refresh. Privacy, category progress and current-period CSV/XLSX download implemented. README checks passed with spreadsheet escaping and HTTP downloads. Remaining period navigation, additional charts, drilldowns and scheduled close reports.

## M5 increment
Migration 005, manifest, IndexedDB queue and authenticated private originals. WebKit empty photo initially failed, omitted empty File and verified offline reconnect once. PNG round trip, invalid file and AI rejection tests passed. OpenAI-compatible environment adapter has no live checks. Outstanding cold offline start, conflict UI, calculator, recent categories, HEIC device validation, item-level OCR review and provider management.

## M6 increment
Migration 006 persists comparisons and outstanding debt. README checks passed including 10% actual/365, withheld fees, rejected invalid dates and saved analysis. Single disbursement and positive repayments only. Terms are free text. Document import and repayment splits remain.

## M7 increment
Added optional systemd timers, Restic backup, isolated restore and dashboard status. Local encrypted Restic 0.18 drill using t12382 and matching synthetic PNG passed after switching to relative snapshot paths. Compared checksums, migration names and balances in network-isolated PostgreSQL. Checked both systemd calendars, shell syntax and Compose config. No live SFTP, timer installation, production pause/resume or email test.

## Follow-up acceptance checks
Migration 007 adds budget and debt history, child category rollups, rename/order/archive with stable keys. Added reusable sources, refund attribution, withdrawal constraints and 13-period history. Re-ran browser and PostgreSQL checks with child purchase and refund and confirmed reconciliation. Trial upgrade retains 459.99 cash.

## Reports, offline launch and recurring confirmations
Closed reports rebuild hourly and on startup. Fresh tests passed for two rebuilds, download, chart appearance, recurring pay uniqueness, Chromium offline reload and WebKit manual replay. Added calculator, recent shortcuts and projection. Repeated recovery drill after separating read-only status from backups. Latest local checks used npm run lint, npm run check, npm test, npm run build and npx playwright test per README.

## Provider settings and repayment splits
Migrations 009 and 010 add encrypted provider settings and loan payment records. Verified an offline generated-key round trip against trial, denied an unapproved origin and reran the full suite including principal reduction and repayment reversal. No real AI, SFTP or email requests.

## Conflict and document checks
Migrations 011 and 012 persist request versions and reviewed receipt lines. Identical requests are retryable, changed payloads return 409. Tests passed for exact item reconciliation, rejected mismatches, synthetic loan extraction, and post/reverse. Optional sendmail hook is disabled during local tests.

## Current handoff • all seven milestones have working increments
This section supersedes earlier continuation notes. Release acceptance remains open. Source is on local work. No deployment, email, provider calls or push.

- M1–M3. Owner setup, cash and non-cash ledger, goals, income, annual distribution, quarterly headroom, current and future month overrides, locks and metrics. Trial upgraded through all 12 migrations and retained MWK 459.99 / 40.11. Local fin_dev is empty and ready for setup.
- M4–M5. React modules Budget, Quick, Analysis, Ledger, Offline and Items. Category progress and shares, historical activities, income comparisons, projection, archive rebuild, retry conflicts and private uploads. Header privacy hides all financial content. The calculator supports addition. Request version conflicts cover new immutable entries. The queue is local to a device and relies on authenticated delivery.
- M6–M7. Loan comparisons, AI image drafts, debt history and split payments. Scheduled recovery and optional host failure notification. Loan terms remain free text. No automated import of PDFs. No external systems were tested live.

Final local checks used sh infra/install.sh, npm run lint, npm run check, npm test (9 passed), npm run build, npx playwright test (one combined PostgreSQL, Chromium and WebKit scenario passed), docker compose config -q with placeholders, systemd-analyze calendar for both timers, bash -n infra/backup.sh, bash -n tests/recovery.sh and bash tests/recovery.sh. Local Restic drill verified the dump, balance/migration state, PNG, CSV and XLSX on restored PostgreSQL. Screenshots are ignored under test-results. Recheck hosted Actions and standard Docker build after dependency additions. Only the early M1 image was exercised with a cached offline build.

### Continue here
1. Start with isolated Ubuntu staging acceptance under README. Confirm final Docker image, bind permissions, TLS cookies, rate limits behind Caddy, installer reruns, complete restore and SFTP key pinning. Never deploy production without approval.
2. Extend regression coverage for conflict resolution UI, concurrent photo upload, session expiry and recovery. Test real iPhone Safari and HEIC codec support, iOS storage eviction, provider prompts and notification failures with authorized test services. No live credentials are required for manual use.
3. Remaining product refinements include fully editable inline budget tables and category drilldowns, report version snapshots for every prior edit, configurable close grace and repayment defaults, guided service configuration in the wizard, side-by-side document duplicate review and structured loan fee fields. Review offline data privacy, long-ledger pagination and hourly archive generation cost before release.

## Post-handoff error review
Reproduced a recurring deposit remaining confirmed after reversal. The dashboard now ignores reversed confirmations and accepts a replacement only for the active template's account and income line. Transfer reversals lock the goal account and reject a reversal that would make its saved amount negative. Backup and restore failures now have independent status markers so one successful job cannot clear the other's warning. Previously written generic failure markers keep their old behavior.

Local checks passed with `npm run lint`, `npm run check`, `npm test` (10 tests), `npm run build`, `npx playwright test` (one combined PostgreSQL and Chromium/WebKit scenario), `bash -n infra/backup.sh`, `docker compose config -q` with placeholders and `bash tests/recovery.sh` against a disposable database. A separate missing-repository test produced the expected verification failure marker. The encrypted local restore matched file hashes, balances and migration names. Live staging and external services remain unverified. Next check these changes on the isolated Ubuntu staging setup described above.

## Fin design review

[Eight desktop and phone mockup boards](mockups/README.md) cover the daily allowance, budget overruns, quick expense entry, receipt review, activity, goals, reports and dark mode. All figures are fictional. The editable, offline prototype is packaged separately from the repository. The app, database and deployment configuration are unchanged.

- The standalone design checks ran with `node qa.cjs file:///workspace/Fin-mockups/source/index.html` and `node viewer-test.cjs` in the design workspace. Chromium and WebKit passed 1,320 layout checks and 300 interactions across 22 viewport sizes, including light and dark themes, validation and retry paths. The offline viewer loaded without external requests in both engines at desktop and phone sizes.
- Local app checks passed with `npm ci --no-audit --no-fund --cache /workspace/scratch/npm --fetch-retries=1`, `npm run lint`, `npm run check`, `npm test` (10 tests) and `npm run build`. With an isolated data root and disposable PostgreSQL 17, `sh infra/install.sh` ran twice, `node apps/api/server.ts` served the app, `npx playwright test` passed the combined Chromium and WebKit scenario and `bash tests/recovery.sh` verified the local restore. The app and test database were stopped afterward.
- Next, review the allowance and one-handed expense flow before implementing the design. Physical iPhone Safari, staging and production remain unverified.

## Site map for desktop, iPhone 13 and Redmi 12C

[Proposed site map](FIN-SITE-MAP.md) and [navigation diagram](fin-navigation.png) connect the mockups to 62 proposed screens, actions and states across 12 sections. This is planning work only. No application routes, data, migrations, device installations or deployments changed.

- Checked the mockup in WebKit and Chromium with simulated phone sizes and insets. Save can intrude on the gesture area, the shortest screens can cover keypad controls and landscape can select the desktop layout. A review of `apps/web/main.tsx` found that returning with an empty local queue can skip the server refresh after another device posts.
- Local checks passed on disposable PostgreSQL 17 with `sh infra/install.sh` twice, `npm run lint`, `npm run check`, `npm test` (10 tests), `npm run build`, `node apps/api/server.ts`, `npx playwright test` (one combined scenario) and `bash tests/recovery.sh`. The local API and temporary container were stopped. The site map was checked separately for route uniqueness, link targets and legibility.
- Next, implement the shell and phone entry flow with a visible local sync state. Verify one purchase across both installed phones and desktop, including expired sessions and attachment retries. Real-device installation, HTTPS staging and live services remain unverified.

## Responsive Fin app · 28 December 2026

The `feature/fin-responsive-pwa` branch implements the responsive app in `apps/web`, the authenticated journal and budget changes in `apps/api`, quarterly allocation rules in `packages/domain/budget.ts`, migrations 013–014 and regression checks under `tests`. See [HANDOFF.md](../HANDOFF.md) for the stop point and exact next step.

Disposable PostgreSQL 17 passed `sh infra/install.sh` twice, `npm run lint`, `npm run check`, `npm test` (14 passed), `npm run build`, `node apps/api/server.ts`, `npx playwright test` (one Chromium and WebKit flow, 34.5 s) and `bash tests/recovery.sh` (verified dump, state, three receipts and both report formats). Browser simulations covered two phone sizes, a shorter screen and landscape. Check the pushed commit's GitHub Actions result next. Physical device installs and live services remain unverified.

## Offline sync checkpoint · 28 December 2026

[Fin checks on `dc20e07`](https://github.com/Kenmw/money-27/actions/runs/52203105916) passed. Added offline readiness and file repair, guarded Retry through refresh, handled unreadable queues and exercised phone-to-phone sync over loopback HTTPS. The final disposable PostgreSQL 17 run passed `sh infra/install.sh` twice, `npm run lint`, `npm run check`, `npm test` (14/14), `npm run build`, `node apps/api/server.ts`, `npx playwright test` (3/3 in 1.6 minutes) and `bash tests/recovery.sh`. The temporary services stopped. Work paused at the owner's request. Check the new commit's GitHub Actions result next, then follow the [physical phone checklist](PHONE-ACCEPTANCE.md). See [HANDOFF.md](../HANDOFF.md) for remaining limitations.

## Core RC · isolated baseline
Based on 50853da. Local lint, types, formatting, 14 unit tests and build passed. A separate memory-limited Node container on staging reproduced 14 tests and both asset names. The release now requires an explicit migration, a dedicated runtime database login and a verified backup before upgrade. Test restore uses a disposable PostgreSQL container. Next gate is the worksheet and security regression run.

CI 52285849650 passed at d5504e2. A staging restore found an empty file manifest. The verifier now requires an empty restored file tree in this case and checks for the encrypted environment file on host backups.

The pre-upgrade restore succeeded with a fresh PostgreSQL container and HTTPS returned 200. Added migration 015, named worksheet, reviewed recurrence and savings rules, posting allocations and offline descriptions. Run restricted-role release checks separately from the existing flow. Do not use real financial records.

CI 52287961296 passed at 47b0955. A first restricted-role test caught a journal lock that required UPDATE. Advisory transaction locks now serialize links and reversals while keeping the runtime role append-only for journal and postings. Added TOTP with verified mail and one-use reset links, and candidate provider verification using synthetic receipt images. Mail and provider tests use injected fixtures. Live credentials are not part of CI.

CI 52289619906 passed at 41784cd, including 19 unit tests, restricted-role integration, recovery, two browser engines and synthetic provider checks. The 1 GB VM struggled while running both a browser and the test API. Run the browser on the workstation through a temporary loopback-only SSH tunnel. Keep PostgreSQL and the restricted-role app in an isolated network on staging. Added encrypted offline storage, aggregate throttling, resource limits, and an image scan.

The first image gate for ff801ff flagged old base OS packages and npm's own dependencies. The runtime stage now copies Node without npm, patches its OS and checks native modules at build time. CI inspects each service image and reports all failures.

Staging returned HTTPS 200 on resumption and the prior isolated build had finished. At f8fa60b the application checks passed and Trivy still flagged the database and proxy. Build patched services off the small VM, verify database startup and Caddy configuration, then deliver only the scanned images by commit and checksum. Recheck the staging backup and use an isolated synthetic lab before any switch.

At 0a18b47 the app and Caddy passed, as did PostgreSQL OS packages. The scanner still detected the original gosu at the symlink path. Replace the file with the packaged su-exec binary, compare bytes and exercise the privilege drop in the build. Local runtime npm audit found zero vulnerabilities and 19 unit tests passed.

The helper byte comparison passed at 25477e0 but the previous Go executable remained in an inherited layer. Export only the patched filesystem with the PostgreSQL runtime defaults. Added migration 018 for rescheduling an overdue fixed balance in place. The history and links stay together. Added login throttle, rejected upload, origin and body limit checks. Local format, types, lint, 20 unit tests and build passed.

Run 52334032324 at d3f9b29 passed both jobs, including the three service scans and smoke checks. Migration 019 supports first-use encrypted Gmail app password enrollment with verified email and TOTP. The owner deferred off-site setup. Settings identify local-only operation. Re-run both jobs, verify the packaged images and test the exact commit on staging.

Run 52334745667 at a552b10 passed. Both archive hashes and all three config digests matched on the test VM. In the isolated lab 20 tests, legacy migration twice, synthetic ledger, mobile privacy, offline sync, recovery and rescheduling checks passed. A slow tunnel exceeded the five-second worksheet assertion and the sequential login throttle window. The row persisted exactly once. Direct requests showed 10 generic failures then 429 in 4.5 seconds. Exercise one short burst and allow for round trips on remote UI assertions. Inspecting the actual fictional receipt revealed placeholder glyphs in a valid PNG. Install the runtime font and reject identical digit renders at image build time. Repeat staging before approval.
