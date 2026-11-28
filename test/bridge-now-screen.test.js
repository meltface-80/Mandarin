"use strict";
/*
 * The Bridge's Now Playing screen on HDMI (item 546), as the Raspberry Pi image sets it up: cage and cog installed,
 * and amixer (an HDMI output's ELD, item 545); a service of its own user showing the Bridge's own /now page full
 * screen on the first console, started at boot and again whenever it ends. The image is built on an ARM machine
 * (bridge-pi.yml), so here its script and the service are read; the screen itself is test/bridge-hdmi.test.js's.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

test("the Pi image installs the screen's cage and cog and amixer, its own user, and starts it at boot", () => {
  const build = read("bridge/pi/build-image.sh");
  assert.match(build, /apt-get install -y -q --no-install-recommends ffmpeg alsa-utils cage cog fonts-dejavu-core/);
  assert.match(build, /install -m 644 "\$REPO\/bridge\/linux\/mandarin-now\.service" "\$R\/etc\/systemd\/system\/mandarin-now\.service"/);
  assert.match(build, /useradd --system --create-home --groups video,render,input --shell \/usr\/sbin\/nologin mandarin-now/);
  assert.match(build, /systemctl enable mandarin-now/);
  assert.match(build, /command -v cage && command -v cog && command -v amixer/, "the image's own check finds them");
});

test("the service shows the Bridge's /now full screen on the first console, as its own user, again whenever it ends", () => {
  const unit = read("bridge/linux/mandarin-now.service");
  assert.match(unit, /^ExecStart=\/usr\/bin\/cage -s -- \/usr\/bin\/cog --platform=wl http:\/\/127\.0\.0\.1:49494\/now$/m);
  assert.match(unit, /^User=mandarin-now$/m);
  assert.match(unit, /^TTYPath=\/dev\/tty1$/m);
  assert.match(unit, /^PAMName=login$/m);
  assert.match(unit, /^Conflicts=getty@tty1\.service$/m);
  assert.match(unit, /^Restart=always$/m);
  assert.match(unit, /^WantedBy=multi-user\.target$/m);
});
