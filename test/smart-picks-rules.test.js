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
