"use strict";
/*
 * Mandarin OS shows the Bridge's Now Playing on its own screen (item 547), where the Bridge is installed beside
 * Mandarin, drawn by the Bridge itself (item 548: no browser, which put the image over 2 GiB); amixer in the image; a
 * service of its own user (3504, numbered as Mandarin's and the Bridge's are, allowed the screen) running
 * `mandarin-bridge --screen` on the seventh console, made the one shown, and never started
 * without the Bridge; started once the Bridge is installed, not only at the next start; and the box's own screen on
 * the first console, saying how to go between them. The image is built by os-image.yml; here its files are read.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const OS = path.join(__dirname, "..", "os");
const read = f => fs.readFileSync(path.join(OS, f), "utf8");

test("amixer in the image, kept by the upkeep; no browser", () => {
  const conf = read("mkosi.conf");
  assert.match(conf, /^ {8}alsa-utils$/m);
  assert.doesNotMatch(conf, /^ {8}(cage|cog)$/m, "no browser: the Bridge draws it");
  assert.match(read("mkosi.postinst.chroot"), /\|alsa-utils\|/, "apt-mark manual: never removed");
});

test("its own user, the screen's service enabled, the Bridge drawing it on the seventh console, only with the Bridge", () => {
  const post = read("mkosi.postinst.chroot");
  assert.match(post, /useradd --system --uid 3504 --gid mandarin-now --groups video .*--shell \/usr\/sbin\/nologin mandarin-now/);
  assert.match(post, /^systemctl enable mandarin-now\.service$/m);
  const unit = read("mkosi.extra/etc/systemd/system/mandarin-now.service");
  assert.match(unit, /^ConditionPathExists=\/usr\/lib\/mandarin-bridge\/mandarin-bridge$/m);
  assert.match(unit, /^User=mandarin-now$/m);
  assert.match(unit, /^TTYPath=\/dev\/tty7$/m);
  assert.match(unit, /^ExecStartPre=\+\/usr\/bin\/chvt 7$/m);
  assert.match(unit, /^ExecStart=\/usr\/lib\/mandarin-bridge\/mandarin-bridge --screen$/m);
  assert.match(unit, /^SupplementaryGroups=video$/m);
  assert.doesNotMatch(unit, /tty1/, "the box's own screen keeps the first console");
});

test("started once the Bridge is installed, and the box's own screen says how to go between them", () => {
  assert.match(read("mkosi.extra/usr/lib/mandarin-os/install-bridge"), /systemctl --no-block start mandarin-now\.service/);
  assert.match(read("mkosi.extra/usr/lib/mandarin-os/console"), /Now Playing is on this screen: Ctrl\+Alt\+F7\. This page again: Ctrl\+Alt\+F1\./);
});
