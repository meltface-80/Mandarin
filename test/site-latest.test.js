// @ts-check
"use strict";
/*
 * docs/latest.js takes each kind's newest from the releases (item 626). Since v1.4.0 the Raspberry Pi's card image,
 * Mandarin Bridge OS, is a release of its own (mandarin-bridge-pi-vX.Y.Z): its link and its version follow that tag,
 * and the Bridge's own (mandarin-bridge-vX.Y.Z) still follow theirs. Run here with a page of stand-ins, no browser.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const read = (/** @type {string} */ f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/**
 * latest.js run on a page of the given texts (each under an element marked data-latest, or none) and links, GitHub
 * answering with the given tags.
 * @param {string[]} tags @param {{ text: string, kind?: string }[]} texts @param {string[]} links
 */
async function run(tags, texts, links) {
  const nodes = texts.map(t => ({
    nodeValue: t.text,
    parentElement: { closest: () => (t.kind ? { getAttribute: () => t.kind } : null) }
  }));
  const anchors = links.map(h => ({ h, getAttribute() { return this.h; }, setAttribute(_, v) { this.h = v; } }));
  const document = {
    body: {},
    documentElement: {},
    createTreeWalker() { let i = 0; return { nextNode: () => nodes[i++] || null }; },
    querySelectorAll: () => anchors
  };
  const list = tags.map(tag_name => ({ tag_name, draft: false, prerelease: false }));
  const sandbox = {
    document, NodeFilter: { SHOW_TEXT: 4 }, Date, JSON, RegExp, Number, Object, Array, Promise,
    localStorage: { getItem: () => null, setItem() {} },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(list) }),
    MutationObserver: class { observe() {} }
  };
  vm.runInNewContext(read("docs/latest.js"), sandbox);
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  return { texts: nodes.map(n => n.nodeValue), links: anchors.map(a => a.h) };
}

test("the Pi's card image follows its own tag, the Bridge's files theirs", async () => {
  const got = await run(["v1.4.0", "mandarin-bridge-v0.3.31", "mandarin-bridge-pi-v0.3.32", "mandarin-os-v0.1.28"],
    [{ text: "v0.3.31 · Raspberry Pi 4 and 5", kind: "pi" }, { text: "v0.3.30 · Android 8.0 or newer", kind: "bridge" }],
    ["https://github.com/meltface-80/Mandarin/releases/download/mandarin-bridge-pi-v0.3.31/mandarin-bridge-pi-arm64.img.xz",
      "https://github.com/meltface-80/Mandarin/releases/download/mandarin-bridge-v0.3.30/mandarin-bridge.apk"]);
  assert.deepEqual(got.texts, ["v0.3.32 · Raspberry Pi 4 and 5", "v0.3.31 · Android 8.0 or newer"]);
  assert.deepEqual(got.links, [
    "https://github.com/meltface-80/Mandarin/releases/download/mandarin-bridge-pi-v0.3.32/mandarin-bridge-pi-arm64.img.xz",
    "https://github.com/meltface-80/Mandarin/releases/download/mandarin-bridge-v0.3.31/mandarin-bridge.apk"]);
});

test("the site and the README fetch the Pi's image from its own release", () => {
  for (const f of ["docs/downloads.html", "README.md", "docs/bridges.html"]) {
    assert.doesNotMatch(read(f), /mandarin-bridge-v[\d.]+\/mandarin-bridge-pi-arm64/, f + ": not from the Bridge's release");
  }
  assert.match(read("docs/downloads.html"), /releases\/download\/mandarin-bridge-pi-v[\d.]+\/mandarin-bridge-pi-arm64\.img\.xz/);
  assert.match(read("docs/downloads.html"), /data-latest="pi"/);
});
