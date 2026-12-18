import * as F from "../finance.js";
import { isConfigured, newId } from "../store.js";
import { firebaseConfig } from "../firebase-config.js";
import { $, ACCOUNT_TYPES, APP_NAME, DEFAULT_CATEGORIES, ICON, LS, S, data, esc, fmtDate, holidays, parseAmt, toast, today } from "./core.js";
import { LEGACY_CAT, importFull } from "./backup.js";

/* ------------------------------ sign in ------------------------------ */

export function viewSignIn() {
  const fb = S.store.kind === "firebase";
  const err = S.bootError ? `<div class="banner bad">Couldn't reach Google sign-in (${esc(S.bootError.message || S.bootError)}). You can still try the demo.</div>` : "";
  const notSet = !isConfigured(firebaseConfig) ? `<div class="banner info">Google sign-in isn't connected yet. Follow the setup guide (README) to add your Firebase settings. Until then, the demo keeps data on this device only.</div>` : "";
  return `<div class="signin">
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1>${APP_NAME}</h1>
    <p class="lead">See what's safe to spend, every day.</p>
    <div class="feat"><span class="e">📅</span><div><b>Know your balance on any day</b>Paydays, bills and spending on one calendar.</div></div>
    <div class="feat"><span class="e">🎯</span><div><b>Budgets, goals and debt payoff</b>See when you'll hit $50k or be car-payment free.</div></div>
    <div class="feat"><span class="e">🔒</span><div><b>Private to your Google account</b>Nobody else can see your data.</div></div>
    <div style="height:14px"></div>${err}${notSet}
    ${fb ? `<button class="gbtn" data-act="signin">${ICON.google}<span>Continue with Google</span></button>` : ""}
    <button class="bigbtn ghost" data-act="demo">${fb ? "Try it without an account" : "Try the demo"}</button>
    <p class="fine">${fb ? "Demo data stays on this device only." : "Demo data stays on this device only and isn't backed up."}</p>
  </div>`;
}

/* ------------------------------ onboarding ------------------------------ */

export function onbDefaults() {
  return {
    accounts: [
      { key: "bank", name: "Main bank", type: "checking", emoji: "🏦", color: "#7FB3F0", on: true, bal: "" },
      { key: "cashapp", name: "Cash App", type: "wallet", emoji: "💸", color: "#5DCAA5", on: false, bal: "" },
      { key: "paypal", name: "PayPal", type: "wallet", emoji: "🅿️", color: "#FAC775", on: false, bal: "" },
      { key: "ppsave", name: "PayPal Savings", type: "savings", emoji: "🐷", color: "#E3A8D4", on: false, bal: "" },
      { key: "savings", name: "Savings", type: "savings", emoji: "🐷", color: "#9FD8A0", on: false, bal: "" },
      { key: "cc", name: "Credit card", type: "credit", emoji: "💳", color: "#F0997B", on: false, bal: "" }
    ]
  };
}

export function viewOnboarding() {
  if (!S.onb) S.onb = onbDefaults();
  const first = (S.user.displayName || "").split(" ")[0];
  const rows = S.onb.accounts.map((a, i) => `
    <div class="toggle">
      <span class="ico" style="background:${a.color}40">${a.emoji}</span>
      <div class="tx"><b>${esc(a.name)}</b><small>${ACCOUNT_TYPES[a.type]}</small></div>
      <label class="sw"><input type="checkbox" data-inp="onbOn" data-i="${i}" ${a.on ? "checked" : ""} aria-label="Use ${esc(a.name)}"><span></span></label>
    </div>
    ${a.on ? `<div class="fg" style="margin:6px 0 10px"><div class="amtwrap sm"><span>$</span><input inputmode="decimal" placeholder="${a.type === "credit" ? "Amount owed today" : "Balance today (optional)"}" value="${esc(a.bal)}" data-inp="onbBal" data-i="${i}" aria-label="${esc(a.name)} balance today"></div></div>` : ""}`).join("");
  const imp = S.pendingImport;
  return `<div class="top"><h1>Welcome${first ? ", " + esc(first) : ""} 👋</h1></div>
    <p class="sub" style="margin:-4px 2px 14px">Two quick steps and you're in. You can change all of this later.</p>
    <div class="sechead" style="margin-top:4px"><h2>1. Your accounts</h2></div>
    <div class="card">${rows}</div>
    <div class="sechead"><h2>2. Bring your old data <span class="muted" style="font-weight:500">(optional)</span></h2></div>
    <div class="card">
      ${imp ? `<div class="banner good" style="margin:0 0 10px">Ready to import <b>${imp.count}</b> entries (${fmtDate(imp.from, { month: "short", day: "numeric", year: "numeric" })} – ${fmtDate(imp.to, { month: "short", day: "numeric", year: "numeric" })}) into Main bank.</div>
        <div class="toggle"><div class="tx">Turn Cash App & PayPal entries into transfers<small>Only if you're adding those accounts above and will track spending in them</small></div>
        <label class="sw"><input type="checkbox" data-inp="onbXfer" ${S.onb.xfer ? "checked" : ""}><span></span></label></div>`
      : `<p class="sub" style="margin:0 0 10px">Import the backup file from your old tracker (finance-backup-….json).</p>`}
      <label class="bigbtn ghost small" style="display:flex;align-items:center;justify-content:center;margin:0">${imp ? "Choose a different file" : "Choose backup file"}<input type="file" accept=".json,application/json" data-inp="onbFile" hidden></label>
    </div>
    <button class="bigbtn" data-act="onbDone" style="margin-top:6px">Get started</button>
    <p class="fine">Tip: enter today's real balances so every day's number matches your bank.</p>`;
}

/* ------------------------------ onboarding finish ------------------------------ */

export async function finishOnboarding() {
  const chosen = S.onb.accounts.filter((a) => a.on);
  if (!chosen.length) return toast("Pick at least one account.");
  const btn = document.querySelector('[data-act="onbDone"]'); if (btn) { btn.disabled = true; btn.textContent = "Setting up…"; }
  try {
    const ids = {}, docs = [];
    chosen.forEach((a, i) => { ids[a.key] = newId(); });
    const catDocs = DEFAULT_CATEGORIES.map(([id, name, emoji, color, kind], i) => ({ col: "categories", id, data: { name, emoji, color, kind, budget: 0, order: i } }));
    // compute starting balances so "balance today" matches what was typed, after any import
    let importTx = [];
    if (S.pendingImport && S.pendingImport.kind === "legacy") {
      const transfersFor = S.onb.xfer ? { ...(ids.cashapp ? { cashapp: ids.cashapp } : {}), ...(ids.paypal ? { paypal: ids.paypal } : {}) } : null;
      importTx = F.mapLegacyBackup(S.pendingImport.json, { mainAccountId: ids.bank || ids[chosen[0].key], categoryMap: LEGACY_CAT, transfersFor }).map((t) => ({ ...t, id: newId(), createdAt: Date.now() }));
      const need = new Set(importTx.filter((t) => t.type === "expense").map((t) => t.categoryId));
      if (need.has("cashapp")) catDocs.push({ col: "categories", id: "cashapp", data: { name: "Sent to Cash App", emoji: "💸", color: "#AFA9EC", kind: "expense", budget: 0, order: 50 } });
      if (need.has("paypal")) catDocs.push({ col: "categories", id: "paypal", data: { name: "Sent to PayPal", emoji: "🅿️", color: "#FAC775", kind: "expense", budget: 0, order: 51 } });
    }
    const probe = { accounts: chosen.map((a) => ({ id: ids[a.key], startingBalance: 0 })), transactions: importTx, rules: [] };
    chosen.forEach((a, i) => {
      const typed = parseAmt(a.bal);
      let start = 0;
      if (!isNaN(typed)) {
        const net = F.balanceAsOf(probe, new Set([ids[a.key]]), today()) || 0;
        start = F.round2((a.type === "credit" ? -Math.abs(typed) : typed) - net);
      }
      docs.push({ col: "accounts", id: ids[a.key], data: { name: a.name, type: a.type, emoji: a.emoji, color: a.color, startingBalance: start,
        includeInSafe: a.type !== "savings" && a.type !== "credit", archived: false, order: i } });
    });
    if (S.pendingImport && S.pendingImport.kind === "full") {
      await importFull(S.pendingImport.json);
    } else {
      await S.store.putMany({ tx: importTx, docs: [...catDocs, ...docs] });
    }
    await S.store.setSettings({ onboarded: true, holidays: data().settings.holidays || [] });
    S.pendingImport = null; S.onb = null;
    S.tab = "home"; LS.set("tab", "home"); window.scrollTo(0, 0);
    toast(importTx.length ? `Imported ${importTx.length} entries` : "You're all set");
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = "Get started"; } toast("Setup failed: " + (e.code || e.message)); }
}
