// @ts-check
"use strict";
/*
 * The site's phone renders (v1.4.0 Pages sweep): each screen shoot.py took in the emulator (tools/screens/out, by
 * screenshots.yml) drawn in a plain phone body with rounded corners and a soft shadow, on a transparent background,
 * into docs/img/screens/<name>.png at 600 pixels wide.
 *   node tools/screens/frame.js tools/screens/out docs/img/screens 01-home=home 02-album=album …
 */
const fs = require("fs");
const path = require("path");

const where = "playwright";
const { chromium } = require(where);

/** The page drawing one screen in its phone, the screen given as a data: URL. @param {string} src @returns {string} */
function page(src) {
  return `<!DOCTYPE html><html><head><style>
  html, body { margin: 0; background: transparent; }
  .wrap { padding: 28px 34px 44px; display: inline-block; }
  .phone { width: 540px; padding: 14px; border-radius: 64px; background: #16181b;
    box-shadow: 0 0 0 2px #2c2f34 inset, 0 22px 44px rgba(0,0,0,.35), 0 6px 14px rgba(0,0,0,.25); }
  .phone img { display: block; width: 100%; border-radius: 50px; }
  </style></head><body><div class="wrap"><div class="phone"><img src="${src}"></div></div></body></html>`;
}

/**
 * Each screen named in the pairs (shoot.py's name=the site's) framed from one folder into another.
 * @param {string} from @param {string} to @param {string[]} pairs @returns {Promise<string[]>} the files written
 */
async function frame(from, to, pairs) {
  fs.mkdirSync(to, { recursive: true });
  const browser = await chromium.launch();
  const written = [];
  try {
    const tab = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 800, height: 1600 } });
    for (const pair of pairs) {
      const [shot, name] = pair.split("=");
      const file = path.join(from, shot + ".png");
      if (!fs.existsSync(file)) throw new Error("no screen " + file);
      await tab.setContent(page("data:image/png;base64," + fs.readFileSync(file).toString("base64")));
      // Run in the page: given as text, as this file is linted for Node.
      await tab.waitForFunction('(() => { const i = document.querySelector("img"); return !!i && i.complete && i.naturalWidth > 0; })()');
      const box = await tab.locator(".wrap").boundingBox();
      if (!box) throw new Error("nothing drawn for " + shot);
      const out = path.join(to, name + ".png");
      await tab.screenshot({ path: out, omitBackground: true, clip: box });
      written.push(out);
    }
  } finally {
    await browser.close();
  }
  return written;
}

if (require.main === module) {
  const [from, to, ...pairs] = process.argv.slice(2);
  if (!from || !to || !pairs.length) {
    console.error("usage: node tools/screens/frame.js <screens> <out> <shot=name>…");
    process.exitCode = 2;
  } else {
    frame(from, to, pairs).then(w => console.log(w.join("\n")), e => { console.error(e.message); process.exitCode = 1; });
  }
}

module.exports = { frame, page };
