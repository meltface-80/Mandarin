/* Settings → Audio Devices (app/audio-devices.js): the queue's handover, as the owner sets it (bug list item 570). */
/*
 * Under the devices, after a divider and with no title of its own, as Mallard has it (its transfer-prefs.js, items 219
 * and 220): Transfer Queue (last playing zone), Stop Transfer Zone Playing, Away from Home Transfer Queue and the
 * Default Home Zone. They are the server's (/api/settings/transfer, Playback/Handover.cs), followed by the Android app
 * as it leaves home and comes back; the app's Audio Devices (SettingsTransfer.kt) shows the same switches in the same
 * words (core Handover.WORDS = WORDS below; test/transfer-words.test.js holds them together).
 */
(() => {
  const devices = document.getElementById("devices-list");
  const block = devices && devices.closest(".settings-block");
  if (!block) return;

  const WORDS = {
    "out": "Transfer Queue (last playing zone)",
    "out.on": "Leaving home, its queue waits on this phone for Play.",
    "out.off": "Off: leaving home takes no zone's queue.",
    "stop": "Stop Transfer Zone Playing",
    "stop.on": "Yes: that zone then stops and its queue is cleared.",
    "stop.off": "No: that zone plays on and keeps its queue.",
    "in": "Away from Home Transfer Queue",
    "in.on": "Home again, the queue waits in the home zone for Play.",
    "in.off": "Off: home again, this phone stops and keeps its queue.",
    "home": "Default Home Zone",
    "home.note": "If that zone is playing, the queue stays on This phone.",
    "last": "Last playing zone",
    "info": "How a queue follows you. Leaving home's Wi-Fi, Mandarin takes the queue of the zone that played last, playing or not, onto This phone and waits for you to press Play. Coming home, This phone's queue goes back to a zone, again waiting for Play. The Mandarin server keeps these settings, so the web page and every phone share them.",
  };
  // Each switch's key in the screens contract (docs/specs/screens.json, settings-audio).
  const KEYS = { out: "settings-audio.transfer-out", stopHome: "settings-audio.transfer-stop", in: "settings-audio.transfer-in" };

  const name = (label, tip) => '<span class="settings-label" data-parity="settings-audio.name">' + esc(label) + (tip ? settingsInfo(WORDS.info, "settings-audio.info") : "") + "</span>";
  const toggle = (key, label, tip) => '<div class="settings-row">' + name(label, tip)
    + '<label class="switch" data-parity="' + KEYS[key] + '"><input type="checkbox" data-transfer="' + key + '" aria-label="' + esc(label) + '">'
    + '<span class="switch-track"><span class="switch-thumb"></span></span></label></div>'
    + '<div class="settings-note" data-parity="settings-audio.note" data-transfer-note="' + key + '"></div>';

  const divider = document.createElement("div");
  divider.className = "settings-divider";
  // Each switch a block of its own, as the other panes; the second of each pair dims while its first is off.
  const box = document.createElement("div");
  box.className = "transfer-prefs";
  box.innerHTML = '<div class="settings-block">' + toggle("out", WORDS.out, true) + "</div>"
    + '<div class="settings-block" data-transfer-dim="out">' + toggle("stopHome", WORDS.stop) + "</div>"
    + '<div class="settings-block">' + toggle("in", WORDS.in, true) + "</div>"
    + '<div class="settings-block" data-transfer-dim="in"><div class="settings-row">' + name(WORDS.home) + '<div class="settings-select-wrap">'
    + '<select class="settings-select" data-parity="settings-audio.transfer-home" data-transfer="homeRoom" aria-label="' + esc(WORDS.home) + '"></select>'
    + '<svg data-parity="settings-audio.caret" class="settings-caret" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
    + '</div></div><div class="settings-note" data-parity="settings-audio.note">' + esc(WORDS["home.note"]) + "</div></div>";
  block.after(divider, box);

  let p = { out: true, stopHome: false, in: true, homeRoom: "" };
  let zones = [];
  const el = (sel) => box.querySelector(sel);

  function draw() {
    for (const k of ["out", "stopHome", "in"]) el('[data-transfer="' + k + '"]').checked = p[k];
    el('[data-transfer-note="out"]').textContent = WORDS[p.out ? "out.on" : "out.off"];
    el('[data-transfer-note="stopHome"]').textContent = WORDS[p.stopHome ? "stop.on" : "stop.off"];
    el('[data-transfer-note="in"]').textContent = WORDS[p.in ? "in.on" : "in.off"];
    for (const [k, on] of [["out", p.out], ["in", p.in]]) {
      const d = el('[data-transfer-dim="' + k + '"]');
      d.style.opacity = on ? "" : "0.45";
      for (const c of d.querySelectorAll("input,select")) c.disabled = !on;
    }
    // The last zone that played, then every zone (core Handover.homeChoices; the page is no phone, so none is its own).
    const choices = [{ id: "", name: WORDS.last }, ...zones.filter((z) => z.id)];
    if (p.homeRoom && !choices.some((c) => c.id === p.homeRoom)) choices.push({ id: p.homeRoom, name: p.homeRoom });
    const sel = el('[data-transfer="homeRoom"]');
    sel.innerHTML = choices.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>").join("");
    sel.value = p.homeRoom;
  }

  const take = (j) => { p = { out: j.out !== false, stopHome: j.stopHome === true, in: j.in !== false, homeRoom: typeof j.homeRoom === "string" ? j.homeRoom : "" }; };

  async function load() {
    try {
      const [s, z] = await Promise.all([
        fetch("/api/settings/transfer", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/zones", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (s) take(s);
      if (z && Array.isArray(z.zones)) zones = z.zones.map((r) => ({ id: String(r.zone_id || ""), name: String(r.display_name || r.zone_id || "") }));
    } catch (e) { /* unreachable: the switches stay as they were */ }
    draw();
  }

  async function save(patch) {
    const before = p;
    p = { ...p, ...patch };
    draw();
    try {
      const r = await fetch("/api/settings/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "Couldn’t save that");
      take(j); draw();
    } catch (e) {
      p = before; draw();   // the server refused: don't show what isn't so
      if (window.__showToast) window.__showToast(e.message, "error");
    }
  }

  box.addEventListener("change", (e) => {
    const t = e.target;
    const k = t && t.dataset && t.dataset.transfer;
    if (k === "homeRoom") save({ homeRoom: t.value });
    else if (k) save({ [k]: !!t.checked });
  });
  // Asked each time the pane is shown (another device may have changed them), however it was opened: never on a page
  // that doesn't show it, as the Shelf's album frame (item 570).
  const view = block.closest(".settings-view");
  const shown = () => !!view && !view.classList.contains("hidden");
  let was = false;
  const look = () => { const now = shown(); if (now && !was) load(); was = now; };
  if (view) new MutationObserver(look).observe(view, { attributes: true, attributeFilter: ["class"] });
  draw();
  look();
})();
