import * as F from "../finance.js";
import { newId } from "../store.js";

/* ============================== constants ============================== */

export const APP_NAME = "Pocket";

export const TAB_ORDER = ["home", "calendar", "activity", "plan", "settings"];

export const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export const MON3 = MONTHS.map((m) => m.slice(0, 3));

export const DOW = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

export const PALETTE = ["#5DCAA5","#F09595","#F5C4B3","#F0997B","#AFA9EC","#FAC775","#9FD8A0","#8FC9E8","#E3A8D4","#D8B4E2","#C9C4B8","#7FB3F0","#F2B880","#B5D99C"];

export const EMOJIS = ["💰","💵","🎉","↩️","🍔","🛒","⛽","🚗","🏠","🛡️","💡","📱","💳","🔁","🛍️","🎮","💊","💇","🎁","✈️","📦","❓","🐶","📚","🏋️","☕","🍺","🎬","🧾","🏦","💸","🅿️","🐷","📈","🎓","👶","🧰","🚌","🏥","⚽"];

export const DEFAULT_CATEGORIES = [
  ["income","Paycheck","💰","#5DCAA5","income"], ["bonus","Bonus","🎉","#9FD8A0","income"], ["side","Side income","💵","#B5D99C","income"], ["refund","Refund","↩️","#8FC9E8","income"],
  ["food","Food & dining","🍔","#F2B880","expense"], ["groceries","Groceries","🛒","#9FD8A0","expense"], ["gas","Gas","⛽","#8FC9E8","expense"],
  ["car","Car payment","🚗","#F09595","expense"], ["rent","Rent & insurance","🏠","#F5C4B3","expense"], ["bills","Bills & utilities","💡","#FAC775","expense"],
  ["phone","Phone","📱","#7FB3F0","expense"], ["credit","Credit card","💳","#F0997B","expense"], ["sub","Subscriptions","🔁","#E3A8D4","expense"],
  ["shop","Shopping","🛍️","#AFA9EC","expense"], ["fun","Entertainment","🎮","#D8B4E2","expense"], ["health","Health","💊","#F09595","expense"],
  ["personal","Personal care","💇","#E3A8D4","expense"], ["gifts","Gifts & giving","🎁","#F2B880","expense"], ["travel","Travel","✈️","#7FB3F0","expense"],
  ["misc","Misc","📦","#D8B4E2","expense"], ["other","Other","❓","#C9C4B8","expense"]
];

export const ACCOUNT_TYPES = { checking: "Checking", savings: "Savings", wallet: "Cash App / PayPal / wallet", cash: "Cash", credit: "Credit card" };

export const FREQ_LABEL = { weekly: "Weekly", biweekly: "Every 2 weeks", semimonthly: "Twice a month", monthly: "Monthly", yearly: "Yearly", daily: "Daily" };


export const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
  activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  google: '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>'
};

/* ============================== state ============================== */

export const LS = {
  get(k, d) { try { const v = localStorage.getItem("pocket." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("pocket." + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
};

export const today0 = F.todayLocal();

export const S = {
  store: null, user: null, data: null, ver: 0, unsub: null, booting: true, bootError: null,
  tab: LS.get("tab", "home"), actSeg: "list", planSeg: LS.get("planSeg", "budgets"),
  vy: +today0.slice(0, 4), vm: +today0.slice(5, 7), sel: today0, calAcc: "spend",
  ly: +today0.slice(0, 4), lm: +today0.slice(5, 7), q: "", fAcc: "", fCat: "", fType: "", showSched: true,
  form: null, onb: null, pendingImport: null, undo: null
};

/* ============================== helpers ============================== */

export const $ = (id) => document.getElementById(id);

export const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const today = () => F.todayLocal();

export function money(n, opts = {}) {
  const v = Number(n) || 0, a = Math.abs(v);
  const s = a.toLocaleString("en-US", { minimumFractionDigits: opts.cents === false ? 0 : 2, maximumFractionDigits: opts.cents === false ? 0 : 2 });
  return (v < 0 ? "−" : opts.plus && v > 0 ? "+" : "") + "$" + s;
}

export function money0(n) {
  const v = Number(n) || 0, a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 100000) return s + "$" + Math.round(a / 1000) + "k";
  if (a >= 10000) return s + "$" + (a / 1000).toFixed(1) + "k";
  return s + "$" + Math.round(a).toLocaleString("en-US");
}

export function parseAmt(v) { const n = parseFloat(String(v == null ? "" : v).replace(/[$,\s]/g, "")); return isNaN(n) ? NaN : Math.round(n * 100) / 100; }

export function fmtDate(ds, o) { if (!ds) return ""; return new Date(Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10), 12)).toLocaleDateString("en-US", { timeZone: "UTC", ...(o || { weekday: "short", month: "short", day: "numeric" }) }); }

export function relDay(ds) {
  const d = F.dayNum(ds) - F.dayNum(today());
  if (d === 0) return "Today"; if (d === 1) return "Tomorrow"; if (d === -1) return "Yesterday";
  return fmtDate(ds);
}

export function data() { return S.data || { accounts: [], categories: [], rules: [], goals: [], debts: [], transactions: [], settings: {} }; }

export function cat(id) { return data().categories.find((c) => c.id === id) || (id ? { id, name: id, emoji: "📦", color: "#C9C4B8" } : { id: null, name: "Uncategorized", emoji: "📦", color: "#C9C4B8" }); }

export function acc(id) { return data().accounts.find((a) => a.id === id) || { id, name: "Unknown account", color: "#C9C4B8", emoji: "🏦" }; }

export function activeAccounts() { return data().accounts.filter((a) => !a.archived).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(b.name)); }

export function sortedCats(kind) { return data().categories.filter((c) => !kind || c.kind === kind).sort((a, b) => (a.order || 0) - (b.order || 0)); }

// every holiday date (the chosen yearly ones for any year + extra dates); shared with finance.js
export function holidays() { return F.holidaySet(data()); }
export function holidayRules() { const r = data().settings.holidayRules; return Array.isArray(r) ? r : F.FEDERAL_HOLIDAYS; }

// memo cache, cleared whenever data changes

let MEMO = new Map();
export function resetMemo() { MEMO = new Map(); }

export function memo(key, fn) { if (!MEMO.has(key)) MEMO.set(key, fn()); return MEMO.get(key); }

export function spendSet() { return memo("spend", () => F.spendAccounts(data())); }

export function accSetFor(filter) {
  if (filter === "all") return null;
  if (filter === "spend" || !filter) return spendSet();
  return new Set([filter]);
}

export function itemLabel(it) {
  if (it.type === "transfer") return it.label || ("To " + acc(it.toAccountId).name);
  return it.label || cat(it.categoryId).name;
}

export function itemIcon(it) {
  if (it.type === "transfer") return { emoji: "🔄", color: "var(--accent-soft)" };
  const c = cat(it.categoryId);
  return { emoji: c.emoji || "📦", color: c.color + "40" };
}

export function ruleNext(r, from) { const o = F.expandRule(r, from, F.addDays(from, 400), holidays()); return o[0] || null; }

export function perMonth(r) { const f = { daily: 30.44, weekly: 4.345, biweekly: 2.1725, semimonthly: 2, monthly: 1, yearly: 1 / 12 }[r.freq] || 1; return r.amount * f; }

export function freqText(r) {
  if (r.freq === "weekly") return "Every " + DOW[Number(r.weekday ?? F.weekday(r.startDate))];
  if (r.freq === "biweekly") return "Every other " + DOW[F.weekday(r.startDate)];
  if (r.freq === "semimonthly") return "The " + (r.monthDays || [15, 31]).map((x) => (+x >= 31 ? "last day" : ordinal(+x))).join(" & ");
  if (r.freq === "monthly") return "Monthly on the " + (+r.monthDay >= 31 ? "last day" : ordinal(+r.monthDay || +r.startDate.slice(8)));
  if (r.freq === "yearly") return "Every " + fmtDate(r.startDate, { month: "long", day: "numeric" });
  return FREQ_LABEL[r.freq] || r.freq;
}

export function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

export function val(id) { const el = $(id); return el ? el.value : ""; }

export function defaultAccount() { const a = activeAccounts(); return (a.find((x) => x.type === "checking") || a[0] || {}).id; }

// Save (or delete, rule = null) a repeating item without changing today's account balances.
export async function putRuleKeepingBalances(id, rule) {
  const d = data(), t = today();
  id = id || newId();
  const rules = d.rules.filter((r) => r.id !== id).concat(rule ? [{ ...rule, id }] : []);
  const shift = F.balanceShift(d, { ...d, rules }, t);
  if (rule) await S.store.put("rules", id, rule); else await S.store.remove("rules", id);
  const docs = Object.entries(shift).map(([aid, delta]) => {
    const a = d.accounts.find((x) => x.id === aid);
    return a && { col: "accounts", id: aid, data: { ...stripId(a), startingBalance: F.round2((Number(a.startingBalance) || 0) - delta) } };
  }).filter(Boolean);
  if (docs.length) await S.store.putMany({ docs });
  return { id, kept: docs.length > 0 };
}

export function stripId(o) { const { id, ...rest } = o; return rest; }

/* ============================== toast ============================== */

export let toastTimer = null;

export function toast(msg, actionLabel, action) {
  const el = $("toast");
  el.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button data-act="toastAct">${esc(actionLabel)}</button>` : ""}`;
  S.undo = action || null;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove("show"); S.undo = null; }, actionLabel ? 5000 : 2400);
}

/* ============================== events ============================== */

export function pickInGrid(el, gridAttr) {
  const grid = el.closest(`[data-grid]`); if (!grid) return;
  grid.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === el));
}
