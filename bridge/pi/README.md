# Mandarin Bridge for Raspberry Pi

A Raspberry Pi beside the DAC, as a player Mandarin plays to bit-perfect (over SlimProto): Raspberry Pi OS Lite (64-bit) with
[Mandarin Bridge for Linux](../linux/README.md), the audio engine it plays with and ffmpeg, the Bridge started at
boot. For a Pi 3, 4, 5 or Zero 2 W.

## Set it up

1. Download `mandarin-bridge-pi-arm64.img.xz` from the
   [test-bridge](https://github.com/meltface-80/Mandarin/releases/tag/test-bridge) pre-release.
2. Flash it with [Raspberry Pi Imager](https://www.raspberrypi.com/software/): *Choose OS → Use custom*. Its own
   settings work as usual (a user and SSH, should you want to log in), or leave them.
3. Connect the Pi to your router with an **Ethernet cable**, plug the DAC into its USB port and power it on.
4. Its page is at **http://mandarin-bridge.local:49494/**.
5. In Mandarin, *Settings → Audio Devices*: switch the Bridge on. It plays like any room.

**Ethernet only.** Wi-Fi isn't supported on the Pi: the Bridge doesn't set it up, and the image leaves it off. (Until
Mandarin Bridge 0.3.28 the Pi had a Wi-Fi setup network of its own; any device on the home network could move it to
another network, so it was taken out.)

## How it is made

`build-image.sh`, on 64-bit ARM Linux (GitHub's ARM runner in `bridge-pi.yml`), as root:

- takes the latest Raspberry Pi OS Lite (64-bit) and grows its root partition by a gigabyte;
- installs ffmpeg in it, amixer (an HDMI output's receiver or TV read, item 545), and DejaVu's fonts for its Now Playing
  screen (items 546, 548: the Bridge draws it itself, `mandarin-bridge --screen`, full screen on a screen on its HDMI
  port, started at boot as its own user, mandarin-now; any browser shows the same at /now);
- installs the Bridge, the engine and their systemd service, with `pi.conf` laid over it: run as root, as it always
  ran on the Pi;
- names it `mandarin-bridge`;
- checks that the Bridge and ffmpeg run inside it.

A push to dev puts the image on the `test-bridge` pre-release.
