// @ts-check
"use strict";
/*
 * barcoded.js — the MusicBrainz pack of the releases with a barcode alone, made from the pack of every release
 * (item 560b). The pack of every release is too big for one file on GitHub (2 GB a file), so it is published in
 * parts, which only a server from item 560b on puts together; a server before it reads mbpack-1.json and its one file,
 * which goes on being this: every release with a barcode, with its tracks and artists, as before.
 *
 *   node tools/mbpack/barcoded.js --from=mbpack.sqlite --out=mbpack-barcoded.sqlite
 */
const fs = require("fs");
const Database = require("better-sqlite3");

/**
 * [out] made from the pack [from]: its releases without a barcode taken out, with their tracks' words and artists,
 * and the release groups none of the rest is in.
 * @param {{ from: string, out: string, log?: (s: string) => void }} o
 * @returns {{ releases: number }}
 */
function barcoded({ from, out, log = () => {} }) {
  fs.rmSync(out, { force: true });
  fs.copyFileSync(from, out);
  const db = new Database(out);
  db.pragma("journal_mode = OFF");
  db.pragma("synchronous = OFF");
  const has = (/** @type {string} */ t) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
  db.exec("DELETE FROM releases WHERE code IS NULL OR code = ''");
  if (has("release_artists")) db.exec("DELETE FROM release_artists WHERE rel NOT IN (SELECT id FROM releases)");
  // A server before item 560b knows nothing of the index: it goes, with the room it takes.
  if (has("title_words")) db.exec("DROP TABLE title_words");
  db.exec("DELETE FROM groups WHERE id NOT IN (SELECT grp FROM releases WHERE grp IS NOT NULL)");
  const releases = /** @type {{ n: number }} */ (db.prepare("SELECT COUNT(*) AS n FROM releases").get()).n;
  const meta = db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)");
  meta.run("releases", String(releases));
  meta.run("barcodes_only", "1");
  db.prepare("DELETE FROM meta WHERE key = 'title_index'").run();
  db.exec("VACUUM");
  db.close();
  log(`barcoded: ${out} ${releases} releases, ${Math.round(fs.statSync(out).size / 1048576)} MB`);
  return { releases };
}

module.exports = { barcoded };

if (require.main === module) {
  const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)=(.*)$/.exec(a); return m ? [m[1], m[2]] : [a, ""]; }));
  if (!args.from || !args.out) { console.error("usage: barcoded.js --from=FILE --out=FILE"); process.exit(2); }
  barcoded({ from: args.from, out: args.out, log: s => console.error(s) });
}
