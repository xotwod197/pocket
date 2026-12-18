import * as F from "../finance.js";
import { $, FREQ_LABEL, S, activeAccounts, data, esc, money, parseAmt, sortedCats, stripId, toast, today, val } from "./core.js";
import { closeSheet, openSheet } from "./sheet.js";
import { emojiPicker } from "./emoji.js";

/* ------------------------------ budgets ------------------------------ */

export function openBudgets() {
  const cats = sortedCats("expense");
  S.form = { kind: "budgets" };
  const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7);
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
  const last = F.monthSummary(data(), pm[0], pm[1], null).byCat;
  const body = `<p class="sub" style="margin:0 0 12px;font-size:14px">Leave blank for no limit. Gray numbers are what you spent last month.</p>` +
    cats.map((c) => `<div class="toggle"><span class="ico" style="background:${c.color}40">${esc(c.emoji || "📦")}</span><div class="tx">${esc(c.name)}<small class="num">${last[c.id] ? money(last[c.id], { cents: false }) + " last month" : "&nbsp;"}</small></div>
      <div class="amtwrap sm" style="width:120px"><span>$</span><input inputmode="decimal" data-bud="${c.id}" value="${c.budget || ""}" placeholder="—" aria-label="${esc(c.name)} budget" style="min-height:44px"></div></div>`).join("");
  openSheet("Monthly budgets", `<div class="fg">${body}</div>`, `<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveBudgets">Save</button>`);
}

export async function saveBudgets() {
  const docs = [];
  document.querySelectorAll("[data-bud]").forEach((el) => {
    const c = data().categories.find((x) => x.id === el.dataset.bud); if (!c) return;
    const v = parseAmt(el.value), nb = v > 0 ? v : 0;
    if ((Number(c.budget) || 0) !== nb) docs.push({ col: "categories", id: c.id, data: { ...stripId(c), budget: nb } });
  });
  if (docs.length) await S.store.putMany({ docs });
  closeSheet(); toast(docs.length ? "Budgets saved" : "No changes");
}

/* ------------------------------ goals ------------------------------ */

export function openGoalForm(id) {
  const g = id ? data().goals.find((x) => x.id === id) : null;
  S.form = { kind: "goal", id, emoji: g ? g.emoji : "🎯", color: g ? g.color : "#5DCAA5", accountId: g ? g.accountId || "" : "" };
  const savAccs = activeAccounts();
  const body = `<div class="fg"><label for="gName">What are you saving for?</label><input id="gName" autocomplete="off" placeholder="e.g. Emergency fund, New car" value="${esc(g ? g.name : "")}"></div>
    <div class="fg"><span class="lab">Icon</span>${emojiPicker("emoji", S.form.emoji, ["🎯","🐷","🏠","🚗","✈️","🎓","💍","🛡️","💻","🎮","👶","🏖️","📈","🏦","🎁","💰"])}</div>
    <div class="row2"><div class="fg"><label for="gTarget">Goal amount</label><div class="amtwrap sm"><span>$</span><input id="gTarget" inputmode="decimal" value="${g ? g.target : ""}" placeholder="50,000"></div></div>
      <div class="fg"><label for="gMonthly">Saving per month</label><div class="amtwrap sm"><span>$</span><input id="gMonthly" inputmode="decimal" value="${g ? g.monthly || "" : ""}" placeholder="0"></div></div></div>
    <div class="fg"><label for="gAcct">Where is it saved?</label><select id="gAcct" data-inp="goalAcct"><option value="">I'll update it myself</option>${savAccs.map((a) => `<option value="${a.id}" ${S.form.accountId === a.id ? "selected" : ""}>Use my ${esc(a.name)} balance</option>`).join("")}</select></div>
    <div class="fg" id="gSavedWrap" ${S.form.accountId ? "hidden" : ""}><label for="gSaved">Saved so far</label><div class="amtwrap sm"><span>$</span><input id="gSaved" inputmode="decimal" value="${g ? g.saved || "" : ""}" placeholder="0"></div></div>
    <div class="row2"><div class="fg"><label for="gApy">Interest (APY %)</label><input id="gApy" inputmode="decimal" value="${g ? g.apy || "" : ""}" placeholder="e.g. 3.4"></div>
      <div class="fg"><label for="gDate">Target date</label><input type="date" id="gDate" value="${g ? g.targetDate || "" : ""}"></div></div>`;
  const foot = `${g ? `<button class="del" data-act="delGoal" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveGoal">Save</button>`;
  openSheet(g ? "Edit goal" : "New goal", body, foot);
}

export async function saveGoal() {
  const name = val("gName").trim(), target = parseAmt(val("gTarget"));
  if (!name) return toast("Give your goal a name.");
  if (!(target > 0)) return toast("Enter a goal amount.");
  const g = { name, target, emoji: S.form.emoji, color: S.form.color, monthly: parseAmt(val("gMonthly")) || 0, saved: parseAmt(val("gSaved")) || 0,
    accountId: val("gAcct") || null, apy: parseFloat(val("gApy")) || 0, targetDate: val("gDate") || null };
  await S.store.put("goals", S.form.id, g); closeSheet(); toast("Goal saved");
}

export function openGoalAdd(id) {
  const g = data().goals.find((x) => x.id === id);
  S.form = { kind: "goalAdd", id };
  openSheet("Add to " + esc(g.name), `<div class="fg"><div class="amtwrap"><span>$</span><input id="gaAmt" inputmode="decimal" placeholder="0.00" aria-label="Amount"></div><p class="hint">Use a minus sign to take money out.</p></div>`,
    `<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveGoalAdd">Add</button>`);
}

export async function saveGoalAdd() {
  const g = data().goals.find((x) => x.id === S.form.id), v = parseAmt(val("gaAmt"));
  if (!v) return toast("Enter an amount.");
  await S.store.put("goals", g.id, { ...stripId(g), saved: F.round2((Number(g.saved) || 0) + v) });
  closeSheet(); toast((v > 0 ? "Added " : "Took out ") + money(Math.abs(v)));
}

/* ------------------------------ debts ------------------------------ */

export function openDebtForm(id) {
  const x = id ? data().debts.find((d) => d.id === id) : null;
  S.form = { kind: "debt", id, emoji: x ? x.emoji : "💳" };
  const fopt = (sel) => ["weekly", "biweekly", "monthly"].map((f) => `<option value="${f}" ${sel === f ? "selected" : ""}>${FREQ_LABEL[f]}</option>`).join("");
  const body = `<div class="fg"><label for="dName">Name</label><input id="dName" autocomplete="off" placeholder="e.g. Car loan, Capital One" value="${esc(x ? x.name : "")}"></div>
    <div class="fg"><span class="lab">Icon</span>${emojiPicker("emoji", S.form.emoji, ["💳","🚗","🏠","🎓","🏥","📱","🧾","💸"])}</div>
    <div class="row2"><div class="fg"><label for="dBal">Balance owed</label><div class="amtwrap sm"><span>$</span><input id="dBal" inputmode="decimal" value="${x ? x.balance : ""}"></div></div>
      <div class="fg"><label for="dApr">Interest (APR %)</label><input id="dApr" inputmode="decimal" value="${x ? x.apr : ""}" placeholder="e.g. 7.9"></div></div>
    <div class="row2"><div class="fg"><label for="dPay">You pay</label><div class="amtwrap sm"><span>$</span><input id="dPay" inputmode="decimal" value="${x ? x.payment : ""}"></div></div>
      <div class="fg"><label for="dFreq">How often</label><select id="dFreq">${fopt(x ? x.freq : "monthly")}</select></div></div>
    <div class="row2"><div class="fg"><label for="dMin">Minimum payment</label><div class="amtwrap sm"><span>$</span><input id="dMin" inputmode="decimal" value="${x ? x.minPayment || "" : ""}" placeholder="optional"></div></div>
      <div class="fg"><label for="dMinFreq">Minimum is due</label><select id="dMinFreq">${fopt(x ? x.minFreq || "monthly" : "monthly")}</select></div></div>
    <p class="hint" style="font-size:12.5px;color:var(--text-3);margin-top:-4px">With a minimum payment entered, you'll see how much paying more saves you.</p>`;
  const foot = `${x ? `<button class="del" data-act="delDebt" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveDebt">Save</button>`;
  openSheet(x ? "Edit debt" : "Add a debt", body, foot);
}

export async function saveDebt() {
  const name = val("dName").trim(), balance = parseAmt(val("dBal")), payment = parseAmt(val("dPay"));
  if (!name) return toast("Give it a name.");
  if (!(balance >= 0)) return toast("Enter the balance owed.");
  if (!(payment > 0)) return toast("Enter your payment.");
  await S.store.put("debts", S.form.id, { name, emoji: S.form.emoji, balance, apr: parseFloat(val("dApr")) || 0, payment, freq: val("dFreq"),
    minPayment: parseAmt(val("dMin")) || 0, minFreq: val("dMinFreq"), asOf: today() });
  closeSheet(); toast("Saved");
}
