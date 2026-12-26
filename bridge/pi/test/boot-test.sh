#!/bin/bash
# bridge/pi/test/boot-test.sh IMAGE — Mandarin Bridge OS started in QEMU's Raspberry Pi 3 (item 706), from the image as
# it is flashed: its kernel, device tree and partitions. Once it has started, a command given on the kernel's command
# line (systemd.run, for this test alone; the image's own cmdline.txt has none) says on the serial port what the test
# checks: the system read-only and the data partition the Bridge's, the Bridge running and answering headless (its
# JSON, and only its short page: its volume, nothing on it to set, item 711; no Now Playing), and no login anywhere.
set -euo pipefail
IMG=$(realpath "${1:?the image}")
WORK=$(mktemp -d)
QEMU=""
trap '[ -n "$QEMU" ] && kill "$QEMU" 2>/dev/null; rm -rf "$WORK"' EXIT

# Its kernel and device tree, from its boot partition; the disk id from its cmdline.txt. QEMU's raspi3b is a Pi 3 B, its
# serial port (the PL011) given to Bluetooth in the Pi's own tree unless disable-bt is laid on it, as the Pi's firmware
# would from config.txt; the kernel unpacked where it is gzipped (the Pi's firmware takes either).
mcopy -n -i "$IMG@@1M" ::kernel8.img ::overlays/disable-bt.dtbo ::cmdline.txt "$WORK/"
# The card is a Pi 4's or a Pi 5's, and QEMU has neither: a Pi 3 B starts the same kernel (kernel8.img, rpi-v8) and the
# same system, its tree (not on the card's boot partition) from the kernel's own, in the system's partition.
read -r start sectors < <(partx -g -o START,SECTORS -n 2 "$IMG")
dd if="$IMG" of="$WORK/root.img" bs=512 skip="$start" count="$sectors" conv=sparse status=none
v=$(debugfs -R "ls -p /usr/lib" "$WORK/root.img" 2>/dev/null | tr '/' '\n' | grep -m1 -- '^linux-image-.*-rpi-v8$')
debugfs -R "dump /usr/lib/$v/broadcom/bcm2710-rpi-3-b.dtb $WORK/bcm2710-rpi-3-b.dtb" "$WORK/root.img" 2>/dev/null
rm -f "$WORK/root.img"
[ -s "$WORK/bcm2710-rpi-3-b.dtb" ] || { echo "::error::no Pi 3 B tree in the system's $v"; exit 1; }
fdtoverlay -i "$WORK/bcm2710-rpi-3-b.dtb" -o "$WORK/pi3.dtb" "$WORK/disable-bt.dtbo"
if [ "$(head -c2 "$WORK/kernel8.img" | od -An -tx1 | tr -d ' ')" = 1f8b ]; then gunzip -c "$WORK/kernel8.img" > "$WORK/Image"; else cp "$WORK/kernel8.img" "$WORK/Image"; fi
echo "Its kernel: $(file -b "$WORK/Image" | cut -c1-80)"
DISK=$(sed -n 's/.*root=PARTUUID=\([0-9a-f]*\)-02.*/\1/p' "$WORK/cmdline.txt")
[ -n "$DISK" ] || { echo "::error::cmdline.txt names no root: $(cat "$WORK/cmdline.txt")"; exit 1; }
# QEMU's Pi takes a card of a power of two in size.
cp --sparse=always "$IMG" "$WORK/card.img"
size=$(stat -c %s "$WORK/card.img"); card=1; while [ "$card" -lt "$size" ]; do card=$((card * 2)); done
truncate -s "$card" "$WORK/card.img"

# What it says, given gzipped in base64: no quotes to survive the kernel's command line, within its 2048 characters.
# systemd.run boots into the check's own unit, not multi-user.target: so the check starts that first, as a card's start
# does by itself; the Bridge's journal said where it isn't running.
cat > "$WORK/check.sh" <<'CHECK'
systemctl start --no-block multi-user.target
for i in $(seq 1 90); do curl -fs -o /dev/null http://127.0.0.1:49494/dac.json && break; sleep 2; done
b=$(systemctl show -p MainPID --value mandarin-bridge)
u=http://127.0.0.1:49494
echo "CHECK root=$(findmnt -no OPTIONS / | cut -d, -f1)"
echo "CHECK data=$(findmnt -no FSTYPE,OPTIONS /var/lib/mandarin-bridge | cut -d, -f1) owner=$(stat -c %U /var/lib/mandarin-bridge)"
echo "CHECK bridge=$(systemctl is-active mandarin-bridge) user=$(stat -c %U /proc/$b)"
echo "CHECK dac=$(curl -s -o /dev/null -w %{http_code} $u/dac.json) page=$(curl -s -o /dev/null -w %{http_code} $u/) now=$(curl -s -o /dev/null -w %{http_code} $u/now)"
echo "CHECK short=$(curl -s $u/ | grep -q 'Start-up volume' && echo yes || echo no) inputs=$(curl -s $u/ | grep -qE '<input|<select|<button' && echo yes || echo no)"
echo "CHECK logins=$(systemctl list-units --no-legend --all --type=service --state=active,activating '*getty*' | wc -l) ssh=$(command -v sshd || echo none) root=$(passwd -S root | cut -d' ' -f2)"
echo "CHECK firewall=$(systemctl is-active nftables) written=$(touch /usr/x 2>/dev/null && echo yes || echo no)"
systemctl is-active -q mandarin-bridge || journalctl -b -u mandarin-bridge --no-pager | tail -n 20 | sed 's/^/CHECK-LOG /'
echo CHECK-DONE
CHECK
code=$(gzip -9 -c "$WORK/check.sh" | base64 -w0)
CMDLINE="earlycon=pl011,mmio32,0x3f201000 console=ttyAMA0,115200 root=PARTUUID=$DISK-02 rootfstype=ext4 ro rootwait systemd.journald.forward_to_console=1 systemd.run=\"/bin/sh -c 'echo $code | base64 -d | gunzip | sh'\" systemd.run_success_action=none"
[ "${#CMDLINE}" -lt 2000 ] || { echo "::error::the test's command line is ${#CMDLINE} characters, more than the kernel takes"; exit 1; }

echo "Starting it (QEMU raspi3b)"
qemu-system-aarch64 -M raspi3b -m 1G -smp 4 -kernel "$WORK/Image" -dtb "$WORK/pi3.dtb" \
  -drive "file=$WORK/card.img,if=sd,format=raw" -append "$CMDLINE" -display none -serial "file:$WORK/serial.log" -monitor none &
QEMU=$!
for _ in $(seq 1 180); do
  grep -q "CHECK-DONE" "$WORK/serial.log" 2>/dev/null && break
  kill -0 "$QEMU" 2>/dev/null || break
  sleep 5
done
[ -n "${BOOT_LOG:-}" ] && cp "$WORK/serial.log" "$BOOT_LOG"
grep -q "CHECK-DONE" "$WORK/serial.log" || { echo "::error::it didn't finish starting in 15 minutes"; tail -n 80 "$WORK/serial.log"; exit 1; }
grep "CHECK \|CHECK-LOG " "$WORK/serial.log" | sed 's/.*CHECK\(-LOG\)\{0,1\} /  /'
fail=0
expect() { grep -q "CHECK .*$1" "$WORK/serial.log" || { echo "::error::$2 (wanted $1)"; fail=1; }; }
expect "root=ro" "the system isn't read-only"
expect "data=ext4 rw owner=mandarin-bridge" "the data partition isn't the Bridge's, written"
expect "bridge=active user=mandarin-bridge" "the Bridge isn't running as its own user"
expect "dac=200 page=200 now=404" "the Bridge isn't headless"
expect "short=yes inputs=no" "the Bridge's page isn't its short one, with nothing on it to set"
expect "logins=0 ssh=none root=L" "there is a way to log in"
expect "firewall=active written=no" "the firewall isn't on, or the system can be written"
# QEMU's Pi has no network here: only waiting for one may fail.
if grep -i "Failed to start\|emergency" "$WORK/serial.log" | grep -vi "Wait for Network\|wait-online"; then echo "::error::a unit failed as it started"; fail=1; fi
[ "$fail" = 0 ] && echo "Mandarin Bridge OS started as it should"
exit "$fail"
