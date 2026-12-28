# Fin handoff · 28 December 2026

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
