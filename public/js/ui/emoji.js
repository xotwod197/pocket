// Emoji picker: a big grouped list, plus a box that takes ANY emoji typed or pasted from the keyboard.
import { esc } from "./core.js";

export const EMOJI_GROUPS = [
  ["Money", "💰 💵 💴 💶 💷 💸 💳 🪙 🏦 🧾 💹 📈 📉 🏧 🐷 💎 🤑 🧮 🪪 📊"],
  ["Food & drink", "🍔 🍕 🌮 🌯 🥗 🍣 🍜 🍝 🥪 🍟 🌭 🥡 🍱 🍛 🍗 🥩 🥓 🍳 🥞 🧇 🥐 🥯 🍞 🧀 🥚 🍎 🍌 🍇 🍓 🥑 🥦 🥕 🌽 🍿 🍩 🍪 🎂 🍰 🧁 🍦 🍫 🍬 ☕ 🍵 🧋 🥤 🧃 🍺 🍻 🍷 🍸 🍹 🥂 🍼"],
  ["Shopping", "🛒 🛍️ 👕 👖 👗 👟 👠 👜 🎒 🕶️ 💄 💍 ⌚ 📦 🏷️ 🧸 🪴 🧴 🧻 🧼 🧹 🧺 🪒 🧦"],
  ["Home & bills", "🏠 🏡 🏢 🔑 🛋️ 🛏️ 🚿 🛁 🪑 💡 🔌 🔋 📶 📡 💧 🔥 ❄️ 🛠️ 🧰 🔧 🔨 🪛 🗑️ 📬 🛡️ 📺 🌐 ☎️"],
  ["Getting around", "🚗 🚙 🛻 🚕 🚌 🚎 🚇 🚆 ✈️ 🛫 🚲 🛵 🏍️ ⛽ 🅿️ 🚦 🛞 🚘 🚢 ⛴️ 🗺️ 🧳 🚧 🪪"],
  ["Health & care", "💊 💉 🩺 🩹 🦷 👓 🏥 🧘 🏋️ 🚴 🏃 🧠 🫀 💇 💅 🧖 💆 🧴 🧽"],
  ["Family & gifts", "👶 🧒 👪 🐣 💒 💐 🎁 🎀 🎈 🎉 🎊 🎄 🎃 💌 🕯️ 🙏"],
  ["Fun", "🎮 🕹️ 🎬 🎟️ 🎭 🎤 🎧 🎵 🎸 🎹 📻 📷 📚 📖 🎨 🧩 ♟️ 🎲 🎯 🎳 ⚽ 🏀 🏈 ⚾ 🎾 🏐 ⛳ 🎣 🏕️ 🏖️ 🎢 🎰"],
  ["Work & school", "💼 🎓 🏫 📝 ✏️ 📎 🖊️ 💻 🖥️ ⌨️ 🖨️ 📱 📞 📅 🗂️ 📋 🧪 🔬 🏭 🧲 ⚙️"],
  ["Pets & nature", "🐶 🐱 🐾 🐟 🐦 🐴 🐢 🌱 🌳 🌸 🌻 ☀️ 🌙 ⭐ 🌈 🌊 ⛰️"],
  ["Symbols", "❓ ❗ ✅ ❌ 🔁 🔄 ↩️ ⚠️ 🔒 💯 🆕 🆓 🔔 📌 🏁 🚩 ❤️ 💙 💚 💛 🟢 🔵 🟣 🟠"]
].map(([name, list]) => ({ name, list: list.split(" ") }));

// One emoji, or null: takes the last character typed/pasted and keeps it only if it's an emoji (flags and keycaps too).
const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;
export function cleanEmoji(text) {
  const s = String(text || "").trim(); if (!s) return null;
  let parts;
  try { parts = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)].map((x) => x.segment); }
  catch (e) { parts = Array.from(s); }
  const last = parts[parts.length - 1];
  return last && EMOJI_RE.test(last) && last.length <= 16 ? last : null;
}

// field: which S.form property gets the emoji ("emoji" or "ncEmoji"); suggested: shown first
export function emojiPicker(field, current, suggested) {
  const groups = suggested && suggested.length ? [{ name: "Suggested", list: suggested }, ...EMOJI_GROUPS] : EMOJI_GROUPS;
  const seen = new Set();
  const grid = groups.map((g) => {
    const list = g.list.filter((e) => !seen.has(e) && seen.add(e));
    return list.length ? `<p class="egrp">${g.name}</p><div class="emojis">${list.map((e) => `<button type="button" class="${e === current ? "on" : ""}" data-act="emojiPick" data-field="${field}" data-v="${e}" aria-label="${e}">${e}</button>`).join("")}</div>` : "";
  }).join("");
  return `<div class="epick" data-field="${field}">
    <div class="ecur"><span class="big1" aria-hidden="true">${esc(current || "📦")}</span>
      <input type="text" data-inp="emojiType" data-field="${field}" placeholder="Type any emoji" aria-label="Type or paste any emoji" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></div>
    <div class="ebox">${grid}</div>
    <p class="hint" style="margin:8px 2px 0">Not here? Tap “Type any emoji” and use the emoji keyboard (🌐 or 😀) to pick any emoji at all.</p></div>`;
}

// show the chosen emoji in its picker and highlight it if it's in the list
export function showEmoji(picker, e) {
  if (!picker) return;
  const big = picker.querySelector(".big1"); if (big) big.textContent = e;
  picker.querySelectorAll(".ebox button").forEach((b) => b.classList.toggle("on", b.dataset.v === e));
}
