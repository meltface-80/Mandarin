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
  const card = s.indexOf("key(showing) { ReportCard(");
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
  assert.match(screen, /Story\(r, look, client, onBack, Shown\([^\n]*\)\) \{ Keep\(unkept, client\) \{ unkept = null \} \}/, "Save among the controls at the top");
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

test("the report exported: filmed as it plays into Movies, or each card a page of a PDF in Download (item 720)", () => {
  const screen = read("ReportScreen.kt");
  // The report's own layer is what is filmed or paged; what's said of the export, with Stop, lies over it.
  assert.match(screen, /drawWithContent \{ layer\.record \{ this@drawWithContent\.drawContent\(\) \}; drawLayer\(layer\) \}/);
  const inner = screen.indexOf("drawWithContent");
  const over = screen.indexOf("words?.let { ReportExporting(");
  assert.ok(inner > 0 && over > inner, "the progress drawn after the layer, outside it");
  // A film starts the story again from its first card and ends a moment after the last has had its time.
  assert.match(screen, /if \(kind == ReportExportKind\.VIDEO\) run\+\+/);
  assert.match(screen, /key\(run\) \{\s+Story\(/);
  assert.match(screen, /if \(at < last\) at\+\+ else \{ playing = false; how\.ended\(\) \}/);
  // A PDF holds each card in turn; the controls are hidden and the taps off meanwhile.
  assert.match(screen, /val showing = page \?: at/);
  assert.match(screen, /if \(!how\.exporting\) \{\s+keep\(\)/);
  assert.match(screen, /clickable\(enabled = !how\.exporting, indication = null/);
  const ex = read("ReportExport.kt");
  assert.match(ex, /MediaCodec\.createEncoderByType\(MediaFormat\.MIMETYPE_VIDEO_AVC\)/);
  assert.match(ex, /COLOR_FormatSurface/);
  assert.match(ex, /MediaMuxer\(file\.path, MediaMuxer\.OutputFormat\.MUXER_OUTPUT_MPEG_4\)/);
  assert.match(ex, /surface\.lockHardwareCanvas\(\)[\s\S]{0,600}drawLayer\(layer\)/, "each frame the layer as it stands");
  assert.match(ex, /if \(now - last < 33_000_000L\) continue/, "thirty frames a second at most");
  assert.match(ex, /PdfDocument\(\)/);
  assert.match(ex, /delay\(YearReports\.PAGE_MS\)\s+pages\.page\(layer\)/, "a page once the card's parts have risen");
  assert.match(ex, /Environment\.DIRECTORY_MOVIES else Environment\.DIRECTORY_DOWNLOADS/);
  assert.match(ex, /if \(!whole\) film\.cancel\(\)/, "stopped, nothing kept");
  const cards = read("ReportCards.kt");
  assert.match(cards, /parity\("year-report\.video"[\s\S]{0,200}\.clickable \{ export\(ReportExportKind\.VIDEO\) \}/);
  assert.match(cards, /parity\("year-report\.pdf"[\s\S]{0,200}\.clickable \{ export\(ReportExportKind\.PDF\) \}/);
  assert.match(cards, /if \(export != null\) Rise\(3\)/, "the buttons left out of the film and the pages");
});

test("the snowmen are plain snow, no ring drawn round a ball (item 721)", () => {
  const s = read("ScenesChristmas.kt");
  assert.match(s, /for \(\(c, rad\) in listOf\(c1 to r1, c2 to r2, c3 to r3\)\) drawCircle\(SNOW, rad, c\)\n/);
  const man = s.slice(s.indexOf("fun DrawScope.snowman("), s.indexOf("fun DrawScope.snowman(") + 2500);
  assert.doesNotMatch(man.slice(0, man.indexOf("val front")), /style = Stroke/, "no outline on the body");
});
