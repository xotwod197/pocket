import * as F from "../finance.js";
import * as D from "../desktop.js";
import { $, ACCOUNT_TYPES, APP_NAME, ICON, LS, S, data, esc, fmtDate, holidayRules, holidays, memo, money, sortedCats, today } from "./core.js";
import { avatar } from "./parts.js";
import { seg } from "./sheet.js";
import { exportCsv, exportJson } from "./backup.js";

/* ------------------------------ settings ------------------------------ */

export function viewSettings() {
  const d = data(), u = S.user, theme = LS.get("theme", "auto");
  const accs = d.accounts.slice().sort((a, b) => (a.archived ? 1 : 0) - (b.archived ? 1 : 0) || (a.order || 0) - (b.order || 0));
  const bals = memo("bals", () => F.accountBalances(d, today()));
  const t = today(), keys = holidayRules();
  const nextHol = [+t.slice(0, 4), +t.slice(0, 4) + 1].flatMap((y) => F.holidaysInYear(y, keys)).find((h) => h.date >= t);
  return `<div class="top"><button class="iconbtn" data-act="tab" data-v="home" aria-label="Back">${ICON.back}</button><h1>Settings</h1></div>
    <div class="card"><div class="goalcard">${avatar().replace('data-act="tab" data-v="settings"', 'tabindex="-1"')}<div class="info"><div class="nm">${esc(u.displayName || "You")}</div><div class="mt">${esc(u.email || (S.store.kind === "demo" ? "Demo mode · data on this device only" : ""))}</div></div></div></div>
    <div class="sechead"><h2>Accounts</h2><button class="link" data-act="editAccount">+ Add</button></div>
    <div class="card flush">${accs.map((a) => `<button class="setrow" data-act="editAccount" data-id="${a.id}"><span class="ico" style="background:${a.color}40">${esc(a.emoji || "🏦")}</span>
      <span class="tx">${esc(a.name)}${a.archived ? ' <span class="tag">hidden</span>' : ""}<small>${ACCOUNT_TYPES[a.type] || ""}${a.includeInSafe === false || a.type === "savings" || a.type === "credit" ? "" : " · spending money"}</small></span>
      <span class="num ${bals[a.id] < 0 ? "exp" : ""}">${money(bals[a.id])}</span></button>`).join("") || `<div class="empty">No accounts yet.</div>`}</div>
    <div class="sechead"><h2>Categories & budgets</h2><button class="link" data-act="editCategory">+ Add</button></div>
    <div class="card flush">${sortedCats().map((c) => `<button class="setrow" data-act="editCategory" data-id="${c.id}"><span class="ico" style="background:${c.color}40">${esc(c.emoji || "📦")}</span>
      <span class="tx">${esc(c.name)}<small>${c.kind === "income" ? "Income" : c.budget ? "Budget " + money(c.budget, { cents: false }) + "/month" : "Spending"}</small></span><span class="chev">›</span></button>`).join("")}</div>
    <div class="sechead"><h2>Preferences</h2></div>
    <div class="card">
      <div class="fg"><span class="lab">Style</span><div class="seg" style="margin:0">${[["ios", "iOS"], ["classic", "Classic"]].map(([v, l]) => `<button class="${LS.get("style", "ios") === v ? "on" : ""}" data-act="style" data-v="${v}">${l}</button>`).join("")}</div></div>
      <div class="fg"><span class="lab">Appearance</span><div class="seg" style="margin:0">${["auto", "light", "dark"].map((v) => `<button class="${theme === v ? "on" : ""}" data-act="theme" data-v="${v}">${v === "auto" ? (D.isDesk() ? "Automatic" : "Match phone") : v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>
      <div class="toggle" style="margin:-4px 0 12px"><div class="tx">Haptic taps<small>Light taps on tab switches and swipes (iPhone with iOS 18 or newer)</small></div><label class="sw"><input type="checkbox" data-inp="haptics" aria-label="Haptic taps" ${LS.get("haptics", true) ? "checked" : ""}><span></span></label></div>
      <div class="fg" style="margin:0"><label for="bufIn">Safe-to-spend cushion</label><div class="amtwrap sm"><span>$</span><input id="bufIn" inputmode="decimal" value="${Number(d.settings.buffer) || ""}" placeholder="0" data-inp="buffer"></div>
      <p class="hint">Money to always keep aside. It's subtracted from "Safe to spend".</p></div></div>
    <div class="sechead"><h2>Holidays</h2><span class="meta">${holidayRules().length} every year${(d.settings.holidays || []).length ? " + " + d.settings.holidays.length + " extra" : ""}</span></div>
    <div class="card"><p class="sub" style="margin:0 0 10px;font-size:14px">Paydays and bills that move off weekends skip these days too, like your payroll does.${nextHol ? ` Next: <b>${esc(nextHol.name)}</b>, ${fmtDate(nextHol.date)}.` : ""}</p>
      <button class="bigbtn ghost small" data-act="editHolidays" style="margin:0">Choose holidays</button></div>
    <div class="sechead"><h2>Your data</h2></div>
    <div class="card flush">
      <label class="setrow"><span class="ico" style="background:var(--accent-soft)">📥</span><span class="tx">Import backup<small>Old tracker backup or a ${APP_NAME} export</small></span><span class="chev">›</span><input type="file" accept=".json,application/json" data-inp="importFile" hidden></label>
      <button class="setrow" data-act="exportJson"><span class="ico" style="background:var(--good-bg)">💾</span><span class="tx">Back up everything<small>Saves a file you can restore from</small></span><span class="chev">›</span></button>
      <button class="setrow" data-act="exportCsv"><span class="ico" style="background:var(--warn-bg)">📊</span><span class="tx">Export to spreadsheet<small>CSV for Excel, Numbers or Google Sheets</small></span><span class="chev">›</span></button>
    </div>
    ${D.isDesk() ? settingsDesktop() : `<div class="sechead"><h2>Install on iPhone</h2></div>
    <div class="card"><p class="sub" style="margin:0;font-size:14px;line-height:1.5">In Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>. ${APP_NAME} opens full screen like a regular app.</p></div>`}
    <button class="bigbtn ghost" data-act="signout">${S.store.kind === "demo" ? "Leave demo" : "Sign out"}</button>
    <button class="bigbtn danger" data-act="deleteAll">Delete all my data</button>
    <p class="fine">${APP_NAME} · ${S.store.kind === "firebase" ? "Synced with your Google account" : "Demo mode"}</p>`;
}

export function settingsDesktop() {
  const k = (a, b) => `<span>${a}</span><kbd>${b}</kbd>`, M_ = D.MOD;
  let inst;
  if (D.installed()) inst = `<p class="sub" style="margin:0;font-size:14px">${APP_NAME} is installed on this computer and opens in its own window.</p>`;
  else if (D.canPromptInstall()) inst = `<p class="sub" style="margin:0 0 12px;font-size:14px">Open ${APP_NAME} in its own window, from your Dock, Start menu or Launchpad, like any other app.</p><button class="bigbtn" data-act="installApp">Install ${APP_NAME}</button>`;
  else if (D.isSafari) inst = `<p class="sub" style="margin:0;font-size:14px;line-height:1.5">In Safari's menu bar choose <b>File → Add to Dock…</b>, then click <b>Add</b>. ${APP_NAME} opens in its own window from the Dock and Launchpad.</p>`;
  else inst = `<p class="sub" style="margin:0;font-size:14px;line-height:1.5">In Chrome or Edge, click the <b>install</b> icon at the right end of the address bar (or menu <b>⋮ → Cast, save and share → Install page as app</b>). ${APP_NAME} then opens in its own window.</p>`;
  return `<div class="sechead"><h2>Install on this computer</h2></div><div class="card">${inst}</div>
    <div class="sechead"><h2>Keyboard shortcuts</h2></div>
    <div class="card"><div class="kbdlist">${k("New transaction", M_ + "N")}${k("Search transactions", M_ + "F")}${k("Home · Calendar · Activity · Plan", M_ + "1 – 4")}${k("Settings", M_ + ",")}${k("Previous / next month", "← →")}${k("Save the open form", "Return")}${k("Close the form or menu", "Esc")}${k("Undo delete", M_ + "Z")}${k("More actions on a row", "Right-click")}</div></div>
    <div class="sechead"><h2>Install on iPhone</h2></div>
    <div class="card"><p class="sub" style="margin:0;font-size:14px;line-height:1.5">On your iPhone, open ${APP_NAME} in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.</p></div>`;
}
