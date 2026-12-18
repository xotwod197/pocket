import * as F from "../finance.js";
import * as M from "../motion.js";
import * as D from "../desktop.js";
import { $, APP_NAME, ICON, LS, S, activeAccounts, data, esc, memo, money, money0, today } from "./core.js";
import { viewHome } from "./home.js";
import { viewCalendar } from "./calendar.js";
import { viewActivity } from "./activity.js";
import { viewPlan } from "./plan.js";
import { viewSettings } from "./settings.js";
import { viewOnboarding, viewSignIn } from "./start.js";
import { openTxForm } from "./tx-form.js";

/* ============================== boot ============================== */

export function applyStyle() {
  const ios = LS.get("style", "ios") !== "classic";
  document.documentElement.classList.toggle("ios", ios);
  const light = document.querySelector('meta[name="theme-color"][media*="light"]'), dark = document.querySelector('meta[name="theme-color"][media*="dark"]');
  if (light) light.setAttribute("content", ios ? "#f2f2f7" : "#f7f6f3");
  if (dark) dark.setAttribute("content", ios ? "#000000" : "#161615");
}

export function applyTheme() {
  const t = LS.get("theme", "auto");
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
}

/* ============================== render ============================== */

export let shownMain = false;

export function render() {
  const app = $("app"), tabbar = $("tabbar");
  const keepScroll = window.scrollY;
  M.beforeRender(app);
  renderInner(app, tabbar, keepScroll);
  const main = !tabbar.hidden;
  D.setMain(main);
  const sb = $("sidebar");
  if (main && D.isDesk()) { sb.hidden = false; sb.innerHTML = viewSidebar(); } else if (!sb.hidden || sb.innerHTML) { sb.hidden = true; sb.innerHTML = ""; }   // phones never get sidebar buttons
  if (D.paneMode() && !$("sheet").classList.contains("open") && !$("sheet").querySelector(".pane-empty")) $("sheet").innerHTML = D.paneEmpty();
  if (main) M.syncLens(tabbar); else shownMain = false;
  M.afterRender(app, S.tab);
  D.afterRender(app);
}

/* ------------------------------ desktop sidebar (macOS) ------------------------------ */

export function viewSidebar() {
  const u = S.user, d = data(), bals = memo("bals", () => F.accountBalances(d, today()));
  const nav = (id, label, k) => `<button class="si${S.tab === id ? " on" : ""}" data-act="tab" data-v="${id}"${S.tab === id ? ' aria-current="page"' : ""}>${ICON[id]}<span class="t">${label}</span><span class="kbd">${D.MOD}${k}</span></button>`;
  const accs = activeAccounts().map((a) => `<button class="si" data-act="openAcctActivity" data-id="${a.id}" title="${esc(a.name)}"><span class="e">${esc(a.emoji || "🏦")}</span><span class="t">${esc(a.name)}</span><span class="d num ${bals[a.id] < 0 ? "exp" : ""}">${money0(bals[a.id])}</span></button>`).join("");
  const init = (u.displayName || "?").trim().charAt(0).toUpperCase();
  return `<div class="brand"><img src="icons/icon-192.png" alt=""><span>${APP_NAME}</span><span class="sp"></span><button class="newbtn" data-act="add" title="New transaction (${D.MOD}N)" aria-label="New transaction">＋</button></div>
    ${nav("home", "Home", 1)}${nav("calendar", "Calendar", 2)}${nav("activity", "Activity", 3)}${nav("plan", "Plan", 4)}
    ${accs ? `<div class="sh">Accounts</div>${accs}` : ""}
    <div class="grow"></div>
    <button class="si${S.tab === "settings" ? " on" : ""}" data-act="tab" data-v="settings">${ICON.settings}<span class="t">Settings</span><span class="kbd">${D.MOD},</span></button>
    <div class="me"><span class="av">${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : esc(init)}</span><span class="nm">${esc(u.displayName || u.email || "You")}</span></div>`;
}

export function renderInner(app, tabbar, keepScroll) {
  if (S.booting) { app.className = "wrap notabs"; app.innerHTML = `<div class="loading"><div class="spin"></div>Opening ${APP_NAME}…</div>`; tabbar.hidden = true; return; }
  if (!S.user) { tabbar.hidden = true; app.className = ""; app.innerHTML = viewSignIn(); return; }
  if (!S.data || !S.data.loaded) { tabbar.hidden = true; app.className = "wrap notabs"; app.innerHTML = `<div class="loading"><div class="spin"></div>Loading your money…</div>`; return; }
  if (!data().settings.onboarded && !data().accounts.length) { tabbar.hidden = true; app.className = "wrap notabs"; app.innerHTML = viewOnboarding(); return; }
  tabbar.hidden = false;
  app.className = "wrap";
  const views = { home: viewHome, calendar: viewCalendar, activity: viewActivity, plan: viewPlan, settings: viewSettings };
  app.innerHTML = (views[S.tab] || viewHome)();
  // the tab bar is built once and kept, so its lens can glide between tabs
  if (!tabbar.querySelector(".in")) { tabbar.innerHTML = viewTabbar(); M.bindTabbar(tabbar); }
  tabbar.querySelectorAll(".tb").forEach((b) => { const on = b.dataset.v === S.tab; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  if (S.tab === "calendar") M.attachCalendar($("calcard"));
  if (S.restoreScroll) { window.scrollTo(0, keepScroll); S.restoreScroll = false; }
  if (!shownMain) { shownMain = true; requestAnimationFrame(() => M.enterTab(app, 0));
    if (new URLSearchParams(location.search).has("new")) { history.replaceState(null, "", location.pathname + location.search.replace(/[?&]new(=[^&]*)?/, "").replace(/^&/, "?")); setTimeout(() => openTxForm(null, today()), 60); } }
}

export function viewTabbar() {
  const t = (id, label) => `<button class="tb${S.tab === id ? " on" : ""}" data-act="tab" data-v="${id}" aria-label="${label}">${ICON[id]}<span>${label}</span></button>`;
  return `<div class="in">${t("home", "Home")}${t("calendar", "Calendar")}<button class="tbadd" data-act="add" aria-label="Add transaction"><span>+</span></button>${t("activity", "Activity")}${t("plan", "Plan")}</div>`;
}
