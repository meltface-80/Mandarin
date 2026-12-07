"use strict";
/*
 * The queue plays on when the server drops (bug list item 571, checking Mallard's item 107: "if the phone has cached up
 * to five tracks ahead then an offline mode or loss of connection to the server should allow those cached tracks to
 * continue playing, and normal playback to resume once the connection is re-established").
 *
 * Mallard needed it built: Lyrion hands its player one track ahead, so the phone had to play on from its cache by
 * itself (core OfflineQueue). Mandarin's phone was built the other way round from the start: the server's queue is
 * the phone's player's own list, every track of it, and the tracks ahead (20 on Wi-Fi, 10 on mobile data unless
 * chosen, CachePlanTest) are fetched into the phone's cache, through which the player reads. So the server going
 * away stops nothing the player needs for what is held: it plays on from the cache, track after track; at a track
 * not held it waits, and plays on once the server answers; and back in touch it tells the server where it is. This
 * holds that together, in the app's source (the app isn't run here), so a change that breaks it fails.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const body = (src, from) => { const i = src.indexOf(from); assert.ok(i >= 0, from); const j = src.indexOf("\n    }\n", i); return src.slice(i, j); };
const player = read("PhonePlayerService.kt");

test("the server's queue is the phone player's own list, every track of it", () => {
  const apply = body(player, "private fun apply(c: Phone.Command");
  assert.match(apply, /"load", "sync" -> \{\s+val items = c\.items\.map\(::mediaItem\)/);
  assert.match(apply, /player\.setMediaItems\(items, index, \(c\.seconds \* 1000\)\.toLong\(\)\)/);
});

test("the player reads through the phone's cache, a track found there by which track it is", () => {
  assert.match(player, /cacheSource = CacheDataSource\.Factory\(\)\s+\.setCache\(cache\)\s+\.setUpstreamDataSourceFactory\(routed\)/);
  assert.match(player, /\.setCacheKeyFactory\(CacheKeyFactory \{ spec -> keyFor\(spec\.uri\.toString\(\)\) \?: spec\.key \?: spec\.uri\.toString\(\) \}\)/);
  assert.match(player, /val sources = DefaultDataSource\.Factory\(this, cacheSource\)/);
  // The tracks ahead fetched into it, as many as Settings → Downloads says, by the same key.
  const ahead = body(player, "private val fetchAhead = Runnable {");
  assert.match(ahead, /val count = if \(isMetered\) s\.cacheMobile else s\.cacheWifi/);
  assert.match(ahead, /CachePlan\.toFetch\(next, count\)/);
  assert.match(ahead, /DataSpec\.Builder\(\)\.setUri\(url\)\.setKey\(key\)\.build\(\)/);
});

test("the server not answering touches nothing of the player's", () => {
  const loop = body(player, "internal fun loop(gen: Int)");
  // The only use of the player in the command loop: a queue put back after a restart, and only into an empty player,
  // so a hello after an outage never takes the phone back to where the server last had it.
  assert.deepEqual(loop.match(/player\.[a-zA-Z]+/g), ["player.mediaItemCount"]);
  assert.match(loop, /if \(!localMode && player\.mediaItemCount == 0\) restore\(resume\)/);
  const unreachable = loop.slice(loop.indexOf("} catch (e: Exception) {"));
  assert.doesNotMatch(unreachable, /stop|apply\(|main\.post/, "an unreachable server only waits to ask again");
  // Offline mode on (by the menu, or by itself after three minutes, item 571): the server isn't asked, the phone plays.
  assert.match(loop, /if \(Store\.offlineMode\(this\)\) \{ connected = false; hello = false; pause\(2_000\); continue \}/);
});

test("going offline, by the server lost or Offline mode, leaves the phone's player playing", () => {
  for (const f of ["ServerReach.kt", "OfflineNow.kt"]) assert.doesNotMatch(read(f), /PhonePlayerService/, f);
  const changed = body(read("MainActivity.kt"), "fun offlineModeChanged()");
  assert.doesNotMatch(changed, /PhonePlayerService/);
  assert.match(changed, /stopService\(Intent\(this, NowPlayingService::class\.java\)\)/, "only the server rooms' lock screen");
});

test("a track not held waits for the server, and plays on once it answers; the server hears where the phone is", () => {
  const err = body(player, "private fun resumeAfterError(error: PlaybackException)");
  assert.match(err, /resumeWanted = resumeWanted \|\| player\.playWhenReady\s+return/);
  assert.doesNotMatch(err, /player\.(stop|clearMediaItems|seekTo)/, "nothing skipped or thrown away");
  assert.match(body(player, "internal fun loop(gen: Int)"), /if \(failures > 0 \|\| resumeWanted\) serverBack\(\)/);
  assert.match(body(player, "private fun serverBack()"), /player\.play\(\)/);
  // Every 10 s while playing the phone reports its place: the server follows it, track and position (the phone's wins).
  const beat = body(player, "internal val heartbeat = object : Runnable {");
  assert.match(beat, /if \(player\.isPlaying\) \{[^\n]*report\(\) \}/);
  assert.match(beat, /main\.postDelayed\(this, 10_000\)/);
});
