"use strict";
/*
 * os-image.yml's version job (CLAUDE.md, rule 7; item 625): a pull request that changes Mandarin OS (anything under
 * os/) without raising os/VERSION, and a heading for it in os/CHANGELOG.md, is refused; one that changes only the
 * workflow (an action's version raised by Dependabot, say) isn't a change to Mandarin OS and passes. The job's own
 * step is taken from the workflow and run here, in a repository made for it, against a base branch as GitHub has it.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const WF = path.join(__dirname, "..", ".github", "workflows", "os-image.yml");

/** The version job's run: block, as the runner gets it. */
function step() {
  const wf = fs.readFileSync(WF, "utf8");
  const job = wf.slice(wf.indexOf("\n  version:\n"), wf.indexOf("\n  image:\n"));
  const m = job.match(/\n {8}run: \|\n((?: {10}.*\n?)+)/);
  assert.ok(m, "the version job's run step");
  return m[1].split("\n").map(l => l.slice(10)).join("\n");
}

const git = (dir, ...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const write = (dir, f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };

/** A repository whose origin/main has Mandarin OS 0.1.21, with [change] made on top as the pull request's HEAD; the step run there. */
function run(change) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "os-version-"));
  try {
    git(dir, "init", "-q", "-b", "main");
    git(dir, "config", "user.email", "t@example.com"); git(dir, "config", "user.name", "t");
    write(dir, "os/VERSION", "0.1.21\n");
    write(dir, "os/CHANGELOG.md", "# Mandarin OS\n\n## v0.1.21\n\n- before\n");
    write(dir, "os/build.sh", "echo build\n");
    write(dir, ".github/workflows/os-image.yml", "uses: actions/setup-node@v7.1.0\n");
    git(dir, "add", "-A"); git(dir, "commit", "-qm", "base");
    git(dir, "update-ref", "refs/remotes/origin/main", "HEAD");
    change(dir);
    git(dir, "add", "-A"); git(dir, "commit", "-qm", "the pull request");
    const r = spawnSync("bash", ["-e", "-c", step()], { cwd: dir, env: { ...process.env, BASE: "main" }, encoding: "utf8" });
    return { code: r.status, out: r.stdout + r.stderr };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("the workflow alone changed (Dependabot's action bump): not a change to Mandarin OS, passed", () => {
  const r = run(d => write(d, ".github/workflows/os-image.yml", "uses: actions/setup-node@v7.2.0\n"));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /no version to raise/);
});

test("Mandarin OS changed without its version raised: refused", () => {
  const r = run(d => write(d, "os/build.sh", "echo build again\n"));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /a change to Mandarin OS raises its version: os\/VERSION is 0\.1\.21, as on main/);
});

test("Mandarin OS changed with the workflow, its version not raised: refused", () => {
  const r = run(d => { write(d, "os/build.sh", "echo build again\n"); write(d, ".github/workflows/os-image.yml", "uses: actions/setup-node@v7.2.0\n"); });
  assert.equal(r.code, 1, r.out);
});

test("Mandarin OS changed, raised without a changelog heading: refused", () => {
  const r = run(d => { write(d, "os/build.sh", "echo build again\n"); write(d, "os/VERSION", "0.1.22\n"); });
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /no '## v0\.1\.22' heading/);
});

test("Mandarin OS changed, raised, with its heading: passed", () => {
  const r = run(d => {
    write(d, "os/build.sh", "echo build again\n"); write(d, "os/VERSION", "0.1.22\n");
    write(d, "os/CHANGELOG.md", "# Mandarin OS\n\n## v0.1.22\n\n- again\n\n## v0.1.21\n\n- before\n");
  });
  assert.equal(r.code, 0, r.out);
});
