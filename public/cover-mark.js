// @ts-check
/*
 * cover-mark.js — the streaming service's mark on a cover of any size (bug list item 565, as Mallard's items 202, 206
 * and 209: "service logos everywhere like Mallard"). Qobuz's Q or TIDAL's diamonds at the cover's top right, in
 * PROPORTION to the cover, wherever a Qobuz or Tidal album's cover shows; a file of the library wears none. Two sizes,
 * as fractions of the cover's side (cover-mark.css; android core CoverMark holds the same numbers, and
 * test/cover-mark-numbers.test.js holds the two to each other):
 *   a tile's    — a 22 chip 6 in from a 120 cover's corner, a 13 glyph, 6 round (the mini player, the Shelf bar);
 *   a page's    — a 28 chip 8 in from a 275 sleeve's corner, a 16 glyph, 8 round (the album page, Now playing, the
 *                 share card).
 * An album tile keeps its own fixed chip (.album-source, 22 of its ~120: the same proportion).
 *   __coverMark(source, page)                   the mark's element, or null
 *   __putCoverMark(host, source, page)          a square host's own mark made [source]'s (CSS places it)
 *   __placeCoverMark(img, source, page, key)    a mark on the picture an <img> shows, placed from its own box (Now
 *                                               playing's cover is cropped or fitted in a box of any shape)
 *   __drawCoverMark(ctx, source, x, y, side, page)  drawn on a canvas, on the cover at x, y of [side] (the share card)
 */
(() => {
  "use strict";
  /** @type {any} */ const w = window;
  const SOURCES = ["qobuz", "tidal", "spotify"];
  const NAMES = { qobuz: "Qobuz", tidal: "Tidal", spotify: "Spotify" };
  /** The four fractions of the cover's side: the chip, its inset from the corner, the glyph, its corners. */
  const TILE = { chip: 22 / 120, inset: 6 / 120, glyph: 13 / 120, round: 6 / 120 };
  const PAGE = { chip: 28 / 275, inset: 8 / 275, glyph: 16 / 275, round: 8 / 275 };
  w.__coverMarkSizes = { tile: TILE, page: PAGE };

  /** [source] if it is a service that wears a mark, else "". @param {any} source @returns {string} */
  const known = (source) => SOURCES.includes(String(source || "")) ? String(source) : "";

  /** The mark for [source] ("qobuz", "tidal", "spotify"), a page's when [page]; null for anything else. @param {any} source @param {boolean} [page] @returns {HTMLElement|null} */
  function mark(source, page) {
    const s = known(source);
    if (!s) return null;
    const m = document.createElement("span");
    m.className = "cover-mark " + s + (page ? " is-page" : "");
    m.dataset.source = s;
    m.setAttribute("role", "img");
    m.setAttribute("aria-label", NAMES[s]); m.title = NAMES[s];
    return m;
  }
  w.__coverMark = mark;

  /** [host]'s own mark (a square box, positioned) made [source]'s; replaced only when it changed (these run off the poll). @param {Element|null} host @param {any} source @param {boolean} [page] @param {string} [key] */
  w.__putCoverMark = (host, source, page, key) => {
    if (!host) return;
    const s = known(source);
    const old = /** @type {HTMLElement|null} */ (host.querySelector(":scope > .cover-mark"));
    if ((old ? old.dataset.source : "") === s) return;
    if (old) old.remove();
    const m = mark(s, page);
    if (m && key) m.dataset.parity = key;
    if (m) host.appendChild(m);
  };

  /*
   * A mark on the picture an <img> shows, where its box is not the cover: Now playing's is cropped to the screen's
   * width on a phone, fitted in its column on a tablet, framed square in the Late-Night palette; the mini player's sits
   * in a bar laid out three ways. Kept beside the image, in the box it is placed in, and placed again whenever either
   * changes size.
   */
  /** @type {WeakMap<HTMLImageElement, { el: HTMLElement, source: string, page: boolean }>} */
  const placed = new WeakMap();

  /** Where the picture is in its <img>'s box, in the box's offset parent: the box, or the picture fitted in it (object-fit: contain). @param {HTMLImageElement} img */
  function pictureOf(img) {
    const bw = img.offsetWidth, bh = img.offsetHeight;
    let x = img.offsetLeft, y = img.offsetTop, pw = bw, ph = bh;
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (nw && nh && getComputedStyle(img).objectFit === "contain") {
      const k = Math.min(bw / nw, bh / nh);
      pw = nw * k; ph = nh * k; x += (bw - pw) / 2; y += (bh - ph) / 2;
    }
    return { x, y, w: pw, h: ph };
  }

  /** The mark placed on [img]'s picture, at its top right, in proportion to the picture's shorter side. @param {HTMLImageElement} img */
  function place(img) {
    const p = placed.get(img);
    if (!p) return;
    const host = img.offsetParent;
    const r = pictureOf(img);
    const side = Math.min(r.w, r.h);
    if (!host || side <= 0 || img.style.display === "none") { p.el.style.display = "none"; return; }
    if (p.el.parentElement !== host) host.appendChild(p.el);
    const f = p.page ? PAGE : TILE;
    const st = p.el.style;
    st.display = "";
    st.width = st.height = side * f.chip + "px";
    st.borderRadius = side * f.round + "px";
    st.top = r.y + side * f.inset + "px";
    st.left = r.x + r.w - side * (f.inset + f.chip) + "px";
  }

  const watch = typeof ResizeObserver === "function"
    ? new ResizeObserver((entries) => { for (const e of entries) if (e.target instanceof HTMLImageElement) place(e.target); else for (const img of e.target.querySelectorAll("img")) place(/** @type {HTMLImageElement} */ (img)); })
    : null;

  /** [img]'s mark made [source]'s ([page]: the page's size; [key]: its screens-contract key), placed on its picture. @param {HTMLImageElement|null} img @param {any} source @param {boolean} [page] @param {string} [key] */
  w.__placeCoverMark = (img, source, page, key) => {
    if (!img) return;
    const s = known(source);
    const was = placed.get(img);
    if (was && (was.source !== s || was.page !== !!page)) { was.el.remove(); placed.delete(img); }
    if (!s) return;
    if (!placed.has(img)) {
      const el = /** @type {HTMLElement} */ (mark(s, page));
      el.classList.add("is-placed");
      if (key) el.dataset.parity = key;
      placed.set(img, { el, source: s, page: !!page });
      img.addEventListener("load", () => place(img));
      if (watch) { watch.observe(img); if (img.parentElement) watch.observe(img.parentElement); }
    }
    place(img);
  };
  window.addEventListener("resize", () => { for (const img of document.querySelectorAll("img")) if (placed.has(/** @type {HTMLImageElement} */ (img))) place(/** @type {HTMLImageElement} */ (img)); });

  /*
   * The glyphs for a canvas (the share card), the drawings cover-mark.css masks with, in their 24 units: TIDAL's three
   * diamonds (even-odd, the overlap left open); Qobuz's ring and its tail.
   */
  const TIDAL = "M7.6 5.4 L12 9.8 L7.6 14.2 L3.2 9.8 Z M16.4 5.4 L20.8 9.8 L16.4 14.2 L12 9.8 Z M12 10.6 L16.4 15 L12 19.4 L7.6 15 Z";
  /** @type {[string, number][]} */ const SPOTIFY = [["M4.5 8.6Q12 5.6 19.5 9.6", 2.6], ["M5.6 12.8Q12 10.4 18 13.6", 2.2], ["M6.8 16.8Q12 15 16.6 17.4", 1.8]];
  const QOBUZ_RING = "M12 2.6 a9.4 9.4 0 1 0 0 18.8 a9.4 9.4 0 1 0 0 -18.8 Z M12 6.6 a5.4 5.4 0 1 1 0 10.8 a5.4 5.4 0 1 1 0 -10.8 Z";

  /** A rounded rectangle's path on [ctx]. @param {CanvasRenderingContext2D} ctx @param {number} x @param {number} y @param {number} wd @param {number} ht @param {number} r */
  function rounded(ctx, x, y, wd, ht, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + wd, y, x + wd, y + ht, r); ctx.arcTo(x + wd, y + ht, x, y + ht, r);
    ctx.arcTo(x, y + ht, x, y, r); ctx.arcTo(x, y, x + wd, y, r);
    ctx.closePath();
  }

  /** [source]'s mark drawn on the cover at [x], [y] of [side] on [ctx], a page's when [page] (the share card's is). @param {CanvasRenderingContext2D} ctx @param {any} source @param {number} x @param {number} y @param {number} side @param {boolean} [page] @returns {boolean} whether one was drawn */
  w.__drawCoverMark = (ctx, source, x, y, side, page) => {
    const s = known(source);
    if (!s || typeof Path2D !== "function") return false;
    const f = page ? PAGE : TILE;
    const chip = side * f.chip, cx = x + side - side * f.inset - chip, cy = y + side * f.inset;
    ctx.save();
    rounded(ctx, cx, cy, chip, chip, side * f.round);
    ctx.fillStyle = "rgba(10, 14, 20, .62)";   // the tiles' chip (.album-source)
    ctx.fill();
    const g = side * f.glyph;
    ctx.translate(cx + (chip - g) / 2, cy + (chip - g) / 2);
    ctx.scale(g / 24, g / 24);
    ctx.fillStyle = "rgba(255, 255, 255, .92)";
    if (s === "tidal") ctx.fill(new Path2D(TIDAL), "evenodd");
    else if (s === "spotify") {   // three curved lines, stroked (res/drawable/src_spotify.xml)
      ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = "round";
      for (const [d, lw] of SPOTIFY) { ctx.lineWidth = lw; ctx.stroke(new Path2D(d)); }
    } else {
      ctx.fill(new Path2D(QOBUZ_RING), "evenodd");
      ctx.translate(14.4, 17.9); ctx.rotate(-42 * Math.PI / 180);   // the tail: a 3.6 by 9 bar, turned about its middle
      rounded(ctx, -1.8, -4.5, 3.6, 9, 1.4);
      ctx.fill();
    }
    ctx.restore();
    return true;
  };
})();
