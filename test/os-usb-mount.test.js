"use strict";
/*
 * Mandarin OS's USB drives as they are plugged in (os/…/usb-mount, run as root by mandarin-usb@.service, item 389).
 * A drive's label is its own maker's to choose: it names the folder and is never run (item 629). blkid's export form
 * leaves ; { , | & ( unescaped, and the script once ran it with eval, so a drive labelled x;{touch,PWNED} ran a
 * command as root the moment it was plugged in. Each value is read on its own now.
 *
 * The script runs as it is, its paths moved under a root of the test's own and its commands stood in for on PATH:
 * blkid answers as the real one does for the label given (its export form escaped as util-linux escapes it), mount
 * writes down where it was asked to mount.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "os", "mkosi.extra", "usr", "lib", "mandarin-os", "usb-mount");
const noBash = spawnSync("bash", ["--version"]).status !== 0 && "bash is not installed";

/** usb-mount add sdb1, for a drive whose label is [label] ([exported]: as blkid -o export writes it). */
function plug(label, exported) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-usb-mount-"));
  const root = path.join(dir, "root"), bin = path.join(dir, "bin"), cwd = path.join(dir, "cwd"), log = path.join(dir, "calls.log");
  for (const d of [bin, cwd, path.join(root, "data", "MachineSettings"), path.join(root, "lib")]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(root, "data", "MachineSettings", "share-user"), "music\n");
  fs.writeFileSync(path.join(root, "lib", "log.sh"), `oslog() { echo "oslog $*" >> "${log}"; }\n`);
  const script = fs.readFileSync(SCRIPT, "utf8")
    .replaceAll("/usr/lib/mandarin-os/log.sh", path.join(root, "lib", "log.sh"))
    .replaceAll("/run/mandarin-os/", path.join(root, "run", "mandarin-os") + "/")
    .replaceAll("/data/", path.join(root, "data") + "/");
  fs.writeFileSync(path.join(dir, "usb-mount"), script, { mode: 0o755 });
  const shim = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body}\n`, { mode: 0o755 });
  const q = (s) => `'${s.replaceAll("'", `'"'"'`)}'`;
  shim("blkid", `case "$*" in
  *"-o export"*) printf '%s\\n' 'DEVNAME=/dev/sdb1' ${q("LABEL=" + exported)} 'UUID=4f2a-77c1' 'TYPE=exfat' ;;
  *"-s TYPE"*) echo exfat ;;
  *"-s LABEL"*) printf '%s\\n' ${q(label)} ;;
  *"-s UUID"*) echo 4f2a-77c1 ;;
esac`);
  shim("lsblk", "");
  shim("findmnt", "echo /dev/sda2");
  shim("udevadm", "echo ID_MODEL=Stick");
  shim("fsck.exfat", "exit 0");
  shim("mount", "exit 0");
  shim("getent", "echo mandarin:x:990:");
  shim("id", "echo 1000");
  const r = spawnSync("bash", [path.join(dir, "usb-mount"), "add", "sdb1"], { cwd, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  const calls = fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "";
  return { r, cwd, calls, usb: path.join(root, "data", "Storage", "USB"), stop: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test("a drive's label names its folder and is never run as a command (item 629)", { skip: noBash }, () => {
  const box = plug("x;{touch,PWNED}", "x;{touch,PWNED}");
  try {
    assert.equal(box.r.status, 0, box.r.stderr);
    assert.deepEqual(fs.readdirSync(box.cwd), [], "nothing the label says was run: " + box.r.stderr);
    assert.match(box.calls, /^mount -t exfat -o rw,noatime,uid=1000,gid=990,umask=0002 \/dev\/sdb1 .*\/USB\/x__touch_PWNED_$/m, box.calls);
  } finally { box.stop(); }
});

test("a label with spaces and a dollar sign is the folder's name as it was written", { skip: noBash }, () => {
  const box = plug("My Drive $HOME", "My\\ Drive\\ \\$HOME");
  try {
    assert.equal(box.r.status, 0, box.r.stderr);
    assert.ok(fs.existsSync(path.join(box.usb, "My Drive _HOME")), fs.readdirSync(box.usb).join(", "));
    assert.match(box.calls, /\/USB\/My Drive _HOME$/m, box.calls);
  } finally { box.stop(); }
});
