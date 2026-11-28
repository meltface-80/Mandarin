"use strict";
/*
 * Smart Picks' rules (item 550), held to Rouen's own unit tests case for case (Rouen's test/unit/smart-picks-seeds.test.js,
 * smart-picks-tune.test.js, smartpicks.test.js): the C# port (Extras/PickSeeds.cs, PickRank.cs, PickTune.cs,
 * PickListening.cs) asked through `mandarin-server score` (fn "picks", Extras/PicksCommand.cs). Each case names the
 * report it came from in Rouen ("THE one"); each was broken once here and failed.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { score } = require("./score");
const { built } = require("./server");

const skip = built();
const picks = (job) => score(Object.assign({ fn: "picks" }, job));
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 26);
const canon = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const al = (title, artist, genres, year) => ({ key: canon(title) + "||" + canon(artist), title,
  credits: artist.split(" & ").map((n) => ({ canon: canon(n), name: n })), genres, year });
const plays = (a, n, ago = 10) => Array.from({ length: n }, (_, i) => ({ key: a.key, ts: NOW - (ago + i) * DAY }));
const input = (o) => Object.assign({ trackPlays: [], hubs: [], now: NOW, halfLifeDays: 90 }, o);
const scoreOf = (o) => picks({ scores: [input(o)] }).score[0];
const choose = (o, cap, tune) => picks({ chooses: [{ input: input(o), cap, tune }] }).choose[0];

test("a whole album played weighs 0.5 + 0.5 × 2^(−age/90 days); All time weighs every play 1", { skip }, () => {
  const w = picks({ weights: [[0], [90 * DAY], [3650 * DAY], [3650 * DAY, null]] }).weight;
  assert.equal(w[0], 1);
  assert.equal(w[1], 0.75);
  assert.ok(Math.abs(w[2] - 0.5) < 1e-6);
  assert.equal(w[3], 1);
});

test("THE user's case: mostly classical and jazz, a few pop compilations: the seeds are mostly classical and jazz", { skip }, () => {
  const classical = ["Bach", "Pärt", "Reich", "Glass", "Satie", "Arvo", "Gorecki", "Hildegard", "Tallis", "Byrd"].map((n, i) => al("Works " + i, n, ["Classical"], 1970 + i * 3));
  const jazz = ["Jarrett", "Garbarek", "Abercrombie", "Towner", "Stenson", "Wollny", "Esbjörn", "Brahem"].map((n, i) => al("Session " + i, n, ["Jazz"], 1975 + i * 5));
  const pop = ["Michael Bolton", "Diana Ross", "The Association", "Barbra Streisand"].map((n) => al("Greatest Hits", n, ["Pop/Rock"], 1990));
  const albumPlays = [...classical.flatMap((a) => plays(a, 3)), ...jazz.flatMap((a) => plays(a, 3)), ...plays(pop[0], 1)];
  const c = choose({ albums: [...classical, ...jazz, ...pop], albumPlays }, 10);
  assert.deepEqual(c.slots, [["Classical", 6], ["Jazz", 4], ["Pop/Rock", 0]]);
  assert.deepEqual(c.seeds.filter((x) => x.genre === "Pop/Rock"), []);
  assert.ok(!c.seeds.some((x) => ["Diana Ross", "The Association", "Barbra Streisand"].includes(x.name)));
});

test("nothing is divided by albums owned; an album's plays are square-rooted", { skip }, () => {
  const big = Array.from({ length: 12 }, (_, i) => al("Box " + i, "Prolific", ["Jazz"], 1980));
  const small = al("Only", "Deliberate", ["Jazz"], 1980);
  const s = scoreOf({ albums: [...big, small], albumPlays: [...big.slice(0, 4).flatMap((a) => plays(a, 1, 0)), ...plays(small, 4, 0)] });
  assert.ok(s.prolific.score > s.deliberate.score);
  assert.ok(Math.abs(s.deliberate.score - 2) < 0.01);
});

test("a track played on its own counts a tenth, once a day an artist; a pick being tried counts nothing", { skip }, () => {
  const a = al("Spirit", "Nubya Garcia", ["Jazz"], 2020);
  const pick = al("Tried", "Somebody New", ["Jazz"], 2021);
  const trackPlays = [
    { key: a.key, ts: NOW - DAY, artists: a.credits }, { key: a.key, ts: NOW - DAY + 1000, artists: a.credits },
    { key: a.key, ts: NOW - 2 * DAY, artists: a.credits },
    { key: pick.key, ts: NOW - DAY, artists: pick.credits },
    { key: null, ts: NOW, artists: [{ canon: "not in the library", name: "Stranger" }] },
  ];
  const s = scoreOf({ albums: [a, pick], albumPlays: [], trackPlays, pickKeys: [pick.key] });
  const [w1, w2] = picks({ weights: [[DAY], [2 * DAY]] }).weight;
  assert.ok(Math.abs(s["nubya garcia"].score - 0.1 * Math.sqrt(w1 + w2)) < 1e-9);
  assert.equal(s["nubya garcia"].tracks, 2);
  assert.equal(s["somebody new"].score, 0, "THE one: sampling a pick made it a preference");
  assert.equal(s["not in the library"], undefined, "only the library's artists seed");
});

test("a famous artist seeds at a quarter", { skip }, () => {
  const bach = al("Goldberg", "Bach", ["Classical"], 1981);
  const other = al("Tabula", "Obscure", ["Classical"], 1977);
  const o = { albums: [bach, other], albumPlays: [...plays(bach, 50, 0), ...plays(other, 9, 0)], hubs: ["bach"] };
  const s = scoreOf(o);
  assert.ok(Math.abs(s.bach.score - s.bach.raw / 4) < 1e-9);
  assert.ok(s.bach.hub);
  assert.ok(s.bach.score < s.obscure.score);
  assert.deepEqual(choose(o, 5).seeds.map((x) => x.name), ["Obscure", "Bach"]);
});

test("a year of radio never outweighs albums listened to; a track from outside the library counts in its artist's own genres", { skip }, () => {
  const albumOf = al("Köln", "Album Listener", ["Jazz"], 1975);
  const radio = al("Hits", "Radio Artist", ["Jazz"], 1990);
  const trackPlays = Array.from({ length: 365 }, (_, i) => ({ key: null, ts: NOW - i * DAY, artists: radio.credits }));
  const s = scoreOf({ albums: [albumOf, radio], albumPlays: plays(albumOf, 25, 0), trackPlays });
  assert.ok(s["radio artist"].score < s["album listener"].score);
  assert.equal(s["radio artist"].genres.Other, undefined);
  assert.ok(s["radio artist"].genres.Jazz > 0);
});

test("an album crediting three artists counts once in the listening; one stray track doesn't take an artist to another genre", { skip }, () => {
  const sym = al("Ninth", "Karajan & Berliner & Beethoven", ["Classical"], 1963);
  const pops = ["P1", "P2", "P3"].map((n) => al("Single " + n, n, ["Pop/Rock"], 1990));
  assert.deepEqual(choose({ albums: [sym, ...pops], albumPlays: [...plays(sym, 10, 0), ...pops.flatMap((a) => plays(a, 1, 0))] }, 4).slots, [["Classical", 2], ["Pop/Rock", 2]]);
  const jazz = al("Blue", "Jazz Player", ["Jazz"], 1959);
  const comp = al("Now 12", "Jazz Player & Pop A & Pop B", ["Pop/Rock"], 1988);
  const many = ["Pop A", "Pop B", "Pop C"].map((n) => al("LP " + n, n, ["Pop/Rock"], 1985));
  const c = choose({ albums: [jazz, comp, ...many], albumPlays: [...plays(jazz, 4, 0), ...many.flatMap((a) => plays(a, 6, 0))],
    trackPlays: [{ key: comp.key, ts: NOW, artists: [{ canon: "jazz player", name: "Jazz Player" }] }] }, 4);
  assert.equal(c.seeds.find((x) => x.name === "Jazz Player").genre, "Jazz");
});

test("the slots never pass the cap; ties break the same way every time", { skip }, () => {
  const s = picks({ shares: [{ totals: { A: 50, B: 30, C: 20 }, room: { A: 9, B: 9, C: 9 }, cap: 2 }] }).share[0];
  assert.equal(s.reduce((x, [, n]) => x + n, 0), 2);
  const tie = ["Alpha", "Beta", "Gamma"].map((n) => al("LP", n, ["Jazz"], 1970));
  const o = { albums: tie, albumPlays: tie.flatMap((a) => plays(a, 2, 0)) };
  assert.deepEqual(choose(o, 2).seeds.map((x) => x.name), ["Alpha", "Beta"]);
  assert.deepEqual(choose(o, 2).seeds.map((x) => x.name), ["Alpha", "Beta"]);
});

test("a one-track release played whole is that album play, not a track play as well", { skip }, () => {
  const single = al("Single", "One Tracker", ["Jazz"], 2020);
  const s = scoreOf({ albums: [single], albumPlays: [{ key: single.key, ts: NOW }], trackPlays: [{ key: single.key, ts: NOW - 60000, artists: single.credits }] });
  assert.equal(s["one tracker"].tracks, 0);
});

test("seed slots by genre share: 40/25/35 gives 10/8/6; 5% one at least; 1% none; never more than a genre has", { skip }, () => {
  const r = picks({ shares: [
    { totals: { C: 40, J: 25, P: 35 }, room: { C: 99, J: 99, P: 99 }, cap: 24 },
    { totals: { Big: 96, Six: 3, One: 1 }, room: { Big: 99, Six: 99, One: 99 }, cap: 24 },
    { totals: { Big: 96, Five: 4 }, room: { Big: 99, Five: 99 }, cap: 5 },
    { totals: { Big: 95, Five: 5 }, room: { Big: 99, Five: 99 }, cap: 5 },
    { totals: { C: 1 }, room: { C: 3 }, cap: 24 },
  ] }).share;
  const m = (x) => Object.fromEntries(x);
  assert.deepEqual(r[0], [["C", 10], ["P", 8], ["J", 6]]);
  assert.equal(m(r[1]).One, 0);
  assert.equal(r[1].reduce((x, [, n]) => x + n, 0), 24);
  assert.equal(m(r[2]).Five, 0);
  assert.equal(m(r[3]).Five, 1, "THE one: a genre at 5% has one at least");
  assert.equal(m(r[4]).C, 3);
});

test("within a genre, round-robin across decades, highest first; an album in two genres counts half to each", { skip }, () => {
  const albums = [al("A", "Sixties One", ["Jazz"], 1962), al("B", "Sixties Two", ["Jazz"], 1965), al("C", "Seventies", ["Jazz"], 1975), al("D", "Nineties", ["Jazz"], 1995)];
  const albumPlays = [...plays(albums[0], 9), ...plays(albums[1], 8), ...plays(albums[2], 2), ...plays(albums[3], 1)];
  assert.deepEqual(choose({ albums, albumPlays }, 3).seeds.map((x) => x.name), ["Sixties One", "Seventies", "Nineties"]);
  const both = al("Fusion", "Crossover", ["Jazz", "Pop/Rock"], 1977);
  const t = scoreOf({ albums: [both], albumPlays: plays(both, 4, 0) }).crossover;
  assert.ok(Math.abs(t.genres.Jazz - t.genres["Pop/Rock"]) < 1e-9);
  assert.ok(Math.abs(t.genres.Jazz + t.genres["Pop/Rock"] - t.score) < 1e-9);
});

test("too little listening: topped up with the most-owned artists not widely played; an empty library, none", { skip }, () => {
  const albums = [al("X", "Heard", ["Jazz"], 2000), al("Y1", "Owned", ["Jazz"], 2000), al("Y2", "Owned", ["Jazz"], 2001),
    al("Z1", "Famous", ["Pop/Rock"], 2000), al("Z2", "Famous", ["Pop/Rock"], 2000), al("Z3", "Famous", ["Pop/Rock"], 2000)];
  assert.deepEqual(choose({ albums, albumPlays: plays(albums[0], 1), hubs: ["famous"] }, 5).seeds.map((x) => [x.name, x.via]), [["Heard", "listening"], ["Owned", "owned"]]);
  assert.deepEqual(choose({ albums: [], albumPlays: [] }, 5).seeds, []);
});

// ---- Tune (Rouen's test/unit/smart-picks-tune.test.js) ----
const lib = () => {
  const one = (title, artist, genres, year) => al(title, artist, genres, year);
  const albums = [
    ...["Jarrett", "Garbarek", "Abercrombie", "Towner"].map((n, i) => one("J7 " + i, n, ["Jazz"], 1972 + i)),
    ...["Wollny", "Brahem"].map((n, i) => one("J9 " + i, n, ["Jazz"], 1994 + i)),
    ...["Part", "Reich", "Glass"].map((n, i) => one("C8 " + i, n, ["Classical"], 1981 + i)),
    ...["Bolton", "Dayne"].map((n, i) => one("P8 " + i, n, ["Pop/Rock"], 1985 + i)),
  ];
  return { albums, albumPlays: albums.flatMap((a, i) => plays(a, 2 + (i % 3))) };
};
const seedsWith = (tune, cap = 6) => choose(lib(), cap, tune).seeds;

test("Tune: untuned (Reset) is exactly the seeds before Tune; {} is As I listen; Adventure defaults to Far", { skip }, () => {
  assert.deepEqual(seedsWith({}).map((s) => s.name), choose(lib(), 6).seeds.map((s) => s.name));
  assert.deepEqual(picks({ tunes: [{}] }).tune[0], { window: 2, adventure: 4, genres: {}, decades: {}, more: [], never: [] });
});

test("Tune's Listening window: Recent favours this week's plays, All time weighs every play the same", { skip }, () => {
  const recent = al("New", "Fresh", ["Jazz"], 2025);
  const old = al("Old", "Veteran", ["Jazz"], 1975);
  const o = (h) => scoreOf({ albums: [recent, old], albumPlays: [...plays(recent, 3, 1), ...plays(old, 4, 400)], halfLifeDays: h });
  assert.ok(o(14).fresh.score > o(14).veteran.score);
  assert.ok(o(null).fresh.score < o(null).veteran.score, "THE one: All time still weighed old plays less");
});

test("Tune's Genres: Never takes a genre's artists out altogether; More doubles its share, Less halves it", { skip }, () => {
  assert.ok(!seedsWith({ genres: { "Pop/Rock": "never" } }, 11).some((s) => ["Bolton", "Dayne"].includes(s.name)));
  const classical = (t) => seedsWith(t, 6).filter((s) => s.genre === "Classical").length;
  assert.equal(classical({}), 2);
  assert.equal(classical({ genres: { Classical: "more" } }), 3);
  assert.equal(classical({ genres: { Classical: "less" } }), 1);
});

test("Tune's Never reaches artists owned but not played, by their own albums' genre and decade", { skip }, () => {
  const played = al("Köln", "Jarrett", ["Jazz"], 1975);
  const owned = [al("Hits", "Bolton", ["Pop/Rock"], 1987), al("Tell It", "Dayne", ["Pop/Rock"], 1988), al("Kind", "Davis", ["Jazz"], 1959), al("Blue", "Mitchell", ["Folk"], 1971)];
  const o = { albums: [played, ...owned], albumPlays: plays(played, 2) };
  const seeds = (t) => choose(o, 5, t).seeds.map((x) => x.name + ":" + x.via).sort();
  assert.deepEqual(seeds({ genres: { "Pop/Rock": "never" }, decades: { "1950s": "never" } }), ["Jarrett:listening", "Mitchell:owned"]);
  assert.equal(seeds({}).length, 5);
});

test("Tune's Decades: Never none; More dealt twice as often; Less every other round", { skip }, () => {
  assert.ok(!seedsWith({ decades: { "1990s": "never" } }, 11).some((s) => ["Wollny", "Brahem"].includes(s.name)));
  const jazzOnly = { genres: { Classical: "never", "Pop/Rock": "never" } };
  const nineties = (t) => seedsWith(Object.assign({}, jazzOnly, t), 3).filter((s) => s.decade === "1990s").length;
  assert.equal(nineties({}), 1);
  assert.equal(nineties({ decades: { "1990s": "more" } }), 2);
  assert.equal(nineties({ decades: { "1970s": "more", "1990s": "less" } }), 0);
});

test("Tune's Artists: More from X always a seed; Never start from X never one; one no longer in the library, none", { skip }, () => {
  const more = seedsWith({ genres: { "Pop/Rock": "never" }, more: [{ name: "Dayne" }] }, 4);
  assert.ok(more.some((s) => s.name === "Dayne" && s.via === "more"));
  assert.equal(more.length, 4);
  assert.ok(!seedsWith({ never: ["Jarrett"] }, 11).some((s) => s.name === "Jarrett"));
  assert.ok(!seedsWith({ more: ["Nobody"] }, 4).some((s) => s.name === "Nobody"));
});

test("Adventure: Far is fewest seeds first; Close the most connected; between, a blend", { skip }, () => {
  const c = (n, seeds, score) => ({ mbid: n, name: n, canon: n, score, seeds, seedNames: seeds });
  const cands = [c("a", ["s1"], 10), c("b", ["s1", "s2", "s3"], 50), c("d", ["s1", "s2"], 30), c("e", ["s2"], 40)];
  const r = picks({ ranks: [{ cands }, { cands, adventure: 4 }, { cands, adventure: 0 }, { cands, adventure: 2 }] }).rank.map((x) => x.join(""));
  assert.equal(r[0], "eadb");
  assert.equal(r[1], "eadb");
  assert.equal(r[2], "bdea", "THE one: Close wasn't by connection and similarity");
  assert.ok(r[3] !== r[2] && r[3] !== r[1]);
  assert.equal(new Set(r[3]).size, 4);
});

test("a Tune is checked whole: a bad field refuses it all; an artist can't be both More and Never", { skip }, () => {
  const t = picks({ tunes: [{ window: 5 }, { adventure: "far" }, { genres: { Jazz: "lots" } }, { decades: { 1975: "more" } },
    { more: ["Jarrett"], never: ["jarrett"] }, { more: [{}] }, { decades: { "990s": "less", "0s": "never" } },
    { window: 0, genres: { Jazz: "more", Classical: "as" }, decades: { unknown: "never" }, more: ["Jarrett", "Jarrett"] }] }).tune;
  assert.match(t[0].error, /window must be 0-4/);
  assert.match(t[1].error, /adventure/);
  assert.match(t[2].error, /never, less, as or more/);
  assert.match(t[3].error, /not a decade/);
  assert.match(t[4].error, /both/);
  assert.match(t[5].error, /not an artist/, "THE one: {} taken as an artist called \"undefined\"");
  assert.deepEqual(t[6].decades, { "990s": "less", "0s": "never" });
  assert.deepEqual(t[7], { window: 0, adventure: 4, genres: { Jazz: "more" }, decades: { unknown: "never" }, more: [{ canon: "jarrett", name: "Jarrett" }], never: [] });
});

test("one artist moved: More, Never or neither, never both", { skip }, () => {
  const r = picks({ withs: [{ tune: { more: ["Jarrett"] }, name: "jarrett", as: "never" }, { tune: { never: ["Jarrett"] }, name: "Jarrett", as: "none" },
    { tune: {}, name: "Jarrett", as: "always" }, { tune: {}, name: "  ", as: "more" }] }).with;
  assert.deepEqual(r[0].more, []);
  assert.deepEqual(r[0].never, [{ canon: "jarrett", name: "jarrett" }], "THE one: Never left the artist in More too");
  assert.deepEqual(r[1].never, []);
  assert.match(r[2].error, /more, never or none/);
  assert.match(r[3].error, /not an artist/);
});

test("a Tune described for Why these picks: only what differs from As I listen", { skip }, () => {
  const d = picks({ describes: [{ window: 4, genres: { Jazz: "more" } }, {}, { adventure: 1, more: ["A"], never: ["B", "C"] }] }).describe;
  assert.deepEqual(d[0], ["Listening window: All time", "Jazz: More"]);
  assert.deepEqual(d[1], []);
  assert.deepEqual(d[2], ["Adventure: Near", "More from A", "Never start from B, C"]);
});

// ---- Listening, from Mandarin's own plays (PickListening.cs) ----
test("an album played: every track of it in one run on one room; another album, a play of no album or 12 hours end the run", { skip }, () => {
  const H = 3600 * 1000;
  const p = (album, track, ts, zone = "Lounge") => ({ album, track, zone, ts });
  const tracks = { 1: [11, 12, 13], 2: [21, 22] };
  const r = picks({ albumPlays: [
    { tracks, plays: [p(1, 11, 0), p(1, 13, 1 * H), p(1, 12, 2 * H)] },                         // out of order: played
    { tracks, plays: [p(1, 11, 0), p(2, 21, 1 * H), p(1, 12, 2 * H), p(1, 13, 3 * H)] },       // another album between: not
    { tracks, plays: [p(1, 11, 0), p(1, 12, 1 * H), p(1, 13, 14 * H)] },                        // 13 hours on: not
    { tracks, plays: [p(1, 11, 0), p(1, 12, 1 * H), p(1, 13, 2 * H, "Kitchen")] },              // another room: not
    { tracks, plays: [p(2, 21, 0), p(2, 22, H), p(2, 21, 2 * H), p(2, 22, 3 * H)] },            // twice through: two
    { tracks, plays: [p(1, 11, 0), p(null, null, H), p(1, 12, 2 * H), p(1, 13, 3 * H)] },       // a play of no album between: not
    { tracks, plays: [p(3, 31, 0)] },                                                            // tracks unknown: never
  ] }).albumPlays;
  assert.deepEqual(r[0], [[1, "Lounge", 2 * H]]);
  assert.deepEqual(r[1], []);
  assert.deepEqual(r[2], []);
  assert.deepEqual(r[3], []);
  assert.deepEqual(r[4], [[2, "Lounge", H], [2, "Lounge", 3 * H]]);
  assert.deepEqual(r[5], []);
  assert.deepEqual(r[6], []);
});

test("a track alone: no other track of its album on its room within 12 hours either side", { skip }, () => {
  const H = 3600 * 1000;
  const r = picks({ alones: [[
    { album: 1, track: 11, zone: "L", ts: 0 }, { album: 1, track: 12, zone: "L", ts: H },       // an album's run: neither alone
    { album: 2, track: 21, zone: "L", ts: 2 * H },                                               // alone
    { album: 1, track: 13, zone: "K", ts: 3 * H },                                               // another room: alone
    { album: 1, track: 11, zone: "L", ts: 30 * H },                                              // a day on: alone
    { album: null, track: null, zone: "L", ts: 31 * H },                                         // no album: alone
  ]] }).alone[0];
  assert.deepEqual(r, [2 * H, 3 * H, 30 * H, 31 * H]);
});

// ---- Candidates (PickRank.cs; Rouen's rank.js) ----
test("candidates keep every seed they came from; dealt round-robin by their first seed; the sentence under a pick", { skip }, () => {
  const c = picks({ collects: [{ seedNames: { m1: "Keith Jarrett", m2: "Jan Garbarek" }, rows: [
    { mbid: "x", name: "Labradford", score: 0.4, seed: "m1" }, { mbid: "x", name: "Labradford", score: 0.9, seed: "m2" },
    { mbid: "x", name: "Labradford", score: 0.1, seed: "m1" }, { mbid: "y", name: "", score: 1, seed: "m1" }] }] }).collect[0];
  assert.equal(c.length, 1, "a row with no name taken");
  assert.equal(c[0].score, 0.9);
  assert.deepEqual(c[0].seeds, ["m1", "m2"], "THE one (Rouen): a candidate arriving twice overwrote itself");
  assert.deepEqual(c[0].seedNames, ["Keith Jarrett", "Jan Garbarek"]);
  const k = (n, s) => ({ mbid: n, name: n, canon: n, score: 1, seeds: [s], seedNames: [] });
  assert.deepEqual(picks({ diversifies: [[k("a1", "A"), k("a2", "A"), k("a3", "A"), k("b1", "B"), k("c1", "C")]] }).diversify[0],
    ["a1", "b1", "c1", "a2", "a3"], "THE one (Rouen): five neighbours of one loud seed");
  assert.deepEqual(picks({ reasons: [[], ["Keith Jarrett"], ["Keith Jarrett", "Jan Garbarek", "Arvo Pärt"]] }).reason,
    ["Close to what you already listen to", "Because you play Keith Jarrett", "Because you play Keith Jarrett and Jan Garbarek"]);
});

test("plays read by time a page at a time: every one once, a time shared across pages or longer than a page", () => {
  const [a, b, c] = picks({ pages: [
    { rows: [[1, 10], [2, 20], [3, 20], [4, 20], [5, 30], [6, 40]], size: 2 },
    { rows: [[1, 10], [2, 20], [3, 20], [4, 20], [5, 20], [6, 20], [7, 50]], size: 2 },
    { rows: [], size: 2 }] }).pages;
  assert.deepEqual(a.rows, [1, 2, 3, 4, 5, 6], "a time across a page's end: none lost, none twice");
  assert.deepEqual(b.rows, [1, 2, 3, 4, 5, 6, 7], "five plays of one time, pages of two: read again larger");
  assert.deepEqual(c.rows, []);
  assert.ok(a.reads > 1, "read in pages");
});
