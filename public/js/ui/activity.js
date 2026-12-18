import * as F from "../finance.js";
import { donut, bars, line } from "../charts.js";
import { $, MON3, MONTHS, S, activeAccounts, cat, data, esc, fmtDate, itemLabel, memo, money, money0, relDay, sortedCats, spendSet, today } from "./core.js";
import { itemRow } from "./parts.js";
import { seg } from "./sheet.js";
import { viewSummary } from "./summary.js";

/* ------------------------------ activity ------------------------------ */

export function viewActivity() {
  const b = (v, l) => `<button class="${S.actSeg === v ? "on" : ""}" data-act="actSeg" data-v="${v}">${l}</button>`;
  const seg = `<div class="seg">${b("list", "Transactions")}${b("summary", "Summary")}${b("insights", "Insights")}</div>`;
  const head = `<div class="top"><button class="iconbtn" data-act="lmonth" data-v="-1" aria-label="Previous month">‹</button><h1 class="c">${MONTHS[S.lm - 1]} ${S.ly}</h1><button class="iconbtn" data-act="lmonth" data-v="1" aria-label="Next month">›</button></div>`;
  return head + seg + (S.actSeg === "insights" ? viewInsights() : S.actSeg === "summary" ? viewSummary() : viewList());
}

export function filteredMonthItems() {
  const d = data(), from = F.ymd(S.ly, S.lm, 1), to = F.ymd(S.ly, S.lm, F.daysInMonth(S.ly, S.lm));
  let items = memo(`li${S.ly}${S.lm}`, () => F.buildItems(d, from, to));
  const q = S.q.trim().toLowerCase();
  return items.filter((it) => {
    if (!S.showSched && it.virtual) return false;
    if (S.fType && it.type !== S.fType) return false;
    if (S.fAcc && it.accountId !== S.fAcc && it.toAccountId !== S.fAcc) return false;
    if (S.fCat && it.categoryId !== S.fCat) return false;
    if (q && !(itemLabel(it).toLowerCase().includes(q) || cat(it.categoryId).name.toLowerCase().includes(q) || String(it.note || "").toLowerCase().includes(q) || String(it.amount).includes(q))) return false;
    return true;
  });
}

export function viewList() {
  const tchip = (v, l) => `<button class="chip${S.fType === v ? " on" : ""}" data-act="fType" data-v="${v}">${l}</button>`;
  const accOpts = `<option value="">All accounts</option>` + activeAccounts().map((a) => `<option value="${a.id}" ${S.fAcc === a.id ? "selected" : ""}>${esc(a.name)}</option>`).join("");
  const catOpts = `<option value="">All categories</option>` + sortedCats().map((c) => `<option value="${c.id}" ${S.fCat === c.id ? "selected" : ""}>${c.emoji || ""} ${esc(c.name)}</option>`).join("");
  let html = `<div class="fg" style="margin-bottom:10px"><input type="search" placeholder="Search transactions" value="${esc(S.q)}" data-inp="q" aria-label="Search transactions" enterkeyhint="search"></div>
    <div class="chips">${tchip("", "All")}${tchip("expense", "Spending")}${tchip("income", "Income")}${tchip("transfer", "Transfers")}
      <button class="chip${S.showSched ? " on" : ""}" data-act="toggleSched">${S.showSched ? "✓ " : ""}Scheduled</button></div>
    <div class="row2" style="margin-bottom:6px"><div class="fg" style="margin:0"><select data-inp="fAcc" aria-label="Filter by account">${accOpts}</select></div>
      <div class="fg" style="margin:0"><select data-inp="fCat" aria-label="Filter by category">${catOpts}</select></div></div>
    <div id="listResults">${listResults()}</div>`;
  return html;
}

export function listResults() {
  const items = filteredMonthItems().slice().reverse();
  const s = F.summarize(items, null);
  let html = `<div class="grid2" style="margin-top:10px"><div class="tile"><p class="k">Spent</p><p class="v num exp">${money(s.expense)}</p></div><div class="tile"><p class="k">Earned</p><p class="v num inc">${money(s.income)}</p></div></div>`;
  if (!items.length) return html + `<div class="card"><div class="empty"><span class="e">🔍</span>${S.q || S.fAcc || S.fCat || S.fType ? "Nothing matches these filters." : "No transactions this month yet.<br>Tap + to add one."}</div></div>`;
  let cur = null, group = [];
  const flush = () => {
    if (!group.length) return;
    const tot = group.reduce((a, i) => a + (i.type === "income" ? i.amount : i.type === "expense" ? -i.amount : 0), 0);
    html += `<div class="dayhead"><span>${relDay(cur)}</span><span class="num">${tot ? money(tot, { plus: true }) : ""}</span></div><div class="card flush" style="margin-bottom:4px">${group.map((i) => itemRow(i)).join("")}</div>`;
  };
  for (const it of items) { if (it.date !== cur) { flush(); cur = it.date; group = []; } group.push(it); }
  flush();
  return html;
}

export function viewInsights() {
  const d = data(), y = S.ly, m = S.lm, t = today();
  const s = memo(`ms${y}${m}`, () => F.monthSummary(d, y, m, null));
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
  const p = memo(`ms${pm[0]}${pm[1]}`, () => F.monthSummary(d, pm[0], pm[1], null));
  const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
  const top = cats.slice(0, 6), rest = cats.slice(6).reduce((a, x) => a + x[1], 0);
  const segs = top.map(([id, v]) => ({ value: v, color: cat(id).color })); if (rest) segs.push({ value: rest, color: "var(--surface-3)" });
  const legend = top.map(([id, v]) => {
    const c = cat(id), pv = p.byCat[id] || 0, ch = pv ? (v - pv) / pv : null;
    return `<div class="li"><span class="cdot" style="background:${c.color}"></span><span>${c.emoji || ""} ${esc(c.name)}</span><b class="num">${money0(v)}</b>${ch !== null ? `<span class="${ch > 0 ? "exp" : "inc"}" style="font-size:11.5px;width:40px;text-align:right">${ch > 0 ? "↑" : "↓"}${Math.abs(Math.round(ch * 100))}%</span>` : `<span style="width:40px"></span>`}</div>`;
  }).join("") + (rest ? `<div class="li"><span class="cdot" style="background:var(--surface-3)"></span><span>Everything else</span><b class="num">${money0(rest)}</b><span style="width:40px"></span></div>` : "");
  // 6 months bars ending at viewed month
  const months = F.lastNMonths(F.ymd(y, m, 1), 6).map(({ y: yy, m: mm }) => {
    const x = memo(`ms${yy}${mm}`, () => F.monthSummary(d, yy, mm, null));
    return { label: MON3[mm - 1], a: x.income, b: x.expense, cur: yy === y && mm === m, net: x.net };
  });
  // forecast next 60 days of spending money
  const fc = memo("fc60", () => F.balanceSeries(d, spendSet(), t, F.addDays(t, 60)));
  const pts = Object.keys(fc).sort().map((ds, i) => ({ v: fc[ds], ds, i }));
  const minP = pts.reduce((a, b) => (b.v < a.v ? b : a), pts[0] || { v: 0, ds: t });
  const ticks = pts.filter((p2) => p2.ds.endsWith("-01") || p2.i === 0).map((p2) => ({ i: p2.i, label: p2.i === 0 ? "Today" : MON3[+p2.ds.slice(5, 7) - 1] }));
  // top labels ("merchants")
  const items = memo(`li${y}${m}`, () => F.buildItems(d, F.ymd(y, m, 1), F.ymd(y, m, F.daysInMonth(y, m))));
  const byLabel = {};
  for (const it of items) if (it.type === "expense") { const k = itemLabel(it); byLabel[k] = byLabel[k] || { n: 0, v: 0, c: it.categoryId }; byLabel[k].n++; byLabel[k].v += it.amount; }
  const topL = Object.entries(byLabel).sort((a, b) => b[1].v - a[1].v).slice(0, 5);
  const dim = F.daysInMonth(y, m);
  const daysElapsed = t.slice(0, 7) === F.ymd(y, m, 1).slice(0, 7) ? +t.slice(8) : dim;
  const biggest = items.filter((i) => i.type === "expense").sort((a, b) => b.amount - a.amount)[0];
  const savingsRate = s.income ? s.net / s.income : null;
  return `<div class="grid2">
      <div class="tile"><p class="k">Spent</p><p class="v num exp">${money(s.expense)}</p><p class="s">${p.expense ? (s.expense <= p.expense ? "↓ " : "↑ ") + money0(Math.abs(s.expense - p.expense)) + " vs " + MON3[pm[1] - 1] : "&nbsp;"}</p></div>
      <div class="tile"><p class="k">Kept</p><p class="v num ${s.net < 0 ? "exp" : "inc"}">${money(s.net)}</p><p class="s">${savingsRate !== null ? Math.round(savingsRate * 100) + "% of income" : "&nbsp;"}</p></div>
      <div class="tile"><p class="k">Avg per day</p><p class="v num">${money(s.expense / dim)}</p><p class="s">over ${dim} days</p></div>
      <div class="tile"><p class="k">Biggest expense</p><p class="v num">${biggest ? money0(biggest.amount) : "—"}</p><p class="s">${biggest ? esc(itemLabel(biggest)) : "&nbsp;"}</p></div></div>
    <div class="sechead"><h2>Where it went</h2><span class="meta">vs ${MON3[pm[1] - 1]}</span></div>
    <div class="card">${cats.length ? `<div class="donutwrap">${donut(segs, { center: money0(s.expense) })}<div class="legend">${legend}</div></div>` : `<div class="empty">No spending in ${MONTHS[m - 1]}.</div>`}</div>
    <div class="sechead"><h2>In vs out</h2><span class="meta"><span class="inc">■</span> income <span class="exp">■</span> spending</span></div>
    <div class="card">${bars(months)}</div>
    <div class="sechead"><h2>Next 60 days</h2><span class="meta">spending money</span></div>
    <div class="card">${line(pts, { ticks })}<p class="sub" style="margin:6px 2px 0;font-size:13.5px">Lowest point: <b class="${minP.v < 0 ? "exp" : ""}">${money(minP.v)}</b> on ${fmtDate(minP.ds)}.</p></div>
    <div class="sechead"><h2>Top spending</h2></div>
    <div class="card flush">${topL.length ? topL.map(([k, v]) => `<div class="item"><span class="ico" style="background:${cat(v.c).color}40">${cat(v.c).emoji || "📦"}</span><span class="info"><span class="nm" style="display:block">${esc(k)}</span><span class="mt" style="display:block">${v.n} time${v.n > 1 ? "s" : ""}</span></span><span class="amt num exp">${money(v.v)}</span></div>`).join("") : `<div class="empty">Nothing yet.</div>`}</div>`;
}
