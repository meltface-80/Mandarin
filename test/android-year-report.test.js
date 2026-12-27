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

test("a report made now is shown, kept only by Save at the top; a kept one deleted by its bin, asked first (item 718)", () => {
  const core = fs.readFileSync(path.join(__dirname, "..", "android/core/src/main/kotlin/com/musicd/server/client/YearReport.kt"), "utf8");
  assert.match(core, /post\(YearReports\.reportsPath\(\), JSONObject\(\)\.put\("keep", false\)\)/, "Report asks for one not kept");
  assert.match(core, /fun ServerClient\.keepYearReport\(body: JSONObject\): Long = post\(YearReports\.keepPath\(\), body\)/);
  assert.match(core, /fun ServerClient\.deleteYearReport\(id: Long\) \{ post\(YearReports\.deletePath\(\), JSONObject\(\)\.put\("id", id\)\) \}/);
  const screen = read("ReportScreen.kt");
  assert.match(screen, /Story\(r, look, client, onBack\) \{ Keep\(unkept, client\) \{ unkept = null \} \}/, "Save among the controls at the top");
  assert.match(screen, /Modifier\.parity\("year-report\.keep"[\s\S]{0,400}\.clickable\(enabled = !saved && words == null\)[\s\S]{0,300}c\.keepYearReport\(b\)/, "Save keeps it, no question");
  assert.doesNotMatch(screen, /ConfirmDialog/, "no pop-up on Save");
  const stats = read("StatsReports.kt");
  assert.match(stats, /ConfirmDialog\(YearReports\.deleteAsk\(e\.title\)\) \{ yes ->[\s\S]{0,200}if \(yes && c != null\)[\s\S]{0,120}c\.deleteYearReport\(e\.id\)/, "the bin asks, Yes deletes");
  assert.match(stats, /parity\("stats\.delete"[\s\S]{0,200}\.clickable \{ deleting = e \}[\s\S]{0,200}R\.drawable\.dl_bin/);
  // Home's tile from 24 December: a report made now (0), not one kept by itself.
  assert.match(read("HomeRows.kt"), /readyTitle = YearReports\.tileWords\(l\)\s+readyReport = readyTitle\?\.let \{ 0L \}/);
});

test("each season's scenes play behind the cards, Halloween's look among them (item 719)", () => {
  const scenes = read("ReportScenes.kt");
  const looks = read("ReportLooks.kt");
  const seasons = ["christmas", "halloween", "autumn", "winter", "spring", "summer"];
  const files = { christmas: "Christmas", halloween: "Halloween", autumn: "Autumn", winter: "Winter", spring: "Spring", summer: "Summer" };
  for (const season of seasons) {
    const scene = `${season}Scene`;
    assert.match(scenes, new RegExp(`"${season}" -> ${scene}\\(`), `${season} drawn`);
    assert.match(read(`Scenes${files[season]}.kt`), new RegExp(`internal fun DrawScope\\.${scene}\\(`), `${season}'s scenes in their own file`);
    const look = season === "christmas" ? "YearReports.CHRISTMAS" : `"${season}"`;
    assert.match(looks, new RegExp(`${look.replace(".", "\\.")} to ReportLook\\([^]*?scene = ${look.replace(".", "\\.")}\\)`), `${season}'s look plays its scenes`);
  }
  assert.match(scenes, /saveLayer\(Rect\(Offset\.Zero, size\), Paint\(\)\.apply \{ alpha = ReportScenes\.SOFT \}\)/, "softened, so the words stay readable");
  // Behind the drifting things, over the ground; the icicles under the status bar.
  assert.match(looks, /if \(look\.sun\) sun\(t, dp\)\s+reportScene\(look\.scene, t, dp, top\)\s+for \(d in drifts\)/);
  assert.match(looks, /WindowInsets\.statusBars\.getTop/);
  const core = fs.readFileSync(path.join(__dirname, "..", "android/core/src/main/kotlin/com/musicd/server/client/YearReport.kt"), "utf8");
  assert.match(core, /"halloween" to "Halloween"/);
});
