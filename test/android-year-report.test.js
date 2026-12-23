"use strict";
/*
 * Your year in music (item 683): the report's cards turned by taps either side. Those taps lie under the card
 * (item 684), so the summary's Share card and Save take their own taps rather than turning back a card.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = (/** @type {string} */ f) => fs.readFileSync(path.join(APP, f), "utf8");

test("the taps that turn the cards lie under the card, so its buttons take their own taps (item 684)", () => {
  const s = read("ReportScreen.kt");
  const zones = s.indexOf('Modifier.parity("year-report.previous"');
  const card = s.indexOf("key(at) { ReportCard(");
  assert.ok(zones > 0 && card > 0, "both drawn");
  assert.ok(zones < card, "the taps drawn first, the card over them");
  assert.doesNotMatch(s, /bottom = if \(at == last\)/, "no strip left clear by guess for the buttons");
  // The summary's buttons are the card's own taps.
  const cards = read("ReportCards.kt");
  assert.match(cards, /ShareBridge\(a\)\.shareImage\(|shareImage\(/, "Share card shares");
  assert.match(cards, /\.save\(/, "Save saves");
});
