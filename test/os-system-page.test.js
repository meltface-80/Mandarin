"use strict";
/*
 * Mandarin OS's system page (os/…/system-page/server.py, item 389), run against a stand-in box: its commands (systemctl,
 * Samba's pdbedit, nmcli, lsblk…) stood in for on PATH, its paths under a root of their own, Mandarin a fake answering
 * /api/health:
 *   - the page, and its state: Mandarin running, the services, a USB drive read-only and why, the network;
 *   - only under a home name (an address, mandarin, .local), and a change only from its own page (Origin);
 *   - every change asks for the shared folder's password, checked as Samba keeps it (its NT hash), and five wrong in five
 *     minutes from one address stop it trying more from there (item 649), a length below nothing refused;
 *   - the share's user named in the state only to an address that has given the password (item 649);
 *   - an action done (Restart Mandarin: systemctl restart), a static address with a gateway outside it refused;
 *   - no log read through it (item 425): Support says where the one log is, the shared folder's Logs.
 */
const test = require("node:test");
const assert = require("node:assert");
const http = require("http");
const net = require("net");
const { standIn, noPython, PASSWORD } = require("./os-standin");

/** A POST to the page on [port] saying Content-Length: -1, its connection kept open: the answer's status, or 0 if none
 * came in three seconds (the request being read until the connection closes). */
function negative(port) {
  return new Promise((resolve) => {
    const sock = net.connect(port, "127.0.0.1", () => sock.write(`POST /api/check HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nContent-Type: application/json\r\nContent-Length: -1\r\n\r\n{"password":"x"}`));
    let got = "";
    const done = (code) => { clearTimeout(timer); sock.destroy(); resolve(code); };
    const timer = setTimeout(() => done(0), 3000);
    sock.on("data", (d) => { got += d; const m = /^HTTP\/1\.[01] (\d+)/.exec(got); if (m) done(Number(m[1])); });
    sock.on("error", () => done(0));
  });
}

test("Mandarin OS's system page: its state, its guards, its password, its actions", { skip: noPython, timeout: 60000 }, async () => {
  const box = await standIn();
  const B = box.base, PORT = box.port;
  try {
    const post = (p, body, headers) => fetch(B + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers), body: JSON.stringify(body) });

    assert.match(await (await fetch(B + "/")).text(), /<title>Mandarin OS<\/title>/);
    const st = await (await fetch(B + "/api/state")).json();
    assert.equal(st.os.version, "0.1.0", box.stderr());
    assert.deepEqual([st.mandarin.answering, st.mandarin.version, st.mandarin.albums], [true, "1.3.1-t1", 1234]);
    assert.equal(st.services.find(s => s.unit === "mandarin.service").state, "active");
    assert.equal(st.services.find(s => s.unit === "mandarin-bridge.service").state, "not installed");
    assert.deepEqual(st.usb.map(u => [u.name, u.read_only, u.why]), [["Music SSD", true, "it wasn't removed safely, and couldn't be repaired"]]);
    assert.deepEqual(st.internal.disks.map(d => d.disk), ["/dev/sdb"], "only the disk that isn't the system's");
    assert.equal(st.network.address, "192.168.0.57/24");
    assert.equal(st.network.dns, "8.8.8.8", "the server's address alone, not resolvectl's link name beside it");
    // The share's user named only once the password has been given here (item 649): half of its sign-in otherwise.
    assert.equal(st.share.user, undefined, "no user named before the password");
    assert.match(st.share.uid, /^\d+$/, "its number still given");
    assert.equal(st.share.path, "smb://mandarin/data");

    // A home name only; a change only from its own page.
    // (fetch won't send a Host of its own choosing: http.get does.)
    const under = host => new Promise((res, rej) => http.get({ host: "127.0.0.1", port: PORT, path: "/api/state", headers: { Host: host } }, r => { r.resume(); res(r.statusCode); }).on("error", rej));
    assert.equal(await under("evil.example.com"), 421);
    assert.equal(await under("mandarin.local"), 200);
    assert.equal((await post("/api/check", { password: PASSWORD }, { Origin: "http://evil.example.com" })).status, 403);
    // The password, as Samba keeps it.
    assert.equal((await post("/api/check", { password: PASSWORD })).status, 200);
    assert.equal((await (await fetch(B + "/api/state")).json()).share.user, "music", "named once the password is given");
    // An action: Mandarin started again.
    assert.equal((await post("/api/power", { password: PASSWORD, action: "restart-mandarin" })).status, 200);
    assert.match(box.calls(), /^systemctl restart mandarin\.service$/m);
    // A static address whose gateway isn't in its network: refused, nothing changed.
    const bad = await post("/api/network", { password: PASSWORD, mode: "static", address: "192.168.0.80/24", gateway: "10.0.0.1", dns: "1.1.1.1" });
    assert.equal(bad.status, 400);
    assert.doesNotMatch(box.calls(), /network static/);
    // Formatting the system's own disk: refused.
    assert.equal((await post("/api/internal/format", { password: PASSWORD, disk: "/dev/sda", erase: "erase" })).status, 400);
    // No log read here any more (item 425): the one log is in the shared folder's Logs, and Support says so.
    for (const p of ["/api/logs/os", "/api/logs/mandarin", "/api/logs/journal", "/api/logs.txt"]) assert.equal((await fetch(B + p)).status, 404, p);
    const page = await (await fetch(B + "/")).text();
    assert.match(page, /In the shared folder's Logs \(smb:\/\/mandarin\/data\/Logs\), Mandarin_log\.txt the newest/);
    assert.doesNotMatch(page, /Download all logs|id="log-lines"/);
    // A length below nothing (item 649): refused at once, not the request read to its end before the password.
    assert.equal(await negative(PORT), 400, "a negative Content-Length");
    // Five wrong passwords, and no more are tried from that address, the right one included.
    for (let i = 0; i < 5; i++) assert.equal((await post("/api/check", { password: "guess" + i })).status, 401);
    assert.equal((await post("/api/check", { password: PASSWORD })).status, 429);
    // Counted for each address (item 649): another device at home isn't kept out by them.
    // (From 127.0.0.2: http.request can choose the address it sends from.)
    const from2 = (method, path, body) => new Promise((res, rej) => http.request({ host: "127.0.0.1", port: PORT, path, method, localAddress: "127.0.0.2",
      headers: { "Content-Type": "application/json" } }, r => { let t = ""; r.on("data", d => { t += d; }); r.on("end", () => res({ status: r.statusCode, text: t })); }).on("error", rej).end(body ? JSON.stringify(body) : undefined));
    const user2 = async () => JSON.parse((await from2("GET", "/api/state")).text).share.user;
    assert.equal(await user2(), undefined, "another device isn't told it by the first's password");
    assert.equal((await from2("POST", "/api/check", { password: "wrong" })).status, 401);
    assert.equal(await user2(), undefined, "nor by a wrong one");
    assert.equal((await from2("POST", "/api/check", { password: PASSWORD })).status, 200, "another address signs in");
    assert.equal(await user2(), "music", "and is told it then");
    assert.equal((await post("/api/check", { password: PASSWORD })).status, 429, "the first still waits");
  } finally {
    await box.stop();
  }
});
