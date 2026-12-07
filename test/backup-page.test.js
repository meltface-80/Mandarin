"use strict";
/*
 * Settings → Backup & restore in a real browser, phone-sized (v0.6.14; one whole backup since item 553): Back up every
 * day off until switched on, then its time and folder, each kept as it is changed (a folder that isn't there said);
 * Back up now makes the whole backup; change things, then Restore… from the list puts it all back, this device's screen
 * settings with it, the server restarts, and the page shows it's restoring. A sealed backup (one made before item 553)
 * asks its passphrase. Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

const DRIVER = (folder) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = id => document.getElementById(id);
  const out = { toasts: [] };
  window.__showToast = m => out.toasts.push(m);
  await until(() => document.querySelector("#home-random .album, #home-today .album"));
  localStorage.setItem("rra-ui-text", "1.25");
  $("settings-toggle").click(); await until(() => (document.querySelector('.settings-nav-item[data-pane="backup"]') || {}).offsetParent);
  document.querySelector('.settings-nav-item[data-pane="backup"]').click();
  await until(() => document.querySelector("#backup-list .settings-note, #backup-list .backup-item"));
  out.off = !$("backup-auto").checked && $("backup-when").classList.contains("hidden");
  out.old_controls = !!($("backup-parts") || $("backup-pass") || $("backup-to-file") || $("restore-from-file"));
  // On: its time and folder shown, then each kept as it is changed.
  $("backup-auto").click();
  await until(() => !$("backup-when").classList.contains("hidden") && /every day/.test($("backup-note").textContent));
  $("backup-at").value = "04:30"; $("backup-at").dispatchEvent(new Event("change"));
  await until(() => /04:30/.test($("backup-note").textContent));
  $("backup-dir").value = ${JSON.stringify(folder)} + "/missing"; $("backup-dir").dispatchEvent(new Event("change"));
  await until(() => out.toasts.length);
  $("backup-dir").value = ${JSON.stringify(folder)}; $("backup-dir").dispatchEvent(new Event("change"));
  await until(() => $("backup-note").textContent.includes(${JSON.stringify(folder)}));
  out.note = $("backup-note").textContent;
  out.schedule = (await (await fetch("/api/backup")).json()).schedule;
  // Back up now: the whole of it.
  $("backup-to-server").click();
  await until(() => document.querySelector(".backup-item"));
  out.listed = document.querySelector(".backup-item b").textContent;
  out.listed_meta = document.querySelector(".backup-item span").textContent;
  localStorage.setItem("rra-ui-text", "1");
  out.changed = (await (await fetch("/api/settings/smart-picks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hour: 1 }) })).json()).hour;
  window.__confirmDialog = q => { out.asked = q; return Promise.resolve(true); };
  document.querySelector('.backup-item [data-act="restore"]').click();
  await until(() => document.getElementById("power-cover"));
  out.cover = document.getElementById("power-cover") && document.getElementById("power-cover").innerText;
  out.page_back = localStorage.getItem("rra-ui-text");
  return out;
})()`;

test("Backup & restore in a browser: every day at a time, into a folder; Back up now; Restore… puts it all back (item 553)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-backups-page-"));
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  const ctx = await srv.start();
  const boot = async () => { try { return (await (await fetch(B + "/server-info")).json()).boot; } catch (e) { return null; } };
  const boot0 = await boot();
  // The server's setting at the backup; the page moves it afterwards.
  ctx.db.setSetting("smartPicksHour", 6);
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    for (let i = 0; i < 100; i++) {
      const s = await (await fetch(B + "/api/status", { headers: H })).json();
      if (s.index_count >= 3 && !s.library_importing) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const b = await Browser.launch({ width: 390, height: 844 });
    let r;
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      r = await page.eval(DRIVER(folder));
      assert.deepEqual(page.errors, []);
    } finally { await b.close(); }
    assert.equal(r.off, true, "off until switched on");
    assert.equal(r.old_controls, false, "no parts to tick, no passphrase, no phone files");
    assert.deepEqual(r.toasts, ["There's no folder " + folder + "/missing"], "a folder that isn't there said");
    assert.deepEqual([r.schedule.on, r.schedule.at, r.schedule.dir], [true, "04:30", folder]);
    assert.equal(r.note, "Backs up every day at 04:30, into " + folder + ".");
    assert.equal(r.listed, "Backup");
    assert.match(r.listed_meta, /v\d+\.\d+\.\d+.* · (\d+ KB|\d+ MB) · from /, "when, what version, how big, and what it was made from");
    assert.ok(fs.readdirSync(folder).some(n => n.endsWith(".tar.gz")), "made into the folder chosen");
    assert.equal(r.changed, 1, "changed after the backup");
    assert.match(r.asked, /Everything it holds comes back/);
    assert.match(r.cover, /Restoring/);
    assert.equal(r.page_back, "1.25", "this device's screen settings put back");
    let boot1 = null;
    for (let i = 0; i < 150 && !(boot1 && boot1 !== boot0); i++) { await new Promise(res => setTimeout(res, 100)); boot1 = await boot(); }
    assert.ok(boot0 && boot1 && boot1 !== boot0, `the server started again: ${boot0} → ${boot1}`);
    ctx.db.close();
    assert.equal(ctx.db.setting("smartPicksHour"), 6, "the server's settings put back");
  } finally {
    await srv.stop();
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

// A sealed backup (v0.9.0; none is made since item 553, but those made before still restore): its restore asks for its passphrase.
const SEALED_RESTORE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = id => document.getElementById(id);
  const out = { toasts: [] };
  window.__showToast = m => out.toasts.push(m);
  window.__confirmDialog = () => Promise.resolve(true);
  await until(() => document.querySelector("#home-random .album, #home-today .album"));
  $("settings-toggle").click(); await until(() => (document.querySelector('.settings-nav-item[data-pane="backup"]') || {}).offsetParent);
  document.querySelector('.settings-nav-item[data-pane="backup"]').click();
  await until(() => document.querySelector(".backup-item"));
  out.meta = document.querySelector(".backup-item span").textContent;
  document.querySelector('.backup-item [data-act="restore"]').click(); await until(() => document.querySelector('.backup-item .backup-restore:not(.hidden) [data-act="go"]'));
  const pass = document.querySelector(".backup-item .backup-pass-in");
  out.asks = pass ? pass.placeholder : null;
  document.querySelector('.backup-item [data-act="go"]').click();
  await until(() => out.toasts.length);
  pass.value = "not the passphrase";
  document.querySelector('.backup-item [data-act="go"]').click();
  await until(() => out.toasts.length > 1);
  pass.value = "a page's passphrase";
  document.querySelector('.backup-item [data-act="go"]').click();
  await until(() => document.getElementById("power-cover"));
  out.cover = document.getElementById("power-cover") && document.getElementById("power-cover").innerText;
  return out;
})()`;

test("a sealed backup made before item 553: its restore asks for its passphrase", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const P = ports.port(), U = "http://127.0.0.1:" + P;
  const srv = createServer({ port: P, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  const ctx = await srv.start();
  const boot = async () => { try { return (await (await fetch(U + "/server-info")).json()).boot; } catch (e) { return null; } };
  const boot0 = await boot();
  ctx.db.setSetting("fanartKey", "page-secret");
  try {
    const token = await signIn(U);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    for (let i = 0; i < 100; i++) {
      const s = await (await fetch(U + "/api/status", { headers: H })).json();
      if (s.index_count >= 3 && !s.library_importing) break;
      await new Promise(r => setTimeout(r, 100));
    }
    // A sealed backup as one made before item 553 was kept on the server: the file, and its record beside it.
    const f = await fetch(U + "/api/backup/file", { method: "POST", headers: H, body: JSON.stringify({ include: ["keys"], passphrase: "a page's passphrase" }) });
    assert.equal(f.status, 200);
    const said = JSON.parse(f.headers.get("x-mandarin-backup"));
    const id = "manual-20261101-000000-abcdef";
    fs.mkdirSync(path.join(lib.data, "backups"), { recursive: true });
    fs.writeFileSync(path.join(lib.data, "backups", id + ".tar.gz"), Buffer.from(await f.arrayBuffer()));
    fs.writeFileSync(path.join(lib.data, "backups", id + ".json"), JSON.stringify({ id, kind: "manual", label: "a phone", created: said.created, version: said.version, parts: said.parts, bytes: 1000, sealed: true }));
    ctx.db.setSetting("fanartKey", "changed");
    const b = await Browser.launch({ width: 390, height: 844 });
    let back;
    try {
      const page = await b.page(U + "/", { cookies: [{ name: "musicd_session", value: token, url: U }] });
      back = await page.eval(SEALED_RESTORE);
      assert.deepEqual(page.errors, []);
    } finally { await b.close(); }
    assert.match(back.meta, / · sealed · from a phone/, "the card says it is sealed");
    assert.equal(back.asks, "Its passphrase (it was sealed with one)", "its restore asks for the passphrase");
    assert.deepEqual(back.toasts, ["This backup is sealed with a passphrase: enter it to restore the keys or the whole database", "That passphrase doesn't open this backup"]);
    assert.match(back.cover, /Restoring/);
    let boot1 = null;
    for (let i = 0; i < 150 && !(boot1 && boot1 !== boot0); i++) { await new Promise(res => setTimeout(res, 100)); boot1 = await boot(); }
    assert.ok(boot0 && boot1 && boot1 !== boot0, `the server started again: ${boot0} → ${boot1}`);
    ctx.db.close();
    assert.equal(ctx.db.setting("fanartKey"), "page-secret", "the keys put back with the passphrase");
  } finally {
    await srv.stop();
  }
});
