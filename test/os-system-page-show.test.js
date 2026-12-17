"use strict";
/*
 * Mandarin OS's system page in a browser: the Shared folder card's Show (item 649). The share's user isn't named to
 * anyone at home until the page's password is given there; Show asks for it in the page's own password dialog
 * (/api/check: proved, nothing changed, a wrong one counted toward that address's lockout), and the card names the user
 * once it is right, never after a wrong one. The box a stand-in (test/os-standin.js).
 */
const test = require("node:test");
const assert = require("node:assert");
const { standIn, noPython, PASSWORD } = require("./os-standin");
const { Browser, findBrowser } = require("./browser-harness");

const skip = noPython || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

test("the system page: the Shared folder card's Show names the user after the right password, not a wrong one", { skip, timeout: 120000 }, async () => {
  const box = await standIn();
  const b = await Browser.launch({ width: 412, height: 900 });
  try {
    const page = await b.page(box.base + "/");
    const wait = (js) => page.eval(`(async () => { for (let i = 0; i < 200; i++) { const v = (${js}); if (v) return v; await new Promise(r => setTimeout(r, 50)); } return null; })()`);
    assert.ok(await wait(`document.querySelectorAll("#services .state").length > 5`), "the page read");
    await page.eval(`document.querySelector('nav button[data-tab="network"]').click()`);
    const said = () => page.eval(`document.getElementById("share-user").textContent`);
    const showing = () => page.eval(`!document.getElementById("share-show").classList.contains("hidden")`);
    const read = () => page.eval(`(async () => { document.dispatchEvent(new Event("visibilitychange")); await new Promise(r => setTimeout(r, 500)); })()`);
    assert.equal(await said(), "With the password chosen at install", "the rest, without the name");
    assert.ok(await showing(), "Show, on the card");

    // Show asks for the password in the page's own dialog.
    const give = async (password) => {
      await page.eval(`document.getElementById("share-show").click()`);
      assert.match(await wait(`document.getElementById("ask").open && document.getElementById("ask-title").textContent`), /Show the shared folder's user/);
      await page.eval(`(() => { document.getElementById("ask-pass").value = ${JSON.stringify(password)}; document.getElementById("ask-go").click(); })()`);
    };
    await give("not it");
    assert.equal(await wait(`document.getElementById("banner").textContent === "That isn't the shared folder's password" && "said"`), "said", "a wrong one, said");
    await read();
    assert.equal(await said(), "With the password chosen at install", "no name after a wrong password");
    assert.ok(await showing(), "Show still there");

    await give(PASSWORD);
    assert.equal(await wait(`/User music/.test(document.getElementById("share-user").textContent) && document.getElementById("share-user").textContent`),
      "User music, with the password chosen at install", "named after the right one");
    assert.ok(!(await showing()), "Show gone once it is named");
    await read();
    assert.match(await said(), /User music/, "and still named at the next read");
    assert.ok(await page.eval(`document.documentElement.scrollWidth <= window.innerWidth`), "no page wider than the phone");
  } finally { await b.close(); await box.stop(); }
});
