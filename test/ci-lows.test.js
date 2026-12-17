"use strict";
/*
 * CI, the rest of the audit's (item 650), read from the workflows as written and run where it is a script:
 *   - a numbered release, Mandarin's (release.yml), Mandarin Bridge's (bridge-release.yml) or Mandarin OS's (os-image.yml,
 *     its numbered release only), is made from main only:
 *     .github/from-main.sh, run here against a stand-in `gh` that answers GitHub's compare of main with the commit;
 *   - a version asked for by hand reaches a script as a variable (env:), never written into the script's text;
 *   - ci.yml asks for no more than to read the repository;
 *   - Mandarin OS's ffmpeg is built in Debian's image by its digest, not a tag that can be moved, refreshed by hand;
 *   - the development tools' npm advisories (fast-xml-parser, semver, eslint's minimatch, cross-spawn) are out of the
 *     lockfiles.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const WF = path.join(ROOT, ".github", "workflows");
const read = (name) => fs.readFileSync(path.join(WF, name), "utf8");
const SCRIPT = path.join(ROOT, ".github", "from-main.sh");

/** .github/from-main.sh for a run on [ref] at [sha], GitHub's compare answering [status] (or failing, for null). */
function fromMain(ref, sha, status) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-from-main-"));
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, "gh"), `#!/usr/bin/env bash
echo "$*" >> ${JSON.stringify(path.join(dir, "asked"))}
[ "$1 $2" = "api repos/owner/repo/compare/main...${sha}" ] && [ "$3 $4" = "--jq .status" ] || exit 1
${status == null ? "exit 1" : `echo ${status}`}
`, { mode: 0o755 });
  const r = spawnSync("bash", [SCRIPT], { encoding: "utf8", timeout: 30000,
    env: Object.assign({}, process.env, { PATH: bin + path.delimiter + process.env.PATH, GITHUB_REF: ref, GITHUB_SHA: sha, GH_REPO: "owner/repo" }) });
  const asked = fs.existsSync(path.join(dir, "asked")) ? fs.readFileSync(path.join(dir, "asked"), "utf8") : "";
  fs.rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: (r.stdout || "") + (r.stderr || ""), asked };
}

test("from-main.sh: a run by hand releases from main only", () => {
  const main = fromMain("refs/heads/main", "abc123", "identical");
  assert.equal(main.code, 0, main.out);
  assert.equal(main.asked, "", "main itself needs no compare");
  for (const branch of ["dev", "647-android-os-ci-lows", "mainly"]) {
    const r = fromMain("refs/heads/" + branch, "abc123", "identical");
    assert.equal(r.code, 1, branch + ": " + r.out);
    assert.match(r.out, /::error::run on .*: a numbered release is made from main only/);
  }
});

test("from-main.sh: a tag releases only a commit main has", () => {
  for (const status of ["identical", "behind"]) {
    const r = fromMain("refs/tags/v1.3.17", "c0ffee", status);
    assert.equal(r.code, 0, status + ": " + r.out);
    assert.match(r.out, /v1\.3\.17 is on main \(c0ffee\)/);
  }
  for (const status of ["ahead", "diverged", null]) {
    const r = fromMain("refs/tags/v1.3.17", "c0ffee", status);
    assert.equal(r.code, 1, String(status) + ": " + r.out);
    assert.match(r.out, /::error::v1\.3\.17 names c0ffee, which isn't on main/);
  }
});

/** Job [job] of workflow [text], as written. */
function job(text, name) {
  const at = text.indexOf(`\n  ${name}:\n`);
  assert.ok(at >= 0, "a job " + name);
  const rest = text.slice(at + 1).split("\n").slice(1);
  const end = rest.findIndex((l) => /^ {2}\S/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n");
}

test("the releases check they are on main before anything is published", () => {
  const ci = job(read("release.yml"), "ci");
  assert.ok(ci.indexOf("run: .github/from-main.sh") > 0, "release.yml checks first");
  assert.ok(ci.indexOf("run: .github/from-main.sh") < ci.indexOf(".github/wait-for-ci.sh"), "before waiting for CI");
  const bridge = job(read("bridge-release.yml"), "release");
  assert.ok(bridge.indexOf("run: .github/from-main.sh") > 0, "bridge-release.yml checks");
  assert.ok(bridge.indexOf("run: .github/from-main.sh") < bridge.indexOf("gh release create"), "before the release is made");
  // Mandarin OS's numbered release only: a run with no version, and dev's test-os on a push, aren't checked.
  const image = job(read("os-image.yml"), "image");
  const guard = image.indexOf("run: .github/from-main.sh");
  assert.ok(guard > 0, "os-image.yml checks a numbered release");
  assert.ok(guard < image.indexOf("- name: Build\n"), "before the build");
  assert.ok(guard < image.indexOf("gh release create \"mandarin-os-v"), "before the release is made");
  assert.equal(image.split("run: .github/from-main.sh").length, 2, "checked once");
  const step = image.slice(image.lastIndexOf("- name:", guard), guard);
  assert.match(step, /^- name: From main\n {8}if: github\.event_name == 'workflow_dispatch' && inputs\.version != ''\n/, "only for a version asked for");
  assert.match(image, /- name: Publish to the "test-os" pre-release\n.*\n {8}if: github\.ref == 'refs\/heads\/dev' && \(github\.event_name == 'push' \|\| \(github\.event_name == 'workflow_dispatch' && inputs\.version == ''\)\)\n/,
    "dev's test-os as it was");
  for (const block of [ci, bridge, image]) {
    const step = block.slice(block.lastIndexOf("- name:", block.indexOf("run: .github/from-main.sh")));
    assert.match(step, /GH_TOKEN: \$\{\{ github\.token \}\}/);
    assert.match(step, /GH_REPO: \$\{\{ github\.repository \}\}/);
  }
});

/** Every script line of workflow [text]: a `run: |` block's lines and a one-line `run:`. */
function scriptLines(text) {
  const out = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*)(?:- )?run: ?(.*)$/.exec(lines[i]);
    if (!m) continue;
    if (m[2] !== "|") { out.push(m[2]); continue; }
    const indent = m[1].length;
    for (let j = i + 1; j < lines.length && (!lines[j].trim() || lines[j].search(/\S/) > indent); j++) out.push(lines[j]);
  }
  return out;
}

test("no workflow writes a version asked for into a script", () => {
  let scripts = 0;
  for (const name of fs.readdirSync(WF).filter((n) => n.endsWith(".yml"))) {
    for (const line of scriptLines(read(name))) {
      scripts++;
      assert.doesNotMatch(line, /\$\{\{[^}]*\binputs\./, `${name}: an input given through env:, not in the script: ${line.trim()}`);
    }
  }
  assert.ok(scripts > 300, "the workflows' scripts, all read: " + scripts);
  assert.match(job(read("os-image.yml"), "image"), /ASKED_VERSION: \$\{\{ inputs\.version \}\}/);
  assert.match(job(read("bridge-release.yml"), "release"), /VERSION: \$\{\{ github\.event\.inputs\.version \}\}\n {8}run: \|\n.*\[ "\$v" = "\$VERSION" \]/s);
});

test("ci.yml reads the repository and no more", () => {
  const text = read("ci.yml");
  const top = text.slice(0, text.indexOf("\njobs:\n"));
  assert.match(top, /\npermissions:\n {2}contents: read\n/);
  assert.doesNotMatch(text.slice(text.indexOf("\njobs:\n")), /permissions:/, "no job asks for more");
});

test("Mandarin OS's ffmpeg is built in Debian's image by its digest", () => {
  const line = read("os-ffmpeg.yml").split("\n").find((l) => /docker run .*debian:/.test(l));
  assert.ok(line, "os-ffmpeg.yml builds in Debian's image");
  assert.match(line, / debian:trixie@sha256:[0-9a-f]{64} /);
  assert.match(read("os-ffmpeg.yml"), /# [^\n]*Refreshed by hand: docker pull debian:trixie, its digest here\.\n[^\n]*debian:trixie@sha256:/, "said beside it: it is refreshed by hand");
});

/** Each version of package [name] in the lockfile at [file]. */
function locked(file, name) {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
  return Object.entries(lock.packages).filter(([k]) => k === "node_modules/" + name || k.endsWith("/node_modules/" + name)).map(([, v]) => v.version);
}
const atLeast = (v, min) => {
  const a = v.split(".").map(Number), b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return true;
};

test("the development tools' npm advisories are out of the lockfiles", () => {
  for (const [file, name, min] of [["package-lock.json", "fast-xml-parser", "5.12.1"], ["package-lock.json", "semver", "7.8.6"],
    ["tools/lint/package-lock.json", "eslint", "10.17.0"], ["tools/lint/package-lock.json", "minimatch", "11.0.8"],
    ["tools/lint/package-lock.json", "cross-spawn", "7.1.2"]]) {
    const versions = locked(file, name);
    assert.ok(versions.length, `${file} has ${name}`);
    for (const v of versions) assert.ok(atLeast(v, min), `${file}: ${name} ${v}, not yet ${min}`);
  }
});
