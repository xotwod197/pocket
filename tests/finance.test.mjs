import test from "node:test";
import assert from "node:assert/strict";
import * as F from "../public/js/finance.js";
import { readFileSync, existsSync } from "node:fs";

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.006, `${msg || ""} expected ${b}, got ${a}`);

test("date helpers", () => {
  assert.equal(F.weekday("2026-10-12"), 1); // Monday
  assert.equal(F.weekday("2026-11-14"), 6); // Saturday
  assert.equal(F.addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(F.addDays("2028-02-28", 1), "2028-02-29"); // leap year
  assert.equal(F.daysInMonth(2026, 2), 28);
  assert.equal(F.addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(F.addMonths("2026-11-15", 3), "2027-02-15");
  // DST weekend in the US (Mar 8 2026, Nov 1 2026) must not skip or repeat a day
  assert.equal(F.addDays("2026-03-07", 2), "2026-03-09");
  assert.equal(F.addDays("2026-10-31", 2), "2026-11-02");
});

test("weekly rule on Mondays", () => {
  const r = { id: "car", amount: 201, type: "expense", freq: "weekly", weekday: 1, startDate: "2026-09-01" };
  const d = F.expandRule(r, "2026-09-01", "2026-09-30").map((x) => x.date);
  assert.deepEqual(d, ["2026-09-07", "2026-09-14", "2026-09-21", "2026-09-28"]);
});

test("biweekly Target paychecks anchored May 1", () => {
  const r = { id: "tgt", amount: 287.5, type: "income", freq: "biweekly", startDate: "2026-05-01" };
  const d = F.expandRule(r, "2026-05-01", "2026-06-30").map((x) => x.date);
  assert.deepEqual(d, ["2026-05-01", "2026-05-15", "2026-05-29", "2026-06-12", "2026-06-26"]);
  // window starting mid-cycle still aligns to the anchor
  assert.deepEqual(F.expandRule(r, "2026-10-01", "2026-10-31").map((x) => x.date), ["2026-10-02", "2026-10-16", "2026-10-30"]);
});

test("WCM semimonthly: 15th and last day, moved to prior business day", () => {
  const hol = new Set(["2026-12-25"]);
  const r = { id: "wcm", amount: 1650, type: "income", freq: "semimonthly", monthDays: [15, 31], shift: "before", startDate: "2026-01-01" };
  const d = F.expandRule(r, "2026-08-01", "2026-12-31", hol).map((x) => x.date);
  // matches the 2026 WCM payroll sheet: Aug 14 (Fri), Aug 31, Sep 15, Sep 30, Oct 15, Oct 30 (Fri), Nov 13 (Fri), Nov 30, Dec 15, Dec 31
  assert.deepEqual(d, ["2026-08-14", "2026-08-31", "2026-09-15", "2026-09-30", "2026-10-15", "2026-10-30", "2026-11-13", "2026-11-30", "2026-12-15", "2026-12-31"]);
});

test("shift across window edge is caught", () => {
  // Nov 1 2026 is a Sunday; with shift 'before' it lands on Fri Oct 30
  const r = { id: "x", amount: 10, type: "expense", freq: "monthly", monthDay: 1, shift: "before", startDate: "2026-01-01" };
  assert.deepEqual(F.expandRule(r, "2026-10-25", "2026-10-31").map((x) => x.date), ["2026-10-30"]);
  assert.deepEqual(F.expandRule(r, "2026-11-01", "2026-11-05").map((x) => x.date), []);
});

test("monthly day 31 clamps to short months; yearly", () => {
  const r = { id: "m", amount: 5, type: "expense", freq: "monthly", monthDay: 31, startDate: "2026-01-01" };
  assert.deepEqual(F.expandRule(r, "2026-01-01", "2026-04-30").map((x) => x.date), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  const y = { id: "y", amount: 99, type: "expense", freq: "yearly", startDate: "2026-03-10" };
  assert.deepEqual(F.expandRule(y, "2026-01-01", "2028-12-31").map((x) => x.date), ["2026-03-10", "2027-03-10", "2028-03-10"]);
});

test("skips, overrides, end date", () => {
  const r = { id: "car", amount: 201, type: "expense", freq: "weekly", weekday: 1, startDate: "2026-09-01", endDate: "2026-09-22",
    skips: ["2026-09-07"], overrides: { "2026-09-14": { amount: 400, date: "2026-09-15" } } };
  const o = F.expandRule(r, "2026-09-01", "2026-09-30");
  assert.deepEqual(o.map((x) => [x.date, x.amount]), [["2026-09-15", 400], ["2026-09-21", 201]]);
});

test("transfers move money between accounts but not out of the total", () => {
  const state = {
    accounts: [{ id: "bank", startingBalance: 1000 }, { id: "ca", startingBalance: 0 }],
    transactions: [
      { id: "1", date: "2026-09-01", type: "transfer", amount: 200, accountId: "bank", toAccountId: "ca" },
      { id: "2", date: "2026-09-02", type: "expense", amount: 50, accountId: "ca" }
    ], rules: []
  };
  near(F.balanceAsOf(state, new Set(["bank"]), "2026-09-02"), 800, "bank");
  near(F.balanceAsOf(state, new Set(["ca"]), "2026-09-02"), 150, "cash app");
  near(F.balanceAsOf(state, null, "2026-09-02"), 950, "total");
  const s = F.summarize(F.buildItems(state, "2026-09-01", "2026-09-30"), null);
  assert.equal(s.expense, 50); assert.equal(s.income, 0); // transfer isn't spending
});

test("sample backup imports and balances add up", () => {
  const backup = JSON.parse(readFileSync(new URL("./fixtures/sample-backup.json", import.meta.url)));
  const tx = F.mapLegacyBackup(backup, { mainAccountId: "bank" }).map((t, i) => ({ id: "t" + i, ...t }));
  const state = { accounts: [{ id: "bank", startingBalance: 0 }], transactions: tx, rules: [] };
  assert.equal(tx.length, backup.entries.length);
  const expected = backup.entries.reduce((s, e) => s + (e.type === "income" ? e.amount : -e.amount), 0);
  const last = backup.entries.map((e) => e.date).sort().pop();
  near(F.balanceAsOf(state, new Set(["bank"]), last), F.round2(expected), "final balance");
  const s = F.balanceSeries(state, new Set(["bank"]), "2026-09-01", "2026-09-05");
  near(s["2026-09-03"], s["2026-09-02"] + F.summarize(F.buildItems(state, "2026-09-03", "2026-09-03"), null).net, "day-to-day carry");
});

// Runs only on your own computer if you put your real backup at tests/fixtures/private-backup.json (never committed).
const PRIVATE = new URL("./fixtures/private-backup.json", import.meta.url);
test("private backup reproduces the verified balances", { skip: !existsSync(PRIVATE) && "no private backup present" }, () => {
  const backup = JSON.parse(readFileSync(PRIVATE));
  const tx = F.mapLegacyBackup(backup, { mainAccountId: "bank" }).map((t, i) => ({ id: "t" + i, ...t }));
  const state = { accounts: [{ id: "bank", startingBalance: 0 }], transactions: tx, rules: [] };
  const s = F.balanceSeries(state, new Set(["bank"]), "2026-08-31", "2027-02-01");
  near(s["2026-08-31"], 1449, "Aug 31");
  near(s["2027-02-01"], 1033.27, "Feb 1 (matches CSV backup)");
});

test("budgets split spent vs scheduled", () => {
  const state = {
    accounts: [{ id: "b", startingBalance: 0 }],
    categories: [{ id: "food", name: "Food", budget: 300 }, { id: "gas", name: "Gas", budget: 100 }],
    transactions: [{ id: "1", date: "2026-10-05", type: "expense", amount: 120, categoryId: "food", accountId: "b" },
                   { id: "2", date: "2026-10-20", type: "expense", amount: 200, categoryId: "food", accountId: "b" }],
    rules: [{ id: "g", type: "expense", amount: 40, categoryId: "gas", accountId: "b", freq: "weekly", weekday: 5, startDate: "2026-10-01" }]
  };
  const b = F.budgetStatus(state, 2026, 10, "2026-10-12");
  const food = b.find((x) => x.categoryId === "food"), gas = b.find((x) => x.categoryId === "gas");
  assert.equal(food.spent, 120); assert.equal(food.scheduled, 200); assert.equal(food.status, "over"); assert.equal(food.remaining, -20);
  assert.equal(gas.spent, 80); assert.equal(gas.scheduled, 120); assert.equal(gas.status, "over"); // 5 Fridays in Oct 2026
});

test("safe to spend until next payday", () => {
  const state = {
    accounts: [{ id: "b", startingBalance: 500, type: "checking" }, { id: "sav", startingBalance: 9000, type: "savings" }],
    transactions: [],
    rules: [
      { id: "pay", type: "income", kind: "paycheck", amount: 1550, accountId: "b", freq: "semimonthly", monthDays: [15, 31], shift: "before", startDate: "2026-01-01" },
      { id: "car", type: "expense", amount: 201, accountId: "b", freq: "weekly", weekday: 1, startDate: "2026-10-01" }
    ], settings: { buffer: 50 }
  };
  // today Fri Oct 2 (after Sep 30 payday): balance = 500 + Sep15 + Sep30 paychecks? rules start Jan 1 -> lots of income. Use own window:
  state.rules[0].startDate = "2026-10-15";
  const r = F.safeToSpend(state, "2026-10-02");
  assert.equal(r.payday, "2026-10-15");
  near(r.balance, 500, "savings excluded");
  near(r.upcoming, 402, "Mon Oct 5 + Oct 12 car payments");
  near(r.safe, 500 - 402 - 50, "safe");
  assert.equal(r.daysUntilPayday, 13);
});

test("goal projection with interest, and required monthly", () => {
  const p = F.goalProjection({ target: 50000, monthly: 1000, apy: 3.4, targetDate: "2029-12-31" }, 0, "2026-05-01");
  assert.ok(p.months > 40 && p.months < 50, "months " + p.months);
  assert.ok(p.neededMonthly > 1000 && p.neededMonthly < 1150, "needed " + p.neededMonthly);
  const none = F.goalProjection({ target: 100, monthly: 0 }, 10, "2026-01-01");
  assert.equal(none.finish, null);
  const done = F.goalProjection({ target: 100, monthly: 0 }, 150, "2026-01-01");
  assert.equal(done.months, 0); assert.equal(done.pct, 1);
});

test("debt payoff and interest saved", () => {
  const d = F.debtSummary({ balance: 12000, apr: 7.5, payment: 201, freq: "weekly", minPayment: 640, minFreq: "monthly" }, "2026-10-12");
  assert.ok(d.plan.ok && d.minPlan.ok);
  assert.ok(d.plan.months < d.minPlan.months, "paying weekly $201 finishes sooner");
  assert.ok(d.interestSaved > 0);
  const never = F.payoffPlan(10000, 24, 100, "monthly"); // payment below interest
  assert.equal(never.ok, false);
});

test("paycheck planner matches WCM math", () => {
  const p = F.paycheckEstimate({ hourly: 23, hoursPerWeek: 40, freq: "semimonthly", taxPct: 23 });
  assert.equal(p.annual, 47840);
  near(p.gross, 1993.33); near(p.net, 1534.87);
});

test("suggestCategory learns from history", () => {
  const s = F.suggestCategory({ transactions: [
    { date: "2026-09-01", label: "Capital One", categoryId: "misc", type: "expense" },
    { date: "2026-10-01", label: "capital one", categoryId: "credit", type: "expense" }] }, " Capital ONE ");
  assert.equal(s.categoryId, "credit");
});

// Semi-monthly hourly pay, checked against West Coast Magnetics' 2026 payroll calendar
const WCM_HOL = new Set(["2026-01-01","2026-01-19","2026-02-16","2026-05-25","2026-07-03","2026-09-07","2026-11-26","2026-12-25","2027-01-01",
  "2027-01-18","2027-02-15","2027-05-31","2027-07-05","2027-09-06","2027-11-25","2027-12-24","2027-12-31"]);
const WCM = { id: "wcm", label: "WCM", type: "income", kind: "paycheck", freq: "semimonthly", monthDays: [15, 31], startDate: "2025-12-01", shift: "before", amount: 1500, accountId: "a",
  meta: { payType: "hourly", hourly: 23, hours: 40, tax: 20, periodEnds: [10, 25], paidHolidays: true } };
test("semi-monthly paydays match the 2026 payroll calendar (15th & last day, business day before)", () => {
  const got = F.expandRule(WCM, "2026-01-01", "2026-12-31", WCM_HOL).map((o) => o.date);
  assert.deepEqual(got, ["2026-01-15","2026-01-30","2026-02-13","2026-02-27","2026-03-13","2026-03-31","2026-04-15","2026-04-30","2026-05-15","2026-05-29",
    "2026-06-15","2026-06-30","2026-07-15","2026-07-31","2026-08-14","2026-08-31","2026-09-15","2026-09-30","2026-10-15","2026-10-30","2026-11-13","2026-11-30","2026-12-15","2026-12-31"]);
});
test("hourly pay windows: 15th pays 26th–10th, last day pays 11th–25th", () => {
  assert.deepEqual(F.payWindow(WCM, "2026-01-15"), { from: "2025-12-26", to: "2026-01-10" });
  assert.deepEqual(F.payWindow(WCM, "2026-01-31"), { from: "2026-01-11", to: "2026-01-25" });
  assert.deepEqual(F.payWindow(WCM, "2026-03-15"), { from: "2026-02-26", to: "2026-03-10" });
  assert.deepEqual(F.payWindow(WCM, "2026-02-28"), { from: "2026-02-11", to: "2026-02-25" });
  const aligned = { ...WCM, meta: { ...WCM.meta, periodEnds: [15, 31] } };
  assert.deepEqual(F.payWindow(aligned, "2026-02-15"), { from: "2026-02-01", to: "2026-02-15" });
  assert.deepEqual(F.payWindow(aligned, "2026-02-28"), { from: "2026-02-16", to: "2026-02-28" });
  assert.equal(F.payWindow({ ...WCM, meta: { ...WCM.meta, periodEnds: null } }, "2026-02-15"), null);
});
test("each check is worked out from the weekdays in its window", () => {
  const y = F.expandRule(WCM, "2027-01-01", "2027-12-31", WCM_HOL);
  assert.equal(y.length, 24);
  const byDate = Object.fromEntries(y.map((o) => [o.date, o]));
  assert.equal(byDate["2027-03-15"].payHours, 72); assert.equal(byDate["2027-03-15"].payGross, 1656); assert.equal(byDate["2027-03-15"].amount, 1324.8);
  assert.equal(byDate["2027-02-12"].payHours, 96);                     // Feb 15 is Presidents Day → paid Friday the 12th
  assert.equal(byDate["2027-12-30"].payHours, 80);                     // Dec 31 is New Year's (observed) → paid Thursday the 30th
  assert.equal(F.round2(y.reduce((s, o) => s + o.payGross, 0)), 47840);
  const unpaid = { ...WCM, meta: { ...WCM.meta, paidHolidays: false } };
  assert.equal(F.expandRule(unpaid, "2027-01-15", "2027-01-15", WCM_HOL)[0].payHours, 72);   // New Year's not paid → 8 h less
  const ov = { ...WCM, overrides: { "2027-03-15": { amount: 1400 } } };
  assert.equal(F.expandRule(ov, "2027-03-15", "2027-03-15", WCM_HOL)[0].amount, 1400);        // a one-time change still wins
});

/* ---------- Dec 2026: holidays for any year, Safe to spend paydays, real pay stub check, month report ---------- */
test("federal holidays are worked out for any year (matches the old fixed 2026–2027 list)", () => {
  const old = ["2026-01-01","2026-01-19","2026-02-16","2026-05-25","2026-06-19","2026-07-03","2026-09-07","2026-10-12","2026-11-11","2026-11-26","2026-12-25",
    "2027-01-01","2027-01-18","2027-02-15","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-10-11","2027-11-11","2027-11-25","2027-12-24","2027-12-31"];
  const got = [2026, 2027].flatMap((y) => F.holidaysInYear(y).map((h) => h.date));
  assert.deepEqual(got, old);
  // years the old list never had
  const y30 = Object.fromEntries(F.holidaysInYear(2030).map((h) => [h.key, h.date]));
  assert.equal(y30.thanksgiving, "2030-11-28"); assert.equal(y30.memorial, "2030-05-27"); assert.equal(y30.christmas, "2030-12-25");
  assert.equal(F.holidayDate("blackfriday", 2026), "2026-11-27");
  assert.equal(F.holidayDate("christmaseve", 2027), "2027-12-24"); assert.equal(F.holidayDate("christmaseve", 2028), null); // Sunday
});
test("holiday settings: federal by default, a chosen list, none, plus extra dates", () => {
  assert.ok(F.holidaySet({ settings: {} }).has("2031-01-01"));                         // never set → federal holidays
  assert.equal(F.holidaySet({ settings: { holidayRules: [] } }).size, 0);                // turned all off
  const s = F.holidaySet({ settings: { holidayRules: ["thanksgiving", "blackfriday"], holidays: ["2026-08-03"] } });
  assert.ok(s.has("2026-11-26") && s.has("2026-11-27") && s.has("2026-08-03") && !s.has("2026-12-25"));
  assert.equal(F.holidayName({ settings: {} }, "2027-07-05"), "Independence Day");
  // a payday that lands on Presidents' Day 2029 (Mon Feb 19) moves to Fri Feb 16 with no setup at all
  const st = { settings: {}, accounts: [{ id: "a", startingBalance: 0 }], transactions: [],
    rules: [{ id: "p", type: "income", kind: "paycheck", amount: 100, accountId: "a", freq: "monthly", monthDay: 19, shift: "before", startDate: "2029-01-01" }] };
  assert.deepEqual(F.buildItems(st, "2029-02-01", "2029-02-28").map((i) => i.date), ["2029-02-16"]);
});
test("safe to spend: a refund or side income is not payday", () => {
  const state = {
    accounts: [{ id: "b", startingBalance: 1000, type: "checking" }], settings: {},
    transactions: [{ id: "r", date: "2026-12-19", type: "income", amount: 20, categoryId: "refund", accountId: "b", label: "Refund" }],
    rules: [
      { id: "pay", type: "income", kind: "paycheck", categoryId: "income", amount: 1400, accountId: "b", freq: "semimonthly", monthDays: [15, 31], shift: "before", startDate: "2026-12-01" },
      { id: "side", type: "income", kind: "other", categoryId: "side", amount: 60, accountId: "b", freq: "weekly", weekday: 1, startDate: "2026-12-01" },
      { id: "rent", type: "expense", amount: 700, accountId: "b", freq: "monthly", monthDay: 28, startDate: "2026-12-01" }
    ]
  };
  const r = F.safeToSpend(state, "2026-12-18");
  assert.equal(r.payday, "2026-12-31");            // the old logic picked the $20 refund tomorrow
  near(r.paydayAmount, 1400);
  near(r.upcoming, 700, "rent on the 28th is before payday");
  near(r.safe, 1000 + 1400 + 60 * 2 - 700, "Dec 15 check + Dec 7/14 side income are in the balance; Dec 21/28 side income isn't counted ahead");
  // a paycheck typed in by hand (Paycheck category) also counts as payday
  const manual = { ...state, rules: [state.rules[2]], transactions: [...state.transactions, { id: "m", date: "2026-12-24", type: "income", amount: 500, categoryId: "income", accountId: "b" }] };
  assert.equal(F.safeToSpend(manual, "2026-12-18").payday, "2026-12-24");
});
test("a real pay stub: 88 h per check, exact take-home from the stub's tax %", () => {
  // 15th pays the 26th–10th, last day pays the 11th–25th; holidays (incl. day after Thanksgiving) paid at 8 h.
  // Same shape as a real WCM stub (88 h → before-tax and take-home amounts), with example numbers (this repo is public).
  const tax = F.taxFromStub(1760, 1400);
  assert.equal(tax, 20.4545);
  const job = { id: "wcm", type: "income", kind: "paycheck", categoryId: "income", freq: "semimonthly", monthDays: [15, 31], shift: "before", startDate: "2026-11-01", amount: 1400, accountId: "a",
    meta: { payType: "hourly", hourly: 20, hours: 40, tax, periodEnds: [10, 25], paidHolidays: true } };
  const hol = F.holidaySet({ settings: { holidayRules: [...F.FEDERAL_HOLIDAYS, "blackfriday"] } });
  const c = Object.fromEntries(F.expandRule(job, "2026-11-01", "2026-12-31", hol).map((o) => [o.date, o]));
  // Nov 30 pays Nov 11–25, Dec 15 pays Nov 26–Dec 10 (Thanksgiving + day after paid): 11 weekdays each
  assert.deepEqual([c["2026-11-30"].payFrom, c["2026-11-30"].payTo, c["2026-11-30"].payHours, c["2026-11-30"].payGross, c["2026-11-30"].amount], ["2026-11-11", "2026-11-25", 88, 1760, 1400]);
  assert.deepEqual([c["2026-12-15"].payFrom, c["2026-12-15"].payTo, c["2026-12-15"].payHours, c["2026-12-15"].payGross, c["2026-12-15"].amount], ["2026-11-26", "2026-12-10", 88, 1760, 1400]);
  assert.equal(c["2026-12-31"].payHours, 88); // Dec 11–25: 11 weekdays, Christmas paid
  assert.equal(F.taxFromStub(0, 10), null); assert.equal(F.taxFromStub(100, 120), null);
});
test("month report keeps what's done separate from what's still scheduled", () => {
  const state = {
    accounts: [{ id: "b", startingBalance: 1000, type: "checking" }, { id: "s", startingBalance: 0, type: "savings" }], settings: { holidayRules: [] },
    categories: [{ id: "food", name: "Food", budget: 200, kind: "expense" }],
    transactions: [
      { id: "1", date: "2026-12-03", type: "expense", amount: 40, categoryId: "food", accountId: "b", label: "Tacos" },
      { id: "2", date: "2026-12-10", type: "expense", amount: 60, categoryId: "food", accountId: "b", label: "Tacos" },
      { id: "3", date: "2026-12-12", type: "transfer", amount: 100, accountId: "b", toAccountId: "s" },
      { id: "4", date: "2026-11-05", type: "expense", amount: 80, categoryId: "food", accountId: "b" }],
    rules: [{ id: "pay", type: "income", kind: "paycheck", categoryId: "income", amount: 1500, accountId: "b", freq: "semimonthly", monthDays: [15, 31], shift: "before", startDate: "2026-12-01" },
            { id: "rent", type: "expense", amount: 700, categoryId: "rent", accountId: "b", freq: "monthly", monthDay: 28, startDate: "2026-12-01" }]
  };
  const r = F.monthReport(state, 2026, 12, "2026-12-18");
  assert.equal(r.status, "current");
  near(r.sofar.income, 1500); near(r.ahead.income, 1500); near(r.sofar.expense, 100); near(r.ahead.expense, 700);
  near(r.income, 3000); near(r.expense, 800); near(r.toSavings, 100);
  assert.equal(r.paychecks.length, 2); assert.equal(r.bills.length, 1);
  assert.equal(r.top[0].amount, 700); assert.deepEqual(r.top[1], { label: "Tacos", n: 2, amount: 100, categoryId: "food" });
  near(r.prev.expense, 80); assert.equal(r.categories.find((c) => c.id === "food").prev, 80);
  assert.equal(r.noSpendDays, 16); // 18 days so far, spent on 2 of them
  near(r.spending.start, 920); near(r.spending.end, 920 - 100 - 100 + 3000 - 700);
  assert.equal(F.monthReport(state, 2026, 11, "2026-12-18").status, "past");
});
test("adding a job that started in the past can be kept from changing today's balance", () => {
  const before = { accounts: [{ id: "b", startingBalance: 1200, type: "checking" }], transactions: [], rules: [], settings: {} };
  const job = { id: "j", type: "income", kind: "paycheck", categoryId: "income", amount: 1500, accountId: "b", freq: "semimonthly", monthDays: [15, 31], shift: "before", startDate: "2026-11-01" };
  const after = { ...before, rules: [job] };
  const shift = F.balanceShift(before, after, "2026-12-18");
  near(shift.b, 1500 * 3, "Nov 13, Nov 30, Dec 15 would have been added on top of the typed balance");
  const fixed = { ...after, accounts: [{ ...before.accounts[0], startingBalance: 1200 - shift.b }] };
  near(F.balanceAsOf(fixed, new Set(["b"]), "2026-12-18"), 1200, "today unchanged");
  near(F.balanceAsOf(fixed, new Set(["b"]), "2026-12-31"), 2700, "future paydays still add up");
  assert.deepEqual(F.balanceShift(before, { ...before, rules: [{ ...job, startDate: "2027-01-01" }] }, "2026-12-18"), {});
});
