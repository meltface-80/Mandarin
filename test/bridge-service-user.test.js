"use strict";
/*
 * Mandarin Bridge for Linux runs as its own user, never a DynamicUser (item 415). From systemd 256 (Debian 13, Mandarin
 * OS's 257) a DynamicUser's data folder is mounted ID-mapped, and systemd mounts those noexec: the Bridge's update,
 * unpacked into its data folder and run from there, failed with "Permission denied". Read from what is installed:
 *   - the service install.sh installs: User= and Group= mandarin-bridge, no DynamicUser, and what a DynamicUser had (a
 *     read-only system, its own /tmp, no new privileges) said as it is; no chown of its own (systemd runs even an
 *     ExecStartPre=+ inside the service's ID-mapped mount, where it changes nothing on disk);
 *   - install.sh makes the user (kept where it is) and, the Bridge stopped, its data folder its own (one a DynamicUser
 *     left is nobody's, which systemd would still mount ID-mapped and noexec) before the service is started again; run
 *     here with useradd, chown and the rest stood in for;
 *   - Mandarin OS: the user numbered 3503 in the image and by apply, apply making its data folder its own at every
 *     start, and a drop-in that makes a service installed before (a DynamicUser's, carried from version to version)
 *     run as it, after apply;
 *   - the Raspberry Pi image's drop-in keeps its Bridge running as root, as it always has;
 *   - each unit as systemd reads it (systemd-analyze verify), where systemd is here.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const SERVICE = "bridge/linux/mandarin-bridge.service";
const DROPIN = "os/mkosi.extra/etc/systemd/system/mandarin-bridge.service.d/mandarin-os.conf";
/**
 * The lines of [script] from the first that starts with [from] to the "done" closing the loop after it, run by [shell]
 * with /var/lib under [root] and chown (and the rest) stood in for: the chowns asked, in order.
 */
function ownStep(script, from, shell, root) {
  const lines = script.split("\n");
  const a = lines.findIndex(l => l.startsWith(from));
  const b = lines.findIndex((l, i) => i > a && l === "done");
  assert.ok(a >= 0 && b > a, "the step that makes the data folder the Bridge's");
  const bin = path.join(root, "bin"), log = path.join(root, "log");
  fs.mkdirSync(bin, { recursive: true });
  for (const [name, body] of [["chown", ""], ["systemctl", ""], ["oslog", ""], ["stat", "echo nobody:nogroup"]]) {
    fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body}\n`, { mode: 0o755 });
  }
  const step = lines.slice(a, b + 1).join("\n").replaceAll("/var/lib/", root + "/var/lib/");
  const r = spawnSync(shell, ["-c", "set -e\noslog() { echo \"oslog $*\" >> " + JSON.stringify(log) + "; }\n" + step],
    { encoding: "utf8", env: Object.assign({}, process.env, { PATH: bin + path.delimiter + process.env.PATH }) });
  assert.equal(r.status, 0, r.stderr);
  return fs.readFileSync(log, "utf8").split("\n").filter(l => /^(chown|systemctl)/.test(l)).map(l => l.replaceAll(root, ""));
}

/** A root as a DynamicUser's Bridge left it: its data folder in /var/lib/private, /var/lib/mandarin-bridge a link to it. */
function dynamicRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-own-"));
  fs.mkdirSync(path.join(root, "var/lib/private/mandarin-bridge"), { recursive: true });
  fs.symlinkSync("private/mandarin-bridge", path.join(root, "var/lib/mandarin-bridge"));
  return root;
}
const HARDENED = ["ProtectSystem=strict", "ProtectHome=read-only", "PrivateTmp=yes", "NoNewPrivileges=yes", "RestrictSUIDSGID=yes", "RemoveIPC=yes"];
/** The values [key] is given in [unit], in order. */
const values = (unit, key) => unit.split("\n").filter(l => l.startsWith(key + "=")).map(l => l.slice(key.length + 1));

test("the Linux Bridge's service runs as its own user, its data folder its own", () => {
  const unit = read(SERVICE);
  assert.deepEqual(values(unit, "DynamicUser"), [], "no DynamicUser");
  assert.deepEqual(values(unit, "User"), ["mandarin-bridge"]);
  assert.deepEqual(values(unit, "Group"), ["mandarin-bridge"]);
  assert.deepEqual(values(unit, "StateDirectory"), ["mandarin-bridge"]);
  assert.deepEqual(values(unit, "SupplementaryGroups"), ["audio"]);
  assert.match(unit, /^ExecStart=\/usr\/lib\/mandarin-bridge\/mandarin-bridge --data \/var\/lib\/mandarin-bridge /m);
  // Never its own chown: systemd runs even an ExecStartPre=+ inside the service's mounts, the ID-mapped one included,
  // where chown changes nothing on disk (the boot test's first run with one: Permission denied all the same).
  assert.deepEqual(values(unit, "ExecStartPre"), [], "its data folder made its own by install.sh, not by the service");
  for (const l of ["Environment=HOME=/var/lib/mandarin-bridge", "AmbientCapabilities=CAP_SYS_NICE", "LimitRTPRIO=95", "LimitMEMLOCK=infinity", ...HARDENED]) {
    assert.ok(unit.split("\n").includes(l), l);
  }
});

test("install.sh makes the Bridge's user, keeping one that is there, before it installs and starts the service", { skip: process.platform === "win32" && "sh" }, () => {
  const install = read("bridge/linux/install.sh");
  const lines = install.split("\n");
  const from = lines.findIndex(l => l.startsWith("if ! id -u mandarin-bridge"));
  const to = lines.findIndex((l, i) => i > from && l === "fi");
  assert.ok(from > 0 && to > from, "install.sh's user");
  assert.ok(to < lines.findIndex(l => l.includes("/etc/systemd/system/mandarin-bridge.service")), "before the service is installed");
  /** The step run with [have] (the user, the group, both or none) there: what it asked for. */
  const run = (have) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-user-"));
    try {
      const bin = path.join(dir, "bin"), log = path.join(dir, "log");
      fs.mkdirSync(bin);
      const shim = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body}\n`, { mode: 0o755 });
      shim("id", have.includes("user") ? "exit 0" : "exit 1");
      shim("getent", have.includes("group") ? "exit 0" : "exit 2");
      shim("groupadd", "exit 0");
      shim("useradd", "exit 0");
      const r = spawnSync("sh", ["-c", "set -e\n" + lines.slice(from, to + 1).join("\n")], { encoding: "utf8", env: Object.assign({}, process.env, { PATH: bin + path.delimiter + process.env.PATH }) });
      assert.equal(r.status, 0, r.stderr);
      return fs.readFileSync(log, "utf8").split("\n").filter(l => /^(useradd|groupadd)/.test(l));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  const made = ["useradd --system --gid mandarin-bridge --no-create-home --home-dir /var/lib/mandarin-bridge --shell /usr/sbin/nologin mandarin-bridge"];
  assert.deepEqual(run([]), ["groupadd --system mandarin-bridge", ...made], "none: its group, then its user");
  assert.deepEqual(run(["group"]), made, "its group there (Mandarin OS's): the user in it");
  assert.deepEqual(run(["user", "group"]), [], "there: kept as it is");

  // Its data folder made its own, the Bridge stopped first and started after: the folder itself, never through the link.
  const root = dynamicRoot();
  try {
    assert.deepEqual(ownStep(install, "systemctl stop mandarin-bridge", "sh", root),
      ["systemctl stop mandarin-bridge", "chown -R mandarin-bridge:mandarin-bridge /var/lib/private/mandarin-bridge"]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
  const own = lines.findIndex(l => l.startsWith("systemctl stop mandarin-bridge"));
  assert.ok(own > to && own < lines.findIndex(l => l.startsWith("systemctl restart")), "after its user is made, before it is started again");
});

test("Mandarin OS: the Bridge's user is 3503 in every version, and a service installed before runs as it", () => {
  const post = read("os/mkosi.postinst.chroot");
  assert.match(post, /^groupadd --system --gid 3503 mandarin-bridge$/m);
  assert.match(post, /^useradd --system --uid 3503 --gid mandarin-bridge --home-dir \/var\/lib\/mandarin-bridge --no-create-home --shell \/usr\/sbin\/nologin mandarin-bridge$/m);
  const apply = read("os/mkosi.extra/usr/lib/mandarin-os/apply");
  assert.match(apply, /getent group mandarin-bridge >\/dev\/null \|\| groupadd --system --gid 3503 mandarin-bridge/);
  assert.match(apply, /id mandarin-bridge >\/dev\/null 2>&1 \\\n\s+\|\| useradd --system --uid 3503 --gid mandarin-bridge /);
  for (const n of ["3500", "3501", "3502"]) assert.doesNotMatch(post + apply, new RegExp(`--[ug]id ${n} mandarin-bridge`), "its own number, not another's");

  const drop = read(DROPIN);
  assert.deepEqual(values(drop, "DynamicUser"), ["no"]);
  assert.deepEqual(values(drop, "User"), ["mandarin-bridge"]);
  assert.deepEqual(values(drop, "Group"), ["mandarin-bridge"]);
  assert.deepEqual(values(drop, "ExecStartPre"), [], "its data folder made its own by apply, not by the service");
  assert.deepEqual(values(drop, "After"), ["mandarin-os-apply.service"], "started after apply");
  assert.match(read("os/mkosi.extra/etc/systemd/system/mandarin-os-apply.service"), /^WantedBy=multi-user\.target$/m);
  // apply makes its data folder its own at every start, before the Bridge: in /var/lib/private until systemd moves it.
  const root = dynamicRoot();
  try {
    assert.deepEqual(ownStep(apply, "for d in /var/lib/private/mandarin-bridge", "bash", root), ["chown -R mandarin-bridge:mandarin-bridge /var/lib/private/mandarin-bridge"]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
  for (const l of ["Environment=HOME=/var/lib/mandarin-bridge", ...HARDENED]) assert.ok(drop.split("\n").includes(l), l);
});

test("the Raspberry Pi image's Bridge runs as its own user, headless, its data partition mounted first (item 706)", () => {
  const pi = read("bridge/pi/mkosi.extra/etc/systemd/system/mandarin-bridge.service.d/image.conf");
  assert.deepEqual(values(pi, "User"), [], "the service's own user (root before, on Raspberry Pi OS)");
  assert.deepEqual(values(pi, "ExecStart"), ["", "/usr/lib/mandarin-bridge/mandarin-bridge --headless --data /var/lib/mandarin-bridge --engine /usr/lib/mandarin-bridge/mandarin-audio"]);
  assert.deepEqual(values(pi, "RequiresMountsFor"), ["/var/lib/mandarin-bridge"]);
  const postinst = read("bridge/pi/mkosi.postinst.chroot");
  assert.match(postinst, /useradd --system --uid 3503 --gid mandarin-bridge --groups audio /, "its user, as on Mandarin OS");
  assert.match(read("bridge/pi/build-image.sh"), /mkfs\.ext4 -q -F -L mandarin-data -E root_owner=3503:3503 /, "its data partition its own");
});

const analyze = spawnSync("sh", ["-c", "command -v systemd-analyze"]).status === 0;
test("systemd reads the service, and an old one with Mandarin OS's drop-in, without a complaint", { skip: !analyze && "systemd-analyze is not here" }, () => {
  /** What systemd says of the service [unit] with [dropin] beside it, in a root of the test's own: but that its program and the system's targets aren't there. */
  const said = (unit, dropin) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-unit-"));
    try {
      const sys = path.join(dir, "etc", "systemd", "system");
      fs.mkdirSync(path.join(sys, "mandarin-bridge.service.d"), { recursive: true });
      fs.writeFileSync(path.join(sys, "mandarin-bridge.service"), unit);
      if (dropin) fs.writeFileSync(path.join(sys, "mandarin-bridge.service.d", "mandarin-os.conf"), dropin);
      const r = spawnSync("systemd-analyze", ["verify", "--root=" + dir, "mandarin-bridge.service"], { encoding: "utf8" });
      return (r.stdout + r.stderr).split("\n").filter(l => l.trim() && !/Command \/usr\/lib\/mandarin-bridge\/mandarin-bridge is not executable|Unit \S+\.target not found/.test(l));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  assert.deepEqual(said(read(SERVICE)), [], "install.sh's");
  const old = read("os/test/mandarin-bridge-0.3.11.service");
  assert.deepEqual(values(old, "DynamicUser"), ["yes"], "the service before 0.3.12");
  assert.deepEqual(said(old, read(DROPIN)), [], "the one before it, on Mandarin OS");
  assert.deepEqual(said(read(SERVICE), read(DROPIN)), [], "install.sh's, on Mandarin OS");
  assert.deepEqual(said(read(SERVICE), read("bridge/pi/mkosi.extra/etc/systemd/system/mandarin-bridge.service.d/image.conf")), [], "install.sh's, on the Pi image");
  assert.match(said(old, read(DROPIN) + "NotAKey=1\n").join("\n"), /Unknown key[^\n]*NotAKey/, "what it says of a line it can't read is seen");
});
