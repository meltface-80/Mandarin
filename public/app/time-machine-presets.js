/* ------------------------------------------------------------------ */
/*  Settings → Audio Time Machine's presets (bug list item 614): six   */
/*  boxes across the top of the pane, in Home's tiles' sleeves, 1 to   */
/*  6 or the name each is given. A tap on one holding settings loads   */
/*  them, a long press (a right click) saves the pane's settings into  */
/*  it under a name; an empty one saves on a tap. The one in use is    */
/*  lit. Every setting but where Time Drift has got to; kept on the    */
/*  server (/api/settings/time-machine/preset, TimeMachinePresets.cs). */
/* ------------------------------------------------------------------ */

// The box being saved into while the name is asked for (0–5); null while the dialog is shut.
let tmPresetSlot = null;

/** A box's words: its name, or its number. */
function tmPresetName(p, i) {
  return (p && p.name) || String(i + 1);
}

/** The six boxes from the server's state ({ presets, preset }), the one in use lit. */
function paintTmPresets(state) {
  const row = document.getElementById("tm-presets");
  if (!row || !state) return;
  const boxes = Array.isArray(state.presets) ? state.presets : [null, null, null, null, null, null];
  row.textContent = "";
  boxes.forEach((p, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tm-tile tm-preset" + (p ? "" : " is-empty") + (state.preset === i + 1 ? " is-on" : "");
    b.dataset.parity = "settings-timemachine.preset";
    b.setAttribute("aria-label", (p ? "Load preset " : "Save to preset ") + tmPresetName(p, i));
    b.setAttribute("aria-pressed", String(state.preset === i + 1));
    const name = document.createElement("span");
    name.className = "tm-name";
    name.textContent = tmPresetName(p, i);
    b.appendChild(name);
    if (p && p.name) {
      const n = document.createElement("span");
      n.className = "tm-count";
      n.textContent = String(i + 1);
      b.appendChild(n);
    }
    b.addEventListener("click", () => (p ? sendTmPreset({ slot: i + 1 }, tmPresetName(p, i) + " loaded") : askTmPreset(i)));
    addLongPress(b, () => askTmPreset(i));
    row.appendChild(b);
  });
}

/** [ask] sent; the answer drawn as the pane's, Home's tiles read again, [said] told. A refusal is said. */
async function sendTmPreset(ask, said) {
  try {
    const r = await fetch("/api/settings/time-machine/preset", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ask)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || "Couldn't keep the preset");
    tmSettings = j;
    paintTmSettings();
    if (window.__loadTimeMachine) window.__loadTimeMachine();
    settingsToast(said);
  } catch (e) {
    settingsToast(e.message, "error");
    loadTmSettings();
  }
}

/** The name asked for, to save the pane's settings into box [i]: its name now offered, all of it chosen to type over. */
function askTmPreset(i) {
  const ov = document.getElementById("tm-preset-overlay"), input = document.getElementById("tm-preset-name");
  const title = document.getElementById("tm-preset-title");
  if (!ov || !input || !title) return;
  const p = tmSettings && Array.isArray(tmSettings.presets) ? tmSettings.presets[i] : null;
  tmPresetSlot = i;
  title.textContent = "Save to preset " + (i + 1) + (p ? "?" : "");
  input.value = (p && p.name) || "";
  input.placeholder = String(i + 1);
  ov.classList.remove("hidden");
  input.focus();
  input.select();
}

/** The dialog shut; [save] keeps the settings under the name typed. */
function closeTmPreset(save) {
  const ov = document.getElementById("tm-preset-overlay"), input = document.getElementById("tm-preset-name");
  const i = tmPresetSlot;
  tmPresetSlot = null;
  if (ov) ov.classList.add("hidden");
  if (!save || i === null || !input) return;
  const name = input.value.trim();
  sendTmPreset({ slot: i + 1, save: true, name }, "Saved to preset " + (name || i + 1));
}

(function initTmPresets() {
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
  on("tm-preset-cancel", "click", () => closeTmPreset(false));
  on("tm-preset-save", "click", () => closeTmPreset(true));
  on("tm-preset-overlay", "click", (e) => { if (e.target instanceof Element && e.target.classList.contains("confirm-backdrop")) closeTmPreset(false); });
  on("tm-preset-name", "keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); closeTmPreset(true); }
    else if (e.key === "Escape") closeTmPreset(false);
  });
})();
