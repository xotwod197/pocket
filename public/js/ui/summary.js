// Month summary: one screen that answers "how did this month go?" (Activity → Summary, or Home → this month)
import * as F from "../finance.js";
import { MON3, MONTHS, S, cat, data, esc, fmtDate, memo, money, money0, today } from "./core.js";
import { budgetRow, itemRow } from "./parts.js";

const pct = (x) => Math.round(x * 100) + "%";
// "↑ $120 vs Nov" — for spending, up is bad (red); for income, up is good (green)
function change(cur, prev, label, upIsGood) {
  if (!prev) return `<span class="muted">nothing in ${label}</span>`;
  const d = F.round2(cur - prev);
  if (Math.abs(d) < 0.5) return `same as ${label}`;
  const good = upIsGood ? d > 0 : d < 0;
  return `<span class="${good ? "inc" : "exp"}">${d > 0 ? "↑" : "↓"} ${money0(Math.abs(d))}</span> vs ${label}`;
}

export function viewSummary() {
  const d = data(), t = today(), y = S.ly, m = S.lm;
  const r = memo(`report${y}-${m}`, () => F.monthReport(d, y, m, t));
  const name = MONTHS[m - 1], prevName = MON3[r.prev.m - 1];
  if (r.status === "future" && !r.count) return `<div class="card"><div class="empty"><span class="e">🗓️</span>Nothing is scheduled for ${name} yet.</div></div>`;

  const cur = r.status === "current";
  const status = cur ? `Day ${r.daysCounted} of ${r.daysInMonth}` : r.status === "future" ? "Scheduled" : "Final";
  let html = `<div class="card hero sumhero">
    <div class="sumtop"><p class="lbl">${r.net >= 0 ? "Kept" : "Overspent"} in ${name}</p><span class="tag ${r.status === "past" ? "" : "sched"}">${status}</span></div>
    <p class="big num ${r.net < 0 ? "exp" : ""}">${money(r.net)}</p>
    <p class="meta">${cur || r.status === "future" ? "Expected: " : ""}${money0(r.income)} in, ${money0(r.expense)} out${r.savingsRate !== null && r.income > 0 && r.net > 0 ? ` · ${pct(r.savingsRate)} kept` : ""}</p>
    ${cur ? `<div class="sumsplit">
      <div><span class="k">Came in so far</span><b class="num inc">${money(r.sofar.income)}</b>${r.ahead.income ? `<small>+ ${money0(r.ahead.income)} expected</small>` : ""}</div>
      <div><span class="k">Spent so far</span><b class="num exp">${money(r.sofar.expense)}</b>${r.ahead.expense ? `<small>+ ${money0(r.ahead.expense)} scheduled</small>` : ""}</div>
    </div>` : ""}
  </div>`;

  // balance from the start of the month to the end
  const bal = (label, b) => `<div class="kv"><span>${label}</span><b class="num">${money0(b.start)} <span class="muted">→</span> <span class="${b.end < 0 ? "exp" : ""}">${money0(b.end)}</span></b></div>`;
  html += `<div class="sechead"><h2>Balance</h2><span class="meta">${fmtDate(r.from, { month: "short", day: "numeric" })} → ${fmtDate(r.to, { month: "short", day: "numeric" })}${cur ? " (projected)" : ""}</span></div>
    <div class="card">${bal("Spending", r.spending)}${bal("All accounts", r.total)}</div>`;

  html += `<div class="grid2">
    <div class="tile"><p class="k">Spent</p><p class="v num exp">${money(r.expense)}</p><p class="s">${change(r.expense, r.prev.expense, prevName, false)}</p></div>
    <div class="tile"><p class="k">Income</p><p class="v num inc">${money(r.income)}</p><p class="s">${change(r.income, r.prev.income, prevName, true)}</p></div>
    <div class="tile"><p class="k">Moved to savings</p><p class="v num">${money(r.toSavings)}</p><p class="s">${r.toSavings > 0 ? "nice work" : "transfers to savings"}</p></div>
    <div class="tile"><p class="k">No-spend days</p><p class="v num">${r.noSpendDays}</p><p class="s">of ${r.daysCounted} day${r.daysCounted === 1 ? "" : "s"}${cur ? " so far" : ""}</p></div>
  </div>`;

  // categories with share bars
  if (r.categories.length) {
    const top = r.categories.slice(0, 8), max = top[0].amount || 1;
    html += `<div class="sechead"><h2>Where it went</h2><span class="meta">vs ${prevName}</span></div><div class="card tight">${top.map((c) => {
      const k = cat(c.id), d2 = F.round2(c.amount - c.prev);
      return `<div class="bar"><div class="r1"><span class="l"><span>${esc(k.emoji || "📦")}</span><span>${esc(k.name)}</span></span><b class="num">${money(c.amount)}</b></div>
        <div class="track"><div class="fill" style="width:${Math.max(2, c.amount / max * 100)}%;background:${k.color || "var(--accent)"}"></div></div>
        <div class="r2"><span>${pct(c.share)} of spending</span><span class="${!c.prev ? "" : d2 > 0 ? "exp" : "inc"}">${!c.prev ? "new" : Math.abs(d2) < 0.5 ? "same" : (d2 > 0 ? "↑ " : "↓ ") + money0(Math.abs(d2))}</span></div></div>`;
    }).join("")}</div>`;
  }

  // budgets for that month
  if (r.budgets.length) {
    const okN = r.budgets.filter((b) => b.status !== "over").length;
    html += `<div class="sechead"><h2>Budgets</h2><span class="meta">${okN} of ${r.budgets.length} on track</span></div><div class="card tight">${r.budgets.map(budgetRow).join("")}</div>`;
  }

  // paychecks
  if (r.paychecks.length) {
    html += `<div class="sechead"><h2>Paychecks</h2><span class="meta num">${money(r.paychecks.reduce((s, i) => s + i.amount, 0))}</span></div>
      <div class="card flush">${r.paychecks.map((i) => itemRow(i, { showDate: true })).join("")}</div>`;
    const hrs = r.paychecks.filter((i) => i.payFrom);
    if (hrs.length) html += `<p class="fine" style="margin-top:6px">${hrs.map((i) => `${fmtDate(i.date, { month: "short", day: "numeric" })} pays ${fmtDate(i.payFrom, { month: "short", day: "numeric" })} – ${fmtDate(i.payTo, { month: "short", day: "numeric" })} (${i.payHours} h)`).join(" · ")}</p>`;
  }

  // biggest spending
  if (r.top.length) {
    html += `<div class="sechead"><h2>Top spending</h2></div><div class="card flush">${r.top.map((v) => `<div class="item"><span class="ico" style="background:${cat(v.categoryId).color}40">${esc(cat(v.categoryId).emoji || "📦")}</span>
      <span class="info"><span class="nm" style="display:block">${esc(v.label)}</span><span class="mt" style="display:block">${v.n} time${v.n > 1 ? "s" : ""}</span></span><span class="amt num exp">${money(v.amount)}</span></div>`).join("")}</div>`;
  }

  // repeating bills
  if (r.bills.length) {
    const sum = r.bills.reduce((s, i) => s + i.amount, 0);
    html += `<div class="sechead"><h2>Bills</h2><span class="meta num">${r.bills.length} · ${money(sum)}</span></div><div class="card flush">${r.bills.map((i) => itemRow(i, { showDate: true })).join("")}</div>`;
  }
  html += `<p class="fine">${cur ? `Average ${money(r.avgPerDay)} spent per day so far. ` : ""}${r.count} item${r.count === 1 ? "" : "s"} in ${name}, including repeating bills and paydays.</p>`;
  return html;
}
