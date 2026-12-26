"use strict";
/*
 * The Pages site's versions come from the releases (item 626): docs/ served as GitHub Pages serves it, with GitHub's
 * list of releases answered by the test (a newer Mandarin, Mandarin OS and Bridge than the pages were written with,
 * among drafts, pre-releases and older ones).
 *   - the home page's badges (its "What's new in" is the What's new page's own, written with it), the Downloads page's versions, releases and Mandarin OS files, the Bridge's one-command
 *     install, Install's and Mandarin OS's versions are the newest's;
 *   - what is about an older version on purpose ("From 0.1.4", "0.1.3 or earlier", "From 0.1.16") is left as it was;
 *   - with no answer from GitHub the pages keep the versions they were written with;
 *   - put in another language, a page shows the newest again.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Browser, findBrowser } = require("./browser-harness");

const skip = !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)";
const DOCS = path.join(__dirname, "..", "docs");

const RELEASES = [
  { tag_name: "v9.9.9", draft: true },
  { tag_name: "mandarin-os-v8.0.0", prerelease: true },
  { tag_name: "test-os", prerelease: true },
  { tag_name: "v9.8.7" },
  { tag_name: "mandarin-os-v7.6.5" },
  { tag_name: "mandarin-bridge-v5.4.3" },
  { tag_name: "mandarin-bridge-pi-v5.4.2" },
  { tag_name: "v1.3.15" },
  { tag_name: "mandarin-os-v0.1.21" },
  { tag_name: "os-ffmpeg", prerelease: true }
];

/** GitHub's list answered by the page itself (fetch stubbed before any script runs); `fail` for no answer. */
const stub = (fail) => `(() => {
  const real = window.fetch.bind(window);
  window.fetch = (url, o) => String(url).startsWith("https://api.github.com/repos/meltface-80/Mandarin/releases")
    ? (${fail} ? Promise.reject(new TypeError("offline")) : Promise.resolve(new Response(${JSON.stringify(JSON.stringify(RELEASES))}, { headers: { "content-type": "application/json" } })))
    : real(url, o);
  try { localStorage.removeItem("mandarin-latest"); } catch (e) {}
})();`;

// The versions the pages were written with (the home page's badges): each release changes them, so they are read here.
const INDEX = fs.readFileSync(path.join(DOCS, "index.html"), "utf8");
const written = (kind) => INDEX.match(new RegExp(`<span class="badge" data-latest="${kind}">([^<]*)</span>`))[1];
const BADGES = ["server", "bridge", "os"].map(written);
const v = (kind) => written(kind).match(/\d+\.\d+\.\d+/)[0];
const esc = (s) => s.replace(/\./g, "\\.");
const OS = esc(v("os")), BRIDGE = esc(v("bridge")), SERVER = esc(v("server"));

const WORDS = { fr: { "site.language": "Langue" } };

function serve() {
  const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const lang = url.match(/^\/i18n\/([a-z]+)\.json$/);
    if (lang) {
      // The real dictionary (it holds the marked versions too), so a language puts its own words back.
      const file = path.join(DOCS, "i18n", lang[1] + ".json");
      res.writeHead(200, { "content-type": types[".json"] });
      return res.end(fs.existsSync(file) ? fs.readFileSync(file) : JSON.stringify(WORDS[lang[1]] || {}));
    }
    const file = path.join(DOCS, path.normalize(url === "/" ? "/index.html" : url));
    if (!file.startsWith(DOCS) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r({ base: `http://127.0.0.1:${server.address().port}`, stop: () => new Promise(d => server.close(d)) })));
}

/** The page's text and links, once it has had time to ask for the releases and put them in. */
const read = (page) => page.eval(`(async () => {
  for (let i = 0; i < 40; i++) { if (document.documentElement.getAttribute("data-lang")) break; await new Promise(r => setTimeout(r, 25)); }
  await new Promise(r => setTimeout(r, 300));
  return JSON.stringify({ text: document.body.textContent.replace(/\\s+/g, " "), badges: [...document.querySelectorAll(".badge[data-latest]")].map(e => e.textContent), links: [...document.querySelectorAll("a[href]")].map(a => a.getAttribute("href")).join("\\n") });
})()`).then(JSON.parse);

test("the site's versions are the newest releases'", { skip, timeout: 120000 }, async () => {
  const site = await serve();
  const b = await Browser.launch();
  try {
    const home = await read(await b.page(site.base + "/index.html", { init: stub(false) }));
    for (const s of ["v9.8.7", "Mandarin Bridge v5.4.3", "Mandarin OS 7.6.5"]) assert.ok(home.text.includes(s), "home: " + s);
    assert.deepEqual(home.badges, ["v9.8.7", "Mandarin Bridge v5.4.3", "Mandarin OS 7.6.5"], "home: the badges");

    const dl = await read(await b.page(site.base + "/downloads.html", { init: stub(false) }));
    for (const s of ["Mandarin OS 7.6.5 · a 64-bit", "v9.8.7 · Android 8.0", "v5.4.3 · Android 8.0", "v5.4.2 · Raspberry Pi", "v5.4.3 · 64-bit Debian",
      "mandarin-os-7.6.5-x64.img.xz"]) assert.ok(dl.text.includes(s), "downloads: " + s);
    assert.match(dl.links, /releases\/tag\/mandarin-os-v7\.6\.5/, "downloads: the OS release");
    assert.match(dl.links, /releases\/download\/mandarin-os-v7\.6\.5\/mandarin-os-7\.6\.5-x64\.img\.xz/, "downloads: the OS file");
    assert.match(dl.links, /mandarin-bridge-v5\.4\.3/, "downloads: the Bridge release");
    assert.match(dl.links, /releases\/download\/mandarin-bridge-pi-v5\.4\.2\/mandarin-bridge-pi-arm64\.img\.xz/, "downloads: the Pi's card image, from its own release (v1.4.0)");
    assert.match(dl.text, /mandarin-bridge-v5\.4\.3/, "downloads: the Bridge's one command");
    assert.doesNotMatch(dl.text + dl.links, new RegExp(`${OS}|${BRIDGE}|v${SERVER} ·`), "downloads: nothing older left (its pager names What's new's version)");

    const install = await read(await b.page(site.base + "/install.html", { init: stub(false) }));
    assert.ok(install.text.includes("Mandarin Bridge v5.4.3 with Mandarin v9.8.7"), "install: the numbered releases");
    assert.ok(install.text.includes("mandarin-os-7.6.5-x64.img.xz"), "install: the OS file");

    const os = await read(await b.page(site.base + "/mandarin-os.html", { init: stub(false) }));
    assert.ok(os.text.includes("Version 7.6.5."), "mandarin-os: its version");
    assert.match(os.text, /reinstall 7\.6\.5 once/, "mandarin-os: reinstall the newest");
    for (const s of ["From 0.1.4", "0.1.3 or earlier", "From 0.1.16"]) assert.ok(os.text.includes(s), "mandarin-os: kept " + s);
    assert.doesNotMatch(os.text + os.links, new RegExp(OS), "mandarin-os: nothing older left");

    const bridges = await read(await b.page(site.base + "/bridges.html", { init: stub(false) }));
    assert.ok(bridges.text.includes("Get Mandarin Bridge v5.4.3"), "bridges: the newest Bridge to get");
    assert.doesNotMatch(bridges.text + bridges.links, new RegExp(BRIDGE), "bridges: nothing older left");

    // In French (the real dictionary writes the page's words, and its versions, again): the newest again.
    const fr = await b.page(site.base + "/downloads.html", { init: stub(false) });
    await read(fr);
    await fr.eval(`(() => { const s = document.getElementById("lang-select"); document.documentElement.removeAttribute("data-lang");
      s.value = "fr"; s.dispatchEvent(new Event("change")); })()`);
    const inFrench = await read(fr);
    assert.equal(await fr.eval(`document.documentElement.getAttribute("data-lang")`), "fr");
    assert.match(inFrench.text, /Mandarin OS 7\.6\.5/, "French: the newest OS");
    assert.doesNotMatch(inFrench.text, new RegExp(`${OS}|${BRIDGE}`), "French: nothing older left");

    // No answer from GitHub: the pages as written.
    const off = await read(await b.page(site.base + "/index.html", { init: stub(true) }));
    assert.deepEqual(off.badges, BADGES, "offline: the badges as written");
  } finally {
    await b.close();
    await site.stop();
  }
});
