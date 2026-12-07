// @ts-check
/*
 * sharecard-genres.js — the album's genres on the share card (bug list item 566, as Mallard's items 199 and 212: "add
 * genres like Mallard"), drawn by sharecard.js while Settings → Setup → UI Settings → Genres on the share card is on
 * (share-card-prefs.js; the server's switch, which /api/album/extras says as card.genres). The main genre first and up
 * to three more, each on a translucent chip, UNDER THE ARTIST in the words' block beside the cover, from the words'
 * left edge; a chip that doesn't fit its row starts the next, two rows at most, and none reaches into the duck tile's
 * column (the chips stop GAP_DUCK short of it). A main genre too wide alone is cut with "…".
 * The Android app's core CardGenres holds the same numbers and rules (test/sharecard-genres.test.js holds the two).
 *   __shareCardGenres.measure(ctx, genres, left, duckLeft)  { chips: [{ text, x, y, w }], h }: y from the chips' top,
 *                                                         h what they add under the artist (0 with none)
 *   __shareCardGenres.draw(ctx, layout, top)             the chips drawn, the artist's last line ending at [top]
 */
(() => {
  "use strict";
  const MAX = 4;          // the main genre and three more
  const SIZE = 30;
  const WEIGHT = 600;
  const GAP = 24;         // the artist to the chips
  const ROWS = 2;
  const CHIP_H = 50;
  const PAD = 18;         // the words to the chip's ends
  const CHIP_GAP = 14;    // between chips, and between rows
  const RADIUS = 10;
  const GAP_DUCK = 24;    // the chips' right edge to the duck tile's column
  const FILL = "rgba(255,255,255,.14)";
  const INK = "#eef1f4";
  const FONT = `${WEIGHT} ${SIZE}px "Manrope", sans-serif`;

  /**
   * The chips for [genres] (each once, four at most), from [left], none past [duckLeft] less GAP_DUCK.
   * @param {CanvasRenderingContext2D} ctx @param {any} genres @param {number} left @param {number} duckLeft
   * @returns {{ chips: { text: string, x: number, y: number, w: number }[], h: number }}
   */
  function measure(ctx, genres, left, duckLeft) {
    /** @type {string[]} */
    const list = [];
    for (const g of Array.isArray(genres) ? genres : []) {
      const t = g == null ? "" : String(g).trim();
      if (t && !list.includes(t) && list.length < MAX) list.push(t);
    }
    const width = duckLeft - GAP_DUCK - left;
    ctx.font = FONT;
    const w = (/** @type {string} */ t) => Math.ceil(ctx.measureText(t).width) + PAD * 2;
    /** @type {{ text: string, x: number, y: number, w: number }[]} */
    const chips = [];
    let x = left, row = 0;
    for (let t of list) {
      if (w(t) > width) {
        if (chips.length) break;
        while (t.length && w(t + "…") > width) t = t.slice(0, -1);
        t = t.replace(/\s+$/, "") + "…";
      }
      if (x > left && x + w(t) > left + width) { row++; x = left; }
      if (row >= ROWS) break;
      chips.push({ text: t, x, y: row * (CHIP_H + CHIP_GAP), w: w(t) });
      x += w(t) + CHIP_GAP;
    }
    return { chips, h: chips.length ? GAP + chips[chips.length - 1].y + CHIP_H : 0 };
  }

  /**
   * The chips of [layout] drawn under an artist whose last line ends at [top].
   * @param {CanvasRenderingContext2D} ctx @param {{ chips: { text: string, x: number, y: number, w: number }[] }} layout @param {number} top
   */
  function draw(ctx, layout, top) {
    ctx.save();
    ctx.font = FONT;
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    for (const c of layout.chips) {
      const y = top + GAP + c.y, r = RADIUS;
      ctx.beginPath();
      ctx.moveTo(c.x + r, y);
      ctx.arcTo(c.x + c.w, y, c.x + c.w, y + CHIP_H, r);
      ctx.arcTo(c.x + c.w, y + CHIP_H, c.x, y + CHIP_H, r);
      ctx.arcTo(c.x, y + CHIP_H, c.x, y, r);
      ctx.arcTo(c.x, y, c.x + c.w, y, r);
      ctx.closePath();
      ctx.fillStyle = FILL;
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillText(c.text, c.x + c.w / 2, y + (CHIP_H - SIZE) / 2);
    }
    ctx.restore();
  }

  /** @type {any} */ (globalThis).__shareCardGenres = { measure, draw, MAX, SIZE, WEIGHT, GAP, ROWS, CHIP_H, PAD, CHIP_GAP, RADIUS, GAP_DUCK };
})();
