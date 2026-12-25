"use strict";
/*
 * A Spotify sign-in finished while Spotify has Mandarin wait (item 694). Spotify put Mandarin's Client ID on a ten-hour
 * hold during a large import, and each sign-in in that time was refused at its last step, reading the account: the
 * person approved Mandarin in Spotify's app and was left signed out. The sign-in is kept now: signed in at once, the
 * account's name read, and the import made, once Spotify may be asked again.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { FakeSpotify } = require("./fake-spotify");
const { createServer, built } = require("./server");

test("item 694: signed in to Spotify while it has Mandarin wait; the account read once the wait is over", { skip: built(), timeout: 120000 }, async (t) => {
  const spotify = await new FakeSpotify({ albums: [], saved: [] }).start();
  t.after(() => spotify.stop());
  const lib = makeLibrary();
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false,
    spotifyBaseUrl: spotify.apiUrl, spotifyAuthUrl: spotify.accountsUrl, qobuzSyncDelayMs: 1e9, spotifyPaceMs: 0 });
  await srv.start();
  t.after(() => srv.stop());
  const H = { Authorization: "Bearer " + await signIn(B), "Content-Type": "application/json" };
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch (e) { /* not JSON */ }
    return { status: r.status, j, text };
  };

  const begun = await call("POST", "settings/spotify/signin");
  spotify.busyFor = 3;   // Spotify has Mandarin wait: its account can't be read yet
  const done = await call("POST", "settings/spotify/signin/finish", { address: spotify.approve(begun.j.url) });
  assert.equal(done.status, 200, done.text);
  assert.equal(done.j.connected, true, "signed in all the same");
  assert.equal(spotify.calls.filter(c => c.path === "me").length, 1, "the account asked for once, and refused");
  assert.equal((await call("GET", "settings/spotify")).j.connected, true, "still signed in");

  spotify.busyFor = 0;   // the wait over
  const at = Date.now();
  let st;
  while (Date.now() - at < 20000) {
    st = await call("GET", "settings/spotify");
    if (st.j.user && st.j.user.name) break;
    await new Promise(r => setTimeout(r, 250));
  }
  assert.deepEqual([st.j.connected, st.j.user.name, st.j.user.login], [true, "A Listener", "listener1"], "the account read once Spotify may be asked");
  assert.ok(Date.now() - at >= 1500, "not asked again before the wait was over");
});
