"use strict";
/*
 * An announcement is taken only for its sender's own description (item 642; Renderers/SsdpListen.cs). Anything on
 * the network can say "here I am" (NOTIFY ssdp:alive), and the server fetched whatever place it named, wherever that
 * was, and then sent its controls there: this computer itself, another device, a cloud's metadata address. Now a
 * place on another address than the one it came from is never fetched.
 *   - an announcement from 127.0.0.2 of a renderer at 127.0.0.1: never asked for its description, never listed;
 *   - the same from 127.0.0.1 itself: listed within seconds, as before.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const dgram = require("dgram");
const { FakeRenderer, idFor } = require("./fake-renderer");
const { built } = require("./server");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed");
const MR = "urn:schemas-upnp-org:device:MediaRenderer:1";
const notify = (location, usn) => Buffer.from("NOTIFY * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nCACHE-CONTROL: max-age=1800\r\n" +
  `LOCATION: ${location}\r\nNT: ${MR}\r\nNTS: ssdp:alive\r\nSERVER: Linux/5.4 UPnP/1.0 Fake/1.0\r\nUSN: ${usn}::${MR}\r\n\r\n`);
const sleep = ms => new Promise(r => setTimeout(r, ms));

test("an announcement is taken only for a description on its sender's own address", { skip, timeout: 90000 }, async (t) => {
  const lib = makeLibrary();
  const telly = new FakeRenderer({ name: "Elsewhere Telly", manufacturer: "Samsung", model: "UE55" });
  await telly.start();
  t.after(() => telly.stop());
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpHosts: [], upnpMulticast: true });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const listed = async () => ((await (await fetch(B + "/api/audio-devices", { headers: { Authorization: "Bearer " + token } })).json()).devices || [])
    .some(d => d.id === idFor(telly.udn));
  const from = async (host) => {
    const sock = dgram.createSocket("udp4");
    await new Promise((res, rej) => { sock.once("error", rej); sock.bind(0, host, res); });
    return sock;
  };
  // The first search has been and gone without it (it answers none).
  await sleep(6000);

  // Said from another address: never fetched.
  const other = await from("127.0.0.2");
  t.after(() => other.close());
  for (let i = 0; i < 16; i++) { await new Promise(r => other.send(notify(telly.location, telly.udn), 1900, "127.0.0.1", r)); await sleep(500); }
  assert.equal(telly.requests.filter(q => q.path === "/description.xml").length, 0, "its description asked for: " + JSON.stringify(telly.requests));
  assert.equal(await listed(), false);

  // Said from its own: listed.
  const own = await from("127.0.0.1");
  t.after(() => own.close());
  let found = false;
  for (const t0 = Date.now(); !found && Date.now() - t0 < 15000;) {
    await new Promise(r => own.send(notify(telly.location, telly.udn), 1900, "127.0.0.1", r));
    await sleep(500);
    found = await listed();
  }
  assert.ok(found, "listed after its own announcement");
});
