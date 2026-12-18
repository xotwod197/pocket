# Pocket: money tracker

A phone-first expense tracker you install on your iPhone home screen. Sign in with Google; each person's data is private to their own account.

- **Home:** how much is *safe to spend* until your next payday, account balances, bills due this week, budgets, goals
- **Calendar:** leftover money on every day, paydays and bills on their real dates
- **Activity:** every transaction with search and filters, a month **Summary** (what you kept, balance from the 1st to the last day, where it went vs last month, budgets, paychecks with the hours each one covers, bills, no-spend days), and **Insights** (spending by category, income vs spending, 60-day forecast, top spending)
- **Plan:** budgets, bills and subscriptions, savings goals, debt payoff, and a paycheck planner that works out every check from the hours in its pay period and moves paydays off weekends and holidays
- **Holidays** repeat every year on their own (federal holidays are on by default; add company days like the day after Thanksgiving)
- Pick any emoji for a category, account, goal or debt
- Multiple accounts (bank, Cash App, PayPal, savings, credit card) with transfers between them
- Import your old tracker backup; export everything any time (backup file or spreadsheet)
- Works offline; light and dark mode
- **On a computer** (MacBook, Windows PC, iPad landscape): a macOS-style window with a sidebar, a detail pane on the right, keyboard shortcuts (⌘/Ctrl+N, ⌘/Ctrl+F, ⌘/Ctrl+1–4) and right-click menus. Install it from Safari (**File → Add to Dock**) or Chrome/Edge (**Install app**)

**Cost:** $0. GitHub (free) stores the code and publishes it automatically. Firebase's free Spark plan handles sign-in, storage (1 GB) and hosting.

---

## Setup (about 20 minutes, one time)

You'll do 6 things. Nothing here needs a credit card.

### 1. Create the Firebase project
1. Go to **console.firebase.google.com** and sign in with your Google account.
2. Click **Create a project**. Name it, for example `pocket-ramiro`.
3. Turn **Google Analytics off** (not needed), then **Create project**.
4. Write down the **Project ID** shown under the name (e.g. `pocket-ramiro` or `pocket-ramiro-1a2b3`). You'll need it below.

### 2. Register the web app and copy its settings
1. On the project home page, click the **web icon `</>`** ("Add app").
2. Nickname: `Pocket`. Leave "Firebase Hosting" unchecked. Click **Register app**.
3. You'll see a block of code with `const firebaseConfig = { apiKey: ..., ... }`.
4. Open `public/js/firebase-config.js` in this repo and replace each `PASTE_...` value with the matching value from that block.
5. Also put your Project ID into `.firebaserc`.

> These values are meant to be public: they only identify your project. Your data is protected by the security rules in step 4, not by hiding these.

### 3. Turn on Google sign-in
1. Left menu: **Build → Authentication → Get started**.
2. **Sign-in method** tab → **Google** → switch **Enable** on → pick your support email → **Save**.

### 4. Create the database and lock it down
1. Left menu: **Build → Firestore Database → Create database**.
2. Location: pick one near you (e.g. `us-west2 (Los Angeles)`). Start in **production mode**. Click **Create**.
3. Open the **Rules** tab, delete everything there, paste the contents of `firestore.rules` from this repo, and click **Publish**.

These rules mean a signed-in person can only read and write their own folder (`users/<their id>`). Nobody can read anyone else's data.

### 5. Put the code on GitHub
1. On **github.com**, click **New repository**. Name it `pocket`. It can be public or private. Don't add a README (this repo has one). Click **Create**.
2. Upload this folder: either drag all the files onto the repo page ("uploading an existing file"), or with git:
   ```
   git init && git add . && git commit -m "Pocket"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/pocket.git
   git push -u origin main
   ```
   If you drag-and-drop in the browser, make sure the hidden `.github` folder comes along. On a Mac, press Cmd+Shift+. to show hidden files.

### 6. Let GitHub publish to Firebase automatically
GitHub needs a key that's allowed to publish your site.

**a) Make the key (Google Cloud console)**
1. Go to **console.cloud.google.com/iam-admin/serviceaccounts** and pick your Firebase project at the top.
2. **Create service account** → name `github-deploy` → **Create and continue**.
3. Add these roles: **Firebase Hosting Admin** and **API Keys Viewer**. Click **Continue**, then **Done**.
4. Click the new account → **Keys** tab → **Add key → Create new key → JSON → Create**. A `.json` file downloads. Treat it like a password: never commit it to GitHub.

**b) Give it to GitHub**
1. In your GitHub repo: **Settings → Secrets and variables → Actions**.
2. **Secrets** tab → **New repository secret** → Name `FIREBASE_SERVICE_ACCOUNT` → paste the entire contents of the downloaded `.json` file → **Add secret**. Then delete the downloaded file from your computer.
3. **Variables** tab → **New repository variable** → Name `FIREBASE_PROJECT_ID` → value is your Project ID → **Add variable**.

**c) Publish**
- Go to the **Actions** tab → **Test and deploy** → **Run workflow** (or just push any change to `main`).
- When it turns green (about a minute), your app is live at **`https://YOUR-PROJECT-ID.firebaseapp.com`**.
- From now on, every change pushed to `main` is tested and published automatically.

---

## Install it on your iPhone
1. Open **`https://YOUR-PROJECT-ID.firebaseapp.com`** in **Safari**. Use this exact address: sign-in works most reliably on it, and the `.web.app` address redirects here automatically.
2. Tap **Share** (the square with the arrow) → **Add to Home Screen** → **Add**.
3. Open Pocket from your home screen and tap **Continue with Google**.
4. On first launch, turn on the accounts you use, enter today's balances, and choose your backup file (`finance-backup-2026-10-12.json`) to bring in your old data.

Anyone else can do the same with their own Google account; they'll start with an empty, private Pocket.

---

## Tips
- **Safe to spend** = money in your spending accounts at the end of today − everything scheduled to leave them from tomorrow until the day before your next paycheck − your cushion (Settings). Only a **paycheck** counts as payday: a job from **Plan → Paychecks**, or income filed under the *Paycheck* category. A refund or side income doesn't end the count early, and money that isn't a paycheck isn't counted before it arrives.
- **Paychecks:** for an hourly job paid twice a month, pick which hours each check pays (e.g. the 15th pays the 26th–10th, the last day pays the 11th–25th). Use **Work it out from a pay stub** with one regular check's before-tax and take-home amounts and every check comes out to the cent.
- Adding, changing or deleting a repeating bill or job with dates in the past doesn't change today's balances (they match your bank). Only today onward changes.
- Tap any **repeating** item on the calendar to change just that one (amount or date) or skip it.
- **Settings → Holidays**: federal holidays are on by default and repeat every year. Turn off any your payroll doesn't use, or turn on company days off.
- **Settings → Back up everything** saves a file you can restore from on any device.

## Free-plan limits (plenty for personal use)
Firestore Spark plan: 1 GB stored, 50,000 reads and 20,000 writes per day. Pocket stores each month's transactions in a single document, so opening the app reads one document per month you've tracked plus a handful of small ones (accounts, categories, bills, goals, debts). That's about 20–40 reads in the first year and grows by one per month (about 80 after five years), still far below the daily limit. After the first load, Firebase's on-device cache means only changes are downloaded.

## For developers
Read **CLAUDE.md** first: it has the project rules, how things are calculated, and a dated changelog (update it in the same commit as any change).
```
public/              the app (plain HTML/CSS/JS modules, no build step)
  js/finance.js      all money/date math (holidays, paydays, Safe to spend, month report), no DOM, unit tested
  js/store.js        Firebase (Google sign-in + Firestore) and an on-device demo store
  js/app.js          start-up and wiring: button/typing handlers (ACT / INP), keyboard, gestures
  js/ui/core.js      shared state (S), helpers, money/date formatting, toast
  js/ui/render.js    draws the current screen, sidebar and tab bar
  js/ui/home.js · calendar.js · activity.js · summary.js · plan.js · settings.js · start.js   one file per screen
  js/ui/parts.js     rows and cards used on several screens
  js/ui/sheet.js     the bottom sheet / detail pane, pickers
  js/ui/tx-form.js · repeat-form.js · plan-forms.js · setup-forms.js · backup.js   forms and import/export
  js/ui/emoji.js     the emoji picker (big list + type any emoji)
  js/motion.js       iPhone gestures and spring animations
  js/desktop.js      computer layout: detail pane, shortcuts, right-click menus, install
  css/desktop.css    macOS-style layout (applies at 900px and wider)
  js/charts.js       small SVG charts
firestore.rules      database security rules
tests/               unit tests + iPhone/desktop end-to-end tests + a layout audit (Playwright)
```
- Unit tests: `npm test`
- Run locally: `cd public; python -m http.server 8765` (PowerShell) or `cd public && python3 -m http.server 8765` (Mac), then open `http://localhost:8765/?demo=1`
- End-to-end (needs Playwright, site running on port 8765): `node tests/e2e.mjs shots`, `node tests/e2e-paycheck.mjs`, `node tests/e2e-dec2026.mjs`, `node tests/e2e-firebase.mjs`, `node tests/e2e-motion.mjs`, `node tests/e2e-desktop.mjs`
- Layout audit on 4 iPhone sizes, light and dark (overlaps, clipped text, small tap targets): `node tests/ui-audit.mjs audit-shots`
- When you add a file under `public/`, add it to the offline list in `public/sw.js` and bump `CACHE`.
- Firebase SDK version is set in `public/js/store.js` (`FB_VER`).
