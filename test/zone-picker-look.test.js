// @ts-check
"use strict";
/*
 * The zone picker and the volume sheet in Mallard's look (bug list item 573), measured in a browser on a phone (390 × 844),
 * a tablet upright (820 × 1180) and on its side (1180 × 820; a desktop sees the wall display alone, item 616), from the mini player and from Now playing, with the
 * Kitchen playing on the stand-in Sonos household:
 *   - the picker: 252 wide on the darker ground (the page's at .97), the brass edge, corners of 14, the modal shadow, left
 *     aligned; ALL ZONES over Pause, Mute and Unmute boxed (corners of 10, the raised ground, the brass edge, an 18 brass
 *     glyph over the word at 11/600) over a hairline; PLAY ON over the rooms (15, corners of 8, the one here brass and
 *     bold on the soft brass); then Group zones and Device power boxed the same over a hairline; all of it on screen;
 *   - the volume sheet: the picker's ground, edge, corners and shadow; the speaker 22 and the level 18/600 in brass; a 6
 *     track, the thumb a 22 brass disc, its shadow a pixel under it; − and + brass rings of 38, 16 apart; the scale 14 in
 *     brass. Muted, the sheet's speaker is struck through.
 * The thumb and the track are the range's own shadow parts: read through the DevTools protocol (DOM, CSS).
 * Skipped where ffmpeg, or a Chromium or Chrome, is not found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { started, until } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

const BRASS = "rgb(201, 164, 92)", BRASS_TEXT = "rgb(212, 176, 106)", EDGE = "rgba(201, 164, 92, 0.22)", GROUND = "rgba(23, 25, 28, 0.97)";
// The text: the palette's cream; on Now playing the screen's white (style.css, .modal's --text in the palette; Palette.MODAL_TEXT).
const RAISED = "rgb(31, 34, 38)", RAISED_2 = "rgb(38, 42, 47)", TEXT = "rgb(236, 235, 230)", WHITE = "rgb(255, 255, 255)", FAINT = "rgb(122, 125, 131)";
const SOFT = "rgba(201, 164, 92, 0.15)", HAIRLINE = "rgba(236, 235, 230, 0.08)", SHADOW = "rgba(0, 0, 0, 0.65) 0px 24px 64px 0px";

// In the page: the picker [pop] opened by [btn], each part's size and colours.
const PICKER = (btn, pop, list) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const pop = $(${JSON.stringify(pop)});
  if (pop.classList.contains("hidden")) $(${JSON.stringify(btn)}).click();
  if (!(await until(() => !pop.classList.contains("hidden") && pop.querySelectorAll(${JSON.stringify(list + " .np-device-item")}).length > 1))) return "the picker didn't open";
  await sleep(300);
  // Chrome writes color-mix() as color(srgb r g b / a): read back as rgba() in 0–255.
  const rgba = c => { const m = /^color\\(srgb ([\\d.]+) ([\\d.]+) ([\\d.]+)(?: \\/ ([\\d.]+))?\\)$/.exec(c); return m ? "rgba(" + [m[1], m[2], m[3]].map(v => Math.round(v * 255)).join(", ") + ", " + (+m[4]).toFixed(2).replace(/0$/, "") + ")" : c; };
  const look = e => { if (!e) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect();
    return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: r.left, r: r.right, t: r.top, b: r.bottom, bg: rgba(s.backgroundColor), color: s.color, edge: s.borderTopColor + " " + s.borderTopWidth,
      radius: s.borderTopLeftRadius, shadow: s.boxShadow, pad: s.padding, font: s.fontSize + " " + s.fontWeight, align: s.textAlign, upper: s.textTransform }; };
  const row = sel => [...pop.querySelectorAll(sel + " .zone-all-btn")].map(b => Object.assign(look(b), { word: b.textContent.trim(), glyph: look(b.querySelector("svg")) }));
  const order = [...pop.children].filter(e => e.getClientRects().length).map(e => e.classList.contains("np-popover-title") ? "title:" + e.textContent.trim()
    : e.classList[0]);
  return { pop: look(pop), vw: innerWidth, vh: innerHeight, order, titles: [...pop.querySelectorAll(".np-popover-title")].map(look),
    all: row(".zone-all-row"), tools: row(".zone-tools-row"), allLine: pop.querySelector(".zone-all-row") && getComputedStyle(pop.querySelector(".zone-all-row")).borderBottomColor,
    toolsLine: pop.querySelector(".zone-tools-row") && getComputedStyle(pop.querySelector(".zone-tools-row")).borderTopColor,
    here: look(pop.querySelector(".np-device-item.is-current")), other: look(pop.querySelector(".np-device-item:not(.is-current)")) };
})()`;

// In the page: the volume sheet [pop] opened by [btn]; [muted] says the room is muted, to read the speaker shown.
const SHEET = (btn, pop) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const pop = $(${JSON.stringify(pop)});
  if (pop.classList.contains("hidden")) $(${JSON.stringify(btn)}).click();
  if (!(await until(() => !pop.classList.contains("hidden")))) return "the sheet didn't open";
  await sleep(400);
  const rgba = c => { const m = /^color\\(srgb ([\\d.]+) ([\\d.]+) ([\\d.]+)(?: \\/ ([\\d.]+))?\\)$/.exec(c); return m ? "rgba(" + [m[1], m[2], m[3]].map(v => Math.round(v * 255)).join(", ") + ", " + (+m[4]).toFixed(2).replace(/0$/, "") + ")" : c; };
  const look = e => { if (!e) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect();
    return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: r.left, r: r.right, bg: rgba(s.backgroundColor), color: s.color, edge: s.borderTopColor + " " + s.borderTopWidth,
      radius: s.borderTopLeftRadius, shadow: s.boxShadow, font: s.fontSize + " " + s.fontWeight }; };
  const svgShown = [...pop.querySelectorAll(".vol-readout .vol-icon svg")].find(s => s.getClientRects().length);
  const steps = [...pop.querySelectorAll(".vol-step")].map(look);
  return { sheet: look(pop), icon: look(svgShown), iconMuted: !!svgShown && svgShown.classList.contains("vol-icon-mute"), level: look(pop.querySelector(".vol-value")),
    scale: look(pop.querySelector(".vol-scale")), steps, stepGap: steps.length === 2 ? Math.round(steps[1].l - steps[0].r) : null,
    slider: pop.querySelector("input.vol-range").id };
})()`;

/* The range [id]'s own part [part] in its user-agent shadow tree ("thumb", "track": Chrome's ids for ::-webkit-slider-thumb and
   ::-webkit-slider-runnable-track): its computed look and box. */
async function partOf(page, id, part) {
  const { root } = await page.send("DOM.getDocument", { depth: -1, pierce: true });
  const attr = (n, k) => { const a = n.attributes || []; for (let i = 0; i < a.length; i += 2) if (a[i] === k) return a[i + 1]; return null; };
  const find = (n, pred) => {
    if (!n) return null;
    if (pred(n)) return n;
    for (const c of [...(n.children || []), ...(n.shadowRoots || [])]) { const f = find(c, pred); if (f) return f; }
    return null;
  };
  const input = find(root, n => attr(n, "id") === id);
  const node = find(input, n => n !== input && attr(n, "id") === part);
  if (!node) return null;
  const { computedStyle } = await page.send("CSS.getComputedStyleForNode", { nodeId: node.nodeId });
  const s = Object.fromEntries(computedStyle.map(p => [p.name, p.value]));
  const { model } = await page.send("DOM.getBoxModel", { nodeId: node.nodeId });
  return { w: model.width, h: model.height, bg: s["background-color"], shadow: s["box-shadow"], radius: s["border-top-left-radius"] };
}

const SIZES = [{ w: 390, h: 844, mouse: false }, { w: 820, h: 1180, mouse: false }, { w: 1180, h: 820, mouse: false }];

test("the zone picker and the volume sheet wear Mallard's picker look on a phone and a tablet either way up (item 573)", { skip, timeout: 300000 }, async (t) => {
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const { base, token, api, album } = await started(t, { sonosHosts: [ports.host(0)] });
  const kitchen = await until(async () => ((await api("zones")).json.zones || []).find(z => z.display_name === "Kitchen"), 20000, "the Kitchen");
  const one = await album("Album One");
  assert.equal((await api("play", { offset: one.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" })).json.ok, true);

  for (const size of SIZES) {
    const where = `${size.w}×${size.h}`;
    const b = await Browser.launch({ width: size.w, height: size.h, mouse: size.mouse });
    try {
      const page = await b.page(base + "/", { touch: !size.mouse, cookies: [{ name: "musicd_session", value: token, url: base }],
        init: `localStorage.setItem("rra-zone", ${JSON.stringify(kitchen.zone_id)});` });
      await page.send("DOM.enable"); await page.send("CSS.enable");
      assert.ok(await page.eval(`(async () => { for (let i = 0; i < 400; i++) { if (/Song/.test((document.getElementById("mt-title") || {}).textContent || "")) return true; await new Promise(r => setTimeout(r, 50)); } return false; })()`), where + ": the mini player shows the Kitchen's song");

      const picker = async (what, btn, pop, list, text) => {
        const p = await page.eval(PICKER(btn, pop, list));
        assert.equal(typeof p, "object", `${where} ${what}: ${p}`);
        const at = `${where} ${what}`;
        assert.deepEqual({ w: p.pop.w, bg: p.pop.bg, edge: p.pop.edge, radius: p.pop.radius, shadow: p.pop.shadow, pad: p.pop.pad, align: p.pop.align },
          { w: 252, bg: GROUND, edge: EDGE + " 1px", radius: "14px", shadow: SHADOW, pad: "10px", align: "left" }, at + ": the picker's ground, edge, corners and shadow");
        assert.ok(p.pop.l >= 0 && p.pop.r <= p.vw && p.pop.t >= 0 && p.pop.b <= p.vh, at + ": wholly on screen " + JSON.stringify(p.pop));
        assert.deepEqual(p.order, ["title:All zones", "zone-all-row", "title:Play on", "np-device-list", "zone-tools-row"], at + ": the sections in Mallard's order");
        for (const ti of p.titles) assert.deepEqual({ font: ti.font, color: ti.color, upper: ti.upper }, { font: "11px 400", color: FAINT, upper: "uppercase" }, at + ": a title");
        assert.deepEqual(p.all.map(x => x.word), ["Pause", "Mute", "Unmute"], at + ": All zones' three");
        assert.deepEqual(p.tools.map(x => x.word), ["Group zones", "Device power"], at + ": Group zones and Device power");
        for (const x of [...p.all, ...p.tools]) {
          assert.deepEqual({ bg: x.bg, edge: x.edge, radius: x.radius, font: x.font, color: x.color, h: x.h, glyph: x.glyph && [x.glyph.w, x.glyph.h, x.glyph.color] },
            { bg: RAISED, edge: EDGE + " 1px", radius: "10px", font: "11px 600", color: text, h: 55, glyph: [18, 18, BRASS_TEXT] }, at + ": a boxed button, " + x.word);
        }
        assert.equal(p.allLine, HAIRLINE, at + ": the hairline under All zones");
        assert.equal(p.toolsLine, HAIRLINE, at + ": the hairline over Group zones");
        assert.deepEqual({ bg: p.here.bg, color: p.here.color, font: p.here.font, radius: p.here.radius }, { bg: SOFT, color: BRASS_TEXT, font: "15px 600", radius: "8px" }, at + ": the room playing here");
        assert.deepEqual({ color: p.other.color, font: p.other.font, radius: p.other.radius }, { color: text, font: "15px 400", radius: "8px" }, at + ": another room");
        await page.eval(`document.body.click()`);
      };
      const sheet = async (what, btn, pop) => {
        const v = await page.eval(SHEET(btn, pop));
        assert.equal(typeof v, "object", `${where} ${what}: ${v}`);
        const at = `${where} ${what}`;
        assert.deepEqual({ bg: v.sheet.bg, edge: v.sheet.edge, radius: v.sheet.radius, shadow: v.sheet.shadow }, { bg: GROUND, edge: EDGE + " 1px", radius: "14px", shadow: SHADOW }, at + ": the picker's ground, edge, corners and shadow");
        assert.deepEqual([v.icon.w, v.icon.h, v.icon.color, v.iconMuted], [22, 22, BRASS, false], at + ": the speaker");
        assert.deepEqual([v.level.font, v.level.color], ["18px 600", BRASS], at + ": the level");
        assert.deepEqual([v.scale.font.split(" ")[0], v.scale.color], ["14px", BRASS], at + ": the scale");
        assert.equal(v.steps.length, 2);
        for (const s of v.steps) assert.deepEqual([s.w, s.h, s.radius, s.edge, s.bg, s.color], [38, 38, "50%", BRASS + " 1px", RAISED_2, BRASS], at + ": − and +");
        assert.equal(v.stepGap, 16, at + ": − and + 16 apart");
        const thumb = await partOf(page, v.slider, "thumb"), track = await partOf(page, v.slider, "track");
        assert.ok(thumb && track, at + ": the range's parts read");
        assert.deepEqual([thumb.w, thumb.h, thumb.bg, thumb.shadow], [22, 22, BRASS, "rgba(0, 0, 0, 0.45) 0px 1px 0px 0px"], at + ": the thumb");
        assert.deepEqual([track.h, track.radius], [6, "3px"], at + ": the track");
        await page.eval(`document.body.click()`);
      };

      await picker("mini player's picker", "#mt-zone", "#mt-zone-popover", "#mt-zone-list", TEXT);
      await sheet("mini player's volume", "#mt-vol-btn", "#mt-vol-popover");
      assert.ok(await page.eval(`(async () => { const $ = s => document.querySelector(s); const shown = e => !!e && e.getClientRects().length > 0;
        for (let i = 0; i < 6 && !shown($("#np-screen")); i++) { $(".mt-info").click(); for (let j = 0; j < 50 && !shown($("#np-screen")); j++) await new Promise(r => setTimeout(r, 50)); }
        await new Promise(r => setTimeout(r, 500)); return shown($("#np-screen")); })()`), where + ": Now playing opens");
      await picker("Now playing's picker", "#np-device", "#np-device-popover", "#np-device-list", WHITE);
      await sheet("Now playing's volume", "#np-volbtn", "#np-vol-popover");

      // Muted: the sheet's speaker struck through, as the button's is.
      assert.equal((await api("volume", { zone_or_output_id: kitchen.zone_id, mute: true })).status, 200);
      assert.ok(await page.eval(`(async () => { for (let i = 0; i < 200; i++) { if (!document.getElementById("np-icon-mute").classList.contains("hidden")) return true; await new Promise(r => setTimeout(r, 50)); } return false; })()`), where + ": the room reads muted");
      const muted = await page.eval(SHEET("#np-volbtn", "#np-vol-popover"));
      assert.deepEqual([muted.iconMuted, muted.icon && muted.icon.color], [true, BRASS], where + ": muted, the sheet's speaker is struck through");
      await page.eval(`document.body.click()`);
      assert.equal((await api("volume", { zone_or_output_id: kitchen.zone_id, mute: false })).status, 200);
      assert.deepEqual(page.errors, []);
    } finally { await b.close(); }
  }
});
