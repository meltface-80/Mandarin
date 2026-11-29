"use strict";
/*
 * A stand-in Mandarin OS box for the system page's tests (os/…/system-page/server.py, item 389): the real server, its
 * commands (systemctl, Samba's pdbedit, nmcli, ip, lsblk, resolvectl…) stood in for on PATH and each call written to a
 * log, its paths under a root of its own, and Mandarin a fake answering /api/health.
 *
 *   const box = await standIn({ rooms: 1 });   box.base, box.root, box.calls(), box.stderr(); await box.stop()
 *
 * [linuxDrives]: two ext4 USB drives whose files are another computer's user's (item 399), "Old Drive" and "Broken
 * Drive", whose files can't be changed (its chown fails); chown and chmod stand in, find runs as it is.
 *
 * [internal]: how its second disk, /dev/sdb, takes a format (item 429): "mounts" (its label read by udev, mounted by
 * systemd), "undone" (systemd says it started its mount, and nothing is mounted: as systemd undoes a mount it doesn't
 * know the device of), "unlabelled" (udev never makes its label's link, as the boot test's disk had it), "mkfs-fails".
 * The disk tools stand in always (wipefs, sfdisk, mkfs, udevadm, partx, blkid, mount), and logger:
 * the page's lines for the one log are among the calls ("logger -t mandarin-os -- LEVEL [system page] …").
 *
 * The password is "password": Samba keeps it as its NT hash (MD4 of it in UTF-16LE). Neither OpenSSL 3 nor Node offer
 * MD4, so the well-known hash of "password" stands in, independent of the page's own MD4.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawn, spawnSync } = require("child_process");
const ports = require("./ports");

const SERVER = path.join(__dirname, "..", "os", "mkosi.extra", "usr", "lib", "mandarin-os", "system-page", "server.py");
const PASSWORD = "password", NT = "8846F7EAEE8FB117AD06BDD830B7586C";
const noPython = spawnSync("python3", ["--version"]).status !== 0 && "python3 is not installed";

/** The box started, its page answering; [opts]: Mandarin's albums and rooms. */
async function standIn({ albums = 1234, rooms = 3, linuxDrives = false, internal = "" } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-system-page-"));
  const root = path.join(dir, "root"), bin = path.join(dir, "bin"), log = path.join(dir, "calls.log");
  const mk = (p, text) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), text); };
  mk("/data/MachineSettings/share-user", "music\n");
  mk("/data/MachineSettings/setup.json", JSON.stringify({ share_user: "music", network: { mode: "dhcp" } }));
  mk("/data/Storage/USB/Music SSD/.keep", "");
  mk("/run/mandarin-os/usb/Music SSD", "ro\nit wasn't removed safely, and couldn't be repaired\n");
  if (linuxDrives) for (const d of ["Old Drive", "Broken Drive"]) { mk(`/data/Storage/USB/${d}/Artist/Album/01.flac`, "x"); mk(`/data/Storage/USB/${d}/lost+found/.keep`, ""); mk(`/run/mandarin-os/usb/${d}`, "rw\n"); }
  mk("/usr/lib/mandarin-os/VERSION", "0.1.0\n");
  mk("/etc/hostname", "mandarin\n");
  fs.mkdirSync(bin);
  const shim = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body || ""}\n`, { mode: 0o755 });
  // Mandarin OS's own update (os-update, item 401), as its units leave it: a check finds 0.1.5; Update and restart begins.
  const said = (j) => `mkdir -p "${root}/run/mandarin-os" && echo '${JSON.stringify(j)}' > "${root}/run/mandarin-os/os-update.json"`;
  shim("systemctl", `[ "$1" = is-active ] && { case "$2" in mandarin-bridge.service) echo inactive; exit 3 ;; *) echo active ;; esac; }
case "$*" in
  "start mandarin-os-update@check.service") ${said({ state: "idle", available: "0.1.5", checked: "2026-11-13 09:00 UTC", error: "" })} ;;
  "start --no-block mandarin-os-update@apply.service") ${said({ state: "downloading", progress: 20, said: "Downloading Mandarin OS 0.1.5", available: "0.1.5" })} ;;
  "start data-Storage-Internal.mount") [ "${internal}" = mounts ] && touch "${root}/run/internal-mounted" ;;
esac
exit 0`);
  shim("pdbedit", `echo "music:1001:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:${NT}:[U          ]:LCT-00000000:"`);
  shim("nmcli", `echo "eth0:ethernet:connected"`);
  shim("ip", `case "$*" in *"addr show"*) echo "2: eth0    inet 192.168.0.57/24 brd 192.168.0.255 scope global dynamic eth0" ;; *route*) echo "default via 192.168.0.1 dev eth0" ;; esac`);
  shim("findmnt", `case "$*" in *Internal*) [ -f "${root}/run/internal-mounted" ] && echo /dev/sdb1 || exit 1 ;; *Music*) echo exfat ;; *Drive*) echo ext4 ;; *SOURCE*/) echo /dev/sda2 ;; *) exit 1 ;; esac`);
  // The shared folder's user: not whoever runs the test, so the drives' files are someone else's.
  shim("id", `[ "$1 $2" = "-u music" ] && echo ${(process.getuid ? process.getuid() : 0) + 1} || exit 1`);
  shim("chown", `case "$*" in *Broken*) echo "chown: changing ownership of 'x': Operation not permitted" >&2; exit 1 ;; esac`);
  shim("chmod");
  shim("lsblk", `case "$*" in *-J*) echo '{"blockdevices":[{"name":"sda","size":256000000000,"model":"SSD","tran":"sata","rm":false,"type":"disk"},{"name":"sdb","size":4000000000000,"model":"WDC WDS400T2B0A","tran":"sata","rm":false,"type":"disk"}]}' ;; *-lnpo*) echo "/dev/sdb1 part" ;; *) echo sda ;; esac`);
  // The disk tools (a format of the second disk, item 429), and the one log's lines.
  for (const t of ["wipefs", "sfdisk", "partx", "mount", "umount", "logger"]) shim(t);
  shim("mkfs.ext4", internal === "mkfs-fails" ? `echo "/dev/sdb1 is apparently in use by the system; will not make a filesystem here!" >&2; exit 1` : "");
  shim("udevadm", `case "$1" in
  trigger) [ "${internal}" = unlabelled ] || { mkdir -p "${root}/dev/disk/by-label" && touch "${root}/dev/disk/by-label/mandarin-store"; } ;;
  info) printf 'DEVNAME=/dev/sdb1\nDEVTYPE=partition\nID_PART_ENTRY_TYPE=0fc63daf-8483-4772-8e79-3d69d8477de4\n' ;;
esac
exit 0`);
  shim("blkid", `printf 'DEVNAME=/dev/sdb1\nLABEL=mandarin-store\nUUID=0b5e\nTYPE=ext4\n'`);
  // As an OptiPlex answered it: the link's name beside its server.
  shim("resolvectl", `printf 'Global:\\nLink 2 (enp0s31f6): 8.8.8.8\\n'`);
  const mandarin = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, version: "1.3.1-t1", albums, rooms, busy: { any: false } }));
  });
  await new Promise(r => mandarin.listen(0, "127.0.0.1", r));
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  const page = spawn("python3", [SERVER], { env: Object.assign({}, process.env, { PATH: bin + ":" + process.env.PATH, MANDARIN_OS_ROOT: root,
    MANDARIN_OS_PORT: String(port), MANDARIN_OS_WAIT: "2", MANDARIN_URL: "http://127.0.0.1:" + mandarin.address().port }), stdio: ["ignore", "ignore", "pipe"],
    detached: true });   // a group of its own: what it starts (a reinstall's script) is stopped with it
  let stderr = "";
  page.stderr.on("data", d => { stderr += d; });
  for (let i = 0; i < 100; i++) {
    try { await fetch(base + "/api/state"); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); }
  }
  return {
    base, port, root, password: PASSWORD,
    calls: () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8") : ""),
    stderr: () => stderr,
    async stop() {
      // Gone before its folder is, with what it started: a reinstall's script (reinstall-mandarin, from a thread of the
      // page's) outlived the page and still wrote in it — fetching what it would put back — so the folder was found not
      // empty as it was taken away (ENOTEMPTY, item 563).
      const gone = page.exitCode !== null || page.signalCode !== null ? Promise.resolve() : new Promise(r => page.once("exit", r));
      try { process.kill(-page.pid, "SIGKILL"); } catch (e) { page.kill("SIGKILL"); }
      await Promise.race([gone, new Promise(r => setTimeout(r, 5000))]);
      mandarin.close();
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
  };
}

module.exports = { standIn, noPython, PASSWORD };
