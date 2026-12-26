# Build Fin — Codex implementation prompt

Work as the lead full-stack engineer for Fin, a single-owner personal finance web app in this GitHub repository. Deliver a working, self-hosted application. The owner plans on desktop and records purchases on an iPhone. The two most important questions are “How much can I spend today?” and “Where am I over budget this month?”

## How to execute

Read repository instructions, inspect the branch and preserve existing work. If empty, initialize the project here. Briefly state the implementation plan, then write code, migrations, tests and documentation. Work through the milestones below in order unless the task specifies one. Keep each increment runnable. Record completed acceptance checks and remaining work in docs/progress.md so a fresh Codex session can continue. Use synthetic fixtures only in tests and explicit demo mode. Production starts with no transactions.

Use small reviewable changes. Run checks after each milestone. If live credentials or hardware are missing, build and test adapters with fixtures and document the remaining live checks. Do not deploy to real servers, push to main, send real email, or transmit financial data during development. Never commit secrets, database files, uploaded documents, user answers or production backups.

## Milestone 1 — From setup to first expense

- Prefer a TypeScript workspace with apps/web (React, Vite, Tailwind, Recharts), apps/api (NestJS, Prisma), apps/worker (scheduled jobs), packages/domain (pure financial rules), infra and docs. Use PostgreSQL as the source of truth. Pin supported versions and commit a lockfile. Run services with Docker Compose on Ubuntu LTS. Expose only the HTTPS reverse proxy in production, using Caddy and a configurable domain.
- Build an idempotent installer that creates /var/lib/fin on the VM local disk with restricted subdirectories for postgres, receipts, loans/documents, reports, backups/staging, config, logs and temporary files. Allow a local development root. Keep persistent data independent of containers and builds. Check permissions and free space. Re-running setup must preserve data.
- Protect first setup with a one-use server-generated secret. Create one owner with a password and disable public registration. Use Argon2id, rate limits, server-side sessions, Secure HttpOnly SameSite cookies in production, CSRF protection and authenticated file access. Include logout and a documented local admin recovery process.
- Wizard sequence: verify storage and database, create owner, confirm MWK and Africa/Blantyre, review categories, enter accounts and opening balances, configure annual plan, offer optional AI, email and backup setup. Show pending configuration clearly and allow resuming.
- Deliver a vertical slice now. Create a cash account, set a monthly category budget, enter an expense on mobile, see the updated balance and monthly actual on desktop, restart services and verify persistence. Implement error, loading, empty and success states.

## Milestone 2 — Ledger, income and savings

- Store monetary amounts in integer minor units or exact decimal columns. Use exact arithmetic throughout financial calculations. Keep original foreign amount, currency, manual MWK-per-unit rate and converted amount. Preserve the rate used at posting. Display dates like 25 Dec 2026.
- Model accounts, transactions, balanced postings, splits, categories, forecasts, goals and change history. Use database transactions and unique request IDs for atomic, retry-safe writes. Derive balances from opening entries and posted movements. Support search, filtering, corrections and reversals. Validate split totals. Never count a transaction header and its splits twice.
- Support cash, bank, mobile money and debit cards linked to their underlying accounts. Transfers move money between accounts. Only the charge is an expense. Example: moving MWK 100,000 with a MWK 2,000 fee reduces the source by 102,000, increases the destination by 100,000 and records 2,000 in Bank charges.
- Lock the income taxonomy in both UI and API. Employment contains Salary and Allowances. Hustles and Other are standalone lines with reusable source names. Forecast all four lines. Track take-home salary and allowances as separate deposits. Prepare recurring pay for confirmation. Let the owner select attribution for late pay while preserving receipt date. Only confirmed receipts affect cash.
- Seed Housing, Groceries, Transport, Utilities, Family support, Personal care, Entertainment, Subscriptions, Investments, R&D and Bank charges. Allow add, rename, reorder and archive for categories and subcategories. Preserve historical reports. For each refund allow current-period credit or original-period correction subject to locking rules.
- Prioritize savings goals and emergency fund at launch. Track target, due date, monthly contribution, withdrawals, progress and projected completion. Count savings contributions against the budget once while preserving total assets for transfers to owned savings accounts. Show assets less liabilities and net worth history.

## Milestone 3 — Budget engine

- Use local purchase dates for expenses, UTC instants for audit events and Africa/Blantyre for period boundaries. Budget months run from the 25th inclusive to the next 25th exclusive. January 2027 is 25 Dec 2026 through 24 Jan 2027. FY 2027 runs 25 Dec 2026 through 24 Dec 2027. Q1 ends 24 Mar 2027.
- Divide annual allocations equally into four adjustable quarters, then each quarter into three adjustable months. Support category limits and optional subcategory limits within them. Preserve explicit overrides. Warn with the exact excess when child allocations exceed a parent. Show unallocated funds. Avoid double-counting parent and child amounts.
- Weeks run Monday–Sunday clipped to month boundaries. Exclude fixed obligations from weekly limits while counting them monthly. Weight flexible spending by eligible days. Distribute rounding remainders deterministically so totals reconcile exactly. For MWK 1,200,000 flexible over 30 days allocate 280,000 for seven days and 120,000 for three.
- Apply plan changes to current and future periods. Preserve historical versions. Flag overruns while allowing actual purchases. Report unused funds separately and start the next month from the plan without rollover. Proposed default: lock three days after close, with explicit audited reopening. Rebuild affected reports after corrections.
- Explain metric formulas in the UI. Proposed daily allowance equals the lesser of remaining flexible allocation and spendable cash after reserving unpaid fixed bills, floored at zero and divided by days remaining including today. Exclude earmarked savings and forecast income from spendable cash. Show negative budget balances separately. Define savings rate as net goal contributions divided by confirmed income, showing unavailable for zero income.

## Milestone 4 — Desktop and reports

Use navy, compact tables, system light/dark preference and a balance privacy toggle that masks financial figures including chart tooltips. Provide keyboard navigation, readable contrast, text equivalents for charts and clear labels beyond color. Include period controls and editable budget tables.

- Lead with actual expenses, remaining budget, savings rate and daily allowance. Always display monthly planned versus actual spending by category and expected versus received income, even when exploring other periods. Allow drill-down to matching transactions.
- Show category shares of overall budget in a doughnut with remaining funds. When overspent, show the excess explicitly and avoid negative slices. Add income share and expected-versus-received bars, weekly trend, cash flow, year-to-date totals, previous month and month-end projection.
- Trigger in-app category alerts at 75%, 90% and 100%, deduplicated per period and threshold. Handle unbudgeted spending explicitly.
- At financial close generate downloadable Excel workbooks and CSV transactions. Include category variance, income, balances, goals, debt and net worth. Protect spreadsheet exports against formula injection. Make scheduled jobs retry-safe.

## Milestone 5 — iPhone PWA and receipts

- Open mobile directly on quick expense entry with amount, category, purchase date, payment method, calculator, recent categories, camera, gallery upload and a prominent save action. Support Safari and home-screen installation with manifest, icons, safe-area spacing and touch-friendly controls.
- Support offline manual entry and queued photos using IndexedDB. Show pending, failed and synchronized states. Retry on launch, foreground and reconnection. Reauthenticate before syncing. Use version checks and present both conflicting edits for owner resolution. Avoid caching authenticated API responses in the service worker. Warn about unsynced data before logout and storage limits on iOS.
- Permanently retain originals in private VM storage under receipts/YYYY/MM with generated names and database references. Validate file signatures, sizes and image dimensions. Support iPhone image formats. Generate processing copies separately.
- Configure provider, endpoint, vision model, encrypted API key, test connection and usage tracking. Keep secrets server-side with the master key outside the database. Restrict outbound endpoints to approved destinations. Allow setup without a provider. Offer an OpenAI-compatible adapter as an initial implementation choice.
- Send images to AI only on explicit Process. Treat document content as untrusted data. Validate structured output for purchase date, items, quantities, unit prices, merchant, currency, totals and category suggestions. Flag uncertain amounts and mismatched totals. Show potential duplicates side by side. Require editable review and confirmation before posting a single split transaction. Manual entry must survive provider failure.

## Milestone 6 — Debt analysis

Track each lender, principal, net proceeds, dates, fees, compulsory insurance, advertised rate, repayment frequency, outstanding principal, schedule and early settlement terms. Provide optional AI extraction from loan documents with explicit consent and editable review. Calculate effective annual borrowing cost deterministically from dated borrower cash flows using XIRR with an actual/365 convention. Avoid double-counting withheld fees. Flag incomplete, ambiguous or unsolvable cases. Show assumptions, total interest, fees, repayments and offer comparisons. Proposed default: split principal, interest and charges so principal reduces debt and only costs reduce net worth. Test receiving 100,000 and repaying 110,000 exactly 365 days later gives 10%.

## Milestone 7 — Recovery and release

- Schedule encrypted Restic backups to a separate VM over SFTP every Monday at 03:00 Africa/Blantyre. Use consistent PostgreSQL dumps and corresponding receipts, loan documents and reports. Verify host keys. Keep 8 weekly and 12 monthly snapshots. Document independent recovery key custody and recovery of configuration secrets.
- Display last success, next run, verification status, storage usage and warnings at 80% and 90%. Notify on failure via dashboard and configured email. Run monthly isolated restore tests checking migrations, balances and file checksums. Never overwrite live data during tests.
- Provide README, .env.example with placeholders, setup and upgrade commands, migrations, rollback and disaster recovery runbooks, HTTPS prerequisites, iPhone installation steps and troubleshooting. Document configurable defaults including recurring expense confirmation, the lock grace period and loan payment treatment.

## Quality gates for every change

Use GitHub Actions with minimal permissions for clean installation, lint, type checks, unit tests, PostgreSQL integration tests, production build and Playwright smoke tests. Cover the 24th/25th at local midnight, leap years, partial weeks, rounding, double submission, linked cards, transfers, fees, refunds, savings, locks, offline replay, AI rejection, unauthorized access and restore checks. Test desktop and narrow iPhone layouts in Chromium and WebKit. Record real iPhone checks separately.

For each handoff give changed paths, exact commands run, results, screenshots for UI work when available, outstanding risks and next milestone. Clearly distinguish tested behavior, simulated integrations and outstanding live verification. Never claim deployment or completion without evidence.
