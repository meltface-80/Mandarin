"use strict";
/*
 * The password asked again on the page (item 642; password-again.js, settings-account.js, settings-backup.js), in a
 * real browser, phone-sized:
 *   - Settings → Account: Ask for a sign-in switched off asks for the password under it, the switch staying on and the
 *     sign-in asked for until it is given; a wrong one said, the right one switches it off;
 *   - Settings → Backup & restore: Download asks for it in the backup's card; given, the backup is the browser's.
 * Each from a device of its own, as the server keeps a password proved for five minutes for the device that proved it.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn, PASS } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

const COMMON = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = id => document.getElementById(id);
  const shown = e => !!e && e.getClientRects().length > 0;
  const out = { toasts: [] };
  window.__showToast = m => out.toasts.push(m);
  const pane = async (name) => {
    $("settings-toggle").click(); await until(() => (document.querySelector('.settings-nav-item[data-pane="' + name + '"]') || {}).offsetParent);
    document.querySelector('.settings-nav-item[data-pane="' + name + '"]').click();
  };
  const isOpen = async () => (await (await fetch("/api/auth/status", { cache: "no-store" })).json()).open;`;

const ACCOUNT = `(async () => {${COMMON}
  await pane("account");
  await until(() => shown($("acct-ask")) || shown(document.querySelector('[data-parity="settings-account.ask"]')));
  await sleep(300);
  document.querySelector('[data-parity="settings-account.ask"]').click();
  await until(() => shown($("acct-off-pass")));
  out.asked = shown($("acct-off-pass")) && shown($("acct-off-go"));
  out.still_on = $("acct-ask").checked && !(await isOpen());
  $("acct-off-pass").value = "not the password"; $("acct-off-go").click();
  await until(() => out.toasts.length);
  out.wrong = out.toasts.slice();
  out.wrong_still_on = $("acct-ask").checked && !(await isOpen());
  $("acct-off-pass").value = ${JSON.stringify(PASS)}; $("acct-off-go").click();
  await until(() => out.toasts.length > 1);
  out.done = out.toasts[1];
  out.off = !$("acct-ask").checked && (await isOpen()) && !shown($("acct-off-pass"));
  return out;
})()`;

const BACKUP = `(async () => {${COMMON}
  const saved = await (await fetch("/api/backup/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).json();
  const url = "/api/backup/download/" + encodeURIComponent(saved.backup.id);
  const clicked = [];
  HTMLAnchorElement.prototype.click = function () { clicked.push(this.getAttribute("href")); };
  await pane("backup");
  await until(() => document.querySelector('.backup-item [data-act="download"]'));
  document.querySelector('.backup-item [data-act="download"]').click();
  await until(() => document.querySelector('[data-parity="settings-backup.download-pass"]'));
  out.asked = !!document.querySelector('[data-parity="settings-backup.download-pass"]') && clicked.length === 0;
  out.before = (await fetch(url)).status;
  document.querySelector('[data-parity="settings-backup.download-pass"]').value = ${JSON.stringify(PASS)};
  document.querySelector('[data-act="download-go"]').click();
  await until(() => clicked.length);
  out.clicked = clicked;
  out.url = url;
  out.after = (await fetch(url)).status;
  return out;
})()`;

test("the page asks for the password again to switch the sign-in off and to download a backup", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const one = await signIn(B), two = await signIn(B);
    const b = await Browser.launch({ width: 390, height: 844 });
    let a, k;
    try {
      const p1 = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: two, url: B }] });
      k = await p1.eval(BACKUP);
      assert.deepEqual(p1.errors, []);
      const p2 = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: one, url: B }] });
      a = await p2.eval(ACCOUNT);
      assert.deepEqual(p2.errors, []);
    } finally { await b.close(); }
    assert.equal(a.asked, true, "the password asked for under the switch");
    assert.equal(a.still_on, true, "the sign-in still asked for until it is given");
    assert.deepEqual(a.wrong, ["That isn't the password"]);
    assert.equal(a.wrong_still_on, true);
    assert.equal(a.done, "Sign-in off at home and on your tailnet");
    assert.equal(a.off, true);
    assert.equal(k.asked, true, "Download asks for the password first");
    assert.equal(k.before, 403);
    assert.deepEqual(k.clicked, [k.url], "given, the backup is the browser's");
    assert.equal(k.after, 200);
  } finally { await srv.stop(); }
});
