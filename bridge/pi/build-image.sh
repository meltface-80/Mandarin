#!/bin/bash
# Mandarin Bridge OS for Raspberry Pi (item 706; Raspberry Pi OS Lite with the Bridge before, item 283): a card image
# that does one thing, Mandarin Bridge, with no screen, no login and nothing to set up (its one page only shows its volume). Flash it, plug in the
# DAC and an Ethernet cable, power on: Mandarin finds it. mkosi builds the system (mkosi.conf: Debian 13, Raspberry Pi's
# kernels and firmware, the Bridge, its engine, ffmpeg); this lays it out on the card as a Pi starts from it:
#
#   1  BOOTFS  FAT32, 256 MiB  the Pi 4's firmware, the kernels (kernel8.img: Pi 4, 400, CM4; kernel_2712.img: Pi 5,
#                             500, CM5), their device trees, config.txt and cmdline.txt
#   2  root    ext4, read-only the system: never written, so pulling the power never harms it
#   3  data    ext4, 512 MiB   the Bridge's own (who it is to Mandarin, its settings, its log, its updates)
#
# For a Pi 4 or a Pi 5 alone (as asked: a Pi 3 or a Zero 2 W isn't offered it). An MBR partition table, which either
# starts from as Raspberry Pi OS's own cards are; the root found by its PARTUUID.
#
#   sudo bridge/pi/build-image.sh mandarin-bridge-pi-arm64.img   (on 64-bit ARM Linux with mkosi 25, mtools, dosfstools,
#                                                                 e2fsprogs and fdisk, after RID=linux-arm64
#                                                                 engine/build.sh and bridge/linux/build.sh)
set -euo pipefail
OUT=$(realpath -m "${1:-mandarin-bridge-pi-arm64.img}")
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
[ "$(id -u)" = 0 ] || { echo "run it as root" >&2; exit 1; }
[ "$(uname -m)" = aarch64 ] || { echo "build it on 64-bit ARM: the image's own programs run as it is made" >&2; exit 1; }
for f in "$REPO/bridge/linux/bin/mandarin-bridge" "$REPO/engine/bin/mandarin-audio"; do [ -x "$f" ] || { echo "$f isn't built" >&2; exit 1; }; done

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

echo "The system (mkosi)"
STAGE="$WORK/stage"
install -D -m 755 "$REPO/bridge/linux/bin/mandarin-bridge" "$STAGE/usr/lib/mandarin-bridge/mandarin-bridge"
install -D -m 755 "$REPO/engine/bin/mandarin-audio" "$STAGE/usr/lib/mandarin-bridge/mandarin-audio"
install -D -m 644 "$REPO/bridge/linux/mandarin-bridge.service" "$STAGE/etc/systemd/system/mandarin-bridge.service"
(cd "$HERE" && mkosi -ff --extra-tree="$STAGE" build)
ROOT="$HERE/mkosi.output/mandarin-bridge-pi"
[ -d "$ROOT/usr" ] || { echo "mkosi made no system at $ROOT" >&2; exit 1; }
# Names from systemd-resolved: the system is read-only, so no resolv.conf is written at run time (set here, out of
# mkosi's sandbox, which holds its own /etc/resolv.conf while the scripts run).
ln -sfn ../run/systemd/resolve/stub-resolv.conf "$ROOT/etc/resolv.conf"

# The card's disk id: in the PARTUUIDs cmdline.txt and fstab find the root and the data by.
DISK=$(od -An -N4 -tx4 /dev/urandom | tr -d ' \n')
sed -i "s/@DISK@/$DISK/g" "$ROOT/etc/fstab"

echo "Its boot partition"
BOOT="$WORK/boot"
mkdir -p "$BOOT/overlays"
# A Pi 4 (400, CM4) or a Pi 5 (500, CM5) only: the Pi 4's firmware (start4, fixup4; a Pi 5 has its own in its EEPROM),
# and the two boards' device trees. A Pi 3 or a Zero 2 W finds nothing on it to start.
cp "$ROOT"/usr/lib/raspi-firmware/start4*.elf "$ROOT"/usr/lib/raspi-firmware/fixup4*.dat "$BOOT/"
for flavour in v8:kernel8.img 2712:kernel_2712.img; do
  k=$(find "$ROOT/boot" -maxdepth 1 -name "vmlinuz-*-rpi-${flavour%%:*}" | sort -V | tail -n 1)
  [ -n "$k" ] || { echo "no rpi-${flavour%%:*} kernel in the system" >&2; exit 1; }
  v=${k##*/vmlinuz-}
  cp "$k" "$BOOT/${flavour#*:}"
  cp "$ROOT/usr/lib/linux-image-$v"/broadcom/bcm2711-*.dtb "$ROOT/usr/lib/linux-image-$v"/broadcom/bcm2712*.dtb "$BOOT/"
  cp -r "$ROOT/usr/lib/linux-image-$v"/overlays/. "$BOOT/overlays/"
  echo "  ${flavour#*:}: Linux $v"
done
cat > "$BOOT/config.txt" <<'EOF'
# Mandarin Bridge OS (item 706), for a Pi 4 or a Pi 5. The firmware starts kernel8.img on a Pi 4, kernel_2712.img on a Pi 5.
arm_64bit=1
# The board's sound and HDMI's (a receiver or TV the Bridge plays to, item 545), as Raspberry Pi OS has them.
dtparam=audio=on
dtoverlay=vc4-kms-v3d
max_framebuffers=2
disable_fw_kms_setup=1
disable_overscan=1
arm_boost=1
# Nothing to show on a screen (item 706): no rainbow square, no start-up text.
disable_splash=1
# Ethernet only (item 706): Wi-Fi and Bluetooth off.
dtoverlay=disable-wifi
dtoverlay=disable-bt

[cm4]
otg_mode=1

[all]
EOF
# The root read-only from the start (fstab keeps it so); quiet, nothing on a screen; started again, never stopped at a
# prompt, where it can't start.
echo "console=tty3 root=PARTUUID=$DISK-02 rootfstype=ext4 ro rootwait fsck.repair=yes quiet loglevel=3 logo.nologo vt.global_cursor_default=0 panic=30" > "$BOOT/cmdline.txt"
for f in start4.elf fixup4.dat kernel8.img kernel_2712.img bcm2711-rpi-4-b.dtb bcm2711-rpi-400.dtb bcm2711-rpi-cm4.dtb \
  bcm2712-rpi-5-b.dtb bcm2712d0-rpi-5-b.dtb bcm2712-rpi-500.dtb overlays/vc4-kms-v3d.dtbo overlays/disable-wifi.dtbo overlays/disable-bt.dtbo; do
  [ -f "$BOOT/$f" ] || { echo "the boot partition has no $f" >&2; exit 1; }
done
for f in bootcode.bin start.elf bcm2710-rpi-3-b.dtb bcm2710-rpi-zero-2-w.dtb; do
  [ ! -e "$BOOT/$f" ] || { echo "the boot partition has $f, a Pi 3's" >&2; exit 1; }
done
# The system keeps none of it: the boot partition is the card's own, never mounted.
find "$ROOT/boot/firmware" -mindepth 1 -delete 2>/dev/null || true

echo "Its partitions"
mkfs.vfat -C -F 32 -n BOOTFS "$WORK/boot.img" $((256 * 1024)) >/dev/null
mcopy -s -i "$WORK/boot.img" "$BOOT"/* ::
ROOT_MB=$(( $(du -sm "$ROOT" | cut -f1) * 5 / 4 + 128 ))
mkfs.ext4 -q -F -L mandarin-root -O ^has_journal -d "$ROOT" "$WORK/root.img" "${ROOT_MB}M"
mkfs.ext4 -q -F -L mandarin-data -E root_owner=3503:3503 "$WORK/data.img" 512M

echo "The card's image"
BOOT_MB=256 DATA_MB=512
rm -f "$OUT"
truncate -s $(( (1 + BOOT_MB + ROOT_MB + DATA_MB + 1) * 1024 * 1024 )) "$OUT"
sfdisk -q "$OUT" <<EOF
label: dos
label-id: 0x$DISK
start=1MiB, size=${BOOT_MB}MiB, type=c, bootable
start=$((1 + BOOT_MB))MiB, size=${ROOT_MB}MiB, type=83
start=$((1 + BOOT_MB + ROOT_MB))MiB, size=${DATA_MB}MiB, type=83
EOF
dd if="$WORK/boot.img" of="$OUT" bs=1M seek=1 conv=notrunc,fsync status=none
dd if="$WORK/root.img" of="$OUT" bs=1M seek=$((1 + BOOT_MB)) conv=notrunc,fsync status=none
dd if="$WORK/data.img" of="$OUT" bs=1M seek=$((1 + BOOT_MB + ROOT_MB)) conv=notrunc,fsync status=none
sfdisk -l "$OUT"
# The image is the one who ran sudo's, so it can be compressed and moved without root.
if [ -n "${SUDO_UID:-}" ]; then chown "$SUDO_UID:${SUDO_GID:-$SUDO_UID}" "$OUT"; fi
echo "$OUT made: Mandarin Bridge $("$ROOT/usr/lib/mandarin-bridge/mandarin-bridge" --version | cut -d' ' -f2), disk $DISK"
