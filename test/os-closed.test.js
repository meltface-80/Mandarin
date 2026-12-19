"use strict";
/*
 * Mandarin OS stays closed and looks after itself (item 389; os/), read from what the image is built from (the image
 * itself is built and tested in a virtual machine by .github/workflows/os-image.yml):
 *   - never SSH, sudo or a desktop among its packages; the root account locked; no login on any screen or serial port;
 *   - the firewall refuses everything in by default, and opens only what Mandarin and the system answer, to the home
 *     network alone (item 630);
 *   - apt's own timers off: Debian's security updates alone, applied weekly by the upkeep, which waits for nothing
 *     playing, removes what nothing needs, restarts only when an update needs it, and checks everything after;
 *   - the share: no guest, SMB2 or newer.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const OS = path.join(__dirname, "..", "os");
const read = f => fs.readFileSync(path.join(OS, f), "utf8");

test("Mandarin OS has no way in but its own, and looks after itself", () => {
  const conf = read("mkosi.conf");
  const packages = conf.slice(conf.indexOf("Packages=")).split("\n").slice(1).map(l => l.trim()).filter(Boolean);
  for (const never of ["openssh-server", "ssh", "dropbear", "sudo", "telnetd", "xserver-xorg"]) assert.ok(!packages.includes(never), never);
  for (const need of ["nftables", "samba", "avahi-daemon", "wsdd2", "unattended-upgrades", "network-manager", "libsoxr0", "libopus0"]) assert.ok(packages.includes(need), need);
  // ffmpeg built from Debian's source without the 300 MB of video, GPU and speech libraries Debian's links; never theirs.
  assert.ok(!packages.includes("ffmpeg"), "not Debian's ffmpeg");
  assert.match(read("mkosi.build.chroot"), /\/work\/src\/ffmpeg\/build\.sh \/usr\/local "\$DESTDIR"/);
  const flags = read("ffmpeg/configure.flags");
  for (const f of ["--disable-autodetect", "--enable-libsoxr", "--enable-libopus", "--enable-gnutls"]) assert.match(flags, new RegExp("^" + f + "$", "m"), f);

  const post = read("mkosi.postinst.chroot");
  assert.match(post, /^passwd -l root$/m, "root locked");
  assert.match(post, /systemctl mask getty@\.service serial-getty@\.service autovt@\.service console-getty\.service debug-shell\.service/);
  assert.match(post, /systemctl mask .*apt-daily\.timer apt-daily-upgrade\.timer/, "apt's own timers off");
  assert.match(post, /systemctl enable [^\n]*\\\n[^\n]*nftables\.service/, "the firewall on");

  const fw = read("mkosi.extra/etc/nftables.conf");
  assert.match(fw, /type filter hook input priority filter; policy drop;/);
  // Mandarin's ports from the home network only (item 630): its ranges, and the router's prefix home-prefixes keeps.
  assert.match(fw, /set home4 \{ type ipv4_addr; flags interval; elements = \{ 10\.0\.0\.0\/8, 172\.16\.0\.0\/12, 192\.168\.0\.0\/16, 169\.254\.0\.0\/16 \} \}/);
  assert.match(fw, /set home6 \{ type ipv6_addr; flags interval; elements = \{ fe80::\/10, fc00::\/7 \} \}/);
  assert.match(fw, /set own6 \{ type ipv6_addr; flags interval; auto-merge; \}/);
  const ports = fw.split("\n").filter(l => /tcp dport \{ 80, 445, 3483, 3500, 5357 \} accept/.test(l)).map(l => l.trim());
  assert.deepEqual(ports, ["ip saddr @home4", "ip6 saddr @home6", "ip6 saddr @own6"].map(f => f + " tcp dport { 80, 445, 3483, 3500, 5357 } accept"), "Mandarin's ports from home alone");
  assert.doesNotMatch(fw, /^\s*tcp dport/m, "no TCP port open to every address");
  assert.match(post, /systemctl enable [^\n]*\\\n[^\n]*nftables\.service mandarin-os-home6\.service/, "the home network's IPv6 prefix kept in it");
  assert.match(read("mkosi.extra/etc/systemd/system/mandarin-os-home6.service"), /PartOf=nftables\.service[\s\S]*ExecStart=\/usr\/bin\/python3 \/usr\/lib\/mandarin-os\/home-prefixes watch/);
  assert.doesNotMatch(fw, /\b22\b/, "nothing for SSH");
  // Speakers' answers to Mandarin's search come from any port (Sonos's did, and were dropped): UDP from home, and IGMP.
  assert.match(fw, /ip saddr @home4 meta l4proto udp accept/);
  assert.match(fw, /meta l4proto igmp accept/);
  assert.doesNotMatch(fw, /ip saddr 0\.0\.0\.0\/0|meta l4proto tcp accept/, "never all TCP, never everyone");

  const apt = read("mkosi.extra/etc/apt/apt.conf.d/52mandarin-os");
  assert.match(apt, /Origins-Pattern \{\s*"origin=Debian,codename=\$\{distro_codename\}-security,label=Debian-Security";\s*\};/, "security alone");
  assert.match(apt, /Remove-Unused-Dependencies "true"/);
  assert.match(apt, /Automatic-Reboot "false"/);

  const up = read("mkosi.extra/usr/lib/mandarin-os/maintain");
  assert.match(up, /\.busy\.any/, "waits for nothing under way");
  assert.match(up, /apt-mark manual \$NEEDED/, "never removes what it needs");
  assert.match(up, /autoremove --purge/);
  assert.match(up, /if \[ -f \/run\/reboot-required \]; then\s+wait_idle/, "restarts only when needed, nothing playing");
  assert.match(up, /reinstall-mandarin/, "repairs Mandarin");
  assert.match(up, /\/usr\/lib\/mandarin-os\/update-ffmpeg/, "ffmpeg's security fixes too");
  const ff = read("mkosi.extra/usr/lib/mandarin-os/update-ffmpeg");
  assert.match(ff, /openssl dgst -sha256 -verify [^\n]*\\\n\s*\|\| \{ oslog ERROR "\[ffmpeg\] \$want isn't signed/, "only signed");
  assert.match(read("mkosi.extra/etc/systemd/system/mandarin-os-maintain.timer"), /OnCalendar=Sun 03:00[\s\S]*Persistent=true/);

  const smb = read("mkosi.extra/etc/samba/smb.conf");
  assert.match(smb, /map to guest = never/);
  assert.match(smb, /server min protocol = SMB2_10/);
  assert.match(smb, /valid users = @mandarin-share/);
});
