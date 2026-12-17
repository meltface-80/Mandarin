"use strict";
/*
 * The page's small things from the audit of 2026-12 (bug list item 645), each held here on the part itself:
 *   - an album that fails to open after another has been opened leaves the other's Play / Queue row alone
 *     (public/app/album-open.js);
 *   - Listening History shows the newest search's answer, whichever comes back last (public/app/listen-history.js);
 *   - one helper makes text safe for HTML, quotes included, and every part uses it (public/app/safe-text.js);
 *   - a service's link is set only when it is a web address (setWebLink, the same).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const APP = path.join(__dirname, "..", "public", "app");
const src = (name) => fs.readFileSync(path.join(APP, name), "utf8");
const safe = vm.runInNewContext(src("safe-text.js") + "\n;({ escapeHtml, setWebLink })", { URL });

/* An element as far as these parts use one. */
function el() {
  const classes = new Set(), attrs = {};
  return {
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)),
      contains: c => classes.has(c), toggle: (c, on) => { if (on === undefined ? !classes.has(c) : on) classes.add(c); else classes.delete(c); }
    },
    style: {}, dataset: {}, innerHTML: "", textContent: "", value: "", scrollTop: 0,
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, appendChild() {},
    setAttribute(k, v) { attrs[k] = String(v); }, getAttribute: k => (k in attrs ? attrs[k] : null), removeAttribute(k) { delete attrs[k]; },
    get href() { return attrs.href || ""; }, set href(v) { attrs.href = String(v); }
  };
}

/* A promise and the hands that settle it. */
function later() {
  let resolve, reject;
  const p = new Promise((y, n) => { resolve = y; reject = n; });
  return { p, resolve, reject };
}
const tick = () => new Promise(r => setImmediate(r));

test("an album that fails after another was opened leaves the other's Play / Queue row as it is", async () => {
  const byId = {};
  const asked = [];
  const ctx = {
    document: { body: el(), getElementById: id => (byId[id] = byId[id] || el()), querySelectorAll: () => [] },
    sessionStorage: { setItem() {} },
    albumNav: { current: null, take: () => null, paint() {} },
    modal: el(), modalTitle: el(), modalActs: el(), modalTracks: el(), modalImg: el(),
    setModalArtist() {}, resetMoreSections() {}, setModalSource() {}, resetBooklets() {}, setModalAmbient() {},
    fetchAlbumDetail: (album) => { const l = later(); asked.push({ album, ...l }); return l.p; },
    fetchAlbumExtras: () => Promise.resolve(),
    escapeHtml: safe.escapeHtml, isPhoneAlbum: () => false, showToast() {}, closeModal() {}, loadQueue() {},
    albumSelectMode: false, exitAlbumSelectMode() {}, exitTrackSelectMode() {},
    currentAlbum: null, currentSource: null, currentSourceZoneId: null, currentDetailFilter: null, activeFilter: null,
    npReturn: null, selectedZoneId: null
  };
  ctx.window = ctx;
  vm.runInNewContext(src("album-open.js"), ctx);
  const a = { offset: 1, title: "A" }, b = { offset: 2, title: "B" };
  ctx.openAlbum(a, {});
  ctx.openAlbum(b, {});
  // B's answer comes first and draws its row; then A's fails (slow, or gone).
  ctx.modalActs.innerHTML = "B's Play / Queue";
  asked[1].resolve();
  await tick();
  asked[0].reject(new Error("That album is no longer in the library"));
  await tick();
  assert.strictEqual(ctx.modalActs.innerHTML, "B's Play / Queue");
  // The album still open failing says so, as before.
  ctx.openAlbum(b, {});
  asked[2].reject(new Error("Couldn't load"));
  await tick();
  assert.strictEqual(ctx.modalActs.innerHTML, '<div class="modal-error" data-parity="album.notice">Couldn&#39;t load</div>');
});

test("Listening History shows the newest search's answer, whichever comes back last", async () => {
  const list = el(), grid = el();
  grid.dataset.wall = "listen-history";
  grid.querySelector = (s) => (s === ".history-list" ? list : null);
  const answers = [];
  const ctx = {
    grid, escapeHtml: safe.escapeHtml, showToast() {},
    fetch: () => { const l = later(); answers.push(l); return l.p; }
  };
  ctx.window = ctx;
  const h = vm.runInNewContext(src("listen-history.js") + "\n;({ draw: drawHistoryList, ask: q => { historyQuery = q; } })", ctx);
  const answer = (titles) => ({ ok: true, json: async () => ({ share: 90, entries: titles.map(t => ({ kind: "album", title: t, artist: "X", tracks: 9, at: 0 })) }) });

  // "b", then "be": the answer to "be" comes first, then the older one to "b".
  h.ask("b"); const first = h.draw();
  h.ask("be"); const second = h.draw();
  answers[1].resolve(answer(["Beggars Banquet"]));
  await second;
  answers[0].resolve(answer(["Bad", "Beggars Banquet", "Blue"]));
  await first;
  assert.match(list.innerHTML, /Beggars Banquet/);
  assert.doesNotMatch(list.innerHTML, /Blue/, "the older search's answer, come last, isn't drawn: " + list.innerHTML);

  // Nor an older one that failed.
  h.ask("bl"); const third = h.draw();
  h.ask("blu"); const fourth = h.draw();
  answers[3].resolve(answer(["Blue"]));
  await fourth;
  answers[2].reject(new Error("offline"));
  await third;
  assert.match(list.innerHTML, /history-title[^>]*>Blue</);
  assert.doesNotMatch(list.innerHTML, /Couldn/);
});

test("one helper makes text safe for HTML, quotes included, and every part uses it", () => {
  assert.strictEqual(safe.escapeHtml(`<a href="x" title='y'>Tom & Jerry</a>`),
    "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;Tom &amp; Jerry&lt;/a&gt;");
  assert.strictEqual(safe.escapeHtml(null), "");
  assert.strictEqual(safe.escapeHtml(undefined), "");
  assert.strictEqual(safe.escapeHtml(0), "0");
  // No part keeps an escaper of its own (there were nine, five of them leaving ' as it was).
  const parts = src("parts.txt").split("\n").map(l => l.trim()).filter(l => l.startsWith("app/") && l.endsWith(".js") && l !== "app/safe-text.js");
  const own = parts.filter(p => /\.replace\(\/\[&<>/.test(fs.readFileSync(path.join(APP, "..", p), "utf8")));
  assert.deepStrictEqual(own, [], "parts escaping HTML their own way");
});

test("a service's link is set only when it is a web address", () => {
  for (const url of ["https://pitchfork.com/reviews/albums/x/", "http://en.wikipedia.org/wiki/Blue", "HTTPS://link.tidal.com/ABCDE"]) {
    const a = el();
    assert.strictEqual(safe.setWebLink(a, url), true, url);
    assert.strictEqual(a.getAttribute("href"), url);
  }
  for (const url of ["javascript:alert(1)", " javascript:alert(1)", "data:text/html,<b>x</b>", "/api/x", "pitchfork.com/x", "", null, undefined, 7]) {
    const a = el();
    a.href = "https://was.here/";
    assert.strictEqual(safe.setWebLink(a, url), false, String(url));
    assert.strictEqual(a.getAttribute("href"), null, String(url) + ": no address left on it");
  }
});
