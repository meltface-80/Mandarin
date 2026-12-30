"use strict";
/*
 * The Library's filter (/api/library/albums?prefix=) finds a band without its "The" (bug list item 742): "last din"
 * finds The Last Dinner Party, as "the last din" does. Before, an artist was matched only from the start of its whole
 * name, so a band whose name begins with "The" had to be typed with it (an album's title already was found without
 * its "The", by its sort form). Only a leading "the" and its space are left out of an artist's name: "A Perfect
 * Circle" still needs its "A", "Theatre of Tragedy" isn't found by "atre", and the filter still matches from the
 * start, so "dinner" finds nothing. Each artist of a shared credit is matched the same way ("national" finds
 * Phoebe Bridgers & The National).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { gen } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");
const { built } = require("./server");

test("the Library's filter finds a band without its \"The\"", { skip: built(), timeout: 120000 }, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-prefix-the-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const music = path.join(root, "music");
  const album = (artist, title, year) => gen(path.join(music, artist, title, "01 One.flac"), { seconds: 1, tags: { title: "One", artist, album: title, track: 1, date: year } });
  album("The Last Dinner Party", "From the Pyre", "2025");
  album("The Last Dinner Party", "Prelude to Ecstasy", "2024");
  album("Phoebe Bridgers & The National", "Shared", "2020");
  album("A Perfect Circle", "Mer de Noms", "2000");
  album("Theatre of Tragedy", "Velvet Darkness They Fear", "1996");
  album("Daft Punk", "Discovery", "2001");

  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: music, dataDir: path.join(root, "data"), serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const H = { Authorization: "Bearer " + await signIn(B) };
  await scanned(B, H, st => st.index_count >= 6 && !st.scan.running, "6 albums in, the scan ended");
  const found = async (prefix) => {
    const j = await (await fetch(B + "/api/library/albums?count=200&prefix=" + encodeURIComponent(prefix), { headers: H })).json();
    return j.albums.map(a => a.title).sort();
  };

  const dinnerParty = ["From the Pyre", "Prelude to Ecstasy"];
  assert.deepStrictEqual(await found("last din"), dinnerParty, "\"last din\": The Last Dinner Party, its \"The\" left out");
  assert.deepStrictEqual(await found("Last Dinner Party"), dinnerParty, "its whole name without the \"The\", any case");
  assert.deepStrictEqual(await found("the last din"), dinnerParty, "with its \"The\", as before");
  assert.deepStrictEqual(await found("national"), ["Shared"], "an artist of a shared credit, its \"The\" left out");
  assert.deepStrictEqual(await found("dinner"), [], "still from the start of a name, not anywhere in it");
  assert.deepStrictEqual(await found("perfect"), [], "only a leading \"The\" is left out, not \"A\"");
  assert.deepStrictEqual(await found("atre"), [], "\"The\" only as a word of its own: Theatre keeps its first letters");
  assert.deepStrictEqual(await found("theatre"), ["Velvet Darkness They Fear"], "Theatre of Tragedy from its start");
  assert.deepStrictEqual(await found("pyre"), [], "an album's title from its start, as before");
  assert.deepStrictEqual(await found("daft"), ["Discovery"], "a name without a \"The\", as before");
});
