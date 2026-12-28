# Fin site map

**One owner · Desktop browser · iPhone 13 · Redmi 12C**

This proposal reconciles the original budget brief and questionnaire blueprint, the Fin build and recovery discussion, FIN-CODEX.md, the roadmap, current web modules and eight mockup boards. The app currently uses a single page. All paths below are proposed.

## Navigation at a glance

![Fin site map showing the two entry points and phone navigation](fin-navigation.png)

| Desktop | Both installed phones |
|---|---|
| Open Overview for planning and analysis | Open Add expense on a fresh launch |
| Sidebar · Overview, Activity, Budget, Savings goals, Reports | Bottom bar · Overview, Activity, **+**, Budget, More |
| Accounts list, Income and Loans, Settings footer | More · Accounts, Income, Savings goals, Loans & offers, Reports, Sync, Settings |
| Header · Month, privacy, theme, Sync, Add expense | Header · Month, privacy, theme and Sync status. Keep a visible Close control on sheets. |

## What changed after the cross-check

**Phone entry**<br>
Use the newer Overview, Activity, +, Budget, More order. The earlier Stats idea lives in More → Reports. A fresh phone launch goes straight to expense entry.

**Desktop planning**<br>
Keep Overview, Activity, Budget, Savings goals and Reports in the sidebar. Put Accounts below them, Income and Loans under financial tools, Settings in the footer.

**Always show this month**<br>
Pin category plan vs actual and expected vs received income on desktop even while reviewing another period. Label the selected period separately. Link each row to filtered Activity.

**Savings and cash**<br>
The sample category rows leave MWK 719,400. Deduct MWK 270,000 of net goal transfers once to reach MWK 449,400 remaining. That single line reconciles Budget and Overview.

**Two types of charts**<br>
Keep the mockup’s expenses, savings and remaining ring. Add category shares and income-source shares under Reports, with table equivalents and explicit overrun amounts.

**Scope of exports**<br>
The earlier blueprint suggested CSV and Excel for every report. Start with monthly Excel and a transaction CSV, as specified in the project brief. Treat per-report CSV and annual files as follow-up.

**Receipts and AI**<br>
Keep the original locally until uploaded privately. Only Process with AI sends a processing copy. The current app posts the expense before attaching the original. Give each step its own status.

**Password recovery**<br>
Include help on the sign-in screen. Keep the reset on the host with the administrator. After a reset, both phones must sign in again before sending queued data.

## Proposed destination index

[Access & setup](#section-1) · [Overview](#section-2) · [Add expense](#section-3) · [Activity](#section-4) · [Budget](#section-5) · [Accounts](#section-6) · [Income](#section-7) · [Savings goals](#section-8) · [Loans & offers](#section-9) · [Reports](#section-10) · [Sync on this device](#section-11) · [Settings](#section-12)

The 62 entries include nested screens, actions and states. **Mockup** — The existing design shows the main interaction. **Extend** — Move or expand an existing Fin capability. **Plan** — Add a dedicated screen or decision.

<a id="section-1"></a>

### 1. Access & setup

**Before the first visit**<br>
Open the same HTTPS address on every device. Only the first visit creates an owner.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Launch**<br>`/#/start` | Extend | Check setup, session and connectivity. Resume unfinished setup, a valid deep link or a draft before applying the default landing screen. |
| **Set up Fin**<br>`/#/setup` | Extend | Verify storage and database, use the one-time code and create the owner. Confirm MWK, Africa/Blantyre and the 25th start. |
| **First plan**<br>`/#/setup/plan` | Extend | Review expense categories, create accounts with opening balances, set annual amounts and first monthly limits. Resume at the next incomplete step. |
| **Optional services**<br>`/#/setup/services` | Plan | Offer AI, email and backup configuration. Keep skipped items visible in Settings. Allow manual purchases immediately. |
| **Sign in**<br>`/#/login` | Extend | Use the owner password. Handle throttling and expiry. Return to the intended screen after signing in without losing a pending entry. |
| **Password help**<br>`/#/login/help` | Plan | Explain the private administrator reset procedure and session invalidation. Never display a setup secret or offer public registration. |

<a id="section-2"></a>

### 2. Overview

**Desktop home · Phone tab 1**<br>
Keep today’s allowance and the largest overrun visible together. Selecting a figure explains it.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Monthly overview**<br>`/#/overview` | Mockup | Show safe spending today, expenses, savings rate, remaining plan, balances, recent activity and the biggest category overruns. |
| **Daily allowance**<br>`/#/overview/allowance` | Mockup | Show flexible funds, unpaid bills, spendable cash and days left. Link each input to the matching category or account. |
| **Budget alerts**<br>`/#/overview/alerts` | Extend | Show each category’s 75%, 90% and 100% crossings once per month. Distinguish exhausted, overspent and unbudgeted. Open category details. |
| **Period picker**<br>`/#/overview/period` | Mockup | Show start and end dates. Mark closed months read-only. Replace today’s allowance with the closing balance for past months. |
| **More menu**<br>`/#/more` | Mockup | On phones group Accounts, Income, Savings goals, Loans, Reports, Sync and Settings here. Show pending items beside Sync. |

<a id="section-3"></a>

### 3. Add expense

**Phone launch and centre + · Desktop action**<br>
Open a full-screen phone form or a desktop dialog. Keep one draft across all substeps.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Quick expense**<br>`/#/expense` | Mockup | Enter MWK using the keypad or addition calculator. Choose a recent category, payment method and purchase date. Preview the amount left and save once. |
| **More details**<br>`/#/expense/details` | Extend | Add merchant, note, original currency and manual MWK rate. Keep original and converted values. For splits, verify that all lines equal the total. |
| **Camera or gallery**<br>`/#/expense/receipt` | Extend | Preview the photo. Attach it manually or explicitly choose Process with AI. Camera denial, no provider or offline use must preserve manual entry. |
| **Review receipt**<br>`/#/expense/review` | Mockup | Correct merchant, date, items, quantities, prices, categories and total. Resolve discrepancies. Apply the details to the draft before the final Save. |
| **Compare purchases**<br>`/#/expense/duplicate` | Plan | Place a likely match beside the draft. Open the existing purchase, discard the draft or explicitly keep a distinct purchase. Never merge automatically. |
| **Save outcome**<br>`/#/expense/result` | Plan | Show Posted, Saved on this device, Photo pending or Needs attention. Link to Activity or Sync and offer Add another. Never show success for a failed local write. |

<a id="section-4"></a>

### 4. Activity

**Desktop sidebar · Phone tab 2**<br>
Use one ledger for every drill-down. Back restores filters, the selected month and scroll position.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **All activity**<br>`/#/activity` | Mockup | Filter expenses, income, transfers, savings and refunds by date, category, account or merchant. Paginate long periods. Show a clear-filters empty state. |
| **Transaction detail**<br>`/#/activity/{id}` | Mockup | Show payment date, attributed period, account, category, splits, exchange rate, receipt and history. Link back to the source record. |
| **Correct or reverse**<br>`/#/activity/{id}/correct` | Extend | Preview the opposite movement and corrected record. Preserve the audit trail. Require an authorized reopening when the affected month is locked. |
| **Record refund**<br>`/#/activity/{id}/refund` | Extend | Keep the cash date. Choose current-period credit or correction to the original period where allowed. Preview category impact. |
| **Receipt library**<br>`/#/activity/receipts` | Plan | Filter by attachment status. Open a protected original through its transaction. Link failed uploads to Sync on the originating phone. |

<a id="section-5"></a>

### 5. Budget

**Desktop sidebar · Phone tab 4**<br>
Open on the current month. Use Year, Quarter, Month and Week as views of one plan.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Monthly limits**<br>`/#/budget` | Mockup | Show planned, spent, left and used by category. Filter over budget or near limit. Separate goals and unpaid bills in the reconciliation. |
| **Category detail**<br>`/#/budget/category/{id}` | Mockup | Show fixed or flexible status, child totals, thresholds and matching transactions. Count the parent once. Offer Edit limit and Move budget. |
| **Edit limits**<br>`/#/budget/edit` | Mockup | Use inline desktop editing and one category per phone sheet. Show exact parent excess or unallocated funds. Confirm effective period and preserve overrides. |
| **Move budget**<br>`/#/budget/move` | Mockup | Choose a source with room, destination and amount. Preview both limits and save them together. Recheck available room on the server. Account balances stay unchanged. |
| **Annual plan**<br>`/#/budget/year` | Extend | Set the fiscal-year target and category totals. Suggest four equal quarters. Show allocated and unassigned amounts and protect prior periods. |
| **Quarter plan**<br>`/#/budget/quarter` | Extend | Inspect three months and available headroom. Spread the balance across unset months, preserve explicit changes and flag excess before saving. |
| **Weekly plan**<br>`/#/budget/week` | Extend | Clip Monday to Sunday at financial month boundaries. Allocate flexible funds by eligible days with exact rounding. Show fixed bills only in monthly totals. |
| **Versions and locks**<br>`/#/budget/history` | Extend | Compare changes. After the three-day grace period require a reason for one hour of reopening. Rebuild affected reports. Show unused money with no automatic rollover. |

<a id="section-6"></a>

### 6. Accounts

**Sidebar accounts · More on phone**<br>
Track where money is held. A budget move changes limits while a transfer moves cash.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Account list**<br>`/#/accounts` | Mockup | Group cash, banks, mobile money and savings. Separate spendable and earmarked balances. Open an account to inspect movements. |
| **Add account or card**<br>`/#/accounts/new` | Extend | Enter type, name and opening balance. Link a debit card nickname to its underlying account so it cannot create a second balance. |
| **Account detail**<br>`/#/accounts/{id}` | Extend | Reconcile opening balance, inflows, outflows and current balance. Open filtered Activity, a linked card or a transfer. |
| **Transfer money**<br>`/#/accounts/transfer` | Extend | Choose source, destination, date, amount and fee. Preview both balances. Record only the charge as an expense. Link a goal when moving savings. |

<a id="section-7"></a>

### 7. Income

**Overview income table · More on phone**<br>
Keep Employment grouped with two lines. Hustles and Other remain separate.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Expected and received**<br>`/#/income` | Extend | Show Salary and Allowances under Employment, then Hustles and Other. Keep these four lines fixed. Open a line to inspect deposits. |
| **Forecast and sources**<br>`/#/income/forecast` | Extend | Set projected amounts and recurring templates. Reuse named sources for Hustles and Other. Forecasts never increase available cash. |
| **Confirm a deposit**<br>`/#/income/confirm` | Extend | Treat salary and allowances as separate receipts. Confirm take-home amount, account and actual receipt date. Allow attribution to an earlier open month. |

<a id="section-8"></a>

### 8. Savings goals

**Desktop sidebar · More on phone**<br>
Keep the emergency fund prominent and explain the effect on spending and total assets.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Savings overview**<br>`/#/goals` | Mockup | Show all goals, savings this month and progress against contribution targets. Open contributions in Activity. |
| **Create a goal**<br>`/#/goals/new` | Extend | Choose a dedicated savings account, target, deadline and monthly contribution. Offer Emergency fund as a first goal. |
| **Goal detail**<br>`/#/goals/{id}` | Mockup | Show saved, still needed, projected finish and contribution history. Explain an absent projection when there is no positive pace. |
| **Contribute or withdraw**<br>`/#/goals/{id}/move` | Extend | Use the transfer form with the goal selected. Count net contributions once against the budget. Preserve total assets and reject excessive withdrawals. |

<a id="section-9"></a>

### 9. Loans & offers

**Desktop financial tools · More on phone**<br>
Separate comparisons from real balances. Saved offers never increase debt.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Borrowing overview**<br>`/#/loans` | Extend | List active liabilities, outstanding principal and next payments separately from comparison offers. Link to net worth. |
| **Enter loan terms**<br>`/#/loans/new` | Extend | Record lender, principal, net proceeds, rate, term, repayment frequency, fees, compulsory insurance and early settlement terms. Make structured fields explicit. |
| **Review loan image**<br>`/#/loans/import` | Extend | Allow manual input or an explicitly approved image analysis. Review dates, charges and proceeds before accepting. Keep PDF import out of the first release. |
| **Compare offers**<br>`/#/loans/compare` | Extend | Use dated cash flows and actual/365 XIRR. Show repayments, interest, fees, assumptions and missing data. Do not deduct withheld fees twice. |
| **Loan schedule**<br>`/#/loans/{id}` | Extend | Show principal remaining, dated payments, settlement terms and history. Flag ambiguous schedules instead of inventing a rate. |
| **Post repayment**<br>`/#/loans/{id}/pay` | Extend | Split principal, interest and charges. Reduce debt by principal and record costs separately. Link reversal and payment history to Activity. |

<a id="section-10"></a>

### 10. Reports

**Desktop sidebar · More on phone**<br>
Keep Analytics and Net worth under Reports. Provide a direct shortcut from Overview.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Analysis**<br>`/#/reports` | Mockup | Compare weekly spending, previous month, income mix, expected and received amounts, cash flow, year to date and projected month end. |
| **Category shares**<br>`/#/reports/categories` | Extend | Show category shares of the plan separately from the spent, saved and remaining ring. Label excess explicitly. Open filtered Activity from a chart or table. |
| **Net worth**<br>`/#/reports/net-worth` | Extend | Show assets less outstanding liabilities over time. Link assets to Accounts and debt to Loans. Owned savings stay in assets. |
| **Closed months**<br>`/#/reports/archive` | Extend | List financial dates, generation time and ready, rebuilding or failed states. Support a safe retry after corrections and show the latest verified version. |
| **Downloads**<br>`/#/reports/export` | Extend | Offer a monthly Excel workbook and transaction CSV. Explain transfer legs and payment dates. Include variance, income, balances, goals, debt and net worth in Excel. |

<a id="section-11"></a>

### 11. Sync on this device

**Header status · More on phone**<br>
A badge counts unsent work on this device only. A second phone cannot see the first phone’s offline queue.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Local queue**<br>`/#/sync` | Extend | Show last server refresh, pending expenses, failed items and photo status. Retry on launch, reconnect, foreground and manual refresh. Sign in again if required. |
| **Resolve a failure**<br>`/#/sync/{id}` | Plan | Keep the original request ID. Check Activity before retrying an uncertain save. When the purchase is posted, retry its attachment without adding a second expense. |
| **Resolve a conflict**<br>`/#/sync/{id}/conflict` | Extend | Compare the server record with the local draft. Keep the posted record or explicitly create a separate purchase with a new ID. Show a confirmation. |
| **Install and check**<br>`/#/sync/install` | Plan | Show Safari and Chrome steps, installation state, offline readiness, last refresh and storage warnings. Offer a connection test and a shortcut to sign in. |

<a id="section-12"></a>

### 12. Settings

**Sidebar footer · More on phone**<br>
Keep privacy and sync visible globally. Group technical configuration away from everyday entry.

| Destination and proposed path | Basis | Behaviour |
|---|---|---|
| **Preferences**<br>`/#/settings` | Mockup | Display MWK, Blantyre time, financial calendar, system theme and manual theme controls. Link to pending setup and installation help. |
| **Expense categories**<br>`/#/settings/categories` | Extend | Add, rename, reorder or archive categories and children. Preserve historical labels and totals. Mark fixed bills. Keep income lines separate. |
| **Security and privacy**<br>`/#/settings/security` | Extend | Mask balances, charts, tooltips, names and transaction details. Warn before signing out with local work. Explain how to recover access privately. |
| **AI provider**<br>`/#/settings/ai` | Extend | Configure an approved endpoint, provider, model and protected key. Test the connection with consent. Show usage and allow manual-only operation. |
| **Storage and recovery**<br>`/#/settings/storage` | Extend | Show private storage, 80% and 90% warnings, last backup, next run and separate restore-test status. Keep restore execution outside the app. |
| **Notifications**<br>`/#/settings/alerts` | Plan | Keep spending alerts in Fin. Route backup failures to Overview and optionally email. Show whether the notification service is configured. |

## Install on both phones

**iPhone 13  /  Safari**<br>
Open Fin over HTTPS. Tap Share, then Add to Home Screen. Enable Open as Web App if offered and tap Add. Open the icon online and sign in again if prompted. Use 390 × 844 CSS pixels as a reference. Check the notch, home indicator, expanded text and on-screen keyboard. Try HEIC and a JPEG fallback.

**Redmi 12C  /  Chrome**<br>
Open the same HTTPS site in Chrome. Use the three-dot menu, Add to Home screen, then Install when offered. A shortcut may open a browser tab. Verify standalone launch from the icon. The panel is 720 × 1650 physical pixels. Use 360 × 825 as a layout test, then check the real viewport. Test gesture and three-button navigation, Android Back and app restarts.

In the mockup, simulated gesture insets could crowd Save. Short screens could cover the keypad, and landscape could show the desktop sidebar. Keep phone navigation on rotation. Physical installation on both devices remains unverified.

**Start online on both**<br>
Use the same owner. Check current accounts and categories, wait for the public shell to load, then reopen in airplane mode. Repeat separately from each installed icon.

**Keep entry usable**<br>
Aim for 48 CSS pixel touch areas. Size to available height after safe insets. Keep Save clear of the keypad and gesture area. Use a category picker on short screens and preserve the draft on rotation.

**Complete install support**<br>
The current manifest has a single SVG. Supply 192 and 512 px PNGs, a maskable Android icon and an Apple touch icon. Check HTTPS, standalone display, stable start URL, service worker scope and updates.

## Sync and exception handling

**01 · Saved on this device**<br>
Commit the draft, request ID and optional photo to local storage first. If storage is full, keep the form open and offer to retry without the photo. Never label this as posted.

**02 · Waiting for sign-in**<br>
On open, reconnect or return to foreground, recheck the owner session. A 401 pauses delivery. After login, resume the same request. Keep an explicit Retry option.

**03 · Posted or uncertain**<br>
On success link to Activity. If the connection drops before acknowledgment, reconcile by request ID and replay with that ID. Repeated taps must yield one purchase.

**04 · Photo pending**<br>
Show the posted purchase immediately. Retry only the attachment for its original record. Preserve the photo until confirmed. A failed upload must never create another expense.

**05 · Needs a decision**<br>
For a changed payload with the same ID, compare both versions. Two manually entered purchases on separate phones have different IDs. Flag likely duplicates for review without deleting either.

**06 · Up to date**<br>
Refresh the other phone and desktop on foreground even if their own queues are empty. Show the last server refresh. A local queue count of zero says nothing about the other phone.

The current foreground handler in `apps/web/main.tsx` can exit with an empty local queue before refreshing. The offline form also has a manual reconnect path. Always refresh confirmed figures on resume, protecting any unsaved fields. Never rely on background execution.

## Navigation and financial rules

**Landing and Back**<br>
Launch at /. On a fresh authenticated phone, place Add expense over Overview. Desktop opens Overview. An explicit destination or a resumed draft takes precedence. Back closes one layer, restores the prior tab and scroll, and asks before discarding edits.

**Routing**<br>
Use /#/ paths so reloads reach the existing root shell. Braced names are record IDs. Sheets such as receipt review are nested states. If the draft is missing, return to Add expense. An invalid record returns to its list. Never place amounts, names or tokens in a URL.

**Offline boundary**<br>
Cache only public shell assets. Keep manual entries, photos and the minimum account and category choices in device-local IndexedDB. No fresh balances, AI, exports or account changes offline. Warn before sign-out, clearing storage or switching browser. Unsent records are absent from server backups.

**Calendar**<br>
Use local purchase dates in Africa/Blantyre. January 2027 is 25 Dec 2026 through 24 Jan 2027. FY 2027 runs 25 Dec 2026 through 24 Dec 2027. Q1 ends 24 Mar. Clip weeks at the 25th. Audit timestamps use UTC.

**System states**<br>
Give each list loading, empty, no matches, offline and retry views. Keep fields after validation errors. Show locked periods and reasons. Support keyboard focus return, large text, screen-reader labels, system theme and labels beyond colour.

**Private storage**<br>
Provision private VM directories during setup. Retain receipt originals under receipts/YYYY/MM. Validate file type, dimensions and size, currently up to 12 MB and 50 MP. Loan image analysis does not currently archive the loan original.

**Recovery**<br>
Show separate backup and verification outcomes. Plan encrypted Restic over SFTP to a second VM each Monday at 03:00 Blantyre. Keep eight weekly and twelve monthly copies. Verify monthly in isolation. Keep recovery keys independently.

### Daily spending example

On 13 Jan, the fictional monthly plan of MWK 1,500,000 less 780,600 in expenses and 270,000 saved leaves 449,400. Reserve 60,000 in unpaid fixed bills to leave 389,400 flexible in this example. The smaller of that and 664,400 in spendable cash divided by 12 days gives **MWK 32,450**. In general compute flexible room from flexible limits less flexible actuals and net savings, and spendable cash from non-savings cash less unpaid fixed bills. Floor the smaller balance at zero and divide by the remaining days including today, rounding down to tambala.

## Proposed build order

**1  /  Everyday use**<br>
Owner setup, shell, navigation, phone entry, Activity, Overview and Sync. Prove one posted purchase across both installed phones and desktop.

**2  /  Planning**<br>
Budget hierarchy, linked accounts, income, emergency fund, alerts and category drill-down. Verify every total against the ledger.

**3  /  Review and release**<br>
Reports, net worth, loans, AI review and recovery status. Verify privacy, HTTPS, exports, backups and restoration before real data.

## Acceptance scenarios

**One grocery purchase**<br>
Start with the fictional 13 Jan 2027 figures. Queue MWK 12,500 on the iPhone offline. Reconnect and retry twice. On Redmi and desktop expect one entry, MWK 3,700 left for groceries and MWK 31,408.33 per day. Repeat in reverse with a fresh fixture.

**Photo and session**<br>
Expire the session after capture. Sign back in and interrupt the photo upload. Confirm one expense, a visible pending attachment and one original after retry. Try storage full, camera denied and an unreadable image.

**Overrun and transfer**<br>
Move MWK 12,400 from Investments to Transport. The plan stays MWK 1,500,000 and balances are unchanged. Separately transfer MWK 100,000 with a 2,000 fee. Source falls 102,000, destination rises 100,000 and expenses rise 2,000.

**Calendar and income**<br>
Post across midnight on 24/25 Jan. Check that each falls in the appropriate month. Late salary keeps its receipt date. Forecast and reversed pay do not increase cash. No confirmed income means savings rate unavailable.

**Savings and debt**<br>
Verify a goal contribution reduces budget room once and leaves assets intact. A net MWK 100,000 disbursement with a single MWK 110,000 payment 365 days later yields 10%. Separate principal from costs.

**Privacy and recovery**<br>
Mask figures in tables, charts, tooltips and details. Reopen a closed month with a reason, correct a record and check regenerated monthly exports. Verify a separate restore drill before using real financial data.

## Design and implementation references

[Overview](mockups/overview.png) · [Phone entry](mockups/mobile.png) · [Budget](mockups/budget.png) · [Activity](mockups/activity.png) · [Goals](mockups/goals.png) · [Reports](mockups/reports.png) · [Dark mode](mockups/dark.png) · [Phone dark mode](mockups/mobile-dark.png)

[Project brief](../FIN-CODEX.md) · [Roadmap](ROADMAP.md) · [Current progress](progress.md) · [Setup and operations](../README.md)

[App entry](../apps/web/main.tsx) · [Capture](../apps/web/Quick.tsx) · [Queue](../apps/web/queue.ts) · [Offline](../apps/web/Offline.tsx) · [Shell](../apps/web/shell.ts) · [Manifest](../apps/web/public/manifest.webmanifest) · [Budget calculations](../packages/domain/budget.ts)

[Apple · Home Screen](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios) · [Chrome · Web apps](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid) · [Xiaomi · Redmi 12C](https://www.mi.com/global/product/redmi-12c/specs/) · [MDN · Installability](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
