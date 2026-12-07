"use strict";
/*
 * scanned.js's rescanned (item 574): a rescan turned away while a scan runs ({status: "busy"}) is asked again until
 * one is made, and its answer returned, so a test's moved-in albums are never left to the watcher's next look.
 */
const test = require("node:test");
const assert = require("node:assert");
const http = require("http");
const { rescanned } = require("./scanned");

test("a rescan turned away while a scan runs is asked again until it is made", async () => {
  let asked = 0;
  const srv = http.createServer((req, res) => {
    asked++;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(asked <= 2 ? { status: "busy", progress: 0 } : { status: "rebuilt", added: 3 }));
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  try {
    const j = await rescanned("http://127.0.0.1:" + srv.address().port, { Authorization: "Bearer x" });
    assert.equal(asked, 3, "asked until one was made");
    assert.deepEqual(j, { status: "rebuilt", added: 3 }, "the made rescan's answer");
  } finally { srv.close(); }
});
