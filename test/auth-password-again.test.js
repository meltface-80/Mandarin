"use strict";
/*
 * The password asked again (item 642; Auth.Again.cs) to switch the sign-in off and to download a backup. A device's
 * token alone, taken from a lost phone say, could open Mandarin to the whole home network and tailnet, or carry a
 * backup away with the services' tokens in it. Now the device proves the password first (as a password change has it):
 *   - without it: 403, "Enter your password first", reauth_required; the sign-in still asked for, no backup given;
 *   - the wrong password: still refused;
 *   - the right one: both done, for five minutes;
 *   - switching the sign-in back on needs nothing.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { signIn, reauth, post } = require("./auth-helper");

const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

test("the password asked again to switch the sign-in off and to download a backup", { timeout: 120000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-again-"));
  const music = path.join(tmp, "music");
  fs.mkdirSync(music, { recursive: true });
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: music, dataDir: path.join(tmp, "data"), serverIp: "127.0.0.1", sonosHosts: [] });
  await srv.start();
  t.after(async () => { await srv.stop(); fs.rmSync(tmp, { recursive: true, force: true }); });
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const saved = await post(B, "/api/backup/save", {}, token);
  assert.ok(saved.backup && saved.backup.id, JSON.stringify(saved));
  const download = () => fetch(B + "/api/backup/download/" + saved.backup.id, { headers: H });
  const file = () => fetch(B + "/api/backup/file", { method: "POST", headers: H, body: JSON.stringify({ include: { settings: true } }) });
  const isOpen = async () => (await (await fetch(B + "/api/auth/status")).json()).open;

  // Without the password: refused, saying why.
  for (const r of [await download(), await file()]) {
    assert.equal(r.status, 403);
    assert.deepEqual(await r.json(), { error: "Enter your password first", reauth_required: true });
  }
  const off = await post(B, "/api/auth/open", { open: true }, token);
  assert.deepEqual([off.status, off.error, off.reauth_required], [403, "Enter your password first", true]);
  assert.equal(await isOpen(), false);

  // The wrong password: still refused.
  assert.equal((await reauth(B, token, { password: "not it at all" })).status, 401);
  assert.equal((await download()).status, 403);
  assert.equal((await post(B, "/api/auth/open", { open: true }, token)).status, 403);

  // The right one: both.
  assert.equal((await reauth(B, token)).ok, true);
  const dl = await download();
  assert.equal(dl.status, 200);
  assert.ok((await dl.arrayBuffer()).byteLength > 0);
  assert.equal((await file()).status, 200);
  assert.equal((await post(B, "/api/auth/open", { open: true }, token)).status, 200);
  assert.equal(await isOpen(), true);
  // Back on: nothing asked.
  const other = await signIn(B);
  assert.equal((await post(B, "/api/auth/open", { open: false }, other)).status, 200);
  assert.equal(await isOpen(), false);
});
