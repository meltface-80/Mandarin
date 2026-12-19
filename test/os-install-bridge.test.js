"use strict";
/*
 * Mandarin OS installs Mandarin Bridge from the same as Mandarin (item 389, 0.1.1): a test image (dev's Mandarin, built
 * from source) dev's Bridge, test-bridge's, as os/build.sh writes bridge-from; a released Mandarin OS the newest Bridge
 * release's. Before, a test image installed the released Bridge (0.3.8) beside dev's Mandarin, which offered it dev's
 * (0.3.9) the moment it was installed.
 *
 * What it fetches is checked before anything in it is run (item 631): it piped install.sh from GitHub into sh, as
 * root, unchecked. Now it fetches the package for this computer and its sidecar (bridge/sidecar.sh), checks the
 * package's SHA-256 and its signature by Mandarin's release key, and only then runs the install.sh inside it, with the
 * package. The Bridge's own install.sh checks a package it downloads the same way.
 *
 * Run with curl stood in for (the address it fetches, answered from a folder of real packages signed with a test key)
 * and the key given as MANDARIN_RELEASE_KEY; the package's install.sh writes down what it was given.
 */
const test = require("node:test");
const assert = require("node:assert");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync, execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const LIB = path.join(ROOT, "os", "mkosi.extra", "usr", "lib", "mandarin-os");
const ARCH = { x64: "x64", arm64: "arm64" }[process.arch];
const skip = (process.platform === "win32" || !ARCH) && "bash, tar and openssl on Linux";

/** A test release key: its private half, and its public half as the scripts carry it. */
function key() {
  const k = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  return { priv: k.privateKey, pub: k.publicKey.export({ type: "spki", format: "der" }).toString("base64") };
}

/** A Bridge package in [dir] whose install.sh writes its arguments into [marker], and its sidecar. */
function pack(dir, marker, { signer, sha, sig = true } = {}) {
  fs.mkdirSync(path.join(dir, "src", "mandarin-bridge"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src", "mandarin-bridge", "install.sh"), `echo "installed from $1"\necho "$@" > "${marker}"\n`);
  const tgz = path.join(dir, `mandarin-bridge-linux-${ARCH}.tar.gz`);
  execFileSync("tar", ["-C", path.join(dir, "src"), "-czf", tgz, "mandarin-bridge"]);
  const body = fs.readFileSync(tgz);
  const side = { commit: "abc1234", version: "0.3.27", sha256: sha || crypto.createHash("sha256").update(body).digest("hex") };
  if (sig) side.sig = crypto.sign("sha256", body, signer).toString("base64");
  fs.writeFileSync(tgz + ".json", JSON.stringify(side) + "\n");
}

/** install-bridge run as Mandarin OS runs it, with [from] in bridge-from and packages made by [make]. */
function installBridge(from, make, pub) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-os-bridge-"));
  try {
    const lib = path.join(dir, "lib"), bin = path.join(dir, "bin"), served = path.join(dir, "served"), calls = path.join(dir, "calls");
    const marker = path.join(dir, "ran"), log = path.join(dir, "log");
    for (const d of [lib, bin, served]) fs.mkdirSync(d);
    for (const f of ["install-bridge", "log.sh", "linux-install.sh"]) fs.copyFileSync(path.join(LIB, f), path.join(lib, f));
    if (from != null) fs.writeFileSync(path.join(lib, "bridge-from"), from + "\n");
    make(served, marker);
    // GitHub's list of releases, newest first: a Mandarin release, then Bridge 0.3.8's.
    const releases = JSON.stringify([{ tag_name: "v1.3.0", assets: [] }, { tag_name: "mandarin-bridge-v0.3.8", assets: [] }]);
    fs.writeFileSync(path.join(bin, "curl"), `#!/bin/sh
out=""; for a; do [ "$prev" = -o ] && out="$a"; prev="$a"; last="$a"; done
echo "$last" >> "${calls}"
case "$last" in
  *api.github.com*) echo '${releases}' ;;
  *) f="${served}/$(basename "$last")"; [ -f "$f" ] || exit 22; cp "$f" "$out" ;;
esac
`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, "logger"), `#!/bin/sh\necho "$*" >> "${log}"\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(bin, "systemctl"), "#!/bin/sh\n", { mode: 0o755 });
    const env = Object.assign({}, process.env, { PATH: bin + ":" + process.env.PATH });
    if (pub !== undefined) env.MANDARIN_RELEASE_KEY = pub;
    const r = spawnSync("bash", [path.join(lib, "install-bridge")], { env, encoding: "utf8" });
    const read = f => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
    return { status: r.status, calls: read(calls).trim().split("\n").filter(Boolean), ran: read(marker).trim(), log: read(log), stderr: r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const DL = "https://github.com/meltface-80/Mandarin/releases/download/";

test("a test image installs dev's Bridge, a released one the newest Bridge release: each package checked, then its own install.sh run", { skip }, () => {
  const k = key();
  const good = (dir, marker) => pack(dir, marker, { signer: k.priv });
  const dev = installBridge("test-bridge", good, k.pub);
  assert.equal(dev.status, 0, dev.stderr + dev.log);
  assert.deepEqual(dev.calls, [`${DL}test-bridge/mandarin-bridge-linux-${ARCH}.tar.gz`, `${DL}test-bridge/mandarin-bridge-linux-${ARCH}.tar.gz.json`]);
  assert.match(dev.ran, new RegExp(`/mandarin-bridge-linux-${ARCH}\\.tar\\.gz$`), "install.sh given the package it came in");
  assert.match(dev.log, /INFO \[bridge\] install: installed from /);
  assert.match(dev.log, /INFO \[bridge\] Mandarin Bridge installed/);
  for (const from of ["release", null]) {
    const r = installBridge(from, good, k.pub);
    assert.equal(r.status, 0, String(from) + r.stderr + r.log);
    assert.deepEqual(r.calls, ["https://api.github.com/repos/meltface-80/Mandarin/releases",
      `${DL}mandarin-bridge-v0.3.8/mandarin-bridge-linux-${ARCH}.tar.gz`, `${DL}mandarin-bridge-v0.3.8/mandarin-bridge-linux-${ARCH}.tar.gz.json`], String(from));
    assert.ok(r.ran, String(from) + ": installed");
  }
  const build = fs.readFileSync(path.join(ROOT, "os", "build.sh"), "utf8");
  assert.match(build, /if \[ "\$\{MANDARIN_FROM:-source\}" = source \]; then echo test-bridge; else echo release; fi > mkosi\.extra\/usr\/lib\/mandarin-os\/bridge-from/);
});

test("a package that isn't the one published, or isn't signed with the release key, is never run (item 631)", { skip }, () => {
  const k = key(), other = key();
  const cases = [
    ["its checksum doesn't match", (dir, m) => pack(dir, m, { signer: k.priv, sha: "0".repeat(64) }), /isn't the one published/],
    ["signed with another key", (dir, m) => pack(dir, m, { signer: other.priv }), /isn't signed with Mandarin's release key/],
    ["not signed", (dir, m) => pack(dir, m, { sig: false }), /isn't signed with Mandarin's release key/],
    ["no sidecar", (dir, m) => { pack(dir, m, { signer: k.priv }); fs.rmSync(path.join(dir, `mandarin-bridge-linux-${ARCH}.tar.gz.json`)); }, /couldn't be downloaded/],
  ];
  for (const [what, make, said] of cases) {
    const r = installBridge("test-bridge", make, k.pub);
    assert.equal(r.status, 1, what);
    assert.equal(r.ran, "", what + ": nothing in it run");
    assert.match(r.log, said, what);
    assert.doesNotMatch(r.log, /Mandarin Bridge installed/, what);
  }
});

test("the key it checks with is Mandarin's release key, the one the programs carry", { skip }, () => {
  const builtIn = fs.readFileSync(path.join(ROOT, "server", "Mandarin.Server", "Admin", "ReleaseKey.cs"), "utf8").match(/const string BuiltIn = "([^"]*)"/)[1];
  assert.ok(builtIn, "the programs carry a key");
  // install-bridge's own line, run as it runs it: linux-install.sh's key, beside it.
  const line = fs.readFileSync(path.join(LIB, "install-bridge"), "utf8").split("\n").find(l => l.startsWith("KEY="));
  const env = Object.assign({}, process.env); delete env.MANDARIN_RELEASE_KEY;
  const got = spawnSync("bash", ["-c", `${line}\nprintf %s "$KEY"`, path.join(LIB, "install-bridge")], { env, encoding: "utf8" }).stdout;
  assert.equal(got, builtIn, "install-bridge");
  const bridge = fs.readFileSync(path.join(ROOT, "bridge", "linux", "install.sh"), "utf8").match(/^KEY="\$\{MANDARIN_RELEASE_KEY:-([^}]*)\}"$/m);
  assert.equal(bridge && bridge[1], builtIn, "the Bridge's install.sh");
  // With the real key, a package signed with any other is refused.
  const k = key();
  const r = installBridge("test-bridge", (dir, m) => pack(dir, m, { signer: k.priv }), undefined);
  assert.equal(r.status, 1);
  assert.equal(r.ran, "");
});

/** The Bridge's install.sh, its download and check alone (from KEY= to the end of the download), with curl stood in. */
function bridgeDownload(make, pub) {
  const lines = fs.readFileSync(path.join(ROOT, "bridge", "linux", "install.sh"), "utf8").split("\n");
  const from = lines.findIndex(l => l.startsWith("KEY="));
  const to = lines.findIndex((l, i) => i > from && l === "fi");
  assert.ok(from > 0 && to > from, "install.sh's key, check and download");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-install-check-"));
  try {
    const bin = path.join(dir, "bin"), served = path.join(dir, "served"), tmp = path.join(dir, "tmp");
    for (const d of [bin, served, tmp]) fs.mkdirSync(d);
    make(served, path.join(dir, "ran"));
    fs.writeFileSync(path.join(bin, "curl"), `#!/bin/sh
out=""; for a; do [ "$prev" = -o ] && out="$a"; prev="$a"; done
for a; do case "$a" in http*) f="${served}/$(basename "$a")" ;; esac; done
[ -f "$f" ] || exit 22; cp "$f" "$out"
`, { mode: 0o755 });
    fs.writeFileSync(path.join(dir, "step.sh"), `set -e\nARCH=${ARCH}\nRELEASES=https://example.invalid/test-bridge\nTMP="${tmp}"\n${lines.slice(from, to + 1).join("\n")}\necho "ready to install"\n`);
    const r = spawnSync("sh", ["step.sh"], { cwd: dir, encoding: "utf8", env: Object.assign({}, process.env, { PATH: bin + path.delimiter + process.env.PATH, MANDARIN_RELEASE_KEY: pub }) });
    return { status: r.status, out: r.stdout + r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test("the Bridge's install.sh checks what it downloads before installing it (item 631)", { skip }, () => {
  const k = key(), other = key();
  const ok = bridgeDownload((dir, m) => pack(dir, m, { signer: k.priv }), k.pub);
  assert.equal(ok.status, 0, ok.out);
  assert.match(ok.out, /Checked: the one published, signed with Mandarin's release key\.\nready to install/);
  for (const [what, make, said] of [
    ["its checksum doesn't match", (dir, m) => pack(dir, m, { signer: k.priv, sha: "0".repeat(64) }), /isn't the one published/],
    ["signed with another key", (dir, m) => pack(dir, m, { signer: other.priv }), /isn't signed with Mandarin's release key/],
    ["not signed", (dir, m) => pack(dir, m, { sig: false }), /isn't signed with Mandarin's release key/],
  ]) {
    const r = bridgeDownload(make, k.pub);
    assert.equal(r.status, 1, what + r.out);
    assert.match(r.out, said, what);
    assert.doesNotMatch(r.out, /ready to install/, what);
  }
});
