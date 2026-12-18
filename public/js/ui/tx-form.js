import * as F from "../finance.js";
import { $, FREQ_LABEL, S, acc, activeAccounts, cat, data, defaultAccount, esc, fmtDate, freqText, holidays, money, parseAmt, putRuleKeepingBalances, stripId, toast, today, val } from "./core.js";
import { render } from "./render.js";
import { accPick, catGrid, closeSheet, openSheet, seg } from "./sheet.js";
import { openAccountForm } from "./setup-forms.js";

/* ------------------------------ transaction form ------------------------------ */

export function openTxForm(id, presetDate) {
  const d = data();
  const t = id ? d.transactions.find((x) => x.id === id) : null;
  if (id && !t) return toast("That transaction no longer exists.");
  if (!activeAccounts().length) { toast("Add an account first."); return openAccountForm(); }
  S.form = t ? { kind: "tx", id: t.id, prevDate: t.date, type: t.type, accountId: t.accountId, toAccountId: t.toAccountId, categoryId: t.categoryId, repeat: "none" }
    : { kind: "tx", id: null, type: "expense", accountId: defaultAccount(), toAccountId: null, categoryId: null, repeat: "none" };
  const labels = [...new Set(d.transactions.map((x) => x.label).filter(Boolean))].slice(-200);
  const body = `${seg("type", S.form.type, [["expense", "Expense"], ["income", "Income"], ["transfer", "Transfer"]])}
    <div class="fg"><div class="amtwrap"><span>$</span><input id="fAmt" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${t ? t.amount : ""}" aria-label="Amount"></div></div>
    <div class="fg"><label for="fLabel">Description</label><input id="fLabel" list="labelList" autocomplete="off" autocapitalize="sentences" placeholder="e.g. Gas, Paycheck, Netflix" value="${esc(t ? t.label : "")}" data-inp="labelSuggest">
      <datalist id="labelList">${labels.map((l) => `<option value="${esc(l)}">`).join("")}</datalist></div>
    <div id="fCatWrap">${txCatBlock()}</div>
    <div class="fg"><span class="lab" id="fAccLab">${S.form.type === "income" ? "Into account" : S.form.type === "transfer" ? "From" : "Paid from"}</span>${accPick("accountId", S.form.accountId)}</div>
    <div id="fToWrap">${S.form.type === "transfer" ? `<div class="fg"><span class="lab">To</span>${accPick("toAccountId", S.form.toAccountId, S.form.accountId)}</div>` : ""}</div>
    <div class="row2"><div class="fg"><label for="fDate">Date</label><input type="date" id="fDate" value="${t ? t.date : presetDate || today()}"></div>
    ${t ? "" : `<div class="fg"><label for="fRepeat">Repeat</label><select id="fRepeat"><option value="none">Never</option><option value="weekly">Weekly</option><option value="biweekly">Every 2 weeks</option><option value="semimonthly">Twice a month</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div>`}</div>
    <div class="fg"><label for="fNote">Note <span class="muted" style="font-weight:500">(optional)</span></label><input id="fNote" autocomplete="off" value="${esc(t ? t.note : "")}"></div>`;
  const foot = `${t ? `<button class="del" data-act="delTx" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveTx" id="saveBtn">Save</button>`;
  openSheet(t ? "Edit transaction" : "Add transaction", body, foot);
}

export function txCatBlock() {
  if (!S.form || S.form.type === "transfer") return "";
  return `<div class="fg"><span class="lab">Category</span>${catGrid(S.form.type === "income" ? "income" : "expense", S.form.categoryId)}</div>`;
}

export function refreshTxForm() {
  $("fCatWrap").innerHTML = txCatBlock();
  $("fAccLab").textContent = S.form.type === "income" ? "Into account" : S.form.type === "transfer" ? "From" : "Paid from";
  $("fToWrap").innerHTML = S.form.type === "transfer" ? `<div class="fg"><span class="lab">To</span>${accPick("toAccountId", S.form.toAccountId, S.form.accountId)}</div>` : "";
}

export async function saveTx() {
  const f = S.form, amount = parseAmt(val("fAmt")), date = val("fDate");
  let label = val("fLabel").trim();
  if (!(amount > 0)) return toast("Enter an amount greater than $0.");
  if (!date) return toast("Pick a date.");
  if (!f.accountId) return toast("Pick an account.");
  if (f.type === "transfer") {
    if (!f.toAccountId) return toast("Pick where the money is going.");
    if (f.toAccountId === f.accountId) return toast("Pick two different accounts.");
  } else if (!f.categoryId) f.categoryId = f.type === "income" ? "income" : "misc";
  if (!label) label = f.type === "transfer" ? "Transfer to " + acc(f.toAccountId).name : cat(f.categoryId).name;
  const repeat = $("fRepeat") ? $("fRepeat").value : "none";
  const btn = $("saveBtn"), isChk = btn.classList.contains("chk"); btn.disabled = true; if (!isChk) btn.textContent = "Saving…";
  try {
    if (repeat !== "none") {
      const r = { label, amount, type: f.type, accountId: f.accountId, toAccountId: f.type === "transfer" ? f.toAccountId : null, categoryId: f.type === "transfer" ? null : f.categoryId,
        freq: repeat, startDate: date, weekday: F.weekday(date), monthDay: +date.slice(8), monthDays: [15, 31], shift: "none", kind: f.type === "income" ? "other" : f.type === "transfer" ? "transfer" : "bill", skips: [], overrides: {} };
      await putRuleKeepingBalances(null, r);
      toast("Saved. It repeats " + FREQ_LABEL[repeat].toLowerCase() + ".");
    } else {
      const t = { id: f.id || undefined, date, label, amount, type: f.type, accountId: f.accountId, toAccountId: f.toAccountId, categoryId: f.categoryId, note: val("fNote").trim(),
        createdAt: f.id ? (data().transactions.find((x) => x.id === f.id) || {}).createdAt : Date.now() };
      await S.store.putTx(t, f.prevDate);
      toast(f.id ? "Updated" : "Added " + money(amount));
    }
    closeSheet();
    if (S.tab === "calendar") { S.sel = date; S.vy = +date.slice(0, 4); S.vm = +date.slice(5, 7); render(); }
  } catch (e) { btn.disabled = false; if (!isChk) btn.textContent = "Save"; toast("Couldn't save: " + (e.code || e.message)); }
}

export async function deleteTxNow(id) {
  const t = data().transactions.find((x) => x.id === id); if (!t) return;
  try {
    await S.store.removeTx(id, t.date);
    toast("Deleted " + (t.label || ""), "Undo", async () => { await S.store.putTx({ ...t }); toast("Restored"); });
  } catch (e) { toast("Couldn't delete: " + (e.code || e.message)); }
}

export async function duplicateTx(id) {
  const t = data().transactions.find((x) => x.id === id); if (!t) return;
  const nid = await S.store.putTx({ ...stripId(t), createdAt: Date.now() });
  toast("Duplicated " + (t.label || ""), "Undo", async () => { await S.store.removeTx(nid, t.date); });
}

export async function skipOccNow(occId) {
  const [ruleId, nominal] = String(occId).split("@"), r = data().rules.find((x) => x.id === ruleId); if (!r) return;
  const skips = [...new Set([...(r.skips || []), nominal])];
  await S.store.put("rules", r.id, stripId({ ...r, skips }));
  toast("Skipped " + (r.label || ""), "Undo", async () => { const rr = data().rules.find((x) => x.id === ruleId); await S.store.put("rules", ruleId, stripId({ ...rr, skips: (rr.skips || []).filter((x) => x !== nominal) })); });
}

export async function deleteTx() {
  const id = S.form.id, t = data().transactions.find((x) => x.id === id);
  if (!t || !confirm(`Delete "${t.label}" (${money(t.amount)})?`)) return;
  try {
    await S.store.removeTx(id, t.date);
    closeSheet();
    toast("Deleted", "Undo", async () => { await S.store.putTx({ ...t }); toast("Restored"); });
  } catch (e) { toast("Couldn't delete: " + (e.code || e.message)); }
}

/* ------------------------------ occurrence of a recurring item ------------------------------ */

export function openOccurrence(occId) {
  const [ruleId, nominal] = occId.split("@");
  const r = data().rules.find((x) => x.id === ruleId);
  if (!r) return;
  const ov = (r.overrides || {})[nominal] || {};
  const occ = F.expandRule(r, F.addDays(nominal, -15), F.addDays(nominal, 15), holidays()).find((o) => o.nominal === nominal);
  S.form = { kind: "occ", ruleId, nominal };
  const pays = occ && occ.payFrom ? `<br>Pays ${fmtDate(occ.payFrom, { month: "short", day: "numeric" })} – ${fmtDate(occ.payTo, { month: "short", day: "numeric" })} · ${occ.payHours} hours · ${money(occ.payGross)} before taxes` : "";
  const body = `<div class="banner info" style="margin-bottom:14px">${esc(r.label)} · ${esc(freqText(r))}${pays}</div>
    <div class="fg"><label for="oAmt">Amount this time</label><div class="amtwrap"><span>$</span><input id="oAmt" inputmode="decimal" value="${(Number(occ ? occ.amount : r.amount) || 0).toFixed(2)}"></div></div>
    <div class="fg"><label for="oDate">Date this time</label><input type="date" id="oDate" value="${occ ? occ.date : nominal}"></div>
    <div class="btnrow" style="margin:0 0 4px"><button class="bigbtn small ghost" data-act="occSkip">Skip this one</button><button class="bigbtn small ghost" data-act="editRule" data-id="${r.id}">Edit every time</button></div>
    <p class="hint" style="font-size:12.5px;color:var(--text-3)">Changing this one doesn't affect other dates.</p>`;
  openSheet(fmtDate(occ ? occ.date : nominal, { weekday: "long", month: "short", day: "numeric" }), body, `<button data-act="closeSheet">Cancel</button><button class="primary" data-act="occSave">Save</button>`);
}

export async function occSave() {
  const { ruleId, nominal } = S.form, r = data().rules.find((x) => x.id === ruleId);
  const amount = parseAmt(val("oAmt")), date = val("oDate");
  if (!(amount > 0) || !date) return toast("Enter an amount and date.");
  const overrides = { ...(r.overrides || {}) };
  overrides[nominal] = { amount, date };
  await S.store.put("rules", r.id, stripId({ ...r, overrides }));
  closeSheet(); toast("Changed for " + fmtDate(date));
}

export async function occSkip() {
  const { ruleId, nominal } = S.form, r = data().rules.find((x) => x.id === ruleId);
  const skips = [...new Set([...(r.skips || []), nominal])];
  await S.store.put("rules", r.id, stripId({ ...r, skips }));
  closeSheet();
  toast("Skipped", "Undo", async () => { const rr = data().rules.find((x) => x.id === ruleId); await S.store.put("rules", ruleId, stripId({ ...rr, skips: (rr.skips || []).filter((s) => s !== nominal) })); });
}
