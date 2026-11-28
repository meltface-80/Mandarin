/* ------------------------------------------------------------------ */
/*  Why these picks (item 550, Rouen's smart-picks-why.js): the Smart  */
/*  Picks screen's Why these picks opens a sheet that lists the day's  */
/*  starting artists by genre, each with its score and what it came    */
/*  from (whole albums played, the last 90 days and all time; tracks   */
/*  played on their own; "reduced: widely played" where a famous       */
/*  artist counts a quarter), then the artists next in line, and the   */
/*  numbers the scores are made with. Read from GET                    */
/*  /api/smart-picks/why, the last build's. The screens contract's     */
/*  picks-why (docs/specs/screens.json); the app draws it natively     */
/*  (PicksWhySheet.kt, its words from core's PicksWhy).                */
/* ------------------------------------------------------------------ */

/** An element of the sheets: [tag] with [cls], its contract key [key] (none: none), and [text]. */
function pickSheetEl(tag, cls, key, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (key) e.dataset.parity = key;
  if (text != null) e.textContent = text;
  return e;
}

/** The sheet's title and ✕ keyed as the contract has them ([title], [close]; openLibSheet keys its own sheets only). */
function pickSheetKeys(body, title, close) {
  const sheet = body.closest(".lib-sheet");
  const h = sheet && sheet.querySelector(".lib-sheet-head h3");
  const x = sheet && sheet.querySelector(".lib-sheet-head .icon-btn");
  if (h) h.dataset.parity = title;
  if (x) x.dataset.parity = close;
}

/** [v] and [one] or [many] after it: "1 seed", "3 seeds". */
function whyCount(v, one, many) { return v + " " + (v === 1 ? one : many); }

/** What one starting artist scored on, in words. */
function whySeedParts(s) {
  const parts = [];
  if (s.via === "owned") parts.push("among the artists you own most of (not enough listening yet)");
  else if (s.via === "more") parts.push("you asked for more from this artist (Tune)");
  else {
    if (s.albumPlays) parts.push(whyCount(s.albumPlays, "whole-album play", "whole-album plays") + " (" + s.recentPlays + " in the last 90 days)");
    if (s.tracks) parts.push(whyCount(s.tracks, "day", "days") + " of its tracks played on their own");
    if (s.hub) parts.push("reduced: widely played");
  }
  if (s.used === false) parts.push("not found on MusicBrainz, so not used");
  return parts.join("; ");
}

/** The words under the list: how a score is made, with the build's numbers. */
function whyNumbers(k) {
  return (k.halfLifeDays == null ? "Every whole album played counts 1, however long ago (Listening window: All time); "
    : `A whole album played counts 0.5, and up to 1 when recent (half-life ${k.halfLifeDays} days); `)
    + `an album's plays are square-rooted, so one record played often doesn't drown out the rest. A track played on its own counts ${k.track} of an album play, `
    + "once a day, weighed by age the same way, and all of an artist's together count no more than its albums' plays would. "
    + `A widely played artist counts ${Math.round((k.hub || 0) * 100)}% of its score. A genre with ${Math.round((k.minShare || 0) * 100)}% of your listening has a seed at least.`;
}

/** The sheet's content from the server's Why ([w]: null before the first build), drawn into [body]. */
function drawPicksWhy(body, w) {
  body.textContent = "";
  if (!w) { body.appendChild(pickSheetEl("p", "why-dim", "picks-why.intro", "Why these picks appears after the next daily build.")); return; }
  body.appendChild(pickSheetEl("p", "why-dim", "picks-why.intro", "Built " + new Date(w.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    + ". Smart Picks starts from these artists of yours, shared out by genre as you listen, and looks for artists near them on ListenBrainz."));
  if ((w.tuned || []).length) body.appendChild(pickSheetEl("p", "why-tuned", "picks-why.tuned", "Tuned: " + w.tuned.join("; ") + "."));
  const byGenre = new Map();
  for (const s of w.seeds || []) {
    const g = s.via === "owned" ? "Not enough listening yet" : s.via === "more" ? "More from (Tune)" : (s.genre || "Other");
    if (!byGenre.has(g)) byGenre.set(g, []);
    byGenre.get(g).push(s);
  }
  for (const [g, list] of byGenre) {
    body.appendChild(pickSheetEl("h4", "why-genre", "picks-why.genre", g + " · " + whyCount(list.length, "seed", "seeds")));
    for (const s of list) {
      const seed = pickSheetEl("div", "why-seed", "picks-why.seed");
      seed.appendChild(pickSheetEl("div", "why-seed-name", null, s.name + (s.decade && s.decade !== "unknown" ? " · " + s.decade : "") + (s.via === "owned" ? "" : " · score " + s.score)));
      const albums = (s.albums || []).map(a => a.title).filter(Boolean);
      seed.appendChild(pickSheetEl("div", "why-dim", null, whySeedParts(s)));
      if (albums.length) seed.appendChild(pickSheetEl("div", "why-dim", null, albums.join(", ")));
      body.appendChild(seed);
    }
  }
  if ((w.left || []).length) body.appendChild(pickSheetEl("p", "why-dim", "picks-why.left", "Next in line, not chosen today: " + w.left.map(x => x.name + " (" + x.score + ")").join(", ")));
  body.appendChild(pickSheetEl("p", "why-dim why-small", "picks-why.numbers", whyNumbers(w.numbers || {})));
}

/** Why these picks: the sheet, read afresh each time it opens. */
function openPicksWhy() {
  openLibSheet("Why these picks", async (body) => {
    pickSheetKeys(body, "picks-why.title", "picks-why.close");
    body.classList.add("why-body");
    const said = (t) => { body.textContent = ""; body.appendChild(pickSheetEl("p", "why-dim", "picks-why.intro", t)); };
    said("Reading…");
    let r;
    try { r = await fetch("/api/smart-picks/why", { cache: "no-store" }); }
    catch (e) { said("Mandarin could not be reached."); return; }
    if (!r.ok) { said(`Couldn't read why these picks (HTTP ${r.status}).`); return; }
    try { drawPicksWhy(body, (await r.json()).why); }
    catch (e) { said("Couldn't read why these picks: " + e.message); }
  });
}
