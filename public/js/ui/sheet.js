import * as M from "../motion.js";
import * as D from "../desktop.js";
import { newId } from "../store.js";
import { $, PALETTE, S, activeAccounts, cat, data, esc, sortedCats, toast, val } from "./core.js";
import { render } from "./render.js";
import { txCatBlock } from "./tx-form.js";
import { emojiPicker } from "./emoji.js";

/* ============================== sheets ============================== */

export const DEL_LABEL = { delTx: "Delete Transaction", delRule: "Delete Repeating Item", delGoal: "Delete Goal", delDebt: "Delete Debt", delAccount: "Delete Account", delCategory: "Delete Category" };

export const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// iPhone (iOS 27): ✕ on the left, title in the middle, the main action as a round ✓ on the right,
// Delete as a red button at the end of the form. Computers keep macOS-style buttons along the bottom.

export function sheetIOS27(title, body, foot) {
  const t = document.createElement("template"); t.innerHTML = foot || "";
  const btns = [...t.content.querySelectorAll("button")];
  const primary = btns.find((b) => b.classList.contains("primary"));
  const del = btns.find((b) => b.classList.contains("del"));
  const others = btns.filter((b) => b !== primary && b !== del && b.dataset.act !== "closeSheet");
  let right = "";
  if (primary) {
    const label = primary.textContent.trim();
    const isCheck = /^(Save|Done|Add)$/i.test(label);
    primary.classList.add(isCheck ? "chk" : "cap");
    primary.setAttribute("aria-label", label);
    if (isCheck) primary.innerHTML = CHECK_SVG;
    right = primary.outerHTML;
  }
  const tail = others.map((b) => { b.classList.add("bigbtn", "ghost", "sheetmore"); return b.outerHTML; }).join("") +
    (del ? `<button class="sheetdel" data-act="${del.dataset.act}">${DEL_LABEL[del.dataset.act] || "Delete"}</button>` : "");
  return `<div class="grab"></div><div class="shead ios27"><button class="iconbtn" data-act="closeSheet" aria-label="Close">✕</button><h3>${title}</h3>${right || "<span></span>"}</div>
    <div class="sbody">${body}${tail}</div>`;
}

export function openSheet(title, body, foot, onOpen) {
  const sh = $("sheet");
  const ios27 = document.documentElement.classList.contains("ios") && !D.isDesk();
  sh.classList.toggle("ios27", ios27);
  sh.innerHTML = ios27 ? sheetIOS27(title, body, foot) : `<div class="grab"></div><div class="shead"><h3>${title}</h3><button class="iconbtn" data-act="closeSheet" aria-label="Close">✕</button></div>
    <div class="sbody">${body}</div>${foot ? `<div class="sfoot">${foot}</div>` : ""}`;
  sh.classList.add("open");
  if (D.paneMode()) { sh.setAttribute("aria-modal", "false"); D.paneOpened(sh); }   // desktop: details open in the right-hand pane, page stays usable
  else { sh.setAttribute("aria-modal", "true"); $("scrim").classList.add("open"); document.body.style.overflow = "hidden"; document.body.classList.add("sheet-open"); M.sheetOpened(); }
  sh.querySelector(".sbody").scrollTop = 0;
  M.syncThumbs(sh, false);
  if (D.isDesk()) { const f = sh.querySelector(".sbody input:not([type=hidden]):not([type=checkbox]):not([type=file]), .sbody select"); if (f && !f.readOnly) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30); }
  if (onOpen) onOpen(sh);
}

export function closeSheet() {
  const sh = $("sheet");
  sh.classList.remove("open"); $("scrim").classList.remove("open"); document.body.style.overflow = ""; document.body.classList.remove("sheet-open");
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  S.form = null;
  D.clearSelection();
  if (D.paneMode()) sh.innerHTML = D.paneEmpty();
}
// window crossed the desktop/pane size: move an open form between the pane and a dialog

export function onModeChange() {
  const sh = $("sheet"), open = sh.classList.contains("open");
  if (D.paneMode()) { $("scrim").classList.remove("open"); document.body.style.overflow = ""; document.body.classList.remove("sheet-open"); if (!open) sh.innerHTML = D.paneEmpty(); }
  else if (open) { $("scrim").classList.add("open"); document.body.style.overflow = "hidden"; document.body.classList.add("sheet-open"); }
  else if (sh.querySelector(".pane-empty")) sh.innerHTML = "";
  if (S.user && S.data) { S.restoreScroll = true; render(); }
}

export function seg(name, cur, opts) { return `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" class="${cur === v ? "on" : ""}" data-act="segPick" data-seg="${name}" data-v="${v}">${l}</button>`).join("")}</div>`; }

export function catGrid(kind, sel) {
  return `<div class="catgrid" data-grid="cat">${sortedCats(kind).map((c) => `<button type="button" class="${c.id === sel ? "on" : ""}" data-act="pickCat" data-v="${c.id}"><span class="e">${esc(c.emoji || "📦")}</span>${esc(c.name)}</button>`).join("")}<button type="button" class="newcat" data-act="newCatOpen" data-kind="${kind}" aria-label="Add a new category"><span class="e">＋</span>New</button></div><div id="newCatBox"></div>`;
}

export const NEWCAT_EMOJIS = ["☕","🍕","🍺","🎬","🏋️","🐶","👶","📚","🎓","🚌","🅿️","🧾","💇","🎁","🧰","🏥","✈️","🎮","💻","📦"];

export function newCatForm(kind) {
  const f = S.form;
  if (!f.ncEmoji) f.ncEmoji = NEWCAT_EMOJIS[0];
  return `<div class="card" style="margin:10px 0 0;background:var(--surface-2);border:none">
    <div class="fg" style="margin-bottom:10px"><label for="ncName">New ${kind === "income" ? "income" : "spending"} category</label>
      <input id="ncName" autocomplete="off" autocapitalize="words" maxlength="40" placeholder="e.g. Coffee, Pets, School" enterkeyhint="done"></div>
    <div class="fg" style="margin-bottom:10px"><span class="lab">Icon</span>${emojiPicker("ncEmoji", f.ncEmoji, NEWCAT_EMOJIS)}</div>
    <div class="btnrow" style="margin:0"><button type="button" class="bigbtn ghost small" data-act="newCatCancel">Cancel</button><button type="button" class="bigbtn small" data-act="newCatSave" data-kind="${kind}" id="ncSave">Add category</button></div>
    <p class="hint" style="font-size:12.5px;color:var(--text-3);margin:8px 2px 0">Rename, recolor or set a budget later in Settings → Categories.</p></div>`;
}

export async function newCatSave(kind) {
  const name = val("ncName").trim();
  if (!name) { toast("Give the category a name."); $("ncName").focus(); return; }
  const clash = data().categories.find((c) => c.kind === kind && c.name.trim().toLowerCase() === name.toLowerCase());
  if (clash) { S.form.categoryId = clash.id; $("fCatWrap").innerHTML = txCatBlock(); toast(`"${clash.name}" already exists, so it's selected.`); return; }
  const btn = $("ncSave"); if (btn) { btn.disabled = true; btn.textContent = "Adding…"; }
  const id = newId();
  const n = data().categories.length;
  try {
    await S.store.put("categories", id, { name, emoji: S.form.ncEmoji || "📦", color: PALETTE[n % PALETTE.length], kind, budget: 0, order: 900 + n });
    S.form.categoryId = id; S.form.ncEmoji = null;
    $("fCatWrap").innerHTML = txCatBlock();
    toast(`Added "${name}"`);
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = "Add category"; } toast("Couldn't add it: " + (e.code || e.message)); }
}

export function accPick(field, sel, exclude) {
  return `<div class="accpick" data-grid="${field}">${activeAccounts().filter((a) => a.id !== exclude).map((a) => `<button type="button" class="${a.id === sel ? "on" : ""}" data-act="pickAcc" data-field="${field}" data-v="${a.id}"><span class="cdot" style="background:${a.color}"></span>${esc(a.name)}</button>`).join("")}</div>`;
}
