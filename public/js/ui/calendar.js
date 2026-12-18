import * as F from "../finance.js";
import { $, MONTHS, S, accSetFor, cat, data, fmtDate, memo, money, money0, today } from "./core.js";
import { accFilterChips, itemRow } from "./parts.js";
import { render } from "./render.js";

export function viewCalendar() {
  const d = data(), y = S.vy, m = S.vm, dim = F.daysInMonth(y, m), first = F.weekday(F.ymd(y, m, 1)), t = today();
  const set = accSetFor(S.calAcc);
  const from = F.addDays(F.ymd(y, m, 1), -first), to = F.addDays(F.ymd(y, m, dim), 13);
  const series = memo(`ser${S.calAcc}${y}${m}`, () => F.balanceSeries(d, set, from, to));
  const items = memo(`calItems${y}${m}`, () => F.buildItems(d, from, to));
  const byDate = {};
  for (const it of items) {
    if (set && !(set.has(it.accountId) || (it.type === "transfer" && set.has(it.toAccountId)))) continue;
    (byDate[it.date] = byDate[it.date] || []).push(it);
  }
  const ms = F.summarize(items.filter((i) => i.date >= F.ymd(y, m, 1) && i.date <= F.ymd(y, m, dim)), set);
  const endBal = series[F.ymd(y, m, dim)];
  if (S.sel < from || S.sel > to) S.sel = F.ymd(y, m, 1);
  const selBal = series[S.sel];
  let low = null, lowD = null;
  for (let i = 1; i <= dim; i++) { const ds = F.ymd(y, m, i); if (ds >= t && (low === null || series[ds] < low)) { low = series[ds]; lowD = ds; } }

  let cells = ["S","M","T","W","T","F","S"].map((x) => `<div class="dh">${x}</div>`).join("");
  const total = Math.ceil((first + dim) / 7) * 7;
  for (let i = 0; i < total; i++) {
    const ds = F.addDays(from, i), other = ds.slice(0, 7) !== F.ymd(y, m, 1).slice(0, 7), list = byDate[ds] || [];
    const bal = series[ds];
    const dots = list.slice(0, 4).map((it) => `<span class="dot" style="background:${it.type === "transfer" ? "var(--accent)" : it.type === "income" ? "var(--income)" : cat(it.categoryId).color}"></span>`).join("");
    const cls = "day" + (other ? " other" : "") + (ds === t ? " today" : "") + (ds === S.sel ? " sel" : "") + (bal < 0 ? " neg" : "");
    cells += `<button class="${cls}" data-act="selDay" data-v="${ds}" aria-label="${fmtDate(ds, { weekday: "long", month: "long", day: "numeric" })}, ${list.length} items, balance ${money(bal)}">
      <span class="dn">${+ds.slice(8)}</span><span class="dots">${dots}</span>${other ? "" : `<span class="db num${Math.abs(bal) < 0.005 ? " zero" : ""}">${money0(bal)}</span>`}</button>`;
  }
  const dayList = (byDate[S.sel] || []);
  const sIn = dayList.filter((i) => i.type === "income").reduce((s, i) => s + i.amount, 0), sOut = dayList.filter((i) => i.type === "expense").reduce((s, i) => s + i.amount, 0);
  return `<div class="top"><button class="iconbtn" data-act="month" data-v="-1" aria-label="Previous month">‹</button><h1 class="c">${MONTHS[m - 1]} ${y}</h1><button class="iconbtn" data-act="month" data-v="1" aria-label="Next month">›</button></div>
    ${accFilterChips(S.calAcc, "calAcc")}
    <div class="card hero"><p class="lbl">${S.sel === t ? "Left today" : "Left on " + fmtDate(S.sel)}</p>
      <p class="big num" style="color:${selBal < 0 ? "var(--expense)" : "var(--text)"}">${money(selBal)}</p>
      <div class="chips3"><div class="mini"><p class="k">In</p><p class="v num inc">${money0(ms.income)}</p></div>
      <div class="mini"><p class="k">Out</p><p class="v num exp">${money0(ms.expense)}</p></div>
      <div class="mini"><p class="k">Month end</p><p class="v num ${endBal < 0 ? "exp" : ""}">${money0(endBal)}</p></div></div></div>
    ${low !== null && low < 0 ? `<div class="banner bad">Balance drops to <b>${money(low)}</b> on ${fmtDate(lowD, { month: "short", day: "numeric" })}.</div>` : ""}
    <div class="card" id="calcard" style="padding:8px 6px 6px"><div class="cal">${cells}</div></div>
    <div class="sechead"><h2>${fmtDate(S.sel, { weekday: "long", month: "short", day: "numeric" })}</h2><span class="meta num">${sIn ? `<span class="inc">+${money(sIn)}</span> ` : ""}${sOut ? `<span class="exp">−${money(sOut).replace("−", "")}</span>` : ""}</span></div>
    <div class="card flush">${dayList.length ? dayList.map((it) => itemRow(it)).join("") : `<div class="empty">Nothing on this day.</div>`}
      <button class="addline" data-act="add" data-date="${S.sel}">+ Add to this day</button></div>
    ${S.sel !== t ? `<button class="bigbtn ghost" data-act="goToday">Jump to today</button>` : ""}`;
}

export function shiftMonth(n) {
  let y = S.vy, m = S.vm + n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
  S.vy = y; S.vm = m; const t = today();
  S.sel = t.slice(0, 7) === F.ymd(y, m, 1).slice(0, 7) ? t : F.ymd(y, m, 1);
  render();
}
