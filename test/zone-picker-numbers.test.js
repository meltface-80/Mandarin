// @ts-check
"use strict";
/*
 * The zone picker and the volume sheet in Mallard's look (item 573) are one set of numbers in two places: the page's
 * public/zone-picker.css (what the browser draws) and the Android app's core ZonePicker, which PlayOnMenu, its parts
 * (PlayOnParts.kt) and VolumeSheet draw with. Each number is read from both and held together, the picker's ground too
 * (--picker-bg, Palette.PICKER_BG: the page's ground at .97); and the app's picker and sheet are held to drawing with
 * them rather than numbers of their own. test/zone-picker-look.test.js measures what the browser draws.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
/** @param {string} f */
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const APP = "android/app/src/main/java/com/musicd/server/android/";

// Mallard's numbers (its zone-picker.css, zone-views.css; PlayOnParts.kt, ZoneVolume.kt), as the owner asked them here.
const WANT = { WIDTH: 252, CORNER: 14, PADDING: 10, TITLE_TEXT: 11, BUTTON_CORNER: 10, BUTTON_GLYPH: 18, BUTTON_TEXT: 11, BUTTON_GAP: 6,
  ROOM_CORNER: 8, ROOM_TEXT: 15, SPEAKER: 22, LEVEL_TEXT: 18, TRACK: 6, THUMB: 22, STEP: 38, STEP_GAP: 16, SCALE_TEXT: 14 };

/** The CSS rule [sel]'s body in [css]. @param {string} css @param {string} sel */
function rule(css, sel) {
  const i = css.indexOf(sel + " {");
  assert.ok(i >= 0, sel + " in zone-picker.css");
  return css.slice(i, css.indexOf("}", i));
}
/** [prop]'s px in [body]. @param {string} body @param {string} prop */
function px(body, prop) {
  const m = new RegExp(`(?:^|[\\s;{])${prop}:\\s*(-?\\d+)px`).exec(body);
  assert.ok(m, prop + " in " + body.slice(0, 50));
  return Number(m[1]);
}

test("the picker's and the volume sheet's numbers are the same on the page and in the Android app (item 573)", () => {
  const kt = read("android/core/src/main/kotlin/com/musicd/server/client/ZonePicker.kt");
  /** @param {string} name */
  const k = (name) => { const m = new RegExp(`const val ${name} = (\\d+)\\b`).exec(kt); assert.ok(m, `ZonePicker.${name} in the app`); return Number(m[1]); };
  for (const [name, want] of Object.entries(WANT)) assert.equal(k(name), want, `the app's ZonePicker.${name}`);

  const css = read("public/zone-picker.css");
  const picker = rule(css, ".mt-zone-popover, .np-popover.np-device-popover");
  assert.equal(px(picker, "width"), k("WIDTH"), "the picker's width");
  assert.equal(px(picker, "border-radius"), k("CORNER"), "the picker's corners");
  assert.equal(px(picker, "padding"), k("PADDING"), "the picker's padding");
  assert.match(picker, /background: var\(--picker-bg\)/, "the picker's ground");
  assert.match(picker, /border: 1px solid var\(--glass-edge\)/, "the picker's edge");
  const btn = rule(css, ".zone-all-btn");
  assert.equal(px(btn, "border-radius"), k("BUTTON_CORNER"), "a boxed button's corners");
  assert.equal(px(btn, "font-size"), k("BUTTON_TEXT"), "a boxed button's word");
  assert.equal(px(rule(css, ".zone-all-btn svg"), "width"), k("BUTTON_GLYPH"), "a boxed button's glyph");
  assert.equal(px(rule(css, ".zone-all-row, .zone-tools-row"), "gap"), k("BUTTON_GAP"), "the boxed buttons apart");
  const sheet = rule(css, ".vol-sheet, .np-popover.vol-sheet");
  assert.equal(px(sheet, "border-radius"), k("CORNER"), "the sheet's corners: the picker's");
  assert.match(sheet, /background: var\(--picker-bg\)/, "the sheet's ground: the picker's");
  assert.equal(px(rule(css, ".vol-readout .vol-icon svg"), "width"), k("SPEAKER"), "the speaker");
  assert.equal(px(rule(css, ".vol-readout .vol-value"), "font-size"), k("LEVEL_TEXT"), "the level");
  assert.equal(px(rule(css, "input.vol-range::-webkit-slider-runnable-track"), "height"), k("TRACK"), "the track");
  const thumb = rule(css, "input.vol-range::-webkit-slider-thumb");
  assert.equal(px(thumb, "width"), k("THUMB"), "the thumb");
  assert.equal(px(thumb, "margin-top"), (k("TRACK") - k("THUMB")) / 2, "the thumb on the track's middle");
  assert.equal(px(rule(css, "input.vol-range::-moz-range-thumb"), "width"), k("THUMB"), "Firefox's thumb");
  assert.equal(px(rule(css, ".vol-step"), "width"), k("STEP"), "− and +");
  assert.equal(px(rule(css, ".vol-step-icon"), "width"), k("STEP") / 2, "− and +'s glyph");
  assert.equal(14 + px(rule(css, ".vol-step + .vol-step"), "margin-left"), k("STEP_GAP"), "− and + apart (the sheet's 14 and the margin)");
  assert.equal(px(rule(css, ".vol-scale"), "font-size"), k("SCALE_TEXT"), "the scale");
  // The page's own rows (style.css): a room 15 on corners of 8, a title 11.
  const style = read("public/style.css");
  assert.match(style, /\.np-device-item \{[^}]*font-size: 15px; padding: 10px; border-radius: 8px;/, "a room, on the page");
  assert.match(style, /\.np-popover-title \{\s*font-size: 11px;/, "a section's title, on the page");
  assert.equal(15, k("ROOM_TEXT")); assert.equal(8, k("ROOM_CORNER")); assert.equal(11, k("TITLE_TEXT"));

  // The ground: --picker-bg in the palette, the app's PICKER_BG, the page's ground at .97.
  const palette = style.slice(style.indexOf('[data-theme="dark"][data-palette="hifi"] {'));
  const bg = /--bg:\s*#([0-9a-f]{6});/i.exec(palette), pick = /--picker-bg:\s*rgba\((\d+),(\d+),(\d+),(\.\d+)\);/.exec(palette);
  assert.ok(bg && pick, "--bg and --picker-bg in the palette");
  assert.deepEqual(pick.slice(1, 4).map(Number), [0, 2, 4].map(i => parseInt(bg[1].slice(i, i + 2), 16)), "--picker-bg is the ground");
  assert.equal(pick[4], ".97", "at .97");
  const pk = /const val PICKER_BG = 0x([0-9A-F]{8})L/.exec(read("android/core/src/main/kotlin/com/musicd/server/client/Shell.kt"));
  assert.ok(pk, "Palette.PICKER_BG in the app");
  assert.equal(pk[1], Math.round(0.97 * 255).toString(16).toUpperCase() + bg[1].toUpperCase(), "Palette.PICKER_BG");

  // The app's picker and sheet draw with ZonePicker's numbers and the picker's ground, not their own.
  const menus = read(APP + "NowPlayingMenus.kt"), parts = read(APP + "PlayOnParts.kt");
  const play = menus.slice(menus.indexOf("internal fun PlayOnMenu"), menus.indexOf("internal fun VolumeMenu"));
  assert.match(play, /RoundedCornerShape\(ZonePicker\.CORNER\.dp\)/);
  assert.match(play, /containerColor = paletteColor\(Palette\.PICKER_BG\)/);
  assert.match(play, /width\(ZonePicker\.WIDTH\.dp\)\.padding\(horizontal = ZonePicker\.PADDING\.dp/);
  assert.match(play, /PopTitle\("All zones"[\s\S]*PopButtons[\s\S]*PopHairline\(\)[\s\S]*PopTitle\("Play on"[\s\S]*PopRoom[\s\S]*PopHairline\(top = 8, bottom = 10\)[\s\S]*"Group zones"[\s\S]*"Device power"/, "Mallard's order");
  for (const n of ["BUTTON_CORNER", "BUTTON_GLYPH", "BUTTON_TEXT", "BUTTON_GAP", "ROOM_CORNER", "ROOM_TEXT", "TITLE_TEXT"]) assert.match(parts, new RegExp(`ZonePicker\\.${n}\\b`), `PlayOnParts draws with ZonePicker.${n}`);
  assert.match(parts, /paletteColor\(Palette\.GLASS_EDGE\)/);
  const vol = menus.slice(menus.indexOf("internal fun VolumeSheet"));
  assert.match(vol, /RoundedCornerShape\(ZonePicker\.CORNER\.dp\)/);
  assert.match(vol, /background\(paletteColor\(Palette\.PICKER_BG\)\)/);
  for (const n of ["SPEAKER", "LEVEL_TEXT", "TRACK", "THUMB", "STEP", "STEP_GAP", "SCALE_TEXT"]) assert.match(vol, new RegExp(`ZonePicker\\.${n}\\b`), `VolumeSheet draws with ZonePicker.${n}`);
  assert.match(vol, /if \(muted\) R\.drawable\.np_mute else R\.drawable\.np_volume/, "a muted room's speaker struck through");
  assert.match(vol, /ZonePicker\.thumbCentre\(/, "the thumb placed by core's thumbCentre");
});
