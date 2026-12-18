import * as F from "../finance.js";
import { $, DOW, FREQ_LABEL, S, acc, cat, data, defaultAccount, esc, fmtDate, holidays, money, parseAmt, putRuleKeepingBalances, stripId, toast, today, val } from "./core.js";
import { accPick, closeSheet, openSheet, seg } from "./sheet.js";
import { txCatBlock } from "./tx-form.js";

/* ------------------------------ recurring rule form ------------------------------ */

export function openRuleForm(id) {
  const r = id ? data().rules.find((x) => x.id === id) : null;
  if (r && r.kind === "paycheck") return openJobForm(id);
  S.form = r ? { kind: "rule", id, type: r.type, accountId: r.accountId, toAccountId: r.toAccountId, categoryId: r.categoryId, freq: r.freq, shift: r.shift || "none", rkind: r.kind || "bill" }
    : { kind: "rule", id: null, type: "expense", accountId: defaultAccount(), toAccountId: null, categoryId: null, freq: "monthly", shift: "none", rkind: "bill" };
  const t = today(), md = r && r.monthDays ? r.monthDays : [15, 31];
  const body = `${seg("type", S.form.type, [["expense", "Bill"], ["income", "Income"], ["transfer", "Transfer"]])}
    <div class="fg"><div class="amtwrap"><span>$</span><input id="fAmt" inputmode="decimal" placeholder="0.00" value="${r ? r.amount : ""}" aria-label="Amount"></div></div>
    <div class="fg"><label for="fLabel">Name</label><input id="fLabel" autocomplete="off" autocapitalize="sentences" placeholder="e.g. Car payment, Netflix, Rent" value="${esc(r ? r.label : "")}"></div>
    <div id="fKindWrap">${S.form.type === "expense" ? `<div class="fg"><span class="lab">Type</span>${seg("rkind", S.form.rkind, [["bill", "Bill"], ["subscription", "Subscription"]])}</div>` : ""}</div>
    <div id="fCatWrap">${txCatBlock()}</div>
    <div class="fg"><span class="lab" id="fAccLab">${S.form.type === "income" ? "Into account" : S.form.type === "transfer" ? "From" : "Paid from"}</span>${accPick("accountId", S.form.accountId)}</div>
    <div id="fToWrap">${S.form.type === "transfer" ? `<div class="fg"><span class="lab">To</span>${accPick("toAccountId", S.form.toAccountId, S.form.accountId)}</div>` : ""}</div>
    <div class="fg"><label for="fFreq">How often</label><select id="fFreq" data-inp="freq">${["weekly", "biweekly", "semimonthly", "monthly", "yearly"].map((f) => `<option value="${f}" ${S.form.freq === f ? "selected" : ""}>${FREQ_LABEL[f]}</option>`).join("")}</select></div>
    <div id="freqExtra">${freqExtra(r)}</div>
    <div class="row2"><div class="fg"><label for="fStart">${S.form.freq === "biweekly" ? "Next (or first) date" : "Starts"}</label><input type="date" id="fStart" value="${r ? r.startDate : t}"></div>
      <div class="fg"><label for="fEnd">Ends <span class="muted" style="font-weight:500">(optional)</span></label><input type="date" id="fEnd" value="${r && r.endDate ? r.endDate : ""}"></div></div>
    <div class="fg"><label for="fShift">If it lands on a weekend or holiday</label><select id="fShift"><option value="none" ${S.form.shift === "none" ? "selected" : ""}>Keep the same date</option><option value="before" ${S.form.shift === "before" ? "selected" : ""}>Move to the business day before</option><option value="after" ${S.form.shift === "after" ? "selected" : ""}>Move to the business day after</option></select></div>
    ${r ? `<div class="toggle"><div class="tx">Paused<small>Hide it from the calendar for now</small></div><label class="sw"><input type="checkbox" id="fPaused" ${r.paused ? "checked" : ""}><span></span></label></div>` : ""}`;
  void md;
  const foot = `${r ? `<button class="del" data-act="delRule" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveRule" id="saveBtn">Save</button>`;
  openSheet(r ? "Edit repeating item" : "New repeating item", body, foot);
}

export function freqExtra(r) {
  const f = S.form.freq;
  if (f === "weekly") { const w = r ? Number(r.weekday ?? F.weekday(r.startDate)) : F.weekday(today()); return `<div class="fg"><label for="fWeekday">Day of the week</label><select id="fWeekday">${DOW.map((n, i) => `<option value="${i}" ${i === w ? "selected" : ""}>${n}</option>`).join("")}</select></div>`; }
  if (f === "semimonthly") { const md = r && r.monthDays ? r.monthDays : [15, 31]; return `<div class="row2"><div class="fg"><label for="fMd1">First day</label><input id="fMd1" inputmode="numeric" value="${md[0]}"></div><div class="fg"><label for="fMd2">Second day</label><input id="fMd2" inputmode="numeric" value="${md[1]}"></div></div><p class="hint" style="margin:-8px 2px 12px;font-size:12.5px;color:var(--text-3)">Use 31 for "last day of the month".</p>`; }
  if (f === "monthly") return `<div class="fg"><label for="fMd">Day of the month</label><input id="fMd" inputmode="numeric" value="${r ? r.monthDay || +r.startDate.slice(8) : +today().slice(8)}"><p class="hint">31 means the last day of every month.</p></div>`;
  return "";
}

export function readRuleSchedule(base) {
  const freq = val("fFreq"), startDate = val("fStart"), endDate = val("fEnd") || null;
  const o = { freq, startDate, endDate, shift: val("fShift") || "none" };
  if (freq === "weekly") o.weekday = Number(val("fWeekday"));
  if (freq === "semimonthly") o.monthDays = [Number(val("fMd1")) || 15, Number(val("fMd2")) || 31];
  if (freq === "monthly") o.monthDay = Number(val("fMd")) || +startDate.slice(8);
  if (!startDate) throw new Error("Pick a start date.");
  if (endDate && endDate < startDate) throw new Error("The end date has to be after the start date.");
  if (o.monthDays && o.monthDays.some((x) => x < 1 || x > 31)) throw new Error("Days must be 1 to 31.");
  if (o.monthDay !== undefined && (o.monthDay < 1 || o.monthDay > 31)) throw new Error("Day must be 1 to 31.");
  return { ...base, ...o };
}

export async function saveRule() {
  const f = S.form, amount = parseAmt(val("fAmt"));
  let label = val("fLabel").trim();
  if (!(amount > 0)) return toast("Enter an amount greater than $0.");
  if (!f.accountId) return toast("Pick an account.");
  if (f.type === "transfer" && (!f.toAccountId || f.toAccountId === f.accountId)) return toast("Pick two different accounts.");
  if (f.type !== "transfer" && !f.categoryId) f.categoryId = f.type === "income" ? "income" : "bills";
  if (!label) label = f.type === "transfer" ? "Transfer to " + acc(f.toAccountId).name : cat(f.categoryId).name;
  const old = f.id ? data().rules.find((x) => x.id === f.id) : {};
  let r;
  try {
    r = readRuleSchedule({ ...stripId(old || {}), label, amount, type: f.type, accountId: f.accountId, toAccountId: f.type === "transfer" ? f.toAccountId : null,
      categoryId: f.type === "transfer" ? null : f.categoryId, kind: f.type === "expense" ? f.rkind : f.type === "transfer" ? "transfer" : (old && old.kind) || "other",
      skips: (old && old.skips) || [], overrides: (old && old.overrides) || {}, paused: $("fPaused") ? $("fPaused").checked : false });
  } catch (e) { return toast(e.message); }
  // If the schedule changed, old one-off tweaks may no longer line up; keep them only if dates still exist.
  const btn = $("saveBtn"); btn.disabled = true;
  try { await putRuleKeepingBalances(f.id, r); closeSheet(); toast(f.id ? "Updated" : "Added to your calendar"); }
  catch (e) { btn.disabled = false; toast("Couldn't save: " + (e.code || e.message)); }
}

export async function deleteRule() {
  const r = data().rules.find((x) => x.id === S.form.id);
  if (!r || !confirm(`Delete "${r.label}" and every repeat of it? Past transactions you entered stay.`)) return;
  await putRuleKeepingBalances(r.id, null); closeSheet();
  toast("Deleted", "Undo", () => putRuleKeepingBalances(r.id, stripId(r)));
}

/* ------------------------------ paycheck planner ------------------------------ */

export function openJobForm(id) {
  const r = id ? data().rules.find((x) => x.id === id) : null;
  const m = (r && r.meta) || { payType: "hourly", hourly: "", hours: 40, tax: 20 };
  S.form = { kind: "job", id, accountId: r ? r.accountId : defaultAccount(), payType: m.payType || "hourly", freq: r ? r.freq : "biweekly" };
  const body = `<div class="fg"><label for="jName">Job name</label><input id="jName" autocomplete="off" placeholder="e.g. West Coast Magnetics" value="${esc(r ? r.label : "")}"></div>
    ${seg("payType", S.form.payType, [["hourly", "Hourly"], ["salary", "Salary"], ["fixed", "Same each check"]])}
    <div id="jPayFields">${jobPayFields(m, r)}</div>
    <div class="fg"><label for="fFreq">Paid</label><select id="fFreq" data-inp="jobFreq">${["weekly", "biweekly", "semimonthly", "monthly"].map((f) => `<option value="${f}" ${S.form.freq === f ? "selected" : ""}>${FREQ_LABEL[f]}</option>`).join("")}</select></div>
    <div id="freqExtra">${jobFreqExtra(r)}</div>
    <div id="jWinWrap">${jobWindowFields(m)}</div>
    <div class="fg"><label for="fStart" id="jStartLab">${S.form.freq === "biweekly" || S.form.freq === "weekly" ? "Next payday" : "Starting"}</label><input type="date" id="fStart" value="${r ? r.startDate : today()}"></div>
    <div class="fg"><label for="fShift">Payday on a weekend or holiday</label><select id="fShift"><option value="before" ${!r || r.shift === "before" ? "selected" : ""}>Paid the business day before</option><option value="after" ${r && r.shift === "after" ? "selected" : ""}>Paid the business day after</option><option value="none" ${r && r.shift === "none" ? "selected" : ""}>Same day anyway</option></select></div>
    <div class="fg"><span class="lab">Deposited into</span>${accPick("accountId", S.form.accountId)}</div>
    <div class="card" id="jEst" style="background:var(--surface-2);border:none"></div>`;
  const foot = `${r ? `<button class="del" data-act="delRule" aria-label="Delete">🗑</button>` : ""}<button data-act="closeSheet">Cancel</button><button class="primary" data-act="saveJob" id="saveBtn">Save</button>`;
  S.form.id = id || null;
  openSheet(r ? "Edit job" : "Add a job", body, foot, () => jobEstimate());
}

export function jobPayFields(m, r) {
  const pt = S.form.payType;
  if (pt === "fixed") return `<div class="fg"><label for="jFixed">Take-home per check</label><div class="amtwrap sm"><span>$</span><input id="jFixed" inputmode="decimal" value="${r ? r.amount : ""}" data-inp="jobEst"></div></div>`;
  return `${pt === "hourly" ? `<div class="row2"><div class="fg"><label for="jRate">Hourly rate</label><div class="amtwrap sm"><span>$</span><input id="jRate" inputmode="decimal" value="${m.hourly || ""}" data-inp="jobEst"></div></div>
      <div class="fg"><label for="jHours">Hours / week</label><input id="jHours" inputmode="decimal" value="${m.hours || 40}" data-inp="jobEst"></div></div>`
    : `<div class="fg"><label for="jSalary">Yearly salary</label><div class="amtwrap sm"><span>$</span><input id="jSalary" inputmode="decimal" value="${m.salary || ""}" data-inp="jobEst"></div></div>`}
    <div class="fg"><label for="jTax">Taxes & deductions (%)</label><input id="jTax" inputmode="decimal" value="${m.tax ?? 20}" data-inp="jobEst">
      <button type="button" class="stubbtn" data-act="stubToggle" aria-expanded="${m.stubGross ? "true" : "false"}">${m.stubGross ? "Hide pay stub" : "Work it out from a pay stub"}</button>
      <div class="stubbox" id="jStub" ${m.stubGross ? "" : "hidden"}>
        <div class="row2"><div class="fg"><label for="jStubG">Before taxes</label><div class="amtwrap sm"><span>$</span><input id="jStubG" inputmode="decimal" placeholder="2,200.00" value="${m.stubGross || ""}" data-inp="jobStub"></div></div>
          <div class="fg"><label for="jStubN">Take-home</label><div class="amtwrap sm"><span>$</span><input id="jStubN" inputmode="decimal" placeholder="1,750.00" value="${m.stubNet || ""}" data-inp="jobStub"></div></div></div>
        <p class="hint" style="margin:-4px 2px 8px">Use one regular check (no overtime or bonus). Pocket fills in the exact percentage, so the same hours always give the same take-home.</p></div></div>`;
}
// semi-monthly hourly jobs: which hours does each check pay for? (exact per-check amounts instead of an average)

export const PAY_WINDOWS = [["15,31", "1st–15th & 16th–end of month"], ["10,25", "26th–10th & 11th–25th"], ["", "Not sure (use an average)"]];

export function jobWindowFields(m) {
  if (S.form.freq !== "semimonthly" || S.form.payType !== "hourly") return "";
  const cur = m && Array.isArray(m.periodEnds) ? m.periodEnds.join(",") : m && m.periodEnds === null ? "" : "15,31";
  return `<div class="fg"><label for="jWin">Each check pays the hours you worked</label><select id="jWin" data-inp="jobEst">${PAY_WINDOWS.map(([v, l]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${l}</option>`).join("")}</select>
      <p class="hint">Your payroll calendar or pay stub shows the dates each check covers. If hours stop on the 10th and 25th, you're paid for them 5 days later. Pocket works out every check from the weekdays in it.</p></div>
    <div class="toggle" style="margin:-2px 0 14px"><div class="tx">Holidays are paid<small>A holiday in the pay period still counts as a full day</small></div><label class="sw"><input type="checkbox" id="jPaidHol" data-inp="jobEst" aria-label="Holidays are paid" ${!m || m.paidHolidays !== false ? "checked" : ""}><span></span></label></div>`;
}

export function jobFormRule() {   // the job as it's typed in the form, for previewing exact checks
  const win = val("jWin");
  return { id: "preview", kind: "paycheck", type: "income", freq: val("fFreq"), startDate: val("fStart") || today(), shift: val("fShift") || "none",
    monthDays: [Number(val("fMd1")) || 15, Number(val("fMd2")) || 31], amount: 0,
    meta: { payType: S.form.payType, hourly: parseAmt(val("jRate")) || 0, hours: parseFloat(val("jHours")) || 40, tax: parseFloat(val("jTax")) || 0,
      periodEnds: win ? win.split(",").map(Number) : null, paidHolidays: $("jPaidHol") ? $("jPaidHol").checked : true } };
}

export function jobFreqExtra(r) {
  if (S.form.freq === "semimonthly") { const md = r && r.monthDays ? r.monthDays : [15, 31]; return `<div class="row2"><div class="fg"><label for="fMd1">First payday</label><input id="fMd1" inputmode="numeric" value="${md[0]}"></div><div class="fg"><label for="fMd2">Second payday</label><input id="fMd2" inputmode="numeric" value="${md[1]}"></div></div><p class="hint" style="margin:-8px 2px 12px;font-size:12.5px;color:var(--text-3)">31 = last day of the month.</p>`; }
  if (S.form.freq === "monthly") return `<div class="fg"><label for="fMd">Payday (day of month)</label><input id="fMd" inputmode="numeric" value="${r ? r.monthDay || 1 : 1}"></div>`;
  return "";
}

export function jobEstimate() {
  const el = $("jEst"); if (!el) return null;
  const pt = S.form.payType, freq = val("fFreq");
  let net, gross = null;
  if (pt === "fixed") net = parseAmt(val("jFixed"));
  else {
    const e = F.paycheckEstimate({ hourly: parseAmt(val("jRate")), hoursPerWeek: parseFloat(val("jHours")), salary: pt === "salary" ? parseAmt(val("jSalary")) : null, freq, taxPct: parseFloat(val("jTax")) });
    net = e.net; gross = e.gross;
  }
  if (!(net > 0)) { el.innerHTML = `<p class="sub" style="margin:0;font-size:14px">Fill in your pay to see each check.</p>`; return null; }
  const n = F.CHECKS_PER_YEAR[freq];
  if (pt === "hourly" && freq === "semimonthly" && val("jWin")) {
    const rule = jobFormRule(), from = rule.startDate > today() ? rule.startDate : today();
    const checks = F.expandRule(rule, from, F.addDays(from, 370), holidays()).slice(0, 24);
    if (checks.length) {
      const nets = checks.map((c) => c.amount), avg = F.round2(nets.reduce((a, b) => a + b, 0) / nets.length), yr = nets.reduce((a, b) => a + b, 0);
      const short = (ds) => fmtDate(ds, { month: "short", day: "numeric" });
      el.innerHTML = `<div class="kv"><span>Each check</span><b class="num inc">${money(Math.min(...nets))} – ${money(Math.max(...nets))}</b></div>
        <div class="kv"><span>Next 12 months</span><b class="num">${money(yr, { cents: false })}</b></div>
        <div class="kv"><span>Per month (average)</span><b class="num">${money(yr / 12)}</b></div>
        <p class="hint" style="margin:12px 0 6px;font-weight:600;color:var(--text-2)">Next paydays</p>
        ${checks.slice(0, 6).map((c) => `<div class="kv"><span>${fmtDate(c.date)} <small class="muted">· ${short(c.payFrom)} – ${short(c.payTo)} · ${c.payHours} h</small></span><b class="num">${money(c.amount)}</b></div>`).join("")}`;
      return { net: avg, gross: F.round2(checks.reduce((a, c) => a + c.payGross, 0) / checks.length) };
    }
  }
  el.innerHTML = `<div class="kv"><span>Take-home per check</span><b class="num inc">${money(net)}</b></div>
    ${gross ? `<div class="kv"><span>Before taxes</span><b class="num">${money(gross)}</b></div>` : ""}
    <div class="kv"><span>Per month (average)</span><b class="num">${money(net * n / 12)}</b></div>
    <div class="kv"><span>Per year</span><b class="num">${money(net * n, { cents: false })}</b></div>`;
  return { net, gross };
}

export async function saveJob() {
  const est = jobEstimate(), label = val("jName").trim() || "Paycheck";
  if (!est) return toast("Enter your pay first.");
  if (!S.form.accountId) return toast("Pick the account it's deposited into.");
  const old = S.form.id ? data().rules.find((x) => x.id === S.form.id) : null;
  let r;
  try {
    r = readRuleSchedule({ ...(old ? stripId(old) : {}), label, amount: F.round2(est.net), type: "income", kind: "paycheck", categoryId: "income", accountId: S.form.accountId, toAccountId: null,
      skips: (old && old.skips) || [], overrides: (old && old.overrides) || {},
      meta: { payType: S.form.payType, hourly: parseAmt(val("jRate")) || null, hours: parseFloat(val("jHours")) || null, salary: parseAmt(val("jSalary")) || null, tax: parseFloat(val("jTax")) || 0, stubGross: parseAmt(val("jStubG")) || null, stubNet: parseAmt(val("jStubN")) || null,
        ...($("jWin") ? { periodEnds: val("jWin") ? val("jWin").split(",").map(Number) : null, paidHolidays: $("jPaidHol").checked } : { periodEnds: null }) } });
  } catch (e) { return toast(e.message); }
  if (r.freq === "biweekly" || r.freq === "weekly") r.weekday = F.weekday(r.startDate);
  await putRuleKeepingBalances(S.form.id, r);
  closeSheet(); toast(old ? "Job updated" : "Paydays added to your calendar");
}
