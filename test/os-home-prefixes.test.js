"use strict";
/*
 * Mandarin OS's firewall lets Mandarin's ports be reached from the home network only (item 630): IPv4's private
 * ranges and IPv6's link-local and ULA are in etc/nftables.conf, and the prefix the router hands this network
 * (2a02:…/64, the provider's, which changes) is put in its set own6 by os/…/home-prefixes, from the box's own routes.
 * Only a route straight onto the box's own network is the home network's: one through a gateway (the default route,
 * or a network behind the router) is the internet, and link-local, ULA, multicast and loopback are left to the
 * firewall's own rules. os/test/firewall-test.sh tries it on a real firewall (CI, as root); here, what it chooses.
 *
 * The script runs as it is, with ip, nft and logger stood in for on PATH: ip answers with the routes given, as
 * `ip -6 -j route show` does; nft writes down what it was given.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "os", "mkosi.extra", "usr", "lib", "mandarin-os", "home-prefixes");
const PY = ["python3", "python"].find((p) => spawnSync(p, ["--version"]).status === 0);

/** home-prefixes run once, with `ip -6 -j route show` answering [routes]; what nft was given, and the log. */
function run(routes, nftFails = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-home-prefixes-"));
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(dir, "routes.json"), JSON.stringify(routes));
  const shim = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  shim("ip", `cat "${path.join(dir, "routes.json")}"`);
  shim("nft", `cat > "${path.join(dir, "nft.txt")}"${nftFails ? "; echo 'no such set' >&2; exit 1" : ""}`);
  shim("logger", `echo "$*" >> "${path.join(dir, "log.txt")}"`);
  const r = spawnSync(PY, [SCRIPT], { encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), "utf8") : "");
  const out = { status: r.status, stderr: r.stderr, nft: read("nft.txt"), log: read("log.txt") };
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
}

const ROUTES = [
  { dst: "2a02:c7c:1234:5600::/64", dev: "enp1s0", protocol: "ra", metric: 100, flags: [] },
  { dst: "2a02:c7c:1234:5600::5", dev: "enp1s0", protocol: "kernel", metric: 100, flags: [] }, // DHCPv6's own /128
  { dst: "2001:db8:99::/64", gateway: "fe80::1", dev: "enp1s0", protocol: "ra", flags: [] }, // behind the router
  { dst: "default", gateway: "fe80::1", dev: "enp1s0", protocol: "ra", flags: [] },
  { dst: "fe80::/64", dev: "enp1s0", protocol: "kernel", flags: [] },
  { dst: "fd12:3456::/64", dev: "enp1s0", protocol: "ra", flags: [] }, // ULA: the firewall lets it in already
  { dst: "ff00::/8", dev: "enp1s0", table: "local", flags: [] },
  { type: "unreachable", dst: "2a02:c7c:1234:5600::/56", dev: "lo", flags: [] },
];

test("the home network's own IPv6 prefix, and nothing behind the router, goes in the firewall (item 630)", { skip: !PY && "python3 is not installed" }, () => {
  const r = run(ROUTES);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.nft, "flush set inet mandarin own6\nadd element inet mandarin own6 { 2a02:c7c:1234:5600::/64 }\n");
  assert.match(r.log, /INFO \[firewall\] home network's IPv6 prefixes: 2a02:c7c:1234:5600::\/64/);
});

test("with no IPv6 from the router, the set is emptied: the home network's old prefix no longer let in", { skip: !PY && "python3 is not installed" }, () => {
  const r = run(ROUTES.filter((x) => !x.dst.startsWith("2a02")));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.nft, "flush set inet mandarin own6\n");
  assert.match(r.log, /home network's IPv6 prefixes: none/);
});

test("a firewall that won't take it is said in the log, and the run fails", { skip: !PY && "python3 is not installed" }, () => {
  const r = run(ROUTES, true);
  assert.equal(r.status, 1);
  assert.match(r.log, /WARN \[firewall\] the home network's IPv6 prefixes couldn't be set: no such set/);
});
