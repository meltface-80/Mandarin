// @ts-check
"use strict";
/*
 * manifest.js — what is published of a MusicBrainz pack (mbpack.yml): the pack's own meta (when it was built, from
 * which dump, how many releases), the gzip's size and SHA-256 and the pack's size unpacked; and the file to download,
 * or, for one too big for a file on GitHub (item 560b), its parts in order, which the server downloads one after the
 * other as the one gzip they were cut from (Identify/PackStore.Parts.cs).
 *
 *   node tools/mbpack/manifest.js --pack=mbpack.sqlite --gz=out/mbpack-1.sqlite.gz --out=out/mbpack-1.json
 *   node tools/mbpack/manifest.js --pack=all.sqlite --gz=all.sqlite.gz --parts=out/mbpack-1-all.sqlite.gz.part --out=…
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const Database = require("better-sqlite3");

/**
 * The manifest of [pack] gzipped as [gz]: with [parts], the files whose names begin so, in order, in place of [gz].
 * @param {{ pack: string, gz: string, parts?: string }} o
 * @returns {Record<string, unknown>}
 */
function manifest({ pack, gz, parts }) {
  const db = new Database(pack, { readonly: true });
  const rows = /** @type {{ key: string, value: string }[]} */ (db.prepare("SELECT key, value FROM meta").all());
  db.close();
  const out = /** @type {Record<string, unknown>} */ (Object.fromEntries(rows.map(r => [r.key, r.value])));
  const sha = crypto.createHash("sha256");
  const fd = fs.openSync(gz, "r");
  try {
    const buf = Buffer.alloc(1 << 20);
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) sha.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  if (parts) {
    const dir = path.dirname(parts), stem = path.basename(parts);
    out.parts = fs.readdirSync(dir).filter(f => f.startsWith(stem)).sort();
    const sum = /** @type {string[]} */ (out.parts).reduce((t, f) => t + fs.statSync(path.join(dir, f)).size, 0);
    if (sum !== fs.statSync(gz).size) throw new Error(`the parts come to ${sum} bytes, the pack's gzip to ${fs.statSync(gz).size}`);
  } else out.file = path.basename(gz);
  out.gz_size = fs.statSync(gz).size;
  out.size = fs.statSync(pack).size;
  out.sha256 = sha.digest("hex");
  return out;
}

module.exports = { manifest };

if (require.main === module) {
  const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)=(.*)$/.exec(a); return m ? [m[1], m[2]] : [a, ""]; }));
  if (!args.pack || !args.gz || !args.out) { console.error("usage: manifest.js --pack=FILE --gz=FILE [--parts=PREFIX] --out=FILE"); process.exit(2); }
  fs.writeFileSync(args.out, JSON.stringify(manifest({ pack: args.pack, gz: args.gz, parts: args.parts || undefined }), null, 1) + "\n");
}
