import * as F from "../finance.js";
import { $, FREQ_LABEL, MONTHS, S, data, esc, fmtDate, freqText, memo, money, money0, perMonth, ruleNext, today } from "./core.js";
import { budgetRow, goalCard, itemRow, ruleRow } from "./parts.js";

/* ------------------------------ plan ------------------------------ */

export function viewPlan() {
  const segs = [["budgets", "Budgets"], ["bills", "Bills"], ["goals", "Goals"], ["debts", "Debts"], ["pay", "Paychecks"]];
  const head = `<div class="top"><h1>Plan</h1></div><div class="chips" data-pill="plan">${segs.map(([v, l]) => `<button class="chip${S.planSeg === v ? " on" : ""}" data-act="planSeg" data-v="${v}">${l}</button>`).join("")}</div>`;
  const body = { budgets: planBudgets, bills: planBills, goals: planGoals, debts: planDebts, pay: planPay }[S.planSeg] || planBudgets;
  return head + body();
}

export function planBudgets() {
  const d = data(), t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7);
  const b = memo("bud" + y + m, () => F.budgetStatus(d, y, m, t));
  const total = b.reduce((s, x) => s + x.budget, 0), used = b.reduce((s, x) => s + x.spent + x.scheduled, 0), spent = b.reduce((s, x) => s + x.spent, 0);
  const daysLeft = F.daysInMonth(y, m) - +t.slice(8) + 1;
  let html = "";
  if (b.length) {
    html += `<div class="card hero"><p class="lbl">${MONTHS[m - 1]} budget</p><p class="big num ${total - used < 0 ? "exp" : ""}">${money(total - used)}</p>
      <p class="meta">${total - used >= 0 ? "left" : "over"} of ${money(total, { cents: false })} · ${daysLeft} day${daysLeft > 1 ? "s" : ""} to go · about <b>${money(Math.max(0, (total - used) / daysLeft))}</b>/day</p>
      <div class="track" style="margin-top:12px"><div class="fill sched" style="width:${Math.min(100, used / total * 100)}%;background:var(--accent)"></div><div class="fill" style="width:${Math.min(100, spent / total * 100)}%;background:var(--accent)"></div></div></div>`;
    html += `<div class="card tight">${b.map(budgetRow).join("")}</div>`;
    const over = b.filter((x) => x.status === "over");
    if (over.length) html += `<div class="banner warn">Over budget in ${over.map((x) => esc(x.name)).join(", ")}. Lighter bars are bills already scheduled for later this month.</div>`;
  } else html += `<div class="card"><div class="empty"><span class="e">🎯</span>No budgets yet. Pick a few categories you want to keep an eye on, like food, gas or shopping.</div></div>`;
  html += `<button class="bigbtn" data-act="editBudgets">${b.length ? "Edit budgets" : "Set budgets"}</button>`;
  return html;
}

export function planBills() {
  const d = data(), t = today();
  const active = d.rules.filter((r) => !r.paused && (!r.endDate || r.endDate >= t));
  const inc = active.filter((r) => r.type === "income").reduce((s, r) => s + perMonth(r), 0);
  const out = active.filter((r) => r.type === "expense").reduce((s, r) => s + perMonth(r), 0);
  const subs = active.filter((r) => r.kind === "subscription");
  const groups = [["Bills", (r) => r.type === "expense" && r.kind !== "subscription"], ["Subscriptions", (r) => r.kind === "subscription"], ["Income", (r) => r.type === "income"], ["Transfers & savings", (r) => r.type === "transfer"]];
  let html = `<div class="grid2"><div class="tile"><p class="k">Bills per month</p><p class="v num exp">${money(out)}</p><p class="s">${active.filter((r) => r.type === "expense").length} recurring</p></div>
    <div class="tile"><p class="k">Income per month</p><p class="v num inc">${money(inc)}</p><p class="s">left after bills ${money0(inc - out)}</p></div></div>`;
  if (subs.length) html += `<div class="banner info">Subscriptions cost you <b>${money(subs.reduce((s, r) => s + perMonth(r), 0) * 12, { cents: false })}</b> a year. Worth a look?</div>`;
  html += `<button class="bigbtn" data-act="editRule">+ Add a bill, subscription or repeat</button>`;
  for (const [name, test] of groups) {
    const rs = d.rules.filter(test).sort((a, b) => (ruleNext(a, t)?.date || "9") < (ruleNext(b, t)?.date || "9") ? -1 : 1);
    if (!rs.length) continue;
    html += `<div class="sechead"><h2>${name}</h2></div><div class="card flush">${rs.map((r) => ruleRow(r, t)).join("")}</div>`;
  }
  if (!d.rules.length) html += `<div class="card"><div class="empty"><span class="e">🔁</span>Add things that repeat, like rent, your car payment, phone bill or Netflix. They'll fill in your calendar automatically.</div></div>`;
  return html;
}

export function planGoals() {
  const d = data();
  let html = d.goals.length ? d.goals.map((g) => goalCard(g, false)).join("") : `<div class="card"><div class="empty"><span class="e">🐷</span>Saving for something? Add a goal and see exactly when you'll hit it, interest included.</div></div>`;
  return html + `<button class="bigbtn" data-act="editGoal">+ New goal</button>`;
}

export function planDebts() {
  const d = data(), t = today();
  if (!d.debts.length) return `<div class="card"><div class="empty"><span class="e">🏁</span>Add your car loan or credit cards to see your payoff date and how much extra payments save you.</div></div><button class="bigbtn" data-act="editDebt">+ Add a debt</button>`;
  const total = d.debts.reduce((s, x) => s + (Number(x.balance) || 0), 0);
  let html = `<div class="grid2"><div class="tile"><p class="k">Total owed</p><p class="v num exp">${money(total)}</p></div>
    <div class="tile"><p class="k">Debt-free by</p><p class="v">${(() => { const ds = d.debts.map((x) => F.debtSummary(x, t).plan.payoffDate); return ds.includes(null) ? "—" : fmtDate(ds.sort().pop(), { month: "short", year: "numeric" }); })()}</p></div></div>`;
  for (const x of d.debts) {
    const s = F.debtSummary(x, t), extra = S.debtExtra?.[x.id] || 0;
    const what = extra ? F.payoffPlan(x.balance, x.apr, (Number(x.payment) || 0) + extra, x.freq, t) : null;
    html += `<div class="card"><div class="goalcard"><span class="ico" style="background:var(--bad-bg);width:48px;height:48px;font-size:24px">${esc(x.emoji || "💳")}</span>
      <div class="info"><div class="nm">${esc(x.name)}</div><div class="mt num">${money(x.balance)} at ${Number(x.apr) || 0}% APR</div></div></div>
      <div style="margin-top:10px">
      <div class="kv"><span>Paying</span><b class="num">${money(x.payment)} ${(FREQ_LABEL[x.freq] || "monthly").toLowerCase()}</b></div>
      ${s.plan.ok ? `<div class="kv"><span>Paid off</span><b>${fmtDate(s.plan.payoffDate, { month: "short", year: "numeric" })} <span class="muted" style="font-weight:500">(${Math.ceil(s.plan.months)} mo)</span></b></div>
      <div class="kv"><span>Interest you'll pay</span><b class="num exp">${money(s.plan.interest)}</b></div>` : `<div class="banner bad" style="margin:6px 0">This payment doesn't cover the interest, so the balance never goes down.</div>`}
      ${s.interestSaved !== null && s.interestSaved > 0 ? `<div class="kv"><span>Saved vs. minimum</span><b class="num inc">${money(s.interestSaved)} · ${Math.max(0, Math.round(s.minPlan.months - s.plan.months))} mo sooner</b></div>` : ""}
      <div class="fg" style="margin:12px 0 0"><label>What if I paid extra each time?</label>
      <input type="range" min="0" max="${Math.max(50, Math.round((Number(x.payment) || 100) * 2 / 10) * 10)}" step="5" value="${extra}" data-inp="debtExtra" data-id="${x.id}" aria-label="Extra payment"></div>
      ${what ? `<div class="banner ${what.ok ? "good" : "bad"}" style="margin:4px 0 0">${what.ok ? `+${money(extra, { cents: false })} each payment → paid off <b>${fmtDate(what.payoffDate, { month: "short", year: "numeric" })}</b>, saving <b>${money(Math.max(0, s.plan.interest - what.interest))}</b> in interest.` : "Still not enough to cover interest."}</div>` : ""}
      </div><div class="btnrow"><button class="bigbtn ghost small" data-act="editDebt" data-id="${x.id}">Edit / update balance</button></div></div>`;
  }
  return html + `<button class="bigbtn" data-act="editDebt">+ Add a debt</button>`;
}

export function planPay() {
  const d = data(), t = today();
  const jobs = d.rules.filter((r) => r.kind === "paycheck");
  const nextChecks = F.buildItems({ ...d, transactions: [] }, t, F.addDays(t, 75)).filter((i) => i.kind === "paycheck").slice(0, 8);
  const monthly = jobs.filter((r) => !r.paused).reduce((s, r) => s + perMonth(r), 0);
  const y = +t.slice(0, 4);
  const yearItems = F.buildItems({ ...d, rules: jobs, transactions: d.transactions.filter((x) => x.type === "income") }, F.ymd(y, 1, 1), F.ymd(y, 12, 31)).filter((i) => i.type === "income");
  const yearTotal = yearItems.reduce((s, i) => s + i.amount, 0);
  let html = `<div class="grid2"><div class="tile"><p class="k">Take-home / month</p><p class="v num inc">${money(monthly)}</p><p class="s">average, from ${jobs.length} job${jobs.length === 1 ? "" : "s"}</p></div>
    <div class="tile"><p class="k">Income in ${y}</p><p class="v num">${money0(yearTotal)}</p><p class="s">recorded + scheduled</p></div></div>`;
  html += `<button class="bigbtn" data-act="editJob">+ Add a job / paycheck</button>`;
  if (jobs.length) html += `<div class="sechead"><h2>Your jobs</h2></div><div class="card flush">${jobs.map((r) => `<button class="item" data-act="editJob" data-id="${r.id}"><span class="ico" style="background:var(--good-bg)">💼</span>
      <span class="info"><span class="nm" style="display:block">${esc(r.label)}</span><span class="mt" style="display:block">${esc(freqText(r))}${r.meta && r.meta.hourly ? ` · $${r.meta.hourly}/hr × ${r.meta.hours}h` : ""}${r.shift === "before" ? " · early if weekend" : ""}</span></span>
      <span class="amt num inc">${money(r.amount)}<small>${r.meta && Array.isArray(r.meta.periodEnds) ? "average check" : "per check"}</small></span></button>`).join("")}</div>`;
  if (nextChecks.length) html += `<div class="sechead"><h2>Upcoming paydays</h2></div><div class="card flush">${nextChecks.map((i) => itemRow(i, { showDate: true })).join("")}</div>`;
  if (!jobs.length) html += `<div class="card"><div class="empty"><span class="e">💼</span>Add each job once (hourly rate, hours, how often you're paid) and every future payday shows up on your calendar, moved earlier when it lands on a weekend or holiday.</div></div>`;
  html += `<p class="fine">Paydays that land on a weekend or a holiday move to the business day before. Choose your holidays in Settings → Holidays.</p>`;
  return html;
}
