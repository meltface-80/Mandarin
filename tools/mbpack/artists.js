// @ts-check
"use strict";
/*
 * artists.js — the MusicBrainz pack's artists (item 560), built by build.js from the same dump: its COPY reader and
 * helpers are passed in. Each artist any release credits goes in, so the server finds an artist's MusicBrainz id by its
 * name, and a packed release's credited artists by the release, without asking musicbrainz.org (whose one request a
 * second the whole server shares: a library being identified kept it too busy for Smart Picks' lookups).
 */
/*
 * The artists (item 560): each one any release credits, with its MusicBrainz id, MusicBrainz's word to tell it from
 * others of its name, and how many releases credit it (the likelier of two of one name); the names and aliases each
 * goes by; and each packed release's credited artists in order. So the server finds an artist's id by its name, and a
 * release's (by its id or barcode) artists, without asking musicbrainz.org.
 */
/**
 * The pack's artists written into [pack], from the dump's artist tables (the build's temporary database [tmp] holding
 * every release's credit): the number of artists kept.
 * @param {{ dump: string, L: any, tmp: any, pack: any, keptAc: Map<number, number>, log: (s: string) => void, took: () => string,
 *   eachRow: (dir: string, table: string, cols: any, fn: (row: string[], cols: any) => void) => Promise<number>,
 *   field: (s: string) => (string | null), gidBlob: (g: any) => Buffer, IdArray: any }} o
 * @returns {Promise<number>}
 */
async function artists({ dump, L, tmp, pack, keptAc, log, took, eachRow, field, gidBlob, IdArray }) {
  // A dump without them (a test's few tables): a pack without artists, as before item 560; the server asks musicbrainz.org.
  const fs = require("fs"), path = require("path");
  const missing = ["artist", "artist_alias", "artist_credit_name"].filter(t => !fs.existsSync(path.join(dump, t)));
  if (missing.length) { log(`artists: none (the dump has no ${missing.join(", ")})`); return 0; }
  const acns = { rows: [], stmt: tmp.prepare("INSERT INTO acn VALUES (?, ?, ?)") };
  const flushAcn = tmp.transaction(() => { for (const r of acns.rows) acns.stmt.run(r); acns.rows.length = 0; });
  await eachRow(dump, "artist_credit_name", L.artist_credit_name, (r, c) => {
    acns.rows.push([Number(r[c.artist_credit]), Number(r[c.position]) || 0, Number(r[c.artist])]);
    if (acns.rows.length >= 50000) flushAcn();
  });
  flushAcn();
  tmp.exec("CREATE INDEX acn_ac ON acn (ac, pos);");
  const counts = new IdArray();
  for (const [artist, n] of tmp.prepare("SELECT acn.artist, COUNT(*) FROM rel JOIN acn ON acn.ac = rel.ac GROUP BY acn.artist").raw().iterate()) counts.set(artist, n);
  log(`artist credits read (${took()})`);

  const addArtist = pack.prepare("INSERT INTO artists VALUES (?, ?, ?, ?, ?)");
  const addName = pack.prepare("INSERT INTO artist_names VALUES (?, ?)");
  const names = new Map();   // artist → the names it is listed by, lower-cased, so each goes in once
  let kept = 0;
  const pending = [];
  const writeArtists = pack.transaction((list) => { for (const a of list) { addArtist.run(a); addName.run(a[2], a[0]); } });
  await eachRow(dump, "artist", L.artist, (r, c) => {
    const id = Number(r[c.id]);
    const n = counts.get(id);
    if (!n) return;
    const name = field(r[c.name]) || "";
    pending.push([id, gidBlob(field(r[c.gid])), name, field(r[c.comment]) || null, n]);
    names.set(id, new Set([name.toLowerCase()]));
    kept++;
    if (pending.length >= 20000) { writeArtists(pending); pending.length = 0; }
  });
  writeArtists(pending);
  const aliases = [];
  const writeNames = pack.transaction((list) => { for (const a of list) addName.run(a); });
  await eachRow(dump, "artist_alias", L.artist_alias, (r, c) => {
    const id = Number(r[c.artist]);
    const seen = names.get(id);
    const name = field(r[c.name]);
    if (!seen || !name || seen.has(name.toLowerCase())) return;
    seen.add(name.toLowerCase());
    aliases.push([name, id]);
    if (aliases.length >= 50000) { writeNames(aliases); aliases.length = 0; }
  });
  writeNames(aliases);
  names.clear();

  const credit = tmp.prepare("SELECT pos, artist FROM acn WHERE ac = ? ORDER BY pos").raw();
  const addCredit = pack.prepare("INSERT INTO release_artists VALUES (?, ?, ?)");
  pack.transaction(() => { for (const [rel, ac] of keptAc) for (const [pos, artist] of credit.all(ac)) if (counts.get(artist)) addCredit.run(rel, pos, artist); })();
  pack.exec("CREATE INDEX artists_gid ON artists (gid); CREATE INDEX artist_names_name ON artist_names (name); CREATE INDEX release_artists_rel ON release_artists (rel, pos);");
  log(`artists: ${kept} (${took()})`);
  return kept;
}

module.exports = { artists };
