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
