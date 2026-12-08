"use strict";
/*
 * Mandarin OS updated from Mandarin's Settings → Updates (item 589): Mandarin writes "check" or "apply" in
 * /run/mandarin-os/update-request/request (as its own user; OsUpdateTests proves it does), and os/…/mandarin-os/
 * update-request, run as root by mandarin-os-update-request.path, asks os-update as the system page does. Run here with
 * systemctl stood in for: check waits for os-update's check; apply starts the update, never while one is under way nor
 * where no newer version was found; anything else is not acted on; the request is removed either way, and what came
 * of it written beside it for Mandarin; the unit and its folder are on the image (enabled, Mandarin's group's alone).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const OS = path.join(__dirname, "..", "os");
const SCRIPT = path.join(OS, "mkosi.extra", "usr", "lib", "mandarin-os", "update-request");

function run(text, now) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-os-update-request-"));
  try {
    const bin = path.join(dir, "bin"), calls = path.join(dir, "calls"), req = path.join(dir, "req"), state = path.join(dir, "os-update.json");
    fs.mkdirSync(bin); fs.mkdirSync(req);
    fs.writeFileSync(path.join(bin, "systemctl"), `#!/bin/sh\necho "$*" >> "${calls}"\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, "logger"), "#!/bin/sh\n", { mode: 0o755 });
    if (now) fs.writeFileSync(state, JSON.stringify(now));
    if (text != null) fs.writeFileSync(path.join(req, "request"), text);
    const r = spawnSync("bash", [SCRIPT], { env: Object.assign({}, process.env, { PATH: bin + ":" + process.env.PATH, MANDARIN_OS_UPDATE_REQUEST: req, MANDARIN_OS_UPDATE_NOW: state }), encoding: "utf8" });
    const answered = path.join(req, "answered");
    return { status: r.status, stderr: r.stderr, calls: fs.existsSync(calls) ? fs.readFileSync(calls, "utf8") : "",
      left: fs.existsSync(path.join(req, "request")), answered: fs.existsSync(answered) ? fs.readFileSync(answered, "utf8").trim() : null };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test("Mandarin OS: Mandarin asks for a check, or the update found, and nothing else is acted on (item 589)", { skip: process.platform === "win32" && "bash" }, () => {
  let r = run("check\n", { state: "idle", available: null });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.calls, "start mandarin-os-update@check.service\n", "the check waited for");
  assert.deepEqual([r.left, r.answered], [false, "check"]);

  r = run("apply\n", { state: "idle", available: "0.1.20" });
  assert.equal(r.calls, "start --no-block mandarin-os-update@apply.service\n", "the update started");
  assert.deepEqual([r.left, r.answered], [false, "apply"]);

  r = run("apply", { state: "idle", available: null });
  assert.equal(r.calls, "", "nothing newer found: no update");
  assert.match(r.answered, /^refused: There's no newer Mandarin OS/);
  assert.equal(run("apply", null).calls, "", "never checked: no update");

  for (const busy of ["downloading", "writing", "restarting"]) {
    for (const what of ["check", "apply"]) {
      r = run(what, { state: busy, available: "0.1.20" });
      assert.equal(r.calls, "", `${what} while ${busy}: nothing started`);
      assert.equal(r.answered, "refused: Mandarin OS is being updated already");
    }
  }

  for (const other of ["poweroff", "apply; rm -rf /", "auto", ""]) {
    r = run(other, { state: "idle", available: "0.1.20" });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.calls, "", `"${other}" is not acted on`);
    assert.deepEqual([r.left, r.answered], [false, null]);
  }
  assert.equal(run(null, { state: "idle", available: "0.1.20" }).calls, "", "no request, nothing done");
});

test("Mandarin OS: the update request's unit is enabled, its folder Mandarin's group's alone (item 589)", () => {
  assert.match(fs.readFileSync(path.join(OS, "mkosi.postinst.chroot"), "utf8"), /^systemctl enable [^\n]*\bmandarin-os-update-request\.path\b/m);
  const unit = path.join(OS, "mkosi.extra", "etc", "systemd", "system", "mandarin-os-update-request");
  assert.match(fs.readFileSync(unit + ".path", "utf8"), /^PathExists=\/run\/mandarin-os\/update-request\/request$/m);
  assert.match(fs.readFileSync(unit + ".service", "utf8"), /^ExecStart=\/usr\/lib\/mandarin-os\/update-request$/m);
  assert.match(fs.readFileSync(path.join(OS, "mkosi.extra", "etc", "tmpfiles.d", "mandarin-os-update-request.conf"), "utf8"), /^d \/run\/mandarin-os\/update-request 0770 root mandarin -$/m);
  assert.ok(fs.statSync(SCRIPT).mode & 0o100, "the script runs");
});
