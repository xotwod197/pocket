import * as F from "../finance.js";
import { ring } from "../charts.js";
import { $, S, acc, activeAccounts, cat, data, esc, fmtDate, freqText, itemIcon, itemLabel, memo, money, money0, perMonth, relDay, ruleNext, today } from "./core.js";

/* ------------------------------ home ------------------------------ */

export function greeting() { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }

export function avatar() {
  const u = S.user, init = (u.displayName || "?").trim().charAt(0).toUpperCase();
  return `<button class="avatar" data-act="tab" data-v="settings" aria-label="Settings and profile">${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : esc(init)}</button>`;
}

export function budgetRow(b) {
  const c = cat(b.categoryId);
  const pSpent = Math.min(1, b.spent / b.budget), pAll = Math.min(1, (b.spent + b.scheduled) / b.budget);
  const over = b.status === "over";
  return `<div class="bar"><div class="r1"><span class="l"><span>${c.emoji || "📦"}</span><span>${esc(c.name)}</span></span>
    <b class="num ${over ? "exp" : ""}">${over ? money(-b.remaining) + " over" : money(b.remaining) + " left"}</b></div>
    <div class="track"><div class="fill sched" style="width:${pAll * 100}%;background:${over ? "var(--expense)" : c.color}"></div><div class="fill${over ? " over" : ""}" style="width:${pSpent * 100}%;background:${c.color}"></div></div>
    <div class="r2"><span class="num">${money(b.spent)} spent${b.scheduled ? " · " + money(b.scheduled) + " coming" : ""}</span><span class="num">of ${money(b.budget, { cents: false })}</span></div></div>`;
}

export function itemRow(it, o = {}) {
  const ic = itemIcon(it);
  const sign = it.type === "income" ? "+" : it.type === "transfer" ? "" : "−";
  const cls = it.type === "income" ? "inc" : it.type === "transfer" ? "" : "exp";
  const accName = it.type === "transfer" ? acc(it.accountId).name + " → " + acc(it.toAccountId).name : (data().accounts.length > 1 ? acc(it.accountId).name : "");
  const meta = [o.showDate ? relDay(it.date) : "", it.type !== "transfer" ? cat(it.categoryId).name : "", accName].filter(Boolean);
  const sched = it.virtual ? `<span class="tag sched" style="margin:0 5px 0 0">${it.kind === "paycheck" ? "payday" : "repeats"}</span>` : (it.date > today() ? `<span class="tag sched" style="margin:0 5px 0 0">planned</span>` : "");
  return `<button class="item" data-act="${it.virtual ? "openOcc" : "editTx"}" data-id="${esc(it.id)}">
    <span class="ico" style="background:${ic.color}">${ic.emoji}</span>
    <span class="info"><span class="nm" style="display:block">${esc(itemLabel(it))}</span><span class="mt" style="display:block">${sched}${esc(meta.join(" · "))}</span></span>
    <span class="amt num ${cls}">${sign}${money(it.amount).replace("−", "")}${o.bal !== undefined ? `<small>${money(o.bal)}</small>` : ""}</span></button>`;
}

/* ------------------------------ calendar ------------------------------ */

export function accFilterChips(cur, act) {
  const accs = activeAccounts();
  const chip = (v, label) => `<button class="chip${cur === v ? " on" : ""}" data-act="${act}" data-v="${v}">${label}</button>`;
  return `<div class="chips" data-pill="${act}">${chip("spend", "Spending money")}${chip("all", "All accounts")}${accs.map((a) => chip(a.id, `<span class="cdot" style="background:${a.color}"></span>${esc(a.name)}`)).join("")}</div>`;
}

export function ruleRow(r, t) {
  const nx = ruleNext(r, t);
  const ic = r.type === "transfer" ? { emoji: "🔄", color: "var(--accent-soft)" } : { emoji: cat(r.categoryId).emoji || "📦", color: cat(r.categoryId).color + "40" };
  const cls = r.type === "income" ? "inc" : r.type === "expense" ? "exp" : "";
  return `<button class="item" data-act="editRule" data-id="${r.id}"><span class="ico" style="background:${ic.color}">${ic.emoji}</span>
    <span class="info"><span class="nm" style="display:block">${esc(r.label || cat(r.categoryId).name)}${r.paused ? '<span class="tag">paused</span>' : ""}</span>
    <span class="mt" style="display:block">${esc(freqText(r))}${nx && !r.paused ? " · next " + relDay(nx.date) : r.endDate && r.endDate < t ? " · ended" : ""}</span></span>
    <span class="amt num ${cls}">${money(r.amount)}<small>${money0(perMonth(r))}/mo</small></span></button>`;
}

export function goalCurrent(g) {
  if (g.accountId) return memo("bals", () => F.accountBalances(data(), today()))[g.accountId] || 0;
  return Number(g.saved) || 0;
}

export function goalCard(g, compact) {
  const t = today(), cur = goalCurrent(g), p = F.goalProjection(g, cur, t), color = g.color || "#5DCAA5";
  const status = p.current >= p.target ? "🎉 Goal reached!"
    : p.finish ? `On pace for <b>${fmtDate(p.finish, { month: "short", year: "numeric" })}</b>` : "Add a monthly amount to see when you'll get there";
  let extra = "";
  if (!compact) {
    extra = `<div style="margin-top:10px">
      <div class="kv"><span>Saved</span><b class="num">${money(p.current)} of ${money(p.target, { cents: false })}</b></div>
      <div class="kv"><span>Putting in</span><b class="num">${money(g.monthly || 0)}/month${g.apy ? " · " + g.apy + "% APY" : ""}</b></div>
      ${g.targetDate ? `<div class="kv"><span>Target date</span><b>${fmtDate(g.targetDate, { month: "short", day: "numeric", year: "numeric" })}</b></div>
      <div class="kv"><span>Needed per month</span><b class="num ${p.onTrack === false ? "exp" : "inc"}">${money(p.neededMonthly)}${p.onTrack === false ? " (behind)" : p.onTrack ? " ✓" : ""}</b></div>` : ""}
      ${g.accountId ? `<div class="kv"><span>Tracking</span><b>${esc(acc(g.accountId).name)} balance</b></div>` : ""}
      </div><div class="btnrow">${g.accountId ? "" : `<button class="bigbtn small" data-act="goalAdd" data-id="${g.id}">+ Add money</button>`}<button class="bigbtn ghost small" data-act="editGoal" data-id="${g.id}">Edit</button></div>`;
  }
  return `<div class="card"${compact ? ` data-act="goPlan" data-v="goals" role="button" tabindex="0" style="cursor:pointer"` : ""}><div class="goalcard">${ring(p.target ? p.current / p.target : 0, color, 56, g.name)}
    <div class="info"><div class="nm">${esc(g.emoji || "🎯")} ${esc(g.name)}</div><div class="mt num">${money0(p.current)} of ${money0(p.target)}</div><div class="mt">${status}</div></div></div>${extra}</div>`;
}
