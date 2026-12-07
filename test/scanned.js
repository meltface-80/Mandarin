// @ts-check
"use strict";
/*
 * scanned.js — waiting for a server's library scan, and failing plainly when it
 * never comes (item 574). Tests used to give the first scan 10 s (100 looks at
 * /api/status, 100 ms apart) and then go on whether or not it had ended; under
 * a full `npm run check` the machine is busy, the scan takes longer, and such a
 * test went on with a library not yet filed, to fail later with something like
 * "Cannot read properties of undefined (reading 'key')". Here the wait is 60 s,
 * as helpers.js's firstScan has it, and its end is an error that says so.
 *
 *   const { scanned } = require("./scanned");
 *   await scanned(B, H, s => s.index_count >= 3 && !s.library_importing, "3 albums in, no import under way");
 */

/** How long a scan is given: a busy machine's first scan can take most of a minute (helpers.js, firstScan). */
const WAIT_MS = 60000;

/**
 * Until the server's /api/status, asked with `headers`, answers something `ok`
 * holds of: that answer. A refused or unreadable answer, or `ok` throwing, is
 * "not yet". Past 60 s it throws "the library scanned: <what>", with the last
 * error when there was one.
 * @param {string} base  "http://127.0.0.1:<port>"
 * @param {Record<string, string>} headers  sent with each look (a signed-in device's Authorization)
 * @param {(status: any) => any} ok  whether the status shows the scan as the test needs it
 * @param {string} what  what the test waits for, said when it never comes
 * @returns {Promise<any>} the status that held
 */
async function scanned(base, headers, ok, what) {
  const t0 = Date.now();
  for (;;) {
    let last = null;
    try {
      const st = await (await fetch(base + "/api/status", { headers })).json();
      if (await ok(st)) return st;
    } catch (e) { last = e; }
    if (Date.now() - t0 > WAIT_MS) throw new Error("the library scanned: " + what + (last ? " (last: " + last.message + ")" : ""));
    await new Promise(r => setTimeout(r, 100));
  }
}

/**
 * A rescan that is made, not turned away. While a scan is running (the watcher's, after files were moved in), POST
 * /api/library/rescan answers {status: "busy"} and starts nothing, and the running scan may have read the folders
 * before the change: the change then waits for the watcher's next look, past a test's wait. Asked again until it
 * runs; past 60 s it throws "the library rescanned". Its answer is returned.
 * @param {string} base  "http://127.0.0.1:<port>"
 * @param {Record<string, string>} headers  sent with each ask (a signed-in device's Authorization)
 * @returns {Promise<any>} the rescan's answer
 */
async function rescanned(base, headers) {
  const t0 = Date.now();
  for (;;) {
    const j = await (await fetch(base + "/api/library/rescan", { method: "POST", headers })).json().catch(() => ({}));
    if (j.status !== "busy") return j;
    if (Date.now() - t0 > WAIT_MS) throw new Error("the library rescanned: a scan was still running after 60 s");
    await new Promise(r => setTimeout(r, 200));
  }
}

module.exports = { scanned, rescanned };
