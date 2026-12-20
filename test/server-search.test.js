"use strict";
/*
 * Finding Mandarin with nothing typed (item 655): the Android app asks by SlimProto's discovery, a UDP 'e' with the tags
 * it wants (core ServerSearch.request), and Mandarin answers 'E' with its name, its HTTP port (JSON), its version and
 * UUID "mandarin" (Renderers/Slim/SlimFrames.Discovered), which the app reads (ServerSearch.parse) to connect by itself.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const dgram = require("dgram");
const { makeLibrary } = require("./fixtures");

const PORT = ports.port(), SLIM = ports.port();

/** The answer's tags: four letters, a byte of length, the value. @param {Buffer} b */
function tags(b) {
  const out = {};
  for (let i = 1; i + 5 <= b.length;) { const n = b[i + 4]; out[b.toString("ascii", i, i + 4)] = b.toString("utf8", i + 5, i + 5 + n); i += 5 + n; }
  return out;
}

test("the app's question answered: Mandarin, its port and its version", { timeout: 60000 }, async (t) => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  t.after(() => srv.stop());
  const sock = dgram.createSocket("udp4");
  t.after(() => sock.close());
  const answer = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no answer")), 5000);
    sock.on("message", m => { clearTimeout(timer); resolve(m); });
    // Exactly what the app sends (android core ServerSearch.request).
    sock.send(Buffer.from("eNAME\0JSON\0VERS\0UUID\0", "ascii"), SLIM, "127.0.0.1");
  });
  assert.equal(String.fromCharCode(answer[0]), "E");
  const t2 = tags(answer);
  assert.equal(t2.UUID, "mandarin", "the app passes over any other server's");
  assert.equal(t2.JSON, String(PORT), "where the app reaches it");
  assert.equal(t2.NAME, "Mandarin");
  assert.match(t2.VERS, /^\d+\.\d+\.\d+/);
});
