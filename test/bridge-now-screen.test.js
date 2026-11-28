"use strict";
/*
 * The Bridge's Now Playing screen on HDMI (items 546, 548), as the Raspberry Pi image sets it up: no browser (cage and
 * cog, 546's, gone: half a gigabyte on Mandarin OS), the Bridge drawing it itself; amixer (an HDMI output's ELD, item
 * 545) and DejaVu's fonts installed; a service of its own user, allowed the screen, on the first console, started at
 * boot and again whenever it ends. The image is built on an ARM machine (bridge-pi.yml), so here its script and the
 * service are read; the drawing itself is test/bridge-screen-draw.test.js's.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

test("the Pi image installs amixer and the screen's fonts (no browser), its own user, and starts it at boot", () => {
  const build = read("bridge/pi/build-image.sh");
  assert.match(build, /apt-get install -y -q --no-install-recommends ffmpeg alsa-utils fonts-dejavu-core\n/);
  assert.doesNotMatch(build, /\bcage\b|\bcog\b/, "no browser");
  assert.match(build, /install -m 644 "\$REPO\/bridge\/linux\/mandarin-now\.service" "\$R\/etc\/systemd\/system\/mandarin-now\.service"/);
  assert.match(build, /useradd --system --no-create-home --groups video --shell \/usr\/sbin\/nologin mandarin-now/);
  assert.match(build, /systemctl enable mandarin-now/);
  assert.match(build, /command -v amixer && ls \/usr\/share\/fonts\/truetype\/dejavu\/DejaVuSerif\.ttf/, "the image's own check finds them");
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
