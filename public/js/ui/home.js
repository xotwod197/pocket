import * as F from "../finance.js";
import { $, APP_NAME, MON3, MONTHS, S, activeAccounts, data, esc, fmtDate, memo, money, money0, relDay, today } from "./core.js";
import { avatar, budgetRow, goalCard, greeting, itemRow } from "./parts.js";

export function viewHome() {
  const d = data(), t = today();
  const first = (S.user.displayName || "").split(" ")[0];
  const sts = memo("sts", () => F.safeToSpend(d, t));
  const accs = activeAccounts();
  const bals = memo("bals", () => F.accountBalances(d, t));
  const y = +t.slice(0, 4), m = +t.slice(5, 7);
  const ms = memo("ms" + y + m, () => F.monthSummary(d, y, m, null));
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
  const prev = memo("ms" + pm[0] + pm[1], () => F.monthSummary(d, pm[0], pm[1], null));
  // compare spending so far this month with the same point last month
  const dom = +t.slice(8, 10);
  const prevSoFar = memo("prevSoFar", () => F.summarize(F.buildItems(d, F.ymd(pm[0], pm[1], 1), F.ymd(pm[0], pm[1], Math.min(dom, F.daysInMonth(pm[0], pm[1])))), null));
  const soFar = memo("soFar", () => F.summarize(F.buildItems(d, F.monthStart(t), t), null));
  const budgets = memo("bud" + y + m, () => F.budgetStatus(d, y, m, t));
  const up = memo("up7", () => F.upcoming(d, F.addDays(t, 1), 7)).slice(0, 5);

  const safeCol = sts.safe < 0 ? "var(--expense)" : "var(--text)";
  const paydayTxt = sts.payday
    ? `until payday <b>${relDay(sts.payday)}</b> · about <b>${money(Math.max(0, sts.perDay))}</b>/day`
    : `Add your paycheck in <b>Plan → Paychecks</b> to see this until payday.`;
  let html = `<div class="top">${avatar()}<div class="hello"><p class="k">${greeting()}${first ? "," : ""}</p><p class="v">${esc(first || APP_NAME)}</p></div></div>`;
  html += `<div class="card hero">
    <p class="lbl">Safe to spend</p>
    <p class="big num" style="color:${safeCol}">${money(sts.safe)}</p>
    <p class="meta">${paydayTxt}</p>
    <div class="chips3">
      <div class="mini"><p class="k">Balance</p><p class="v num">${money0(sts.balance)}</p></div>
      <div class="mini"><p class="k">Bills due</p><p class="v num exp">${money0(sts.upcoming)}</p></div>
      <div class="mini"><p class="k">Next pay</p><p class="v num inc">${sts.payday ? money0(sts.paydayAmount) : "—"}</p></div>
    </div></div>`;
  if (sts.lowest < 0) html += `<div class="banner bad">⚠️ Your balance is set to drop to <b>${money(sts.lowest)}</b> on ${relDay(sts.lowestDate)}. Move a payment or transfer money before then.</div>`;
  else if (sts.safe < 0) html += `<div class="banner warn">Bills due before payday are more than what's in your spending accounts by <b>${money(-sts.safe)}</b>.</div>`;

  // accounts strip
  html += `<div class="hscroll">${accs.map((a) => `<button class="acct" data-act="openAcctActivity" data-id="${a.id}">
      <p class="n"><span class="cdot" style="background:${a.color}"></span>${esc(a.name)}</p>
      <p class="b num ${bals[a.id] < 0 ? "exp" : ""}">${money(bals[a.id])}</p></button>`).join("")}
    <button class="acct" data-act="editAccount" style="display:flex;align-items:center;justify-content:center;min-width:96px;color:var(--accent);font-weight:640">+ Account</button></div>`;

  // this month: what's actually happened so far, with what's still scheduled underneath
  const diff = soFar.expense - prevSoFar.expense, moreOut = F.round2(ms.expense - soFar.expense), moreIn = F.round2(ms.income - soFar.income);
  html += `<div class="sechead"><h2>${MONTHS[m - 1]}</h2><button class="link" data-act="openSummary">Summary</button></div>`;
  html += `<div class="grid2">
    <button class="tile" data-act="openSummary"><p class="k">Spent so far</p><p class="v num exp">${money(soFar.expense)}</p>
      <p class="s">${moreOut > 0 ? `+ ${money0(moreOut)} scheduled` : prevSoFar.expense ? (diff <= 0 ? `↓ ${money0(-diff)} vs ${MON3[pm[1] - 1]}` : `↑ ${money0(diff)} vs ${MON3[pm[1] - 1]}`) : "this month"}</p></button>
    <button class="tile" data-act="openSummary"><p class="k">Income so far</p><p class="v num inc">${money(soFar.income)}</p>
      <p class="s">${moreIn > 0 ? `+ ${money0(moreIn)} expected` : `Net ${money(soFar.net, { plus: true })}`}</p></button></div>`;

  // budgets
  html += `<div class="sechead"><h2>Budgets</h2><button class="link" data-act="goPlan" data-v="budgets">${budgets.length ? "See all" : "Set up"}</button></div>`;
  if (budgets.length) html += `<div class="card tight">${budgets.slice(0, 3).map(budgetRow).join("")}</div>`;
  else html += `<button class="card" data-act="goPlan" data-v="budgets" style="width:100%;text-align:left;font-size:15px;color:var(--text-2)">🎯 Set a monthly limit for food, gas or shopping and watch it fill up as you spend.</button>`;

  // upcoming
  html += `<div class="sechead"><h2>Next 7 days</h2><button class="link" data-act="tab" data-v="calendar">Calendar</button></div>`;
  html += `<div class="card flush">${up.length ? up.map((it) => itemRow(it, { showDate: true })).join("") : `<div class="empty">No bills in the next week 🎉</div>`}</div>`;

  // goals
  const goals = d.goals.slice(0, 2);
  if (goals.length) {
    html += `<div class="sechead"><h2>Goals</h2><button class="link" data-act="goPlan" data-v="goals">See all</button></div>`;
    html += goals.map((g) => goalCard(g, true)).join("");
  }
  // debts
  if (d.debts.length) {
    const sums = d.debts.map((x) => F.debtSummary(x, t));
    const last = sums.map((s) => s.plan.payoffDate).filter(Boolean).sort().pop();
    const total = d.debts.reduce((s, x) => s + (Number(x.balance) || 0), 0);
    html += `<button class="card" data-act="goPlan" data-v="debts" style="width:100%;text-align:left;display:flex;gap:12px;align-items:center">
      <span class="ico" style="background:var(--good-bg)">🏁</span><span style="flex:1"><b>${last ? "Debt-free by " + fmtDate(last, { month: "short", year: "numeric" }) : "Debt payoff"}</b><br><span class="sub" style="font-size:13.5px">${money(total)} left across ${d.debts.length} debt${d.debts.length > 1 ? "s" : ""}</span></span><span class="muted">›</span></button>`;
  }
  return html;
}
