<div align="center">

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/mandarin-logo-light.png">
  <img width="800" alt="Mandarin by MusicD" src="docs/mandarin-logo-dark.png">
</picture>

</div>

# Mandarin

![The newest Mandarin](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Server%20*) ![The newest Mandarin OS](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20OS%20*) ![The newest Mandarin Bridge](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Bridge%20*)

<a href="https://buymeacoffee.com/musicd_projects"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>

**Your own music files, played to Sonos rooms, to UPnP/DLNA renderers (a WiiM, a Chord Poly,
a streamer, an AV receiver), to a USB DAC or over HDMI through Mandarin Bridge and to the Mandarin Android app.**

Mandarin is a music server and its app. The server, on a computer of its own at home, scans your music folders,
names your albums and plays them to the players in your house; you control it from a browser, an iPhone home-screen
app or the Android app, Mandarin Remote. No subscription or streaming account is needed. Album names are looked up
online (MusicBrainz, AcoustID, Wikipedia, Deezer and others); your music files stay on your computer and are never
changed.

Mandarin installs with **[Mandarin OS](#install)**, a system made for it alone: download the image, write it to a USB
stick, start the computer from it and answer the installer's questions. **Mandarin Bridge** turns an Android device,
a Linux computer or a Raspberry Pi with a USB DAC, or on HDMI to a receiver or TV (5.1 and 7.1 too), into a room
Mandarin plays to.

## 📖 [Everything else is on the site: meltface-80.github.io/Mandarin](https://meltface-80.github.io/Mandarin/)

Every feature and how to use it, the guides to install, set up and troubleshoot, and the downloads, in nine
languages: **[meltface-80.github.io/Mandarin](https://meltface-80.github.io/Mandarin/)**.

**New in v1.3.17**, the audit's release:
* **Your password guards the big switches**: switching the sign-in off and downloading a backup ask for it again, and
  devices let in while there was no account are signed out once a sign-in is asked for.
* **A safer phone app**: no other app can play through Mandarin's player with your sign-in; away from home the app
  waits for the VPN before sending it; an app update installs only when its checksum matches; downloaded albums stay
  out of Android's cloud backup.
* **Steadier**: a failed backup leaves nothing behind and is tried again an hour later; a track that keeps failing is
  skipped rather than holding up the queue; Settings → Downloads no longer freezes the app.
* **Mandarin OS 0.1.25** answers the home network only, never runs a USB drive's label, and shows the shared folder's
  user only once its password is given. **Mandarin Bridge 0.3.28** checks what it installs, and on a Raspberry Pi
  works on an Ethernet cable only.

[What's new](https://meltface-80.github.io/Mandarin/whats-new.html) on the site, and every change in the [changelog](CHANGELOG.md).

## Downloads

The newest of each, straight to your device: the versions are the releases' own, and the Mandarin OS and Bridge
files are on the site's [Downloads](https://meltface-80.github.io/Mandarin/downloads.html), always the newest's.

| What | Version | Download |
| --- | --- | --- |
| **Mandarin OS**, the system Mandarin installs with (a 64-bit Intel or AMD PC with UEFI) | ![The newest Mandarin OS](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20OS%20*) | [Download](https://meltface-80.github.io/Mandarin/downloads.html#os): the `.img.xz` for balenaEtcher or dd, the plain `.img` for a phone; see [Install](#install) below |
| **Mandarin Remote**, the Android app (Android 8.0 or newer) | ![The newest Mandarin](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Server%20*) | [mandarin-android.apk](https://github.com/meltface-80/Mandarin/raw/main/dist/mandarin-android.apk) |
| **Mandarin Bridge** for Android (a FiiO R7, say) | ![The newest Mandarin Bridge](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Bridge%20*) | [Download](https://meltface-80.github.io/Mandarin/downloads.html#bridge) (`mandarin-bridge.apk`) |
| **Mandarin Bridge** for Raspberry Pi (3, 4, 5, Zero 2 W) | ![The newest Mandarin Bridge](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Bridge%20*) | [Download](https://meltface-80.github.io/Mandarin/downloads.html#bridge) (`mandarin-bridge-pi-arm64.img.xz`) |
| **Mandarin Bridge** for Linux (64-bit Debian, Ubuntu, Raspberry Pi OS) | ![The newest Mandarin Bridge](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Bridge%20*) | [Download](https://meltface-80.github.io/Mandarin/downloads.html#bridge): one command installs it, or the x64 and arm64 files by hand |
| The server program on its own, what Mandarin on Mandarin OS fetches in Settings → Updates (no need to download it) | ![The newest Mandarin](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Server%20*) | [linux-x64](https://github.com/meltface-80/Mandarin/releases/latest/download/mandarin-server-linux-x64.gz) · [linux-arm64](https://github.com/meltface-80/Mandarin/releases/latest/download/mandarin-server-linux-arm64.gz) · [sums](https://github.com/meltface-80/Mandarin/releases/latest/download/mandarin-server.sha256) |
| **How Mandarin finds and names your music**, a guide in plain words | | [PDF](docs/Mandarin-music-scanning-guide.pdf) |

On an iPhone or iPad there is nothing to download: open `http://<box address>:3500` in Safari and tap **Share → Add
to Home Screen** ([On your phone](https://meltface-80.github.io/Mandarin/apps.html)).

## Install

Mandarin installs with Mandarin OS, on an always-on computer of its own on the same network as your speakers: a
64-bit Intel or AMD PC with UEFI and wired network, such as a mini PC.

### Mandarin OS

A lightweight system made only to run Mandarin, with its own web page, the system page, to look after everything
([Mandarin OS, step by step](https://meltface-80.github.io/Mandarin/mandarin-os.html)):

1. **Download the image:** `mandarin-os-<version>-x64.img.xz` (or the plain `.img` for a phone), from [Downloads](#downloads).
2. **Write it to a USB stick** of 4 GB or more ([how](https://meltface-80.github.io/Mandarin/mandarin-os.html#usb)):
   * **balenaEtcher**: flash `mandarin-os-<version>-x64.img.xz` as it is ([how](https://meltface-80.github.io/Mandarin/mandarin-os.html#etcher)).
   * **A Linux terminal:** `xz -dc mandarin-os-<version>-x64.img.xz | sudo dd of=/dev/sdX bs=4M conv=fsync status=progress`, with `sdX` the stick ([how](https://meltface-80.github.io/Mandarin/mandarin-os.html#dd)).
   * **An Android phone, with EtchDroid:** write the plain `mandarin-os-<version>-x64.img` ([how](https://meltface-80.github.io/Mandarin/mandarin-os.html#android)).
3. **Start the computer from the stick**, with Secure Boot off, and **answer the installer's questions**: its disk,
   the shared folder's user and password, the network, and whether to install Mandarin Bridge for a DAC, or a receiver or TV on HDMI, plugged into
   it ([Install it](https://meltface-80.github.io/Mandarin/mandarin-os.html#install)).
4. **Open Mandarin** at `http://<box address>:3500` (the box's screen shows its address), create your account, and
   copy your music into the shared folder, `smb://<box address>/data`, or plug in a USB drive
   ([Using Mandarin OS](https://meltface-80.github.io/Mandarin/mandarin-os.html#using)).

## Updating

**Settings → Updates → Check for update** in Mandarin updates the server, the Android app and every Mandarin Bridge;
Mandarin OS updates itself in place from its system page, `http://<box address>/`, and by its weekly upkeep
([Updating](https://meltface-80.github.io/Mandarin/install.html#updating)).

## Guides

[Features](https://meltface-80.github.io/Mandarin/features.html) ·
[Mandarin OS](https://meltface-80.github.io/Mandarin/mandarin-os.html) ·
[Mandarin Bridge](https://meltface-80.github.io/Mandarin/bridges.html) ·
[Upsampling and output](https://meltface-80.github.io/Mandarin/upsampling.html) ·
[What each device is sent](https://meltface-80.github.io/Mandarin/formats.html) ·
[SQ-tool](https://meltface-80.github.io/Mandarin/sq-tool.html) ·
[Away from home](https://meltface-80.github.io/Mandarin/away.html) ·
[Qobuz and Tidal](https://meltface-80.github.io/Mandarin/services.html) ·
[Settings for the server](https://meltface-80.github.io/Mandarin/configuration.html) ·
[Your account](https://meltface-80.github.io/Mandarin/account.html) ·
[Logs](https://meltface-80.github.io/Mandarin/logs.html) ·
[Troubleshooting](https://meltface-80.github.io/Mandarin/troubleshooting.html) ·
[How it works, building and testing](https://meltface-80.github.io/Mandarin/how-it-works.html) ·
[CHANGELOG](CHANGELOG.md)

## License

MIT. The Sonos control is ported from Caldera Sonos Bridge and the UPnP to Sonos bridge, by the
same author.
