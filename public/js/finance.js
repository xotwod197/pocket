// finance.js — pure money/date logic. No DOM, no network. Fully unit-tested.
// Dates are "YYYY-MM-DD" strings. Day math uses UTC day numbers, so time zones
// and daylight-saving changes can never shift a date.

export const DAY_MS = 86400000;

export function dayNum(ds) {
  const y = +ds.slice(0, 4), m = +ds.slice(5, 7), d = +ds.slice(8, 10);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}
export function fromDayNum(n) {
  const dt = new Date(n * DAY_MS);
  return dt.getUTCFullYear() + "-" + String(dt.getUTCMonth() + 1).padStart(2, "0") + "-" + String(dt.getUTCDate()).padStart(2, "0");
}
export function addDays(ds, n) { return fromDayNum(dayNum(ds) + n); }
export function weekday(ds) { return ((dayNum(ds) % 7) + 11) % 7; } // 0=Sun
export function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); } // m is 1-12
export function ymd(y, m, d) { return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0"); }
export function monthStart(ds) { return ds.slice(0, 8) + "01"; }
export function monthEnd(ds) { const y = +ds.slice(0, 4), m = +ds.slice(5, 7); return ymd(y, m, daysInMonth(y, m)); }
export function addMonths(ds, n) {
  let y = +ds.slice(0, 4), m = +ds.slice(5, 7) + n;
  while (m > 12) { m -= 12; y++; }
  while (m < 1) { m += 12; y--; }
  return ymd(y, m, Math.min(+ds.slice(8, 10), daysInMonth(y, m)));
}
export function todayLocal(now = new Date()) {
  return ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
export const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

/* ---------------- business days ---------------- */
export function isBusinessDay(ds, holidays) {
  const w = weekday(ds);
  if (w === 0 || w === 6) return false;
  return !(holidays && holidays.has(ds));
}
export function shiftDate(ds, mode, holidays) {
  if (!mode || mode === "none") return ds;
  let cur = ds, guard = 0;
  while (!isBusinessDay(cur, holidays) && guard++ < 14) cur = addDays(cur, mode === "after" ? 1 : -1);
  return cur;
}

/* ---------------- holidays ----------------
 Holidays are worked out for any year, so the list never runs out.
 settings.holidayRules = ["newyear", "mlk", ...] (keys below) + settings.holidays = extra one-off dates.
 Federal holidays use the federal "observed" rule: Saturday → Friday before, Sunday → Monday after.
 Company-only days (day after Thanksgiving, Christmas Eve, New Year's Eve) are skipped when they land on a weekend. */
export const HOLIDAY_DEFS = [
  { key: "newyear", name: "New Year's Day", federal: true },
  { key: "mlk", name: "Martin Luther King Jr. Day", federal: true },
  { key: "presidents", name: "Presidents' Day", federal: true },
  { key: "memorial", name: "Memorial Day", federal: true },
  { key: "juneteenth", name: "Juneteenth", federal: true },
  { key: "independence", name: "Independence Day", federal: true },
  { key: "labor", name: "Labor Day", federal: true },
  { key: "columbus", name: "Columbus Day", federal: true },
  { key: "veterans", name: "Veterans Day", federal: true },
  { key: "thanksgiving", name: "Thanksgiving", federal: true },
  { key: "blackfriday", name: "Day after Thanksgiving", federal: false },
  { key: "christmaseve", name: "Christmas Eve", federal: false },
  { key: "christmas", name: "Christmas Day", federal: true },
  { key: "nye", name: "New Year's Eve", federal: false }
];
export const FEDERAL_HOLIDAYS = HOLIDAY_DEFS.filter((h) => h.federal).map((h) => h.key);
// n-th weekday (w: 0=Sun) of a month; n = -1 means the last one
export function nthWeekday(y, m, w, n) {
  if (n < 0) { let d = daysInMonth(y, m); while (weekday(ymd(y, m, d)) !== w) d--; return ymd(y, m, d); }
  let d = 1; while (weekday(ymd(y, m, d)) !== w) d++;
  return ymd(y, m, d + (n - 1) * 7);
}
function observed(ds) { const w = weekday(ds); return w === 6 ? addDays(ds, -1) : w === 0 ? addDays(ds, 1) : ds; }
function weekdayOnly(ds) { const w = weekday(ds); return w === 0 || w === 6 ? null : ds; }
// the day a holiday is observed in the year it belongs to (New Year's Day of `y` can be observed Dec 31 of y-1)
export function holidayDate(key, y) {
  switch (key) {
    case "newyear": return observed(ymd(y, 1, 1));
    case "mlk": return nthWeekday(y, 1, 1, 3);
    case "presidents": return nthWeekday(y, 2, 1, 3);
    case "memorial": return nthWeekday(y, 5, 1, -1);
    case "juneteenth": return observed(ymd(y, 6, 19));
    case "independence": return observed(ymd(y, 7, 4));
    case "labor": return nthWeekday(y, 9, 1, 1);
    case "columbus": return nthWeekday(y, 10, 1, 2);
    case "veterans": return observed(ymd(y, 11, 11));
    case "thanksgiving": return nthWeekday(y, 11, 4, 4);
    case "blackfriday": return addDays(nthWeekday(y, 11, 4, 4), 1);
    case "christmaseve": return weekdayOnly(ymd(y, 12, 24));
    case "christmas": return observed(ymd(y, 12, 25));
    case "nye": return weekdayOnly(ymd(y, 12, 31));
    default: return null;
  }
}
// every chosen holiday that is observed inside calendar year y: [{ date, key, name }]
export function holidaysInYear(y, keys = FEDERAL_HOLIDAYS) {
  const out = [];
  for (const k of keys) {
    const def = HOLIDAY_DEFS.find((h) => h.key === k); if (!def) continue;
    for (const yy of [y, y + 1]) { const ds = holidayDate(k, yy); if (ds && +ds.slice(0, 4) === y) out.push({ date: ds, key: k, name: def.name }); }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/* ---------------- recurring rules ----------------
 rule = { id, label, amount, type: expense|income|transfer, accountId, toAccountId,
          categoryId, freq: daily|weekly|biweekly|semimonthly|monthly|yearly,
          weekday, monthDay, monthDays:[a,b], startDate, endDate,
          shift: none|before|after, skips:[nominalDate], overrides:{nominalDate:{amount,date}},
          kind: bill|subscription|paycheck|transfer|other }
 monthDay/monthDays use 31 (or anything >= days in month) to mean "last day". */
function nominalDates(rule, from, to) {
  const out = [];
  const start = rule.startDate;
  const end = rule.endDate && rule.endDate < to ? rule.endDate : to;
  const lo = start > from ? start : from;
  if (lo > end) return out;
  const f = rule.freq;
  if (f === "daily") {
    for (let n = dayNum(lo), e = dayNum(end); n <= e; n++) out.push(fromDayNum(n));
  } else if (f === "weekly" || f === "biweekly") {
    const step = f === "weekly" ? 7 : 14;
    let anchor = dayNum(start);
    if (f === "weekly" && rule.weekday !== undefined && rule.weekday !== null && rule.weekday !== "") {
      const w = Number(rule.weekday);
      while (weekday(fromDayNum(anchor)) !== w) anchor++;
    }
    let n = anchor;
    const lon = dayNum(lo);
    if (n < lon) n += Math.ceil((lon - n) / step) * step;
    for (const e = dayNum(end); n <= e; n += step) out.push(fromDayNum(n));
  } else if (f === "monthly" || f === "semimonthly" || f === "yearly") {
    let y = +lo.slice(0, 4), m = +lo.slice(5, 7);
    const ey = +end.slice(0, 4), em = +end.slice(5, 7);
    const days = f === "semimonthly"
      ? (rule.monthDays && rule.monthDays.length ? rule.monthDays : [15, 31]).map(Number)
      : [Number(rule.monthDay) || +start.slice(8, 10)];
    const yearMonth = +start.slice(5, 7);
    while (y < ey || (y === ey && m <= em)) {
      if (f !== "yearly" || m === yearMonth) {
        const dim = daysInMonth(y, m);
        const seen = new Set();
        for (const d of days) {
          const dd = Math.min(Math.max(1, d), dim);
          if (seen.has(dd)) continue;
          seen.add(dd);
          const ds = ymd(y, m, dd);
          if (ds >= lo && ds <= end) out.push(ds);
        }
      }
      m++; if (m > 12) { m = 1; y++; }
    }
    out.sort();
  }
  return out;
}

/* ---------------- hourly pay windows ----------------
 A semi-monthly hourly job can pay each check for hours worked in its own window, e.g. West Coast Magnetics:
 paid the 15th for the 26th–10th, paid the last day for the 11th–25th (rule.meta.periodEnds = [10, 25]).
 periodEnds [15, 31] means each check covers the 1st–15th / 16th–end of month. 31 = last day of the month. */
export function payWindow(rule, nominal) {
  const meta = rule.meta || {};
  if (rule.freq !== "semimonthly" || !Array.isArray(meta.periodEnds) || meta.periodEnds.length !== 2) return null;
  const y = +nominal.slice(0, 4), m = +nominal.slice(5, 7), d = +nominal.slice(8, 10), dim = daysInMonth(y, m);
  const pays = (rule.monthDays && rule.monthDays.length ? rule.monthDays : [15, 31]).map(Number).sort((a, b) => a - b);
  const [e1, e2] = meta.periodEnds.map(Number);
  const first = d === Math.min(pays[0], dim);
  if (first) {
    const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
    return { from: addDays(ymd(pm[0], pm[1], Math.min(e2, daysInMonth(pm[0], pm[1]))), 1), to: ymd(y, m, Math.min(e1, dim)) };
  }
  return { from: addDays(ymd(y, m, Math.min(e1, dim)), 1), to: ymd(y, m, Math.min(e2, dim)) };
}
// weekdays from..to; holidays are left out only when they're unpaid
export function workdays(from, to, holidays, paidHolidays = true) {
  let n = 0, hol = 0;
  for (let k = dayNum(from), e = dayNum(to); k <= e; k++) {
    const ds = fromDayNum(k), w = weekday(ds);
    if (w === 0 || w === 6) continue;
    if (holidays && holidays.has(ds)) { hol++; if (!paidHolidays) continue; }
    n++;
  }
  return { days: n, holidays: hol };
}
// one check for an hourly job with pay windows: hours = workdays × (hours per week ÷ 5)
export function hourlyCheck(rule, nominal, holidays) {
  const w = payWindow(rule, nominal); if (!w) return null;
  const meta = rule.meta || {};
  if (meta.payType !== "hourly" || !(Number(meta.hourly) > 0)) return null;
  const wd = workdays(w.from, w.to, holidays, meta.paidHolidays !== false);
  const hours = round2(wd.days * (Number(meta.hours) || 40) / 5);
  const gross = round2(hours * Number(meta.hourly));
  return { ...w, days: wd.days, holidays: wd.holidays, hours, gross, net: round2(gross * (1 - (Number(meta.tax) || 0) / 100)) };
}

export function expandRule(rule, from, to, holidays) {
  // Generate a little outside the window so business-day shifts across the edge are caught.
  const pad = rule.shift && rule.shift !== "none" ? 10 : 0;
  const skips = new Set(rule.skips || []);
  const ov = rule.overrides || {};
  const res = [];
  for (const nominal of nominalDates(rule, addDays(from, -pad), addDays(to, pad))) {
    if (skips.has(nominal)) continue;
    const o = ov[nominal] || {};
    let date = o.date || shiftDate(nominal, rule.shift, holidays);
    if (date < from || date > to) continue;
    const hc = rule.kind === "paycheck" ? hourlyCheck(rule, nominal, holidays) : null;
    res.push({
      id: rule.id + "@" + nominal, ruleId: rule.id, nominal, date, virtual: true,
      label: rule.label, amount: round2(Number(o.amount !== undefined ? o.amount : hc ? hc.net : rule.amount) || 0),
      ...(hc ? { payFrom: hc.from, payTo: hc.to, payHours: hc.hours, payGross: hc.gross } : {}),
      type: rule.type, accountId: rule.accountId, toAccountId: rule.toAccountId || null,
      categoryId: rule.categoryId || null, kind: rule.kind || "other", note: rule.note || ""
    });
  }
  return res;
}

/* ---------------- items & balances ---------------- */
// state = { accounts, transactions, rules, categories, settings:{holidays:[]}, goals, debts }
// All holiday dates: the chosen yearly holidays (every year 2000–2100) plus any extra dates. Cached, it's called a lot.
const HOL_CACHE = new Map();
export function holidaySet(state) {
  const s = (state && state.settings) || {};
  // never chosen yet → the federal (bank) holidays, so paydays move off them out of the box
  const keys = Array.isArray(s.holidayRules) ? s.holidayRules : FEDERAL_HOLIDAYS, extra = Array.isArray(s.holidays) ? s.holidays : [];
  const ck = keys.join(",") + "|" + extra.join(",");
  if (HOL_CACHE.has(ck)) return HOL_CACHE.get(ck);
  const set = new Set(extra);
  if (keys.length) for (let y = 2000; y <= 2100; y++) for (const h of holidaysInYear(y, keys)) set.add(h.date);
  if (HOL_CACHE.size > 20) HOL_CACHE.clear();
  HOL_CACHE.set(ck, set);
  return set;
}
// name of the holiday on a date, if it's one of the chosen yearly holidays
export function holidayName(state, ds) {
  const s = (state && state.settings) || {}, keys = Array.isArray(s.holidayRules) ? s.holidayRules : FEDERAL_HOLIDAYS;
  const h = holidaysInYear(+ds.slice(0, 4), keys).find((x) => x.date === ds);
  return h ? h.name : null;
}

export function buildItems(state, from, to) {
  const hs = holidaySet(state);
  const items = [];
  for (const t of state.transactions || []) {
    if (t.date >= from && t.date <= to) items.push({ ...t, amount: round2(Number(t.amount) || 0) });
  }
  for (const r of state.rules || []) {
    if (r.paused) continue;
    for (const o of expandRule(r, from, to, hs)) items.push(o);
  }
  items.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === "income" ? -1 : 0) - (b.type === "income" ? -1 : 0));
  return items;
}

// Effect of one item on a set of accounts (null set = all accounts, "net worth" view).
export function effectOn(item, accSet) {
  const inSet = (id) => !accSet || accSet.has(id);
  const a = Number(item.amount) || 0;
  if (item.type === "income") return inSet(item.accountId) ? a : 0;
  if (item.type === "expense") return inSet(item.accountId) ? -a : 0;
  if (item.type === "transfer") return (inSet(item.toAccountId) ? a : 0) - (inSet(item.accountId) ? a : 0);
  return 0;
}

function earliestDate(state) {
  let min = null;
  for (const t of state.transactions || []) if (!min || t.date < min) min = t.date;
  for (const r of state.rules || []) if (!min || r.startDate < min) min = r.startDate;
  for (const a of state.accounts || []) if (a.startDate && (!min || a.startDate < min)) min = a.startDate;
  return min;
}

export function startingTotal(state, accSet) {
  let s = 0;
  for (const a of state.accounts || []) if (!accSet || accSet.has(a.id)) s += Number(a.startingBalance) || 0;
  return s;
}

// Map date -> end-of-day balance for every day in [from, to].
export function balanceSeries(state, accSet, from, to) {
  const early = earliestDate(state);
  const realFrom = early && early < from ? early : from;
  const items = buildItems(state, realFrom, to);
  const byDate = new Map();
  for (const it of items) {
    const e = effectOn(it, accSet);
    if (e) byDate.set(it.date, (byDate.get(it.date) || 0) + e);
  }
  let bal = startingTotal(state, accSet);
  const out = {};
  for (let n = dayNum(realFrom), e = dayNum(to); n <= e; n++) {
    const ds = fromDayNum(n);
    bal += byDate.get(ds) || 0;
    if (ds >= from) out[ds] = round2(bal);
  }
  return out;
}

export function balanceAsOf(state, accSet, date) {
  const s = balanceSeries(state, accSet, date, date);
  return s[date];
}

export function accountBalances(state, date) {
  const out = {};
  for (const a of state.accounts || []) out[a.id] = balanceAsOf(state, new Set([a.id]), date);
  return out;
}

// How much each account's balance at the end of `today` moves between two versions of the data.
// Used when a repeating item is added, changed or deleted with dates in the past: today's balance was typed
// in from the bank, so those past dates must not change it (the account's starting balance absorbs the difference).
export function balanceShift(before, after, today) {
  const a = accountBalances(before, today), b = accountBalances(after, today), out = {};
  for (const id in b) { const d = round2((b[id] || 0) - (a[id] || 0)); if (Math.abs(d) > 0.004) out[id] = d; }
  return out;
}

/* ---------------- summaries ---------------- */
export function summarize(items, accSet) {
  let income = 0, expense = 0;
  const byCat = {};
  for (const it of items) {
    if (it.type === "transfer") continue;
    if (accSet && !accSet.has(it.accountId)) continue;
    if (it.type === "income") income += it.amount;
    else { expense += it.amount; const c = it.categoryId || "uncategorized"; byCat[c] = (byCat[c] || 0) + it.amount; }
  }
  return { income: round2(income), expense: round2(expense), net: round2(income - expense), byCat };
}

export function monthSummary(state, y, m, accSet) {
  const from = ymd(y, m, 1), to = ymd(y, m, daysInMonth(y, m));
  return summarize(buildItems(state, from, to), accSet);
}

/* ---------------- month in review ----------------
 Everything the Summary screen shows for one month. For the current month, "so far" is through today
 and anything still scheduled is reported separately, so finished and expected money never mix. */
export function monthReport(state, y, m, today) {
  const from = ymd(y, m, 1), to = ymd(y, m, daysInMonth(y, m));
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
  const status = to < today ? "past" : from > today ? "future" : "current";
  const asOf = status === "current" ? today : to;
  const items = buildItems(state, from, to);
  const done = items.filter((i) => i.date <= asOf), ahead = items.filter((i) => i.date > asOf);
  const all = summarize(items, null), sofar = summarize(done, null), rest = summarize(ahead, null);
  const prev = summarize(buildItems(state, ymd(pm[0], pm[1], 1), ymd(pm[0], pm[1], daysInMonth(pm[0], pm[1]))), null);
  const spend = spendAccounts(state);
  const savings = new Set((state.accounts || []).filter((a) => a.type === "savings").map((a) => a.id));
  let toSavings = 0;
  for (const i of items) if (i.type === "transfer") toSavings += (savings.has(i.toAccountId) ? i.amount : 0) - (savings.has(i.accountId) ? i.amount : 0);
  const cats = Object.entries(all.byCat).map(([id, v]) => ({ id, amount: round2(v), prev: round2(prev.byCat[id] || 0), share: all.expense ? v / all.expense : 0 }))
    .sort((a, b) => b.amount - a.amount);
  const byLabel = {}, catName = new Map((state.categories || []).map((c) => [c.id, c.name]));
  for (const i of items) if (i.type === "expense") { const k = String(i.label || "").trim() || (catName.get(i.categoryId) || "Other"); const b = (byLabel[k] = byLabel[k] || { label: k, n: 0, amount: 0, categoryId: i.categoryId }); b.n++; b.amount = round2(b.amount + i.amount); }
  const spendDays = new Set(done.filter((i) => i.type === "expense").map((i) => i.date));
  const daysCounted = dayNum(asOf) - dayNum(from) + 1;
  const sb = balanceSeries(state, spend, addDays(from, -1), to), ab = balanceSeries(state, null, addDays(from, -1), to);
  return {
    y, m, from, to, status, asOf, daysCounted, daysInMonth: daysInMonth(y, m),
    income: all.income, expense: all.expense, net: all.net,
    sofar: { income: sofar.income, expense: sofar.expense, net: sofar.net },
    ahead: { income: rest.income, expense: rest.expense },
    prev: { y: pm[0], m: pm[1], income: prev.income, expense: prev.expense, net: prev.net },
    savingsRate: all.income ? all.net / all.income : null,
    toSavings: round2(toSavings),
    categories: cats,
    paychecks: items.filter(isPaycheck),
    bills: items.filter((i) => i.type === "expense" && i.virtual),
    top: Object.values(byLabel).sort((a, b) => b.amount - a.amount).slice(0, 5),
    biggest: items.filter((i) => i.type === "expense").sort((a, b) => b.amount - a.amount)[0] || null,
    noSpendDays: Math.max(0, daysCounted - spendDays.size),
    avgPerDay: round2(sofar.expense / Math.max(1, daysCounted)),
    spending: { start: sb[addDays(from, -1)], end: sb[to] },
    total: { start: ab[addDays(from, -1)], end: ab[to] },
    budgets: budgetStatus(state, y, m, today),
    count: items.length
  };
}

/* ---------------- budgets ---------------- */
export function budgetStatus(state, y, m, today) {
  const from = ymd(y, m, 1), to = ymd(y, m, daysInMonth(y, m));
  const items = buildItems(state, from, to).filter((i) => i.type === "expense");
  const out = [];
  for (const c of state.categories || []) {
    const budget = Number(c.budget) || 0;
    if (!budget) continue;
    let spent = 0, scheduled = 0;
    for (const i of items) if (i.categoryId === c.id) { if (i.date <= today) spent += i.amount; else scheduled += i.amount; }
    const used = spent + scheduled;
    out.push({
      categoryId: c.id, name: c.name, budget, spent: round2(spent), scheduled: round2(scheduled),
      remaining: round2(budget - used), pct: budget ? used / budget : 0,
      status: used > budget ? "over" : used > budget * 0.85 ? "close" : "ok"
    });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/* ---------------- safe to spend ---------------- */
export function spendAccounts(state) {
  const ids = (state.accounts || []).filter((a) => !a.archived && a.includeInSafe !== false && a.type !== "credit" && a.type !== "savings").map((a) => a.id);
  return new Set(ids);
}

// A payday is a paycheck: a job's scheduled check (kind "paycheck") or income filed under the Paycheck category.
// Other income (refunds, side money, Cash App payments) is not a payday.
export function isPaycheck(it) {
  return it.type === "income" && (it.kind === "paycheck" || it.categoryId === "income");
}

// Safe to spend = what's in your spending accounts at the end of today
//               − everything leaving them from tomorrow until the day before your next payday
//               − your cushion.
// Money expected in before payday that isn't a paycheck is NOT counted (it might not show up).
export function safeToSpend(state, today, opts = {}) {
  const accSet = opts.accSet || spendAccounts(state);
  const horizon = addDays(today, 62);
  const items = buildItems(state, addDays(today, 1), horizon);
  const balance = balanceAsOf(state, accSet, today) || 0;
  let payday = null, paydayAmount = 0;
  for (const it of items) {
    if (isPaycheck(it) && accSet.has(it.accountId)) { payday = it.date; break; }
  }
  if (payday) for (const it of items) if (it.date === payday && isPaycheck(it) && accSet.has(it.accountId)) paydayAmount += it.amount;
  const until = payday ? addDays(payday, -1) : addDays(today, 30);
  let upcoming = 0;
  const bills = [];
  for (const it of items) {
    if (it.date > until) break;
    const e = effectOn(it, accSet);
    if (e < 0) { upcoming += -e; bills.push(it); }
  }
  // payday-day bills are paid from the paycheck, but we still want to know about same-day outflows
  const buffer = Number(state.settings && state.settings.buffer) || 0;
  const safe = round2(balance - upcoming - buffer);
  const days = Math.max(1, dayNum(until) - dayNum(today) + 1);
  // lowest balance in next 30 days
  const series = balanceSeries(state, accSet, today, addDays(today, 30));
  let low = Infinity, lowDate = today;
  for (const d in series) if (series[d] < low) { low = series[d]; lowDate = d; }
  return {
    balance: round2(balance), upcoming: round2(upcoming), buffer, safe, payday, paydayAmount: round2(paydayAmount),
    daysUntilPayday: payday ? dayNum(payday) - dayNum(today) : null, perDay: round2(safe / days),
    bills, lowest: round2(low), lowestDate: lowDate
  };
}

/* ---------------- goals ----------------
 goal = { id, name, target, saved, accountId?, monthly, apy, targetDate, startDate } */
export function goalProjection(goal, current, today) {
  const target = Number(goal.target) || 0;
  const monthly = Number(goal.monthly) || 0;
  const r = (Number(goal.apy) || 0) / 100 / 12;
  let bal = Number(current) || 0;
  const pct = target ? Math.min(1, bal / target) : 0;
  let months = 0;
  if (bal < target) {
    if (monthly <= 0 && r <= 0) months = Infinity;
    else {
      while (bal < target && months < 1200) { bal = bal * (1 + r) + monthly; months++; }
      if (bal < target) months = Infinity;
    }
  }
  const finish = months === Infinity ? null : addMonths(today, months);
  let neededMonthly = null;
  if (goal.targetDate && goal.targetDate > today) {
    const n = Math.max(1, Math.round((dayNum(goal.targetDate) - dayNum(today)) / 30.4375));
    const c = Number(current) || 0;
    // FV = c(1+r)^n + p * ((1+r)^n - 1)/r  -> solve p
    const g = Math.pow(1 + r, n);
    neededMonthly = r > 0 ? (target - c * g) * r / (g - 1) : (target - c) / n;
    neededMonthly = Math.max(0, round2(neededMonthly));
  }
  const onTrack = goal.targetDate && finish ? finish <= goal.targetDate : null;
  return { current: round2(Number(current) || 0), target, pct, months, finish, neededMonthly, onTrack };
}

/* ---------------- debts ----------------
 debt = { id, name, balance, apr, payment, freq: weekly|biweekly|monthly, minPayment } */
const PERIODS = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 };
export function payoffPlan(balance, apr, payment, freq = "monthly", today = "2026-01-01") {
  const per = PERIODS[freq] || 12;
  const r = (Number(apr) || 0) / 100 / per;
  let bal = Number(balance) || 0, interest = 0, n = 0;
  const pay = Number(payment) || 0;
  if (bal <= 0) return { periods: 0, months: 0, interest: 0, payoffDate: today, ok: true };
  if (pay <= bal * r) return { periods: Infinity, months: Infinity, interest: Infinity, payoffDate: null, ok: false };
  while (bal > 0.005 && n < 5000) {
    const i = bal * r; interest += i; bal = bal + i - pay; n++;
  }
  const days = Math.round(n * 365.25 / per);
  return { periods: n, months: round2(n * 12 / per), interest: round2(interest), payoffDate: addDays(today, days), ok: true };
}
export function debtSummary(debt, today) {
  const withPlan = payoffPlan(debt.balance, debt.apr, debt.payment, debt.freq, today);
  const minPay = Number(debt.minPayment) || 0;
  const minPlan = minPay ? payoffPlan(debt.balance, debt.apr, minPay, debt.minFreq || "monthly", today) : null;
  const saved = minPlan && minPlan.ok && withPlan.ok ? round2(minPlan.interest - withPlan.interest) : null;
  return { plan: withPlan, minPlan, interestSaved: saved };
}

/* ---------------- paycheck planner ---------------- */
export const CHECKS_PER_YEAR = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 };
export function paycheckEstimate({ hourly, hoursPerWeek, freq, taxPct, salary }) {
  const annual = salary ? Number(salary) : (Number(hourly) || 0) * (Number(hoursPerWeek) || 0) * 52;
  const n = CHECKS_PER_YEAR[freq] || 26;
  const gross = annual / n;
  const net = gross * (1 - (Number(taxPct) || 0) / 100);
  return { annual: round2(annual), gross: round2(gross), net: round2(net), perMonth: round2(net * n / 12) };
}

// taxes & deductions % from one real pay stub (kept precise so the same hours give the same take-home to the cent)
export function taxFromStub(gross, net) {
  const g = Number(gross), n = Number(net);
  if (!(g > 0) || !(n > 0) || n > g) return null;
  return Math.round((1 - n / g) * 100 * 10000) / 10000;
}

/* ---------------- insights helpers ---------------- */
export function lastNMonths(today, n) {
  const out = [];
  let y = +today.slice(0, 4), m = +today.slice(5, 7);
  for (let i = 0; i < n; i++) { out.unshift({ y, m }); m--; if (m < 1) { m = 12; y--; } }
  return out;
}

export function upcoming(state, today, days) {
  return buildItems(state, today, addDays(today, days)).filter((i) => i.type !== "income");
}

// Suggest a category for a label based on the most recent transaction with the same label.
export function suggestCategory(state, label) {
  const l = String(label || "").trim().toLowerCase();
  if (!l) return null;
  let best = null;
  for (const t of state.transactions || []) {
    if (String(t.label || "").trim().toLowerCase() === l && (!best || t.date > best.date)) best = t;
  }
  return best ? { categoryId: best.categoryId, type: best.type, accountId: best.accountId, amount: best.amount } : null;
}

/* ---------------- backup import ---------------- */
// Converts the old single-account tracker backup into transactions for the new app.
export function mapLegacyBackup(backup, opts) {
  const map = opts.categoryMap || {};
  const out = [];
  for (const e of backup.entries || []) {
    const t = {
      date: e.date, label: e.label, amount: round2(Number(e.amount) || 0), type: e.type,
      accountId: opts.mainAccountId, categoryId: map[e.category] || e.category || "misc", note: ""
    };
    if (opts.transfersFor && e.type === "expense" && opts.transfersFor[e.category]) {
      t.type = "transfer"; t.toAccountId = opts.transfersFor[e.category]; t.categoryId = null;
    }
    out.push(t);
  }
  return out;
}
