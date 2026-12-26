"use strict";
/*
 * The Bridge's Now Playing screen on HDMI (items 546, 548): drawn by the Bridge itself (--screen), by a service of its
 * own user, allowed the screen, on the first console, started again whenever it ends. The Raspberry Pi image no longer
 * has it (item 706: no screen, like Roon Bridge; Mandarin's app and Wall Display show what plays), so here the image is
 * read for its absence; the drawing itself is test/bridge-screen-draw.test.js's.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

test("the Pi image has no screen (item 706): no Now Playing service, no fonts, nothing on HDMI but its sound", () => {
  const conf = read("bridge/pi/mkosi.conf"), build = read("bridge/pi/build-image.sh"), postinst = read("bridge/pi/mkosi.postinst.chroot");
  assert.doesNotMatch(build + postinst, /mandarin-now/, "the screen's service isn't installed");
  assert.doesNotMatch(conf, /fonts-dejavu|\bcage\b|\bcog\b/, "no fonts, no browser");
  assert.match(conf, /^ {8}alsa-utils$/m, "amixer stays: what an HDMI output's receiver takes (item 545)");
  assert.match(build, /^disable_splash=1$/m, "no rainbow square");
  assert.match(build, /console=tty3 .* quiet loglevel=3 logo\.nologo vt\.global_cursor_default=0/, "no start-up text");
  assert.match(postinst, /systemctl mask getty\.target getty@\.service getty-static\.service serial-getty@\.service/, "no login prompt on a screen or the serial port");
});

test("the service has the Bridge draw it on the first console, as its own user allowed the screen, again whenever it ends", () => {
  const unit = read("bridge/linux/mandarin-now.service");
  assert.match(unit, /^ExecStart=\/usr\/lib\/mandarin-bridge\/mandarin-bridge --screen$/m);
  assert.match(unit, /^User=mandarin-now$/m);
  assert.match(unit, /^SupplementaryGroups=video$/m);
  assert.match(unit, /^TTYPath=\/dev\/tty1$/m);
  assert.match(unit, /^StandardInput=tty$/m, "its console its own, to put in graphics mode");
  assert.match(unit, /^Conflicts=getty@tty1\.service$/m);
  assert.match(unit, /^Restart=always$/m);
  assert.match(unit, /^WantedBy=multi-user\.target$/m);
});
