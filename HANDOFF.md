# Fin handoff · 28 December 2026

Work paused at the owner's request on `feature/fin-responsive-pwa` in `Kenmw/money-27`. The branch starts at `d506dc7`. The design boards and [site map](docs/FIN-SITE-MAP.md) are in `bd9a055`. The next commit saves the app, tests and this handoff together. No deployment or merge was performed.

## Saved work

- `apps/web/` contains the responsive React app, phone-first expense entry, desktop dashboard, budgets, ledger, accounts, goals, income, borrowing, reports, settings and device sync. The manifest, icons, font and service worker are local. Only public shell assets enter the service worker cache.
- `apps/api/`, `packages/domain/budget.ts` and migrations `013.sql` and `014.sql` add transaction details and period history, atomic budget changes, allocations that respect overrides, and optional savings account links. Keep the numbered migrations in order.
- `tests/flow.spec.ts`, `tests/mobile.ts` and `tests/planning.test.ts` cover the revised workflow and failure handling. The data used during testing was synthetic. Local review services were stopped.

## Passed locally

The final run used fresh disposable PostgreSQL 17, a temporary `FIN_ROOT` and loopback origins. The [README](README.md) contains the setup commands.

1. `sh infra/install.sh` twice, `npm run lint`, `npm run check`, `npm test` (14 of 14) and `npm run build` passed.
2. `node apps/api/server.ts` and `npx playwright test` passed one end-to-end scenario in 34.5 seconds. It exercised Chromium and WebKit, owner setup, purchase totals on a second browser, duplicate review, offline reload, reconnect, session loss, attachment retries, a dropped save response, simulated full IndexedDB storage, stale budget moves and protected exports.
3. `bash tests/recovery.sh` passed an isolated Restic backup and restore. The database dump, state, three receipt files and CSV/XLSX reports verified.
4. A separate local Playwright layout sweep checked 56 routes and states per viewport at 390 × 844, 360 × 740, 320 × 570 and 800 × 360. Simulated insets left the Save button above the gesture area. These checks used browser simulations.

## Outstanding issues and verification

- GitHub Actions results for the branch push have not been checked.
- No physical iPhone 13 or Redmi 12C install was tested. Actual Safari and Chrome home-screen launch, camera access, HEIC decoding and storage eviction need device checks over HTTPS.
- Sync is foreground-based. A pending item remains on the originating device until a signed-in retry succeeds. Clearing browser storage can remove it.
- The site map is a design plan. Some states share screens. Expense outcomes use confirmation messages and Sync. Corrections use a reversal followed by a separate replacement. Loan import handles images. Live AI, email, remote backups and production operation were not tested.

## Exact next step

Open [GitHub Actions for this branch](https://github.com/Kenmw/money-27/actions?query=branch%3Afeature%2Ffin-responsive-pwa) and verify **Fin checks** for the latest pushed commit. If it fails, record the first failing step and reproduce it on a fresh disposable database. If it passes, the next acceptance check is the [one grocery purchase scenario](docs/FIN-SITE-MAP.md#acceptance-scenarios) on an authorized HTTPS test instance with the two phones and desktop. Do not use live financial records.
