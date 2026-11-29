"use strict";
/*
 * A MusicBrainz data dump of a few rows, in the dump's own COPY text (escapes and \\N included), for the pack's
 * builder (tools/mbpack): test/mbpack.test.js and test/mbpack-all.test.js. Three releases of Yes, two with a barcode,
 * one without; Simon & Garfunkel's with an empty barcode.
 */
const fs = require("fs");
const path = require("path");

const G = n => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const N = "\\N";

function writeDump(dir) {
  const t = (name, rows) => fs.writeFileSync(path.join(dir, name), rows.map(r => r.join("\t")).join("\n") + "\n");
  t("artist_credit", [[1, "Yes", 1, 1, "2000", 0, G(901)], [2, "Steven Wilson", 1, 1, "2000", 0, G(902)], [3, "Simon & Garfunkel", 1, 1, "2000", 0, G(903)]]);
  t("release_group_primary_type", [[1, "Album", N, 1, N, G(801)]]);
  t("release_group_secondary_type", [[7, "Remix", N, 1, N, G(802)]]);
  t("release_group_secondary_type_join", [[10, 7, "2000"]]);
  t("release_status", [[1, "Official", N, 1, N, G(803)]]);
  t("iso_3166_1", [[221, "GB"], [222, "US"]]);
  t("medium_format", [[1, "CD", N, 0, 1982, "t", N, G(804)], [12, "Digital Media", N, 0, N, "f", N, G(805)]]);
  t("release_group", [
    [10, G(10), "Tales From Topographic Oceans", 1, 1, "Steven Wilson remix", 0, "2000"],
    [11, G(11), "Tales From Topographic Oceans", 1, 1, "", 0, "2000"],
    [12, G(12), "Bridge Over Troubled Water", 3, 1, "", 0, "2000"]]);
  t("release", [
    // EAN-13 with its leading 0, a tab escaped in the note.
    [100, G(100), "Tales From Topographic Oceans", 1, 10, 1, N, N, N, "0081227934019", "2016\\tremix", 0, -1, "2000"],
    [101, G(101), "Tales From Topographic Oceans", 1, 11, 1, N, N, N, "075679082424", "", 0, -1, "2000"],
    // No barcode: not in the pack, but its 1973 date is its group's first.
    [102, G(102), "Tales From Topographic Oceans", 1, 11, 1, N, N, N, N, "", 0, -1, "2000"],
    [103, G(103), "Bridge Over Troubled Water", 3, 12, 1, N, N, N, "", "", 0, -1, "2000"]]);
  t("release_country", [[100, 221, 2016, 10, 21], [100, 222, 2017, N, N], [101, 222, 1989, N, N], [102, 221, 1973, 12, 7]]);
  t("release_unknown_country", [[103, 1970, 1, 26]]);
  t("medium", [[500, 100, 1, 1, "", 0, "2000", 2, G(500)], [501, 100, 2, 1, "", 0, "2000", 2, G(501)], [502, 101, 1, 12, "", 0, "2000", 1, G(502)], [503, 102, 1, 1, "", 0, "2000", 1, G(503)]]);
  t("track", [
    [1, G(1001), 1, 500, 2, "2", "The Revealing Science of God", 1, 1221000, 0, "2000", "f"],
    [2, G(1002), 2, 500, 1, "1", "Dance of the Dawn", 2, 60000, 0, "2000", "f"],
    [3, G(1003), 3, 501, 1, "1", "The Ancient", 1, 1100000, 0, "2000", "f"],
    [4, G(1004), 4, 501, 2, "2", "Ritual", 1, N, 0, "2000", "f"],
    [5, G(1005), 5, 502, 1, "1", "Whole album", 1, 4000000, 0, "2000", "f"],
    [6, G(1006), 6, 503, 1, "1", "Not packed", 1, 1, 0, "2000", "f"]]);
  // The artists (item 560): Yes on its releases; Paul Simon and Art Garfunkel on theirs; Steven Wilson credited on a
  // track alone, and Nobody on nothing, so neither is kept.
  const artist = (id, gid, name, note) => [id, gid, name, name, N, N, N, N, N, N, 1, N, N, note, 0, "2000", "f", N, N];
  t("artist", [artist(31, G(31), "Yes", "UK progressive rock band"), artist(32, G(32), "Steven Wilson", ""), artist(33, G(33), "Paul Simon", ""),
    artist(34, G(34), "Art Garfunkel", ""), artist(35, G(35), "Nobody", "")]);
  const alias = (id, of, name) => [id, of, name, N, 0, "2000", N, name, N, N, N, N, N, N, "f", "f"];
  t("artist_alias", [alias(1, 33, "Paul Frederic Simon"), alias(2, 31, "YES"), alias(3, 35, "No One")]);
  t("artist_credit_name", [[1, 0, 31, "Yes", ""], [2, 0, 32, "Steven Wilson", ""], [3, 0, 33, "Simon", " & "], [3, 1, 34, "Garfunkel", ""]]);
  fs.writeFileSync(path.join(dir, "TIMESTAMP"), "2026-10-01 00:00:00+00\n");
}

module.exports = { writeDump, G, N };
