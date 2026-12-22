"use strict";
/*
 * Mandarin OS reads CDs (0.1.28, CD-1 of todo.md): the tools CD ripping uses are in the image (cdparanoia's secure
 * read, flac and metaflac, eject, cd-info for the table of contents and CD-Text), and Mandarin's user is in the cdrom
 * group, the group a CD drive (/dev/sr*) belongs to, so it can read the disc and eject it; every drive is asked every
 * 2 s whether a disc went in, which a USB drive can't say by itself.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const OS = path.join(__dirname, "..", "os");
const read = f => fs.readFileSync(path.join(OS, f), "utf8");

test("the image carries what CD ripping uses, and Mandarin may use the drive", () => {
  const conf = read("mkosi.conf");
  const packages = conf.slice(conf.indexOf("\nPackages=")).split("\n").slice(2).map(l => l.trim()).filter(l => l && !l.includes("="));
  for (const need of ["cdparanoia", "flac", "eject", "libcdio-utils"]) assert.ok(packages.includes(need), need);
  assert.match(read("mkosi.postinst.chroot"), /^useradd --system --uid 3500 --gid mandarin --groups audio,cdrom /m);
  const rule = read("mkosi.extra/etc/udev/rules.d/90-mandarin-cd.rules").split("\n").filter(l => l && !l.startsWith("#"));
  assert.deepStrictEqual(rule, ['ACTION=="add", SUBSYSTEM=="block", KERNEL=="sr[0-9]*", ATTR{events_poll_msecs}="2000"']);
});
