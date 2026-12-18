// Dec 2026 features, driven like a person on an iPhone (demo mode, clock pinned to Fri Dec 18 2026):
// pay-stub tax helper, job with a past start keeps today's balance, Safe to spend ignores a refund,
// month Summary screen, any-emoji categories, holidays that repeat every year.
// Run: node tests/e2e-dec2026.mjs [screenshot-folder]   (site served at http://localhost:8765)
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:8765/";
const OUT = process.argv[2] || ""; if (OUT) mkdirSync(OUT, { recursive: true });
const results = []; let failures = 0;
const ok = (n, c, x) => { results.push((c ? "  ok  " : "  FAIL") + " - " + n + (c || x === undefined ? "" : "  [" + x + "]")); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pinClock = () => { const R = Date; const f = new R(2026, 11, 18, 9, 0, 0).getTime(); class D extends R { constructor(...a) { if (!a.length) super(f); else super(...a); } static now() { return f; } } window.Date = D; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 14"], colorScheme: "light" });
await ctx.addInitScript(pinClock);
const p = await ctx.newPage();
const errors = []; p.on("pageerror", (e) => errors.push(e.message));
const tap = async (s) => { await p.locator(s).first().click(); await sleep(300); };
const shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
const appText = () => p.locator("#app").innerText();
const store = () => p.evaluate(() => JSON.parse(localStorage.getItem("pocket-demo-v1")));

await p.goto(BASE + "?demo=1"); await sleep(400);
await tap('[data-act="demo"]');
await p.fill('[data-inp="onbBal"][data-i="0"]', "1200");
await tap('[data-act="onbDone"]'); await sleep(700);

// ---- job (example numbers, this repo is public): $20/hr, 40 h, paid 15th & last day for the 26th–10th / 11th–25th, started Nov 1 ----
await tap('.tb[data-v="plan"]'); await tap('[data-act="planSeg"][data-v="pay"]');
await tap('[data-act="editJob"]'); await sleep(400);
await p.fill("#jName", "WCMagnetics"); await p.fill("#jRate", "20"); await p.fill("#jHours", "40");
await p.selectOption("#fFreq", "semimonthly"); await sleep(250);
await p.selectOption("#jWin", "10,25");
await tap('[data-act="stubToggle"]');
ok("pay-stub helper opens", await p.locator("#jStubG").isVisible());
await p.fill("#jStubG", "1760"); await p.fill("#jStubN", "1400"); await sleep(200);
ok("tax % worked out from the stub", (await p.inputValue("#jTax")) === "20.4545", await p.inputValue("#jTax"));
await p.fill("#fStart", "2026-11-01"); await p.dispatchEvent("#fStart", "input"); await p.locator("#jRate").dispatchEvent("input"); await sleep(250);
const est = await p.locator("#jEst").innerText();
ok("an 88 h check is exactly $1,400.00", /\$1,400\.00/.test(est) && est.includes("88 h"), est.slice(0, 260));
await shot("job-form");
await tap('#sheet [data-act="saveJob"]'); await sleep(600);
let st = await store();
const bank = Object.values(st.accounts)[0];
const bal = await p.evaluate(async () => { const F = await import("/js/finance.js"); const { __test } = await import("/js/app.js"); const d = __test.data(); return F.accountBalances(d, "2026-12-18")[d.accounts[0].id]; });
ok("adding a job that started Nov 1 keeps today's balance at $1,200", Math.abs(bal - 1200) < 0.01, bal + " start " + bank.startingBalance);
const checks = await p.evaluate(async () => { const F = await import("/js/finance.js"); const { __test } = await import("/js/app.js"); return F.buildItems(__test.data(), "2026-11-01", "2027-02-28").filter((i) => i.kind === "paycheck").map((i) => [i.date, i.amount, i.payHours]); });
const m = Object.fromEntries(checks.map(([d, a, h]) => [d, [a, h]]));
ok("Nov 30 and Dec 15: $1,400 for 88 h", m["2026-11-30"] && m["2026-11-30"][0] === 1400 && m["2026-11-30"][1] === 88 && m["2026-12-15"][0] === 1400 && m["2026-12-15"][1] === 88, JSON.stringify(checks.slice(0, 4)));
ok("Jan 15 2027 lands on Friday Jan 15", !!m["2027-01-15"]);
ok("Feb 15 2027 (Presidents' Day) is paid Fri Feb 12 with no holiday setup", !!m["2027-02-12"] && !m["2027-02-15"]);

// ---- Safe to spend: a $20 refund tomorrow is not payday ----
await p.evaluate(async () => { const { __test } = await import("/js/app.js"); await __test.S.store.putTx({ date: "2026-12-19", label: "Refund", amount: 20, type: "income", categoryId: "refund", accountId: __test.data().accounts[0].id }); });
await sleep(300);
await tap('.tb[data-v="home"]'); await sleep(300);
let t = await appText();
ok("Home: next payday is Thu Dec 31, not the refund tomorrow", t.includes("until payday Thu, Dec 31"), t.slice(0, 300));
ok("Home: spent/income tiles say 'so far'", t.includes("Spent so far") && t.includes("Income so far") && t.includes("expected"));
await shot("home");

// ---- Summary screen ----
await tap('[data-act="openSummary"]'); await sleep(400);
t = await appText();
ok("Summary opens on December", t.includes("December 2026") && t.includes("Kept in December"), t.slice(0, 200));
ok("Summary shows paychecks with their hours", t.includes("Paychecks") && /Dec 15 pays Nov 26 – Dec 10 \(88 h\)/.test(t), t);
ok("Summary separates so far from expected", t.includes("Came in so far") && t.includes("expected"));
await shot("summary");
await tap('[data-act="lmonth"][data-v="-1"]'); await sleep(400);
t = await appText();
ok("Summary for November is final", t.includes("November 2026") && t.includes("Final"));
await tap('[data-act="actSeg"][data-v="list"]'); await sleep(250);
ok("Transactions tab still works", (await appText()).includes("Search") || (await p.locator('[data-inp="q"]').count()) === 1);

// ---- any emoji for a category ----
await tap('.tb[data-v="home"]'); await tap('.avatar[data-act="tab"]'); await sleep(300);
await tap('[data-act="editCategory"][data-id="food"]'); await sleep(300);
ok("category sheet has the big emoji list", (await p.locator('#sheet .epick .ebox button').count()) > 200);
await p.fill('#sheet [data-inp="emojiType"]', "🦄"); await sleep(150);
ok("typed emoji shows as the icon", (await p.locator("#sheet .epick .big1").innerText()) === "🦄");
await p.fill('#sheet [data-inp="emojiType"]', "abc"); await sleep(150);
ok("plain letters are ignored", (await p.locator("#sheet .epick .big1").innerText()) === "🦄");
await shot("category-emoji");
await tap('#sheet [data-act="saveCategory"]'); await sleep(400);
st = await store();
ok("category saved with 🦄", st.categories.food.emoji === "🦄", st.categories.food.emoji);
await tap('[data-act="editCategory"][data-id="gas"]'); await sleep(300);
await tap('#sheet [data-act="emojiPick"][data-v="🚙"]');
await tap('#sheet [data-act="saveCategory"]'); await sleep(400);
ok("category saved with a picked emoji from the big list", (await store()).categories.gas.emoji === "🚙");

// ---- holidays repeat every year ----
await tap('[data-act="editHolidays"]'); await sleep(300);
await p.locator('[data-inp="holRule"][data-v="juneteenth"]').uncheck(); await sleep(300);
await shot("holidays");
await tap('#sheet [data-act="closeSheet"]');
st = await store();
ok("holiday choice saved as yearly rules", Array.isArray(st.settings.holidayRules) && !st.settings.holidayRules.includes("juneteenth") && st.settings.holidayRules.includes("thanksgiving"), JSON.stringify(st.settings.holidayRules));
ok("no JavaScript errors", errors.length === 0, errors.join(" | "));
await browser.close();
console.log(results.join("\n")); console.log(`\n${results.length - failures} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
