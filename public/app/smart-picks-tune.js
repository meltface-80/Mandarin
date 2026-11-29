/* ------------------------------------------------------------------ */
/*  Tune (item 550, Rouen's smart-picks-tune.js): a sheet with the     */
/*  Listening window and Adventure (five stops each), your genres and  */
/*  the decades you play (each Never / Less / As I listen / More), and */
/*  the artists set to More from or Never start from; Reset puts it    */
/*  back to "As I listen", Save keeps it and rebuilds today's picks    */
/*  (shown, never added). A pick's own Tune lists the artists it came  */
/*  from, each More from / Never start from. Opened from the Smart     */
/*  Picks screen and Settings → Smart Picks. /api/smart-picks/tune.    */
/*  The screens contract's picks-tune and pick-tune; the app draws     */
/*  them natively (PicksTuneSheet.kt).                                 */
/* ------------------------------------------------------------------ */

const TUNE_LEVELS = [["never", "Never"], ["less", "Less"], ["as", "As I listen"], ["more", "More"]];
/** tune.js defaultTune: As I listen. */
function tuneDefault() { return { window: 2, adventure: 4, genres: {}, decades: {}, more: [], never: [] }; }

/** GET [url], or POST [body] to it: its JSON, or what went wrong, said. */
async function tuneCall(url, body) {
  let r;
  try {
    r = await fetch(url, body === undefined ? { cache: "no-store" }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (e) { throw new Error("Mandarin could not be reached.", { cause: e }); }
  // An answer that isn't JSON is said below by its status.
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error((j && j.error) || "HTTP " + r.status);
  return j;
}

/** Genres and decades listed: those of your listening, then any set before that are no longer among them. */
function tuneItems(view, draft, group) {
  const listed = (view[group] || []).slice();
  for (const k of Object.keys(draft[group] || {})) if (!listed.some(x => x.name === k)) listed.push({ name: k, share: 0 });
  return listed;
}

/** A five-stop slider, [key] its draft's field and [parity] its contract key, drawn into [box]. */
function tuneSlider(box, draft, key, parity, label, stops) {
  const said = pickSheetEl("div", "tune-label", "picks-tune.stop", label + ": " + stops[draft[key]]);
  const input = pickSheetEl("input", "tune-range", parity);
  Object.assign(input, { type: "range", min: "0", max: "4", step: "1", value: String(draft[key]) });
  input.setAttribute("aria-label", label);
  input.setAttribute("aria-valuetext", stops[draft[key]]);
  input.addEventListener("input", () => {
    draft[key] = Number(input.value);
    said.textContent = label + ": " + stops[draft[key]];
    input.setAttribute("aria-valuetext", stops[draft[key]]);
  });
  const ends = pickSheetEl("div", "tune-ends");
  ends.append(pickSheetEl("span", null, "picks-tune.ends", stops[0]), pickSheetEl("span", null, "picks-tune.ends", stops[4]));
  box.append(said, input, ends);
}

/** The Tune sheet's content, drawn again on each change. */
function drawTune(body, view, draft, redraw) {
  body.textContent = "";
  body.appendChild(pickSheetEl("p", "why-dim", "picks-tune.intro",
    "Where Smart Picks starts from, and how far it goes. Left at 3 months, Far and “As I listen”, it works as it does untuned."));
  tuneSlider(body, draft, "window", "picks-tune.window", "Listening window", view.windows);
  tuneSlider(body, draft, "adventure", "picks-tune.adventure", "Adventure", view.adventures);
  for (const [group, title, none] of [["genres", "Genres", "None yet: they come from whole albums played."], ["decades", "Decades", "None yet."]]) {
    body.appendChild(pickSheetEl("h4", "why-genre", "picks-tune.group", title));
    const items = tuneItems(view, draft, group);
    if (!items.length) body.appendChild(pickSheetEl("p", "why-dim", "picks-tune.none", none));
    for (const it of items) {
      const cur = (draft[group] || {})[it.name] || "as";
      body.appendChild(pickSheetEl("div", "tune-item", "picks-tune.item", it.name + (it.share ? " " + Math.round(it.share * 100) + "%" : "")));
      const row = pickSheetEl("div", "tune-chips");
      row.setAttribute("role", "radiogroup");
      row.setAttribute("aria-label", it.name);
      for (const [lv, word] of TUNE_LEVELS) {
        const b = pickSheetEl("button", "pick-block tune-chip" + (cur === lv ? " on" : ""), "picks-tune.level", word);
        b.type = "button";
        b.setAttribute("role", "radio");
        b.setAttribute("aria-checked", String(cur === lv));
        b.addEventListener("click", () => {
          draft[group] = Object.assign({}, draft[group]);
          if (lv === "as") delete draft[group][it.name]; else draft[group][it.name] = lv;
          redraw();
        });
        row.appendChild(b);
      }
      body.appendChild(row);
    }
  }
  for (const [which, title] of [["more", "More from"], ["never", "Never start from"]]) {
    body.appendChild(pickSheetEl("h4", "why-genre", "picks-tune.group", title));
    const list = draft[which] || [];
    if (!list.length) body.appendChild(pickSheetEl("p", "why-dim", "picks-tune.none", "None. A pick's Tune button adds one."));
    for (const name of list) {
      const row = pickSheetEl("div", "tune-person");
      const x = pickSheetEl("button", "pick-block", "picks-tune.remove", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Remove " + name);
      x.addEventListener("click", () => { draft[which] = draft[which].filter(n => n !== name); redraw(); });
      row.append(pickSheetEl("span", null, "picks-tune.person", name), x);
      body.appendChild(row);
    }
  }
}

/** Tune Smart Picks: read, drawn, kept on Save. */
function openPicksTune() {
  let view = null, draft = null, note = null, save = null, body = null;
  const redraw = () => {
    const y = body.scrollTop;
    drawTune(body, view, draft, redraw);
    body.appendChild(note);
    body.scrollTop = y;
  };
  openLibSheet("Tune Smart Picks", async (b) => {
    body = b;
    pickSheetKeys(body, "picks-tune.title", "picks-tune.close");
    note = pickSheetEl("p", "tune-note", "picks-tune.note");
    note.setAttribute("role", "status");
    body.appendChild(pickSheetEl("p", "why-dim", "picks-tune.intro", "Reading…"));
    try { view = await tuneCall("/api/smart-picks/tune"); }
    catch (e) { body.textContent = ""; body.appendChild(pickSheetEl("p", "why-dim", "picks-tune.intro", "Couldn't read Tune: " + e.message)); return; }
    draft = JSON.parse(JSON.stringify(view.tune));
    redraw();
    if (save) save.disabled = false;
  }, (foot, close) => {
    const reset = pickSheetEl("button", "pick-block", "picks-tune.reset", "Reset");
    save = pickSheetEl("button", "pick-add", "picks-tune.save", "Save");
    reset.type = save.type = "button";
    save.disabled = true;   // until Tune is read
    reset.addEventListener("click", () => {
      if (!view) return;
      draft = tuneDefault();
      redraw();
      note.textContent = "Back to “As I listen”. Save to keep it.";
    });
    save.addEventListener("click", async () => {
      if (!draft) return;
      save.disabled = true;
      save.textContent = "Saving…";
      note.textContent = "";
      try {
        const j = await tuneCall("/api/smart-picks/tune", { tune: draft });
        note.textContent = j.note || "Saved.";
        setTimeout(close, 1600);
      } catch (e) { note.textContent = "Couldn't save: " + e.message; save.disabled = false; }
      save.textContent = "Save";
    });
    foot.append(reset, save);
  });
}

/** A pick's own Tune ([artist]): the artists it came from, each More from / Never start from. */
function openPickTune(artist) {
  openLibSheet("Tune: " + artist, async (body) => {
    pickSheetKeys(body, "pick-tune.title", "pick-tune.close");
    const intro = (t) => { body.textContent = ""; body.appendChild(pickSheetEl("p", "why-dim", "pick-tune.intro", t)); };
    intro("Reading…");
    let seeds = [], view = null;
    try {
      const why = (await tuneCall("/api/smart-picks/why")).why;
      const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
      const entry = why && (why.picks || []).find(p => same(p.artist, artist));
      seeds = entry ? entry.seeds : [];
      // Each one's More / Never as the server matches names, never guessed here.
      if (seeds.length) view = await tuneCall("/api/smart-picks/tune?names=" + encodeURIComponent(JSON.stringify(seeds)));
    } catch (e) { intro("Couldn't read this pick's starting artists: " + e.message); return; }
    if (!seeds.length) { intro("Where this pick came from is kept from the next build on. Rebuild today's picks, or use All Tune settings."); return; }
    const note = pickSheetEl("p", "tune-note", "pick-tune.note");
    note.setAttribute("role", "status");
    const draw = () => {
      intro(artist + " was suggested because you play " + seeds.join(" and ") + ". Each change rebuilds today's picks.");
      const states = view.states || {};
      for (const name of seeds) {
        body.appendChild(pickSheetEl("div", "tune-item", "pick-tune.seed", name));
        const row = pickSheetEl("div", "tune-chips");
        for (const [as, key, label] of [["more", "pick-tune.more", "More from " + name], ["never", "pick-tune.never", "Never start from " + name]]) {
          const on = states[name] === as;
          const b = pickSheetEl("button", "pick-block tune-chip" + (on ? " on" : ""), key, label);
          b.type = "button";
          b.setAttribute("aria-pressed", String(on));
          b.addEventListener("click", async () => {
            // One change at a time: two in flight could answer out of order.
            for (const x of body.querySelectorAll(".tune-chip")) x.disabled = true;
            note.textContent = "Saving…";
            try {
              view = await tuneCall("/api/smart-picks/tune/artist", { name, as: on ? "none" : as, names: seeds });
              draw();
              note.textContent = view.note || "Saved.";
            } catch (e) {
              note.textContent = "Couldn't save: " + e.message;
              for (const x of body.querySelectorAll(".tune-chip")) x.disabled = false;
            }
          });
          row.appendChild(b);
        }
        body.appendChild(row);
      }
      body.appendChild(note);
    };
    draw();
  }, (foot, close) => {
    const all = pickSheetEl("button", "pick-block", "pick-tune.all", "All Tune settings");
    all.type = "button";
    all.addEventListener("click", () => { close(); openPicksTune(); });
    foot.appendChild(all);
  });
}
