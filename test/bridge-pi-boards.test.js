"use strict";
/*
 * Mandarin Bridge OS (item 706) is for a Raspberry Pi 4 or a Raspberry Pi 5 alone: its boot partition has the Pi 4's
 * firmware and the two boards' device trees, and nothing a Pi 3 or a Zero 2 W starts from. The image is built on an ARM
 * machine (bridge-pi.yml), which also checks the partition it made; here its script is read.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("the Pi image's boot partition is a Pi 4's and a Pi 5's only", () => {
  const build = read("bridge/pi/build-image.sh");
  assert.match(build, /raspi-firmware\/start4\*\.elf "\$ROOT"\/usr\/lib\/raspi-firmware\/fixup4\*\.dat/, "the Pi 4's firmware");
  assert.doesNotMatch(build, /raspi-firmware\/\* /, "not all of it (bootcode.bin and start.elf are a Pi 3's)");
  assert.match(build, /broadcom\/bcm2711-\*\.dtb .*broadcom\/bcm2712\*\.dtb/, "the Pi 4's and the Pi 5's trees");
  assert.doesNotMatch(build, /broadcom\/\*\.dtb/, "not every board's");
  assert.match(build, /for f in bootcode\.bin start\.elf bcm2710-rpi-3-b\.dtb bcm2710-rpi-zero-2-w\.dtb; do/, "and it says so if one comes back");
  assert.match(read("bridge/pi/README.md"), /\*\*For a Raspberry Pi 4 \(or 400, CM4\) or a Raspberry Pi 5 \(or 500, CM5\)\.\*\*/);
});
