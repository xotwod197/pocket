import * as F from "./finance.js";
import * as M from "./motion.js";
import * as D from "./desktop.js";
import { DemoStore, FirebaseStore, isConfigured } from "./store.js";
import { firebaseConfig } from "./firebase-config.js";
import { $, LS, S, TAB_ORDER, activeAccounts, cat, data, esc, fmtDate, holidayRules, holidays, money, parseAmt, pickInGrid, resetMemo, toast, today, val } from "./ui/core.js";
import { shiftMonth } from "./ui/calendar.js";
import { listResults } from "./ui/activity.js";
import { finishOnboarding } from "./ui/start.js";
import { applyStyle, applyTheme, render } from "./ui/render.js";
import { accPick, closeSheet, newCatForm, newCatSave, onModeChange, openSheet, seg } from "./ui/sheet.js";
import { deleteTx, deleteTxNow, duplicateTx, occSave, occSkip, openOccurrence, openTxForm, refreshTxForm, saveTx, skipOccNow, txCatBlock } from "./ui/tx-form.js";
import { deleteRule, freqExtra, jobEstimate, jobFreqExtra, jobPayFields, jobWindowFields, openJobForm, openRuleForm, saveJob, saveRule } from "./ui/repeat-form.js";
import { openBudgets, openDebtForm, openGoalAdd, openGoalForm, saveBudgets, saveDebt, saveGoal, saveGoalAdd } from "./ui/plan-forms.js";
import { catDelGo, catDelHint, deleteAccount, deleteCategory, holList, holRuleRows, openAccountForm, openCategoryForm, openHolidays, saveAccount, saveCategory, setHolidayRules, setHolidays } from "./ui/setup-forms.js";
import { exportCsv, exportJson, importFull, importLegacy, parseBackupFile } from "./ui/backup.js";
import { cleanEmoji, showEmoji } from "./ui/emoji.js";

applyStyle();

applyTheme();

async function boot() {
  const demo = new URLSearchParams(location.search).has("demo") || LS.get("mode", "") === "demo";
  // Always use the firebaseapp.com address: sign-in on iPhone is most reliable there.
  if (isConfigured(firebaseConfig) && location.hostname.endsWith(".web.app")) {
    location.replace("https://" + location.hostname.replace(/\.web\.app$/, ".firebaseapp.com") + location.pathname + location.search);
    return;
  }
  if (!demo && isConfigured(firebaseConfig)) {
    try { S.store = new FirebaseStore(firebaseConfig); await S.store.ready; }
    catch (e) { S.bootError = e; S.store = null; }
  }
  if (!S.store) S.store = new DemoStore();
  S.booting = false;
  S.store.onAuth(onAuth);
  render();
}

function onAuth(user) {
  S.user = user;
  S.profileChecked = false;
  if (S.unsub) { S.unsub(); S.unsub = null; }
  S.data = null;
  if (user) {
    S.unsub = S.store.subscribe((snap) => {
      S.data = snap; S.ver++; resetMemo();
      if (snap.error) toast("Sync problem: " + (snap.error.code || snap.error.message || "unknown"));
      if (snap.loaded && !S.profileChecked && S.store.kind === "firebase") {
        S.profileChecked = true;
        if (!snap.profile || snap.profile.email !== user.email || snap.profile.photo !== user.photoURL) S.store.setProfile({ name: user.displayName || "", email: user.email || "", photo: user.photoURL || "" }).catch(() => {});
      }
      render();
    });
  }
  render();
}

const ACT = {
  tab: (ds) => {
    const prev = S.tab; S.tab = ds.v; if (ds.v !== "settings") LS.set("tab", ds.v); if (ds.v === "calendar") { const t = today(); S.vy = +t.slice(0, 4); S.vm = +t.slice(5, 7); S.sel = t; }
    render(); window.scrollTo(0, 0);
    if (prev !== ds.v) { M.haptic(); M.enterTab($("app"), Math.sign(TAB_ORDER.indexOf(ds.v) - TAB_ORDER.indexOf(prev))); }
  },
  add: (ds) => openTxForm(null, ds.date || (S.tab === "calendar" ? S.sel : today())),
  signin: async () => { try { await S.store.signIn(); } catch (e) { if (e && e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") toast("Sign-in failed: " + (e.code || e.message)); } },
  demo: async () => { LS.set("mode", "demo"); if (S.store.kind !== "demo") { S.store = new DemoStore(); S.store.onAuth(onAuth); } await S.store.signIn(); },
  signout: async () => { if (!confirm(S.store.kind === "demo" ? "Leave the demo? Demo data stays on this device." : "Sign out?")) return; LS.set("mode", ""); S.tab = "home"; LS.set("tab", "home"); await S.store.signOut(); if (S.store.kind === "demo" && isConfigured(firebaseConfig)) location.reload(); },
  deleteAll: async () => {
    if (!confirm("Delete ALL your data? This can't be undone.\n\nTip: back up first in Settings → Back up everything.")) return;
    if (prompt('Type DELETE to confirm') !== "DELETE") return toast("Cancelled");
    await S.store.deleteEverything(); S.onb = null; toast("All data deleted");
  },
  closeSheet: () => closeSheet(),
  toastAct: async () => { const f = S.undo; S.undo = null; $("toast").classList.remove("show"); if (f) await f(); },
  goPlan: (ds) => { S.tab = "plan"; S.planSeg = ds.v; LS.set("tab", "plan"); LS.set("planSeg", ds.v); render(); window.scrollTo(0, 0); },
  planSeg: (ds) => { const keys = ["budgets", "bills", "goals", "debts", "pay"], dir = Math.sign(keys.indexOf(ds.v) - keys.indexOf(S.planSeg)); S.planSeg = ds.v; LS.set("planSeg", ds.v); S.restoreScroll = true; render(); if (dir) { M.haptic(); M.slideContent($("app"), dir, 2); } },
  actSeg: (ds) => { const order = ["list", "summary", "insights"], dir = Math.sign(order.indexOf(ds.v) - order.indexOf(S.actSeg)); S.actSeg = ds.v; S.restoreScroll = true; render(); if (dir) { M.haptic(); M.slideContent($("app"), dir, 2); } },
  month: (ds) => { shiftMonth(+ds.v); M.slideIn(document.querySelector("#calcard .cal"), +ds.v); },
  lmonth: (ds) => { let y = S.ly, m = S.lm + +ds.v; if (m > 12) { m = 1; y++; } if (m < 1) { m = 12; y--; } S.ly = y; S.lm = m; render(); M.slideContent($("app"), +ds.v); },
  selDay: (ds) => { const v = ds.v; if (v.slice(0, 7) !== F.ymd(S.vy, S.vm, 1).slice(0, 7)) { S.vy = +v.slice(0, 4); S.vm = +v.slice(5, 7); } const changed = S.sel !== v; S.sel = v; S.restoreScroll = true; render(); if (changed) M.pop(document.querySelector(".day.sel .dn")); },
  goToday: () => { const t = today(); S.vy = +t.slice(0, 4); S.vm = +t.slice(5, 7); S.sel = t; render(); window.scrollTo(0, 0); },
  calAcc: (ds) => { S.calAcc = ds.v; S.restoreScroll = true; render(); },
  fType: (ds) => { S.fType = ds.v; S.restoreScroll = true; render(); },
  toggleSched: () => { S.showSched = !S.showSched; S.restoreScroll = true; render(); },
  openSummary: () => { const prev = S.tab, t = today(); S.tab = "activity"; S.actSeg = "summary"; LS.set("tab", "activity"); S.ly = +t.slice(0, 4); S.lm = +t.slice(5, 7); render(); window.scrollTo(0, 0); if (prev !== "activity") M.enterTab($("app"), 1); },
  openAcctActivity: (ds) => { S.tab = "activity"; S.actSeg = "list"; S.fAcc = ds.id; const t = today(); S.ly = +t.slice(0, 4); S.lm = +t.slice(5, 7); render(); window.scrollTo(0, 0); },
  editTx: (ds) => openTxForm(ds.id),
  dupTx: (ds) => duplicateTx(ds.id),
  installApp: async () => { if (await D.promptInstall()) toast("Pocket is installed"); S.restoreScroll = true; render(); },
  openOcc: (ds) => openOccurrence(ds.id),
  saveTx, delTx: deleteTx, occSave, occSkip,
  editRule: (ds) => openRuleForm(ds.id), saveRule, delRule: deleteRule,
  editJob: (ds) => openJobForm(ds.id), saveJob,
  editBudgets: openBudgets, saveBudgets,
  editGoal: (ds) => openGoalForm(ds.id), saveGoal, delGoal: async () => { if (!confirm("Delete this goal?")) return; await S.store.remove("goals", S.form.id); closeSheet(); toast("Deleted"); },
  goalAdd: (ds) => openGoalAdd(ds.id), saveGoalAdd,
  editDebt: (ds) => openDebtForm(ds.id), saveDebt, delDebt: async () => { if (!confirm("Delete this debt?")) return; await S.store.remove("debts", S.form.id); closeSheet(); toast("Deleted"); },
  editAccount: (ds) => openAccountForm(ds.id), saveAccount, delAccount: deleteAccount,
  editCategory: (ds) => openCategoryForm(ds.id), saveCategory, delCategory: deleteCategory, catDelGo,
  editHolidays: openHolidays,
  stubToggle: (ds, el) => { const box = $("jStub"); if (!box) return; box.hidden = !box.hidden; el.textContent = box.hidden ? "Work it out from a pay stub" : "Hide pay stub"; el.setAttribute("aria-expanded", String(!box.hidden)); if (!box.hidden) $("jStubG").focus(); },
  holAdd: async () => { const v = val("hNew"); if (!v) return toast("Pick a date."); await setHolidays([...(data().settings.holidays || []), v]); $("hList").innerHTML = holList(); $("hNew").value = ""; },
  holDel: async (ds) => { await setHolidays((data().settings.holidays || []).filter((h) => h !== ds.v)); $("hList").innerHTML = holList(); },
  addUSHolidays: async () => { await setHolidayRules(F.FEDERAL_HOLIDAYS); toast("Federal holidays on, every year"); },
  holPreset: async (ds) => { await setHolidayRules(ds.v === "federal" ? F.FEDERAL_HOLIDAYS : []); const el = $("hRules"); if (el) el.innerHTML = holRuleRows(); },
  theme: (ds) => { LS.set("theme", ds.v); applyTheme(); render(); },
  style: (ds) => { LS.set("style", ds.v); applyStyle(); S.restoreScroll = true; render(); },
  exportJson, exportCsv,
  onbDone: finishOnboarding,
  segPick: (ds, el) => {
    const row = el.closest(".seg");
    if (row) { row.querySelectorAll(":scope > button").forEach((b) => b.classList.toggle("on", b === el)); M.syncThumbs(row.parentElement, true); M.haptic(); }
    const f = S.form; if (!f) return;
    if (ds.seg === "type") { f.type = ds.v; f.categoryId = null; if (ds.v === "transfer" && !f.toAccountId) f.toAccountId = (activeAccounts().find((a) => a.id !== f.accountId) || {}).id || null; refreshTxForm();
      if ($("fKindWrap")) $("fKindWrap").innerHTML = f.type === "expense" ? `<div class="fg"><span class="lab">Type</span>${seg("rkind", f.rkind || "bill", [["bill", "Bill"], ["subscription", "Subscription"]])}</div>` : ""; }
    if (ds.seg === "rkind") f.rkind = ds.v;
    if (ds.seg === "ckind") f.ckind = ds.v;
    if (ds.seg === "payType") { f.payType = ds.v; $("jPayFields").innerHTML = jobPayFields({ payType: ds.v, hours: 40, tax: 20 }, null); $("jWinWrap").innerHTML = jobWindowFields(null); jobEstimate(); }
    M.syncThumbs($("sheet"), true);
  },
  pickCat: (ds, el) => { pickInGrid(el); S.form.categoryId = ds.v; },
  newCatOpen: (ds) => { const box = $("newCatBox"); if (!box) return; box.innerHTML = newCatForm(ds.kind); setTimeout(() => { const i = $("ncName"); if (i) { i.focus(); i.scrollIntoView({ block: "center", behavior: "smooth" }); } }, 50); },
  newCatCancel: () => { const box = $("newCatBox"); if (box) box.innerHTML = ""; },
  newCatSave: (ds) => newCatSave(ds.kind),
  ncEmoji: (ds, el) => { const g = el.closest("[data-grid]"); if (g) g.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === el)); S.form.ncEmoji = ds.v; },
  pickAcc: (ds, el) => {
    pickInGrid(el); S.form[ds.field] = ds.v;
    if (ds.field === "accountId" && S.form.type === "transfer") { if (S.form.toAccountId === ds.v) S.form.toAccountId = null; $("fToWrap").innerHTML = `<div class="fg"><span class="lab">To</span>${accPick("toAccountId", S.form.toAccountId, S.form.accountId)}</div>`; }
  },
  pickEmoji: (ds, el) => { pickInGrid(el); S.form.emoji = ds.v; },
  emojiPick: (ds, el) => { if (!S.form) return; S.form[ds.field] = ds.v; showEmoji(el.closest(".epick"), ds.v); const i = el.closest(".epick").querySelector("input"); if (i) i.value = ""; },
  pickColor: (ds, el) => { pickInGrid(el); S.form.color = ds.v; }
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  if (el.tagName === "BUTTON" || el.getAttribute("role") === "button") e.preventDefault();
  Promise.resolve(f(el.dataset, el, e)).catch((err) => toast("Something went wrong: " + (err.code || err.message)));
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target && e.target.id === "ncName") { e.preventDefault(); const b = $("ncSave"); if (b) b.click(); return; }
  if (e.key === "Escape" && $("sheet").classList.contains("open")) closeSheet();
  if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("role") === "button") { e.preventDefault(); e.target.click(); }
});

$("scrim").addEventListener("click", closeSheet);

let qTimer = null;

const INP = {
  q: (el) => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = el.value; const r = $("listResults"); if (r) r.innerHTML = listResults(); else render(); }, 200); },
  fAcc: (el) => { S.fAcc = el.value; S.restoreScroll = true; render(); },
  fCat: (el) => { S.fCat = el.value; S.restoreScroll = true; render(); },
  onbOn: (el) => { S.onb.accounts[+el.dataset.i].on = el.checked; render(); },
  onbBal: (el) => { S.onb.accounts[+el.dataset.i].bal = el.value; },
  onbXfer: (el) => { S.onb.xfer = el.checked; },
  onbFile: async (el) => { const f = el.files[0]; if (!f) return; try { S.pendingImport = await parseBackupFile(f); render(); } catch (e) { toast(e.message); } },
  importFile: async (el) => {
    const f = el.files[0]; el.value = ""; if (!f) return;
    try {
      const p = await parseBackupFile(f);
      if (p.kind === "full") { if (!confirm(`Restore ${p.count} transactions and all settings from this backup? Items with the same ID are replaced.`)) return; await importFull(p.json); toast("Backup restored"); return; }
      const accs = activeAccounts(); if (!accs.length) return toast("Add an account first.");
      S.form = { kind: "import", p };
      openSheet("Import old tracker", `<div class="banner good">${p.count} entries · ${fmtDate(p.from, { month: "short", day: "numeric", year: "numeric" })} – ${fmtDate(p.to, { month: "short", day: "numeric", year: "numeric" })}</div>
        <div class="fg"><label for="impAcc">Put them in</label><select id="impAcc">${accs.map((a) => `<option value="${a.id}" ${a.type === "checking" ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></div>
        <div class="toggle"><div class="tx">Cash App & PayPal entries are transfers<small>Moves that money into those accounts instead of counting it as spent</small></div><label class="sw"><input type="checkbox" id="impX"><span></span></label></div>
        <p class="hint" style="font-size:12.5px;color:var(--text-3)">Importing the same file twice will add duplicates.</p>`,
        `<button data-act="closeSheet">Cancel</button><button class="primary" id="impGo">Import</button>`);
      $("impGo").onclick = async () => {
        const find = (re) => (activeAccounts().find((a) => re.test(a.name)) || {}).id;
        const n = await importLegacy(p.json, { mainId: val("impAcc"), xfer: $("impX").checked, cashappId: find(/cash ?app/i), paypalId: find(/^paypal$/i) || find(/paypal(?!.*sav)/i) });
        closeSheet(); toast(`Imported ${n} entries`);
      };
    } catch (e) { toast(e.message); }
  },
  holRule: async (el) => { const cur = new Set(holidayRules()); if (el.checked) cur.add(el.dataset.v); else cur.delete(el.dataset.v); await setHolidayRules([...cur]); },
  emojiType: (el) => { const e = cleanEmoji(el.value); if (!e || !S.form) return; S.form[el.dataset.field] = e; showEmoji(el.closest(".epick"), e); },
  haptics: (el) => { LS.set("haptics", el.checked); M.setHaptics(el.checked); if (el.checked) M.haptic(); },
  cdTo: () => catDelHint(),
  buffer: (el) => { clearTimeout(qTimer); qTimer = setTimeout(() => S.store.setSettings({ buffer: parseAmt(el.value) || 0 }), 600); },
  freq: (el) => { S.form.freq = el.value; $("freqExtra").innerHTML = freqExtra(S.form.id ? data().rules.find((r) => r.id === S.form.id) : null); },
  jobFreq: (el) => { S.form.freq = el.value; $("freqExtra").innerHTML = jobFreqExtra(null); $("jWinWrap").innerHTML = jobWindowFields(null); $("jStartLab").textContent = el.value === "biweekly" || el.value === "weekly" ? "Next payday" : "Starting"; jobEstimate(); },
  jobEst: () => jobEstimate(),
  jobStub: () => { const t = F.taxFromStub(parseAmt(val("jStubG")), parseAmt(val("jStubN"))); if (t !== null) { $("jTax").value = t; jobEstimate(); } },
  goalAcct: (el) => { $("gSavedWrap").hidden = !!el.value; },
  debtExtra: (el) => { S.debtExtra = { ...(S.debtExtra || {}), [el.dataset.id]: +el.value }; S.restoreScroll = true; render(); },
  labelSuggest: (el) => {
    if (!S.form || S.form.kind !== "tx" || S.form.id) return;
    const s = F.suggestCategory(data(), el.value);
    if (s && s.categoryId && s.type === S.form.type && s.categoryId !== S.form.categoryId) {
      S.form.categoryId = s.categoryId; $("fCatWrap").innerHTML = txCatBlock();
      if (s.accountId && activeAccounts().some((a) => a.id === s.accountId)) { S.form.accountId = s.accountId; document.querySelectorAll('[data-grid="accountId"] button').forEach((b) => b.classList.toggle("on", b.dataset.v === s.accountId)); }
      if (!$("fAmt").value && s.amount) $("fAmt").value = s.amount;
    }
  }
};

document.addEventListener("input", (e) => { const el = e.target.closest("[data-inp]"); if (el && INP[el.dataset.inp] && el.type !== "file" && el.type !== "checkbox") INP[el.dataset.inp](el); });

document.addEventListener("change", (e) => { const el = e.target.closest("[data-inp]"); if (el && INP[el.dataset.inp] && (el.type === "file" || el.type === "checkbox")) INP[el.dataset.inp](el); });

// keep "today" fresh if the app stays open past midnight

let lastDay = today();

setInterval(() => { if (today() !== lastDay) { lastDay = today(); resetMemo(); render(); } }, 60000);

document.addEventListener("visibilitychange", () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); resetMemo(); render(); } });

M.setHaptics(LS.get("haptics", true));

M.init({
  onTab: (v) => ACT.tab({ v }),
  shiftMonth: (n) => shiftMonth(n),
  onDeleteTx: deleteTxNow,
  onSkipOcc: skipOccNow,
  closeSheet: () => closeSheet(),
  canGoBack: () => S.tab === "settings" && !!S.user,
  goBack: () => ACT.tab({ v: "home" })
});

M.bindSheet($("sheet"), $("scrim"));

function deskMenu(el) {
  const a = el.dataset.act, id = el.dataset.id, d = data();
  if (a === "editTx") {
    const t = d.transactions.find((x) => x.id === id); if (!t) return null;
    return { title: esc(t.label || cat(t.categoryId).name) + " · " + money(t.amount), items: [
      { label: "Edit…", key: "↩", run: () => openTxForm(id) },
      { label: "Duplicate", run: () => duplicateTx(id) },
      "-",
      { label: "Delete", danger: true, run: () => deleteTxNow(id) }] };
  }
  if (a === "openOcc") return { title: "Repeating item", items: [
    { label: "Change This One…", run: () => openOccurrence(id) },
    { label: "Skip This Date", run: () => skipOccNow(id) }] };
  if (a === "openAcctActivity" || a === "editAccount") {
    const ac = d.accounts.find((x) => x.id === id); if (!ac) return null;
    return { title: esc(ac.name), items: [
      { label: "Show Activity", run: () => ACT.openAcctActivity({ id }) },
      { label: "Edit Account…", run: () => openAccountForm(id) }] };
  }
  if (a === "editRule") return { title: "Bill", items: [{ label: "Edit…", run: () => openRuleForm(id) }] };
  if (a === "editGoal" || a === "goalAdd") return { title: "Goal", items: [{ label: "Edit…", run: () => openGoalForm(id) }, { label: "Add Money…", run: () => openGoalAdd(id) }] };
  if (a === "editDebt") return { title: "Debt", items: [{ label: "Edit…", run: () => openDebtForm(id) }] };
  if (a === "editCategory") return { title: "Category", items: [{ label: "Edit…", run: () => openCategoryForm(id) }] };
  return null;
}

D.init({
  act: (name, ds) => ACT[name] && Promise.resolve(ACT[name](ds || {})).catch((err) => toast("Something went wrong: " + (err.code || err.message))),
  find: () => {
    if (!S.user || !S.data) return;
    if (S.tab !== "activity" || S.actSeg !== "list") { const prev = S.tab; S.tab = "activity"; S.actSeg = "list"; LS.set("tab", "activity"); render(); window.scrollTo(0, 0); if (prev !== "activity") M.enterTab($("app"), 1); }
    const q = document.querySelector('[data-inp="q"]'); if (q) { q.focus(); q.select(); }
  },
  monthKey: (dir) => {
    if (!S.user || !S.data || ($("sheet").classList.contains("open") && !D.paneMode())) return false;
    if (S.tab === "calendar") { ACT.month({ v: dir }); return true; }
    if (S.tab === "activity") { ACT.lmonth({ v: dir }); return true; }
    return false;
  },
  canUndo: () => !!S.undo && $("toast").classList.contains("show"),
  menuFor: deskMenu,
  onModeChange,
  onInstallChange: () => { if (S.tab === "settings" && S.user && S.data) { S.restoreScroll = true; render(); } }
});

export const __test = { S, ACT, INP, render, data, toast };

boot();
