"use strict";
/*
 * What signs a release never shares a runner with what npm installs (item 634), and no job keeps the repository's
 * token on disk after its checkout but the one that pushes. Read from the workflows as written:
 *   - release.yml's tests (npm ci, which runs the install scripts of every package they use) are a job of their own,
 *     with none of the release's secrets and read-only; the release, built, signed and published from a fresh checkout
 *     after them, installs nothing from npm;
 *   - every checkout sets persist-credentials: false, but the Android app's job that pushes the APK's branch to main
 *     (.github/publish-apk.sh);
 *   - mkosi, which builds Mandarin OS as root, is installed from a commit, not a tag that can be moved.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const WF = path.join(__dirname, "..", ".github", "workflows");
const read = (name) => fs.readFileSync(path.join(WF, name), "utf8");

/** Each job of workflow [text]: its name and its block, as written. */
function jobs(text) {
  const body = text.slice(text.indexOf("\njobs:\n") + 7);
  const out = [];
  for (const line of body.split("\n")) {
    const m = /^ {2}([A-Za-z0-9_-]+):$/.exec(line);
    if (m) out.push({ name: m[1], text: "" });
    else if (out.length) out[out.length - 1].text += line + "\n";
  }
  return out;
}
const secretsOf = (block) => [...block.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((m) => m[1]).filter((s) => s !== "GITHUB_TOKEN");

test("release.yml: the tests and their npm install apart from the signing key", () => {
  const all = jobs(read("release.yml"));
  const by = Object.fromEntries(all.map((j) => [j.name, j.text]));
  assert.deepEqual(all.map((j) => j.name), ["ci", "test", "release"]);
  assert.match(by.test, /^ {4}needs: ci$/m);
  assert.match(by.test, /^ {4}permissions:\n {6}contents: read$/m, "the tests can't write to the repository");
  assert.match(by.test, /npm ci --no-audit --no-fund/);
  assert.deepEqual(secretsOf(by.test), [], "no secret where npm installs");
  assert.match(by.release, /^ {4}needs: test$/m, "released only after the tests");
  assert.deepEqual([...new Set(secretsOf(by.release))].sort(), ["MANDARIN_ACOUSTID_KEY", "MANDARIN_FANART_KEY", "RELEASE_SIGNING_KEY"]);
  assert.doesNotMatch(by.release, /npm (ci|install|i\b|test)|npx /, "nothing from npm where the release is signed");
  for (const j of all) if (secretsOf(j.text).length) assert.doesNotMatch(j.text, /npm (ci|install)/, `${j.name}: a job with secrets installs nothing from npm`);
});

test("every workflow's checkout leaves no token on disk, but the job that pushes the APK's branch", () => {
  let checked = 0;
  for (const name of fs.readdirSync(WF).filter((n) => n.endsWith(".yml"))) {
    for (const j of jobs(read(name))) {
      const parts = j.text.split(/\n(?= {6}- )/).filter((s) => /- uses: actions\/checkout@/.test(s));
      for (const step of parts) {
        checked++;
        const pushes = /\.github\/publish-apk\.sh/.test(j.text);
        if (pushes) assert.doesNotMatch(step, /persist-credentials: false/, `${name} ${j.name}: pushes the APK's branch with it`);
        else assert.match(step, /\n {10}persist-credentials: false(\n|$)/, `${name} ${j.name}: its checkout keeps no token`);
      }
    }
  }
  assert.ok(checked >= 20, "the workflows' checkouts, all read: " + checked);
});

test("mkosi is installed from a commit, not a tag", () => {
  const line = read("os-image.yml").split("\n").find((l) => /pip install .*mkosi/.test(l));
  assert.ok(line, "os-image.yml installs mkosi");
  assert.match(line, /"git\+https:\/\/github\.com\/systemd\/mkosi@[0-9a-f]{40}"/);
});
