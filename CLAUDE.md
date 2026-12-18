# Pocket — CLAUDE.md

Pocket is Ramiro's own Apple-style money tracker: a phone-first web app installed on his iPhone home screen, with a
macOS-style layout on computers. Plain HTML/CSS/JS modules, Google sign-in + Firestore (Firebase project
`pocket-ramiro-aa138`), hosted on Firebase Hosting. Repo: `xotwod197/pocket` (**public**). Local clone at work:
`C:\My Apps\Pocket`.

Ramiro works on this from two Claude accounts (work and home) that can't see each other's chats. **This file is the
shared memory.** Read it before changing anything.

## Rules

1. **Update this file in the same commit as every app change**: add a dated line to the changelog below, and fix any
   rule or "how it works" note that the change makes untrue.
2. **No build step, no frameworks.** Plain ES modules served as-is from `public/`. Don't add npm runtime dependencies
   (Playwright is dev-only, for tests).
3. **All money and date math lives in `public/js/finance.js`**: pure functions, no DOM, no network. Every logic change
   gets a unit test in `tests/finance.test.mjs` (`npm test`). The GitHub Action runs these before every deploy.
4. **Dates are `"YYYY-MM-DD"` strings.** Day math uses UTC day numbers (`dayNum`/`addDays`), so time zones and DST
   never shift a date. "Today" is the phone's local date (`todayLocal`).
5. **Apple look and feel** (iOS style is the default; "Classic" is the alternative in Settings):
   - SF system font stack; 34pt Large Title, 17pt body text and text fields (including small money fields), 13–15pt labels.
   - 44pt minimum tap targets (segmented controls 32pt+). Money uses tabular numbers (`.num`).
   - Glass materials (`backdrop-filter`) only on floating bars/sheets; cards are solid.
   - Motion: the spring curves in `css/motion.css` / `js/motion.js`; everything respects *Reduce Motion*.
   - Computers (≥900px wide) get the macOS layout from `css/desktop.css` + `js/desktop.js` (sidebar, detail pane, shortcuts).
   - Before shipping a UI change, run `node tests/ui-audit.mjs` (4 iPhone sizes × light/dark). It must report **0 problems**.
6. **Plain language in the UI.** Short, friendly, no jargon ("Safe to spend", "Paid the business day before").
7. **New file under `public/`** → add it to `SHELL` in `public/sw.js` and bump `CACHE` (offline support).
8. **Firestore:** each user's data is under `users/{uid}`; transactions are stored one document per month
   (`months/YYYY-MM`). A new collection must also be added to the allow-list in `firestore.rules`.
9. **Privacy:** the repo is public. Firebase web config values are meant to be public. Never commit the deploy
   service-account JSON, real backups (`tests/fixtures/private-*.json` is git-ignored), or Ramiro's real pay amounts:
   tests use example numbers with the same shape.

## How the important parts work

- **Safe to spend** (`F.safeToSpend`) = balance of spending accounts at the end of today (checking, cash, wallets with
  "counts as spending money"; never savings or credit cards) − every outflow from those accounts from tomorrow through
  the day before the next payday (bills, planned expenses, transfers out) − the cushion (Settings).
  - **Next payday** = the first upcoming *paycheck* into a spending account: a job rule (`kind: "paycheck"`) or income in
    the *Paycheck* category (`categoryId: "income"`). Refunds, side income and other money in are **not** paydays and
    are **not** counted before they arrive. (Before Dec 2026 any income counted as payday — that was a bug.)
  - Bills dated on payday itself are left out (paid from that paycheck). With no payday in the next 62 days, it looks 30 days ahead.
- **Balances** come from each account's `startingBalance` plus every transaction and every repeating-item occurrence up
  to that day. When a balance is typed in (onboarding, account form), `startingBalance` is set so today matches the bank.
  Adding/editing/deleting a repeating item keeps today's balances unchanged (`putRuleKeepingBalances` +
  `F.balanceShift`), so backdating a job or bill can't inflate Safe to spend.
- **Paychecks** (`Plan → Paychecks`, `repeat-form.js`): hourly, salary or fixed. Semi-monthly hourly jobs can pay each
  check for the hours in its own window (`meta.periodEnds`): `[10, 25]` = the 15th pays the 26th–10th and the last day
  pays the 11th–25th. Hours = weekdays in the window × hours/week ÷ 5; holidays count when "Holidays are paid" is on.
  Take-home = gross × (1 − tax%). "Work it out from a pay stub" sets tax% from one stub's gross and take-home (4 decimals).
- **Ramiro's job (WCMagnetics):** hourly, 40 h/week, paid the 15th and the last day of the month, business day before a
  weekend/holiday; the 15th pays the 26th–10th, the last day pays the 11th–25th; holidays are paid (Thanksgiving and
  the day after count as regular 8-hour days). His real Nov 30 and Dec 15 2026 checks (88 h each) were checked against
  the app and match. (Rate and amounts are intentionally not written here.)
- **Holidays** (`F.HOLIDAY_DEFS`): `settings.holidayRules` = keys of the yearly holidays to observe (federal holidays by
  default when never set; `[]` = none), plus `settings.holidays` = extra one-off dates. Dates are worked out for any
  year (federal "observed" rule: Saturday → Friday, Sunday → Monday). Items with "move to the business day before/after"
  skip these days.
- **Month summary** (`F.monthReport`, `ui/summary.js`): Activity → Summary (or Home → this month → Summary). For the
  current month, "so far" (through today) and "still scheduled" are kept separate.
- **Emoji picker** (`ui/emoji.js`): ~300 emojis in groups, plus a text box that accepts any single emoji from the keyboard
  (`cleanEmoji` keeps only an emoji grapheme). Used for categories, accounts, goals and debts.

## Files

```
public/js/finance.js   money/date logic (unit tested)
public/js/store.js     Firebase store + on-device demo store (same interface)
public/js/app.js       start-up and wiring: ACT (taps) / INP (typing) handlers, keyboard, gestures, desktop hooks
public/js/ui/          one module per screen/form: core (state S, helpers, toast), render, home, calendar, activity,
                       summary, plan, settings, start (sign-in/onboarding), parts (shared rows/cards), sheet,
                       tx-form, repeat-form (bills + jobs), plan-forms (budgets/goals/debts), setup-forms
                       (accounts/categories/holidays), backup (import/export), emoji
public/js/motion.js    gestures + springs        public/js/desktop.js   macOS layout behaviors
public/css/            app.css (base) · ios.css (iOS look) · motion.css · desktop.css
tests/                 finance.test.mjs (unit) · e2e*.mjs (Playwright, demo mode) · ui-audit.mjs (layout audit)
```

## Testing

Serve the site: `cd public; python -m http.server 8765`, then open `http://localhost:8765/?demo=1`.

- `npm test`: unit tests (must pass; CI runs them before deploying).
- `node tests/e2e.mjs shots`, `e2e-paycheck.mjs`, `e2e-dec2026.mjs`, `e2e-motion.mjs`, `e2e-desktop.mjs`, `e2e-firebase.mjs`.
- `node tests/ui-audit.mjs audit-shots`: 0 problems expected.
- Offline sandboxes that block `www.gstatic.com` show "no JavaScript errors" failures from the Firebase download; those aren't app bugs.

## Deploying

Push to `main` → GitHub Action "Test and deploy" runs the unit tests and publishes to Firebase Hosting
(`https://pocket-ramiro-aa138.firebaseapp.com`). Secrets: `FIREBASE_SERVICE_ACCOUNT` (secret), `FIREBASE_PROJECT_ID` (variable).

## Changelog

- **2026-12-18**
  - Added this CLAUDE.md (project rules + changelog).
  - Split the 142 KB `app.js` into `js/ui/*` modules (one per screen/form). No behavior change on its own; all e2e tests matched before/after.
  - Holidays repeat every year: computed federal holidays (on by default) + company days (day after Thanksgiving, Christmas Eve, New Year's Eve) + extra dates. Replaced the fixed 2026–2027 list.
  - Safe to spend fix: only a paycheck ends the count (a refund/side income used to be treated as the next payday, which cut the bill window short and showed too much).
  - Repeating items with past dates no longer change today's balances (backdating a job used to add every past paycheck on top of the typed balance).
  - Home "Spent / Income in <month>" now shows *so far*, with what's still scheduled/expected underneath (it used to count future bills as already spent).
  - Paychecks: "Work it out from a pay stub" helper (exact tax % from one stub). Verified Ramiro's semi-monthly schedule and his Nov 30 / Dec 15 checks (88 h each).
  - New Activity → **Summary** screen (`F.monthReport`).
  - Emoji picker: ~300 emojis + type/paste any emoji, for categories, accounts, goals and debts.
  - Apple UI pass: small money fields use 17pt (iPhone) / 14pt (Mac) instead of the 34pt amount style that cut numbers off; toast "Undo" is a 44pt target; tighter labels on iPhone SE; Holidays sheet redesigned. `ui-audit` now understands nested scroll boxes; 125 screens, 0 problems.
  - README: corrected the Firestore read estimate (one read per tracked month, so it grows slowly), new features, new file layout, Windows run command.
- **2026-11-25** Semi-monthly hourly pay: exact amount per check (pay windows). iOS 27 refresh: sheets, switches, colors, tab bar. Desktop and MacBook layout (macOS style).
- **2026-10-14** Choose where items go when deleting a category. iPhone gestures and spring animations. iOS style + Style switch.
- **2026-10-12** First version of Pocket; type-switch highlight fix; New category button.
