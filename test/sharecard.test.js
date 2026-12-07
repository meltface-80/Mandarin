"use strict";
/*
 * The share card (public/sharecard.js), drawn in a browser: the duck as a
 * rounded-square brass tile inside the pane's bottom-right corner (v0.7.5)
 * — on the glass, not on the card's border — and nothing there without a logo;
 * the glass the whole card (item 387), no rim of the softened cover round it.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Browser, findBrowser } = require("./browser-harness");

const PUBLIC = path.join(__dirname, "..", "public");
const PAGE = `<!doctype html><meta charset="utf-8"><body><script src="/sharecard.js"></script></body>`;

test("the share card carries the duck tile inside its bottom-right corner", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)", timeout: 60000 }, async () => {
  const srv = http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    if (p === "/") { res.setHeader("Content-Type", "text/html"); return res.end(PAGE); }
    try {
      res.setHeader("Content-Type", p.endsWith(".png") ? "image/png" : "application/javascript");
      res.end(fs.readFileSync(path.join(PUBLIC, p)));
    } catch (e) { res.statusCode = 404; res.end(); }
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const b = await Browser.launch({ width: 800, height: 600 });
  try {
    const page = await b.page(`http://127.0.0.1:${srv.address().port}/`);
    const r = await page.eval(`(async () => {
      const draw = async (logoUrl) => {
        // A white sleeve: the worst case for anything drawn over the pane.
        const sleeve = document.createElement("canvas"); sleeve.width = sleeve.height = 400;
        sleeve.getContext("2d").fillStyle = "#fff"; sleeve.getContext("2d").fillRect(0, 0, 400, 400);
        const blob = await ShareCard.render({ coverUrl: sleeve.toDataURL(), logoUrl, wordmarkUrl: null, title: "White Sky", artist: "Peter Green", releaseRaw: "1982", label: "Sanctuary" });
        const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
        const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
        const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0);
        const px = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
        // The tile: 96 px, 32 px in from the card's bottom-right (the pane is the whole card, item 387).
        const cx = img.width - 32 - 48, cy = img.height - 32 - 48;
        // Its ground near the top-left, clear of the drawing; the duck's bill; the outline at the left edge; the corner cut off.
        return { w: img.width, h: img.height, ground: px(cx - 34, cy - 34), duck: px(cx - 18, cy + 12), edge: px(cx - 47, cy), corner: px(cx - 47, cy - 47), outside: px(cx - 56, cy - 56), border: px(img.width - 10, img.height - 10),
          // At one height, beside the card's left edge and in the glass above the cover: the same shade, no rim.
          rim: px(6, 60), glass: px(300, 60), cornerPx: px(2, 2) };
      };
      return { with: await draw("/icons/duck-tile.png"), without: await draw(null) };
    })()`);
    assert.deepEqual(page.errors, []);
    assert.equal(r.with.w, 1200); assert.equal(r.with.h, 600);
    const dark = ([R, G, B]) => R < 40 && G < 40 && B < 40;
    const brass = ([R, G, B]) => R > 140 && G > 110 && B < 130 && R > B + 40;
    assert.ok(dark(r.with.ground), "the tile's ground is dark at its top-left, where the drawing is not: " + r.with.ground);
    assert.ok(brass(r.with.duck), "the duck is brass at its bill: " + r.with.duck);
    // The outline is a pixel and a half wide and blends with the pane at its edge: a brass tint is enough.
    const brassish = ([R, G, B]) => R > 110 && R > B + 30 && G > B;
    assert.ok(brassish(r.with.edge), "the outline is brass: " + r.with.edge);
    assert.ok(!dark(r.with.corner) && !brass(r.with.corner), "the corner is rounded off: the pane shows there: " + r.with.corner);
    assert.ok(!dark(r.with.outside), "just outside the tile is the pane, not the tile: " + r.with.outside);
    assert.ok(!dark(r.with.border), "nothing on the card's border: " + r.with.border);
    assert.ok(!dark(r.without.ground), "no logo given, no tile: " + r.without.ground);
    // The glass reaches the card's edges (item 387): at its edge the same shade as inside it, no lighter rim of the cover.
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 4);
    assert.ok(near(r.without.rim, r.without.glass), `the card's edge as shaded as the glass: ${r.without.rim} by ${r.without.glass}`);
    assert.ok(near(r.without.cornerPx, r.without.glass), `its corner too, no rounded pane corner: ${r.without.cornerPx} by ${r.without.glass}`);
  } finally { await b.close(); srv.close(); }
});

// The service's mark and Pitchfork's score on the card's cover (item 565): a Qobuz album's mark at the cover's top right,
// the album page's in proportion (a 47 chip 13.5 in on the 464 cover, a 27 glyph); the score moved to its top left.
const MARKED = `<!doctype html><meta charset="utf-8"><body><script src="/cover-mark.js"></script><script src="/sharecard.js"></script></body>`;
test("the share card wears a Qobuz album's mark at its cover's top right, and the score at its top left (item 565)", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)", timeout: 60000 }, async () => {
  const srv = http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    if (p === "/") { res.setHeader("Content-Type", "text/html"); return res.end(MARKED); }
    try { res.setHeader("Content-Type", "application/javascript"); res.end(fs.readFileSync(path.join(PUBLIC, p))); } catch (e) { res.statusCode = 404; res.end(); }
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const b = await Browser.launch({ width: 800, height: 600 });
  try {
    const page = await b.page(`http://127.0.0.1:${srv.address().port}/`);
    const r = await page.eval(`(async () => {
      const draw = async (extra) => {
        // A white sleeve, so whatever is drawn on the cover shows against it.
        const sleeve = document.createElement("canvas"); sleeve.width = sleeve.height = 400;
        sleeve.getContext("2d").fillStyle = "#fff"; sleeve.getContext("2d").fillRect(0, 0, 400, 400);
        const blob = await ShareCard.render(Object.assign({ coverUrl: sleeve.toDataURL(), logoUrl: null, wordmarkUrl: null, title: "White Sky", artist: "Peter Green", releaseRaw: "1982" }, extra));
        const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
        const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
        const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0);
        const px = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
        // The cover: 464 square at 56, 68 on a 600 card. The mark: from 459.3 to 506.5 across, 81.5 to 128.7 down;
        // the Q's ring at 483, 97. The score: from 70 across, 82 to 136 down.
        return { h: img.height, chip: px(462, 105), ring: px(483, 97), beyond: px(512, 105), below: px(483, 134), score: px(74, 109), right: px(500, 105) };
      };
      return { qobuz: await draw({ source: "qobuz", score: 8.5 }), own: await draw({ score: 8.5 }), tidal: await draw({ source: "tidal" }) };
    })()`);
    assert.deepEqual(page.errors, []);
    assert.equal(r.qobuz.h, 600);
    const white = ([R, G, B]) => R > 235 && G > 235 && B > 235;
    const chip = ([R, G, B]) => R < 150 && G < 150 && B < 150 && R > 60;   // rgba(10, 14, 20, .62) over a white sleeve
    const dark = ([R, G, B]) => R < 40 && G < 40 && B < 40;
    assert.ok(chip(r.qobuz.chip), "the mark's chip at the cover's top right: " + r.qobuz.chip);
    assert.ok(white(r.qobuz.ring), "the Q's ring in white on it: " + r.qobuz.ring);
    assert.ok(white(r.qobuz.beyond) && white(r.qobuz.below), `the chip no bigger than the album page's proportion: ${r.qobuz.beyond} ${r.qobuz.below}`);
    assert.ok(chip(r.tidal.chip), "Tidal's too: " + r.tidal.chip);
    assert.ok(white(r.own.chip) && white(r.own.right), `a file of the library wears none, and the score is not at the top right: ${r.own.chip} ${r.own.right}`);
    assert.ok(dark(r.qobuz.score) && dark(r.own.score), `the score on its own dark ground at the cover's top left: ${r.qobuz.score} ${r.own.score}`);
  } finally { await b.close(); srv.close(); }
});

// The album's genres under the artist (item 566, as Mallard's items 199 and 212): translucent chips from the words' left
// edge, 24 under the artist; none drawn without them. On a 600 card (a white sleeve; "White Sky" by Peter Green, 1982):
// the words' block 188 tall, 262 with a row of chips, centred on the 464 cover from 68, so the chips are 381 to 431 down.
const GENRES = `<!doctype html><meta charset="utf-8"><body><script src="/sharecard-genres.js"></script><script src="/sharecard.js"></script></body>`;
test("the share card carries the album's genres on chips under the artist (item 566)", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)", timeout: 60000 }, async () => {
  const srv = http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    if (p === "/") { res.setHeader("Content-Type", "text/html"); return res.end(GENRES); }
    try { res.setHeader("Content-Type", "application/javascript"); res.end(fs.readFileSync(path.join(PUBLIC, p))); } catch (e) { res.statusCode = 404; res.end(); }
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const b = await Browser.launch({ width: 800, height: 600 });
  try {
    const page = await b.page(`http://127.0.0.1:${srv.address().port}/`);
    const r = await page.eval(`(async () => {
      const draw = async (genres) => {
        const sleeve = document.createElement("canvas"); sleeve.width = sleeve.height = 400;
        sleeve.getContext("2d").fillStyle = "#fff"; sleeve.getContext("2d").fillRect(0, 0, 400, 400);
        const blob = await ShareCard.render({ coverUrl: sleeve.toDataURL(), logoUrl: null, wordmarkUrl: null, title: "White Sky", artist: "Peter Green", releaseRaw: "1982", genres });
        const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
        const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
        const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0);
        const px = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
        // The chip's left end, clear of its words; the glass beside the words' edge; under the chips.
        return { h: img.height, chip: px(568, 406), glass: px(545, 406), under: [px(568, 440), px(545, 440)], above: [px(568, 377), px(545, 377)] };
      };
      return { with: await draw(["Rock", "Indie"]), without: await draw([]) };
    })()`);
    assert.deepEqual(page.errors, []);
    assert.equal(r.with.h, 600, "still the 600 card");
    const lighter = (a, b) => a.every((v, i) => v >= b[i] + 15);
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 4);
    assert.ok(lighter(r.with.chip, r.with.glass), `a translucent chip under the artist: ${r.with.chip} on the glass's ${r.with.glass}`);
    assert.ok(near(...r.with.above) && near(...r.with.under), `the chip 381 to 431 down: ${r.with.above.join(" by ")}; ${r.with.under.join(" by ")}`);
    assert.ok(near(r.without.chip, r.without.glass), `no genres, no chip: ${r.without.chip} by ${r.without.glass}`);
  } finally { await b.close(); srv.close(); }
});
