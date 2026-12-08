// @ts-check
/*
 * share-card-prefs.js — Settings → Setup → UI Settings → Genres on the share card (bug list item 566, as Mallard's
 * Appearance switch, its items 199 and 212): the server's switch (/api/settings/share-card { genres }, on until switched
 * off since item 584; ShareCardSettings.cs), which the Android app's UI Settings reads and writes too, so both draw the same card. The
 * card reads it from its own answer, /api/album/extras's card.genres (app/share-card.js cardFields), so nothing here
 * touches the card.
 */
(function shareCardPrefs() {
  "use strict";
  const toggle = /** @type {HTMLInputElement | null} */ (document.getElementById("share-card-genres"));
  if (!toggle) return;
  /** @param {string} words @param {string} [kind] */
  const toast = (words, kind) => { const t = /** @type {any} */ (window).__showToast; if (typeof t === "function") t(words, kind); };

  /** The switch as the server has it; unreachable, as it was. @returns {Promise<void>} */
  async function read() {
    try {
      const r = await fetch("/api/settings/share-card", { cache: "no-store" });
      if (r.ok) /** @type {HTMLInputElement} */ (toggle).checked = (await r.json()).genres !== false;
    } catch (e) { /* unreachable (offline): the switch as it was */ }
  }

  toggle.addEventListener("change", async () => {
    const want = toggle.checked;
    try {
      const r = await fetch("/api/settings/share-card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ genres: want }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      toggle.checked = (await r.json()).genres === true;
      toast(toggle.checked ? "The share card carries the genres" : "The share card leaves the genres out");
    } catch (e) {
      toggle.checked = !want;   // not saved: the switch back as it was
      toast("Couldn't change the share card: " + (e instanceof Error ? e.message : String(e)), "error");
    }
  });
  // Asked again as UI Settings opens (another device may have switched it), and once now.
  document.addEventListener("click", (e) => {
    const t = /** @type {any} */ (e.target);
    if (t && t.closest && t.closest('.settings-nav-item[data-pane="ui"]')) read();
  });
  if (!document.documentElement.classList.contains("embed-album")) read();
})();
