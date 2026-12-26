# Mandarin Bridge OS for Raspberry Pi

A Raspberry Pi beside the DAC, as a player Mandarin plays to bit-perfect (over SlimProto). The card holds only one thing,
[Mandarin Bridge](../linux/README.md), on a system of its own: like Roon Bridge, it has no screen and no login, and
there's nothing to set up on it. Its one web page only shows its volume as Mandarin set it (item 711). **For a Raspberry Pi 4 (or 400, CM4) or a Raspberry Pi 5 (or 500, CM5).**

## Set it up

1. Download `mandarin-bridge-pi-arm64.img.xz` from the
   [test-bridge](https://github.com/meltface-80/Mandarin/releases/tag/test-bridge) pre-release.
2. Flash it to a microSD card (8 GB or more) with [Raspberry Pi Imager](https://www.raspberrypi.com/software/):
   *Choose OS → Use custom*. Say **No** to its settings (user, Wi-Fi, SSH): the card has no use for them.
3. Put the card in the Pi, connect it to your router with an **Ethernet cable**, plug the DAC into a USB port and power
   it on.
4. In Mandarin, *Settings → Audio Devices*: it shows as **Mandarin Bridge**. Switch it on, name it and choose its
   output there. It plays like any room.

That's all. Mandarin is where it's looked after:

- **Updates** come from Mandarin's *Settings → Updates*, as any Bridge's do.
- **Its log** is in Mandarin's log (the lines marked `bridge <its name>`), so a log sent from Mandarin has the Pi's too.
- **Its settings** (name, output, DSD, volume) are Mandarin's *Audio Devices* page.

**Ethernet only.** Wi-Fi and Bluetooth are switched off.

**Pulling the power is fine.** The system is read-only: nothing is written to it as it runs, so a card can't be harmed
by the power going. What the Bridge keeps (who it is to Mandarin, its settings, its updates) is on a small partition of
its own, written only when it changes.

**A Pi 3 or a Zero 2 W** isn't supported by this card: it won't start on one.

**The system itself** (its kernel, Raspberry Pi's firmware) changes by flashing a newer card. The Bridge on it keeps
updating from Mandarin in between, and a card flashed again starts as a new Bridge.

## What's on it

Debian 13 (arm64) with Raspberry Pi's own kernels and firmware (the ones Raspberry Pi OS has, so DACs and HATs behave
as they do there), and nothing else but:

- Mandarin Bridge, run as its own user (`mandarin-bridge`) with `--headless`: no Now Playing page, and its own page the
  short one (its software volume, start-up volume and volume limit as Mandarin set them, and the level it plays at,
  with nothing on it to set: item 711), besides what Mandarin reads and sets;
- the audio engine it plays with, Mandarin OS's lean ffmpeg, and amixer (what an HDMI output's receiver takes, item
  545);
- systemd's network (a cable, DHCP), clock and names; a firewall letting in only Mandarin's port (49494) from the
  home network.

No user can log in: root is locked, there's no SSH and no login prompt on any screen or serial port.

| Partition | | |
|---|---|---|
| 1 `BOOTFS` | FAT32, 256 MiB | firmware, kernels (`kernel8.img` for a Pi 4, `kernel_2712.img` for a Pi 5), device trees, `config.txt` |
| 2 `mandarin-root` | ext4, read-only | the system |
| 3 `mandarin-data` | ext4, 512 MiB | the Bridge's own (`/var/lib/mandarin-bridge`) |

## How it is made

`bridge-pi.yml`, on GitHub's ARM runner:

- builds the Bridge and the engine;
- `build-image.sh` builds the system with [mkosi](https://github.com/systemd/mkosi) (`mkosi.conf`, as Mandarin OS is
  built: Debian, Raspberry Pi's archive for the kernels and firmware, ffmpeg built as `os/ffmpeg` says, the Bridge and
  its service with `mkosi.extra`'s settings over them, `mkosi.postinst.chroot` closing it) and lays it out on the card;
- `test/boot-test.sh` starts the card's kernel and system in QEMU's Raspberry Pi 3 (QEMU has no Pi 4 or 5; the Pi 4's
  kernel is the same one) and checks that the system is read-only, the data partition is the Bridge's, the Bridge runs
  headless as its own user, there's no way to log in and the firewall is on.

A push to dev puts the image on the `test-bridge` pre-release.
