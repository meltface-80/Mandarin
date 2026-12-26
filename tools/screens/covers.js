// @ts-check
"use strict";
/*
 * covers.js — the demo library's album covers (tools/screens/albums.json), drawn as pages and kept as JPEGs in
 * tools/screens/covers/, so the site's screenshots show made-up albums only. Run once by hand where Playwright is
 * installed (it is not one of Mandarin's dependencies): node tools/screens/covers.js
 */
const fs = require("fs");
const path = require("path");

const ALBUMS = require("./albums.json");
const OUT = path.join(__dirname, "covers");

/**
 * The shapes of a cover's look, as HTML over its two colours.
 * @param {string} kind @param {string} bg @param {string} fg
 * @returns {string}
 */
function art(kind, bg, fg) {
  const shapes = {
    moon: `<div style="position:absolute;left:330px;top:90px;width:170px;height:170px;border-radius:50%;background:${fg}"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:240px;background:repeating-linear-gradient(0deg,${fg}22 0 6px,transparent 6px 22px)"></div>`,
    stripes: `<div style="position:absolute;inset:0;background:repeating-linear-gradient(135deg,${fg} 0 40px,${bg} 40px 80px);opacity:.85"></div>`,
    blocks: `<div style="position:absolute;left:60px;top:70px;width:220px;height:300px;background:${fg}"></div>
      <div style="position:absolute;left:300px;top:150px;width:220px;height:110px;background:#e2b13c"></div>
      <div style="position:absolute;left:300px;top:280px;width:110px;height:90px;border:6px solid ${fg}"></div>`,
    lines: `<div style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 46px,${fg} 46px 52px)"></div>`,
    rings: `<div style="position:absolute;left:150px;top:90px;width:300px;height:300px;border-radius:50%;background:repeating-radial-gradient(circle,${fg} 0 4px,transparent 4px 26px)"></div>`,
    grid: `<div style="position:absolute;left:0;right:0;bottom:0;height:300px;background:linear-gradient(${fg} 2px,transparent 2px) 0 0/100% 34px,linear-gradient(90deg,${fg} 2px,transparent 2px) 0 0/50px 100%;transform:perspective(300px) rotateX(55deg);transform-origin:bottom"></div>
      <div style="position:absolute;left:200px;top:80px;width:200px;height:200px;border-radius:50%;background:linear-gradient(#ffd23f,${fg})"></div>`,
    waves: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 120%,${fg} 0 30%,transparent 30.5%),radial-gradient(circle at 20% 130%,${fg}aa 0 35%,transparent 35.5%)"></div>`,
    sun: `<div style="position:absolute;left:100px;top:110px;width:400px;height:400px;border-radius:50%;background:repeating-linear-gradient(0deg,${fg} 0 26px,transparent 26px 40px)"></div>`,
    orbit: `<div style="position:absolute;left:120px;top:80px;width:360px;height:360px;border-radius:50%;border:3px solid ${fg}"></div>
      <div style="position:absolute;left:220px;top:180px;width:160px;height:160px;border-radius:50%;background:${fg}"></div>
      <div style="position:absolute;left:440px;top:150px;width:34px;height:34px;border-radius:50%;background:#fff"></div>`,
    spot: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 35%,${fg}cc 0,${fg}33 30%,transparent 55%)"></div>`,
    contours: `<div style="position:absolute;inset:0;background:repeating-radial-gradient(ellipse at 30% 40%,transparent 0 18px,${fg}99 18px 21px)"></div>`,
    half: `<div style="position:absolute;left:0;right:0;top:300px;bottom:0;background:${fg}"></div>
      <div style="position:absolute;left:150px;top:150px;width:300px;height:300px;border-radius:50%;background:linear-gradient(${fg} 50%,${bg} 50%)"></div>`,
    bolt: `<div style="position:absolute;left:170px;top:60px;width:260px;height:420px;background:${fg};clip-path:polygon(55% 0,10% 55%,45% 55%,30% 100%,90% 40%,55% 40%)"></div>`,
    arch: `<div style="position:absolute;left:170px;top:90px;width:260px;height:360px;border-radius:130px 130px 0 0;background:${fg}"></div>
      <div style="position:absolute;left:215px;top:140px;width:170px;height:310px;border-radius:85px 85px 0 0;background:${bg}"></div>`,
    pool: `<div style="position:absolute;inset:0;background:linear-gradient(${fg} 0 45%,#63b3ed 45%)"></div>
      <div style="position:absolute;left:0;right:0;top:300px;height:200px;background:repeating-linear-gradient(170deg,transparent 0 24px,#ffffff55 24px 30px)"></div>`,
    curtain: `<div style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,${bg} 0 30px,#6b1414 30px 60px)"></div>
      <div style="position:absolute;left:160px;top:120px;width:280px;height:280px;border-radius:50%;background:radial-gradient(${fg},${fg}00 70%)"></div>`
  };
  return shapes[kind] || "";
}

/**
 * A cover's page.
 * @param {{artist: string, album: string, look: string[]}} a
 * @returns {string}
 */
function page(a) {
  const [bg, fg, kind] = a.look;
  return `<!DOCTYPE html><html><body style="margin:0"><div style="position:relative;width:600px;height:600px;overflow:hidden;background:${bg};font-family:'DejaVu Sans',sans-serif">
    ${art(kind, bg, fg)}
    <div style="position:absolute;left:0;right:0;bottom:0;padding:26px 36px 34px;color:${fg};background:linear-gradient(transparent,${bg}ee 45%)">
      <div style="font-size:20px;letter-spacing:5px;text-transform:uppercase;opacity:.9">${a.artist}</div>
      <div style="font-size:44px;font-weight:bold;line-height:1.05;margin-top:6px">${a.album}</div>
    </div></div></body></html>`;
}

async function main() {
  const where = "playwright";   // installed where this is run, not one of Mandarin's dependencies
  const { chromium } = require(where);
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 600, height: 600 } });
  for (const [i, a] of ALBUMS.entries()) {
    await tab.setContent(page(a));
    await tab.screenshot({ path: path.join(OUT, String(i + 1).padStart(2, "0") + ".jpg"), type: "jpeg", quality: 82 });
  }
  await browser.close();
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
