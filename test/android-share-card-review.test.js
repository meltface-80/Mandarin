"use strict";
/*
 * The share card's review switch in the Android app (item 663): UI Settings has "Review on the share card" under
 * "Genres on the share card", on until switched off, saved on the server (/api/settings/share-card { review }) so both
 * apps draw the same card; the card leaves the review out while it is off (core CardFields, ShareCardReviewTest).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const contract = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs/specs/screens.json"), "utf8"));

test("UI Settings: the review's switch under the genres', on until switched off, saved on the server", () => {
  const ui = read("SettingsSetup.kt");
  const genres = ui.indexOf('"Genres on the share card"'), review = ui.indexOf('"Review on the share card"');
  assert.ok(genres > 0 && review > genres, "under the genres' switch");
  assert.match(ui, /review = it\.optBoolean\("review", true\)/, "the server's, on when it doesn't say");
  assert.match(ui, /saveSetting\(scope, context, client, "share-card", JSONObject\(\)\.put\("review", review\), SetupSettings\.shareReviewSaid\(review\)/);
  assert.match(ui, /Toggle\(review, Modifier\.parity\("settings-ui\.share-review"/);
  assert.match(ui, /SetupNote\("Both on by default\. Kept on the server: both apps draw the same card\."/);
  assert.match(read("SetupActions.kt"), /internal const val SHARE_REVIEW_INFO = /);
  assert.deepEqual(contract.screens["settings-ui"].items["share-review"], { kind: "action", label: "Review on the share card" });
});
