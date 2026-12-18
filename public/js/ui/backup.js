import * as F from "../finance.js";
import { newId } from "../store.js";
import { $, APP_NAME, S, acc, cat, data, stripId, today } from "./core.js";

/* ------------------------------ import / export ------------------------------ */

export function readFile(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); }); }

export async function parseBackupFile(file) {
  let j;
  try { j = JSON.parse(await readFile(file)); } catch (e) { throw new Error("That file isn't a valid backup."); }
  if (j && j.app === APP_NAME && j.version) return { kind: "full", json: j, count: (j.transactions || []).length };
  if (j && Array.isArray(j.entries)) {
    const ds = j.entries.map((e) => e.date).filter(Boolean).sort();
    return { kind: "legacy", json: j, count: j.entries.length, from: ds[0], to: ds[ds.length - 1] };
  }
  throw new Error("This doesn't look like a backup from your tracker.");
}

export const LEGACY_CAT = { income: "income", car: "car", rent: "rent", credit: "credit", food: "food", gas: "gas", sub: "sub", misc: "misc", other: "other", cashapp: "cashapp", paypal: "paypal" };

export async function importLegacy(json, { mainId, xfer, cashappId, paypalId }) {
  const transfersFor = xfer ? { ...(cashappId ? { cashapp: cashappId } : {}), ...(paypalId ? { paypal: paypalId } : {}) } : null;
  const tx = F.mapLegacyBackup(json, { mainAccountId: mainId, categoryMap: LEGACY_CAT, transfersFor }).map((t) => ({ ...t, id: newId(), createdAt: Date.now() }));
  const d = data(), docs = [];
  // make sure Cash App / PayPal categories exist when kept as spending
  const need = new Set(tx.filter((t) => t.type === "expense").map((t) => t.categoryId));
  if (need.has("cashapp") && !d.categories.some((c) => c.id === "cashapp")) docs.push({ col: "categories", id: "cashapp", data: { name: "Sent to Cash App", emoji: "💸", color: "#AFA9EC", kind: "expense", budget: 0, order: 50 } });
  if (need.has("paypal") && !d.categories.some((c) => c.id === "paypal")) docs.push({ col: "categories", id: "paypal", data: { name: "Sent to PayPal", emoji: "🅿️", color: "#FAC775", kind: "expense", budget: 0, order: 51 } });
  await S.store.putMany({ tx, docs });
  return tx.length;
}

export async function importFull(j) {
  const docs = [];
  for (const col of ["accounts", "categories", "rules", "goals", "debts"]) for (const x of j[col] || []) docs.push({ col, id: x.id, data: stripId(x) });
  await S.store.putMany({ tx: j.transactions || [], docs });
  if (j.settings) await S.store.setSettings({ ...j.settings, onboarded: true });
}

export function download(name, text, type) {
  const blob = new Blob([text], { type });
  const file = typeof File !== "undefined" ? new File([blob], name, { type }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file], title: name }).catch(() => {});
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

export function exportJson() {
  const d = data();
  const j = { app: APP_NAME, version: 1, exportedAt: new Date().toISOString(), accounts: d.accounts, categories: d.categories, rules: d.rules, goals: d.goals, debts: d.debts, settings: d.settings, transactions: d.transactions };
  download(`${APP_NAME.toLowerCase()}-backup-${today()}.json`, JSON.stringify(j, null, 2), "application/json");
}

export function exportCsv() {
  const d = data(), rows = [["Date", "Description", "Type", "Category", "Account", "To account", "Amount", "Note"]];
  for (const t of d.transactions.slice().sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push([t.date, t.label, t.type, t.type === "transfer" ? "" : cat(t.categoryId).name, acc(t.accountId).name, t.toAccountId ? acc(t.toAccountId).name : "", (t.type === "expense" || t.type === "transfer" ? -t.amount : t.amount).toFixed(2), t.note || ""]);
  }
  const csv = rows.map((r) => r.map((f) => { const s = String(f ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",")).join("\n");
  download(`${APP_NAME.toLowerCase()}-transactions-${today()}.csv`, csv, "text/csv");
}
