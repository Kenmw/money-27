# Fin on iPhone 13 and Redmi 12C

## Core RC review

1. Sync pending work before updating. Sign in and check that mobile Home hides income, including recent salary. Verify Income and Budget still show it.
2. Add a recurring K12,000 subscription in Month. Check that saving does not change cash. Record K14,000 once. Check the K2,000 overrun and reverse it to restore the reserve. Change only next month's occurrence.
3. Confirm a savings reminder. Move K5,000 with a K400 fee. Check that only K400 appears as expenditure. Review Week, Quarter and Year.
4. Add a description offline, reconnect, and verify a single copy on the second device. Try a failed receipt and manual entry. Keep pending data until synced.
5. Under More → Settings check the Gmail setup, provider model picker and local restore timestamp. Use separate test credentials. Verify delivery only when ready. Never share OTPs, keys, links or financial screenshots.

Use a private, authorized HTTPS test instance with fictional records. All three devices must use the same address and owner. The automated test's loopback address is accessible only on the machine running the tests. A GitHub branch URL opens the source code.

## Install and check each phone

| Phone | Browser | Installation |
| --- | --- | --- |
| iPhone 13 | Safari | Open the site, tap Share → Add to Home Screen, enable **Open as Web App** if offered and tap Add. |
| Redmi 12C | Chrome | Open the site, tap ⋮ → Add to Home screen → Install. If Chrome offers **Install app** directly, use it. |

1. Launch the **Fin** icon. Sign in online on each phone. The installed app can have separate storage from the original browser tab.
2. Check that the keypad opens with a visible Save button. Close the empty expense, then choose **More → Sync → Installation help**.
3. Check **Launch mode** for **Installed web app** and **Offline entry** for **Ready on this device**. If files are missing, use **Repair offline files** online, then **Check again**. For missing lists, return to Sync and tap **Retry** online.
4. Check that both devices have zero pending entries. Turn off both mobile data and Wi-Fi on one phone, close Fin and reopen it from the icon. Confirm **Offline expense** is available. Reconnect before setting up test data.

Keep a passcode on each phone. Browser storage can be evicted. Before clearing site data, uninstalling or switching devices, sync the originating phone and verify every purchase and photo in Activity.

## Check one offline purchase

Use a fresh test owner for each direction. On desktop, create Cash wallet (Cash, MWK 74,000), Bank (Bank, zero) and Savings (Savings, zero). Set an annual target of MWK 18,000,000. Confirm a Salary deposit of MWK 1,500,000 into Bank. Create an Emergency fund goal linked to Savings, then contribute MWK 270,000 from Bank with no fee. Enter the following limits and purchases for the current financial month. Pay these setup purchases from Bank.

| Category | Limit in MWK | Spent in MWK | Type |
| --- | ---: | ---: | --- |
| Groceries | 180,000 | 163,800 | Flexible |
| Transport | 120,000 | 132,400 | Flexible |
| Investments | 300,000 | 0 | Flexible |
| Housing | 440,000 | 380,000 | Fixed |
| Family support | 460,000 | 104,400 | Flexible |

Refresh both phones online. Begin with the iPhone as sender and Redmi as observer. Leave the observer and desktop on Overview.

1. On the sender, choose **+**, enter MWK 12,500, select Groceries and Cash wallet. Check that the preview shows MWK 3,700 left.
2. Disconnect the sender completely, then tap **Queue expense** once. Close and reopen Fin. Verify one pending item. The other two devices should still show the original totals.
3. Reconnect the sender with Fin open. If prompted, sign in again. Use **Sync → Retry** if the purchase remains pending. Avoid re-entering the purchase. Once synced, tap Retry twice to confirm no extra charge appears.
4. Return each observer to the foreground or use Sync → Retry. Open Activity and verify exactly one MWK 12,500 purchase. Check the balances below. Repeat with Redmi as sender on a fresh test instance.

| Check | Before | After |
| --- | ---: | ---: |
| Cash wallet | 74,000 | 61,500 |
| Groceries left | 16,200 | 3,700 |
| Expenses | 780,600 | 793,100 |
| Saved | 270,000 | 270,000 |
| Remaining budget | 449,400 | 436,900 |
| Safe to spend with 12 days left | 32,450 | 31,408.33 |

The automated scenario simulates 12 days remaining. On another day, divide MWK 376,900 by the displayed number of days left and round down to two decimals. The figure reserves MWK 60,000 for unpaid housing. Keep the device clock unchanged.

## Additional hardware checks

- Rotate the phone. Confirm the keypad, bottom tabs and final Save action clear the notch and gesture area.
- Deny camera access once and complete a manual entry. Then try a fictional receipt from the gallery. On iPhone, try HEIC and JPEG. If an upload fails after posting, retry or replace the attachment in Sync and confirm only one charge.
- Verify privacy mode hides the amounts and chart labels. Check that restarting the installed app keeps a pending entry on the originating device only.
- Record each phone model, OS version, browser version, launch mode, test direction and observed totals. Keep credentials, owner records and real receipts out of notes and screenshots.
