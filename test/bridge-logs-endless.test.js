"use strict";
/*
 * A Bridge's log that never ends (item 642; Admin/BridgeLogs.cs). Anything on the home network can answer as a Bridge
 * does, and the server read its whole "log" into memory before keeping the last megabyte of it, with no limit in time:
 * one that kept sending held the server's memory growing and every Bridge's log collection behind it. Now its answer
 * is read for at most 15 seconds, no more than twice a megabyte kept while it is, and what came in time is taken:
 *   - the endless one's lines reach the one log, a line cut in half never taken;
 *   - and the other Bridge's lines, collected after it, reach it too.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const ports = require("./ports");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeRenderer } = require("./fake-renderer");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port();
const SINK = "http-get:*:audio/flac:*";
const DAC = { device: "FiiO K11", rates: [44100], bits: [16, 24], dsd: [], volume_control: false, fixed: true };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const at = () => new Date().toISOString().replace("T", " ").slice(0, 23);

test("a Bridge whose log never ends is read for a while, then taken as it stands", { skip, timeout: 120000 }, async (t) => {
  const endless = new FakeRenderer({ name: "Endless Bridge", manufacturer: "Mandarin", model: "Mandarin Bridge", sink: SINK,
    // Each line begun in one write and ended with the next, so a read stopped at any moment holds half a line.
    dac: Object.assign({}, DAC, { log: "", logEndless: n => (n > 0 ? " and ended\n" : "") + `${at()}  4242  4250 I Endless: line ${n} begun` }) });
  const plain = new FakeRenderer({ name: "Plain Bridge", manufacturer: "Mandarin", model: "Mandarin Bridge", sink: SINK,
    dac: Object.assign({}, DAC, { log: `${at()}  4242  4250 I Plain: its only line\n` }) });
  await endless.start(); await plain.start();
  t.after(() => endless.stop()); t.after(() => plain.stop());
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1",
    upnpHosts: [endless.location, plain.location], upnpMulticast: false, bridgeLogsEvery: 1 });
  await srv.start();
  t.after(() => srv.stop());
  const log = () => { try { return fs.readFileSync(path.join(lib.data, "Logs", "Mandarin_log.txt"), "utf8"); } catch (e) { return ""; } };

  const t0 = Date.now();
  while (!(/\[bridge Endless Bridge\] Endless: line \d+ begun and ended/.test(log()) && /\[bridge Plain Bridge\] Plain: its only line/.test(log()))) {
    if (Date.now() - t0 > 60000) assert.fail("the Bridges' lines never reached the log:\n" + log());
    await sleep(250);
  }
  // The rest of that answer's lines written.
  await sleep(2000);
  const lines = log().split("\n").filter(l => l.includes("[bridge Endless Bridge]"));
  assert.ok(lines.every(l => / Endless: line \d+ begun and ended$/.test(l)), "only whole lines taken:\n" + lines.join("\n"));
});
