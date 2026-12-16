// @ts-check
"use strict";
/*
 * A track the phone can't play is skipped rather than tried for ever (item 633). Its tries spent (four), the player
 * waited for the server and started it again with each answer from it: a track the server answered for but couldn't
 * send (a file it can't read) was started, failed four times, and started again with the next answer, for ever. Now
 * it is started again once; failing through its tries again with the server answering, it is skipped, and the log says
 * why. With the server away, the player waits, however long, as before. The decision is core's TrackGiveUp
 * (TrackGiveUpTest); here each site is held to its shape.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
const svc = fs.readFileSync(path.join(APP, "PhonePlayerService.kt"), "utf8");
const skip = fs.readFileSync(path.join(APP, "FailingTrack.kt"), "utf8");

test("the player starts a track again once when the server is back, and skips it if it fails again with the server answering", () => {
  assert.match(svc, /private val giveUp = com\.musicd\.server\.client\.TrackGiveUp\(\)/);
  assert.match(svc, /private fun serverBack\(\) \{[\s\S]*?retries = 0\s+giveUp\.resumed\(player\.currentMediaItem\?\.mediaId\)\s+if \(player\.playbackState == Player\.STATE_IDLE/, "the start again, noted");
  assert.match(svc, /override fun onIsPlayingChanged\(isPlaying: Boolean\) \{ if \(isPlaying\) \{ retries = 0; giveUp\.played\(\) \}/, "a track that plays is fine again");
  const spent = svc.slice(svc.indexOf("private fun resumeAfterError("), svc.indexOf("private fun ensurePrepared("));
  assert.match(spent, /if \(retries >= 4\) \{\s+\/\/[^\n]*\n\s+val track = player\.currentMediaItem\?\.mediaId\s+if \(giveUp\.spent\(track, serverAnswers = connected\) == com\.musicd\.server\.client\.TrackGiveUp\.Next\.SKIP\) \{ retries = 0; resumeWanted = false; FailingTrack\.skip\(player, track, error\); reportSoon\(\); return \}/, "skipped only with the server answering");
  // Otherwise as before: waiting for the server.
  assert.match(spent, /\/\/ Given up for now \(the server updating, say\)[\s\S]*?resumeWanted = resumeWanted \|\| player\.playWhenReady\s+return\s+\}/);
});

test("a skipped track is said in Mandarin's log with why, and the next one plays as the skipped one did", () => {
  assert.match(skip, /Log\.w\("PhonePlayer", "skipping track \$track: it failed again once the server was back, the server answering \(\$\{error\.errorCodeName\}: \$\{error\.cause\?\.message\}\)"\)/);
  assert.match(skip, /if \(!player\.hasNextMediaItem\(\)\) return\s+val wasPlaying = player\.playWhenReady\s+player\.seekToNextMediaItem\(\)\s+player\.prepare\(\)\s+player\.playWhenReady = wasPlaying/);
  // PhonePlayer's lines of Android's log are among those sent to Mandarin's one log (AppLog's TAGS).
  assert.match(fs.readFileSync(path.join(APP, "AppLog.kt"), "utf8"), /private val TAGS = listOf\([^)]*"PhonePlayer"/);
});
