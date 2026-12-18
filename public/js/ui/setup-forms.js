import * as F from "../finance.js";
import { newId } from "../store.js";
import { $, ACCOUNT_TYPES, EMOJIS, PALETTE, S, acc, activeAccounts, cat, data, esc, fmtDate, holidayRules, holidays, memo, money, parseAmt, sortedCats, spendSet, stripId, toast, today, val } from "./core.js";
import { closeSheet, openSheet, seg } from "./sheet.js";
import { emojiPicker } from "./emoji.js";

/* ------------------------------ accounts ------------------------------ */

export function openAccountForm(id) {
  const a = id ? data().accounts.find((x) => x.id === id) : null;
  S.form = { kind: "account", id, emoji: a ? a.emoji : "🏦", color: a ? a.color : PALETTE[data().accounts.length % PALETTE.length], type: a ? a.type : "checking" };
  const cur = a ? memo("bals", () => F.accountBalances(data(), today()))[a.id] : "";
  const body = `<div class="fg"><label for="aName">Name</label><input id="aName" autocomplete="off" placeholder="e.g. Chase checking, Cash App" value="${esc(a ? a.name : "")}"></div>
    <div class="fg"><label for="aType">Type</label><select id="aType">${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}" ${S.form.type === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    <div class="fg"><label for="aBal">Balance today</label><div class="amtwrap sm"><span>$</span><input id="aBal" inputmode="decimal" value="${a ? F.round2(cur) : ""}" placeholder="0.00"></div>
      <p class="hint">For a credit card, enter what you owe as a negative number (e.g. −250).</p></div>
    <div class="fg"><span class="lab">Icon</span>${emojiPicker("emoji", S.form.emoji, ["🏦","💸","🅿️","🐷","💳","💵","📈","🪙"])}</div>
    <div class="fg"><span class="lab">Color</span><div class="colors" data-grid="color">${PALETTE.map((c) => `<button type="button" class="${S.form.color === c ? "on" : ""}" style="background:${c}" data-act="pickColor" data-v="${c}" aria-label="Color ${c}"></button>`).join("")}</div></div>
    <div class="toggle"><div class="tx">Counts as spending money<small>Included in "Safe to spend" and the calendar's default view</small></div><label class="sw"><input type="checkbox" id="aSafe" ${!a || a.includeInSafe !== false ? "checked" : ""}><span></span></label></div>
    ${a ? `<div class="toggle"><div class="tx">Hide this account<small>Keeps its history but removes it from lists</small></div><label class="sw"><input type="checkbox" id="aArch" ${a.archived ? "checked" : ""}><span></span></label></div>` : ""}`;
  const foot = `${a ? `<button class="del" data-act="delAccount" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveAccount">Save</button>`;
  openSheet(a ? "Edit account" : "Add an account", body, foot);
}

export async function saveAccount() {
  const name = val("aName").trim(); if (!name) return toast("Give the account a name.");
  const id = S.form.id || newId();
  const old = S.form.id ? data().accounts.find((x) => x.id === id) : null;
  const type = val("aType");
  const balToday = parseAmt(val("aBal"));
  // startingBalance is whatever makes today's balance match what was typed in.
  const d = data(), probe = { ...d, accounts: [{ id, startingBalance: 0 }] };
  const netSoFar = F.balanceAsOf(probe, new Set([id]), today()) || 0;
  const startingBalance = isNaN(balToday) ? (old ? Number(old.startingBalance) || 0 : 0) : F.round2(balToday - netSoFar);
  await S.store.put("accounts", id, { name, type, emoji: S.form.emoji, color: S.form.color, startingBalance, includeInSafe: $("aSafe").checked && type !== "savings" && type !== "credit",
    archived: $("aArch") ? $("aArch").checked : false, order: old ? old.order || 0 : d.accounts.length });
  closeSheet(); toast("Account saved");
}

export async function deleteAccount() {
  const id = S.form.id, d = data();
  const used = d.transactions.some((t) => t.accountId === id || t.toAccountId === id) || d.rules.some((r) => r.accountId === id || r.toAccountId === id);
  if (used) { toast("This account has history. Hide it instead (toggle above)."); return; }
  if (!confirm("Delete this account?")) return;
  await S.store.remove("accounts", id); closeSheet(); toast("Deleted");
}

/* ------------------------------ categories ------------------------------ */

export function openCategoryForm(id) {
  const c = id ? data().categories.find((x) => x.id === id) : null;
  S.form = { kind: "category", id, emoji: c ? c.emoji : "📦", color: c ? c.color : PALETTE[0], ckind: c ? c.kind : "expense" };
  const body = `<div class="fg"><label for="cName">Name</label><input id="cName" autocomplete="off" value="${esc(c ? c.name : "")}" placeholder="e.g. Coffee"></div>
    <div class="fg"><span class="lab">For</span>${seg("ckind", S.form.ckind, [["expense", "Spending"], ["income", "Income"]])}</div>
    <div class="fg"><span class="lab">Icon</span>${emojiPicker("emoji", S.form.emoji)}</div>
    <div class="fg"><span class="lab">Color</span><div class="colors" data-grid="color">${PALETTE.map((x) => `<button type="button" class="${S.form.color === x ? "on" : ""}" style="background:${x}" data-act="pickColor" data-v="${x}" aria-label="Color ${x}"></button>`).join("")}</div></div>
    <div class="fg"><label for="cBud">Monthly budget <span class="muted" style="font-weight:500">(optional)</span></label><div class="amtwrap sm"><span>$</span><input id="cBud" inputmode="decimal" value="${c && c.budget ? c.budget : ""}"></div></div>`;
  const foot = `${c ? `<button class="del" data-act="delCategory" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveCategory">Save</button>`;
  openSheet(c ? "Edit category" : "New category", body, foot);
}

export async function saveCategory() {
  const name = val("cName").trim(); if (!name) return toast("Give it a name.");
  const old = S.form.id ? data().categories.find((x) => x.id === S.form.id) : null;
  await S.store.put("categories", S.form.id || newId(), { name, emoji: S.form.emoji, color: S.form.color, kind: S.form.ckind, budget: parseAmt(val("cBud")) || 0, order: old ? old.order || 0 : 999 });
  closeSheet(); toast("Saved");
}

export async function deleteCategory() {
  const id = S.form.id, d = data(), c = d.categories.find((x) => x.id === id) || { id, name: id, kind: "expense" };
  const txs = d.transactions.filter((t) => t.categoryId === id), rules = d.rules.filter((r) => r.categoryId === id);
  if (!txs.length && !rules.length) {
    if (!confirm("Delete this category?")) return;
    await S.store.remove("categories", id); closeSheet(); toast("Deleted"); return;
  }
  // items still use it: ask where they should go instead of silently dumping them in "Misc"
  S.form = { kind: "catDelete", id };
  const others = sortedCats(c.kind).filter((x) => x.id !== id);
  const accs = c.kind === "expense" ? activeAccounts() : [];
  const guess = accs.find((a) => /cash ?app/i.test(c.name) ? /cash ?app/i.test(a.name) : /paypal/i.test(c.name) ? /paypal/i.test(a.name) && a.type !== "savings" : false);
  const def = guess ? "acc:" + guess.id : (others.find((x) => x.id === "misc") || others[0] || {}).id;
  const n = txs.length + rules.length;
  const body = `<p class="sub" style="margin:0 0 14px;font-size:15px"><b>${n}</b> ${n === 1 ? "item uses" : "items use"} “${esc(c.name)}”. Where should ${n === 1 ? "it" : "they"} go?</p>
    <div class="fg"><label for="cdTo">Move to</label><select id="cdTo" data-inp="cdTo">
      <optgroup label="Categories">${others.map((x) => `<option value="${x.id}" ${def === x.id ? "selected" : ""}>${esc(x.emoji || "")} ${esc(x.name)}</option>`).join("")}</optgroup>
      ${accs.length ? `<optgroup label="Turn into transfers to">${accs.map((a) => `<option value="acc:${a.id}" ${def === "acc:" + a.id ? "selected" : ""}>→ ${esc(a.name)}</option>`).join("")}</optgroup>` : ""}
    </select></div>
    <p class="hint" id="cdHint"></p>`;
  openSheet("Delete “" + esc(c.name) + "”", body, `<button data-act="closeSheet">Cancel</button><button class="primary danger-bg" data-act="catDelGo" id="saveBtn">Delete & move</button>`, () => catDelHint());
}

export function catDelHint() {
  const el = $("cdHint"), v = val("cdTo"); if (!el) return;
  if (!v.startsWith("acc:")) { el.textContent = "Past entries keep their dates and amounts, just under the new category."; return; }
  const a = acc(v.slice(4)), counts = spendSet().has(a.id);
  el.innerHTML = `They'll stop counting as spending and become money moved into <b>${esc(a.name)}</b>.` +
    (counts ? ` Since ${esc(a.name)} counts as spending money, log what you spend from it too, or turn off “counts as spending money” for that account in Settings, so Safe to spend stays accurate.` : "");
}

export async function catDelGo() {
  const id = S.form.id, to = val("cdTo"), d = data(); if (!to) return toast("Pick where to move them.");
  const btn = $("saveBtn"); btn.disabled = true; btn.textContent = "Moving…";
  let kept = 0;
  const tx = [], docs = [];
  for (const t of d.transactions.filter((x) => x.categoryId === id)) {
    if (to.startsWith("acc:")) {
      const dest = to.slice(4);
      if (dest === t.accountId) { tx.push({ ...t, categoryId: "misc" }); kept++; }
      else tx.push({ ...t, type: "transfer", toAccountId: dest, categoryId: null });
    } else tx.push({ ...t, categoryId: to });
  }
  for (const r of d.rules.filter((x) => x.categoryId === id)) {
    if (to.startsWith("acc:") && to.slice(4) !== r.accountId) docs.push({ col: "rules", id: r.id, data: { ...stripId(r), type: "transfer", toAccountId: to.slice(4), categoryId: null, kind: "transfer" } });
    else docs.push({ col: "rules", id: r.id, data: { ...stripId(r), categoryId: to.startsWith("acc:") ? "misc" : to } });
  }
  try {
    await S.store.putMany({ tx, docs });
    await S.store.remove("categories", id);
    closeSheet();
    toast(to.startsWith("acc:") ? `Turned ${tx.length - kept} into transfers to ${acc(to.slice(4)).name}` + (kept ? ` (${kept} moved to Misc)` : "") : `Moved to ${cat(to).name}`);
  } catch (e) { btn.disabled = false; btn.textContent = "Delete & move"; toast("Couldn't delete: " + (e.code || e.message)); }
}

/* ------------------------------ holidays ------------------------------ */

export function openHolidays() {
  S.form = { kind: "holidays" };
  const body = `<p class="sub" style="margin:0 0 6px;font-size:14px;line-height:1.45">Paydays and bills set to move off weekends also skip these days. They repeat every year on their own.</p>
    <div class="sechead" style="margin-top:4px"><h2>Every year</h2><span style="display:inline-flex;gap:18px"><button class="link" data-act="holPreset" data-v="federal">Federal</button><button class="link" data-act="holPreset" data-v="none">None</button></span></div>
    <div class="card" id="hRules" style="padding-top:2px;padding-bottom:2px">${holRuleRows()}</div>
    <div class="sechead"><h2>Extra dates</h2><span class="meta">one-time days off</span></div>
    <div class="row2" style="align-items:end"><div class="fg"><label for="hNew">Add a date</label><input type="date" id="hNew"></div><div class="fg"><button class="bigbtn small" data-act="holAdd" style="width:100%">Add</button></div></div>
    <div class="card flush" id="hList">${holList()}</div>`;
  openSheet("Holidays", body, `<button class="primary" data-act="closeSheet">Done</button>`);
}

// one switch per yearly holiday, with the date it lands on next
export function holRuleRows() {
  const on = new Set(holidayRules()), t = today(), y = +t.slice(0, 4);
  return F.HOLIDAY_DEFS.map((h) => {
    const next = [y, y + 1].map((yy) => F.holidayDate(h.key, yy)).find((ds) => ds && ds >= t);
    return `<div class="toggle hol"><div class="tx">${esc(h.name)}<small>${next ? "Next: " + fmtDate(next, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : ""}${h.federal ? "" : " · company day off"}</small></div>
      <label class="sw"><input type="checkbox" data-inp="holRule" data-v="${h.key}" aria-label="${esc(h.name)}" ${on.has(h.key) ? "checked" : ""}><span></span></label></div>`;
  }).join("");
}

export function holList() {
  const l = (data().settings.holidays || []).slice().sort();
  return l.length ? l.map((h) => `<div class="item"><span class="info"><span class="nm" style="display:block">${fmtDate(h, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</span></span><button class="iconbtn" data-act="holDel" data-v="${h}" aria-label="Remove">✕</button></div>`).join("") : `<div class="empty">No extra dates.</div>`;
}

export async function setHolidayRules(keys) { await S.store.setSettings({ holidayRules: F.HOLIDAY_DEFS.map((h) => h.key).filter((k) => keys.includes(k)) }); }

export async function setHolidays(list) { await S.store.setSettings({ holidays: [...new Set(list)].sort() }); }
