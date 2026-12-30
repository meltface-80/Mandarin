<div align="center">

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/mandarin-logo-light.png">
  <img width="800" alt="Mandarin by MusicD" src="docs/mandarin-logo-dark.png">
</picture>

</div>

# Mandarin

![The newest Mandarin](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Server%20*) ![The newest Mandarin OS](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20OS%20*) ![The newest Mandarin Bridge](https://img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=Mandarin%20Bridge%20*)

<a href="https://buymeacoffee.com/musicd_projects"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>

**A music server for your home and its Android app.** Mandarin scans your music folders, names your albums and plays
them to Sonos rooms, UPnP/DLNA streamers (a WiiM, a Chord Poly, an AV receiver), a USB DAC or HDMI through Mandarin
Bridge, and your phone. Qobuz, Tidal and Spotify (work in progress) albums sit beside your own if you have an
account; none is needed. Your files are never changed. It installs from a USB stick with Mandarin OS.

<p align="center">
  <img src="docs/img/screens/library.webp" width="19%" alt="Library">
  <img src="docs/img/screens/now-playing.webp" width="19%" alt="Now playing">
  <img src="docs/img/screens/signal-path.webp" width="19%" alt="The signal path">
  <img src="docs/img/screens/stats.webp" width="19%" alt="Stats">
  <img src="docs/img/screens/qobuz.webp" width="19%" alt="Qobuz">
</p>

Every feature, the guides and the downloads, in nine languages:
**[meltface-80.github.io/Mandarin](https://meltface-80.github.io/Mandarin/)**.

**New in v1.4.3**: the Library's filter finds a band without its leading "The" ("last din" finds The Last Dinner Party).

**New in v1.4.2**:
* **Mandarin Bridge plays as a Roon endpoint**: the server makes one continuous stream, its volume too, and the
  Bridge hands it to the DAC; it holds 10 seconds and the queue edited at a track's end plays on without a gap.
* **Native DSD** in that stream, bits untouched, natively or as DoP, a DSD album gapless.
* **Queue and playback as in Lyrion Music Server**, and a player that was playing plays on after an update.

[What's new](https://meltface-80.github.io/Mandarin/whats-new.html) on the site; every change in the [changelog](CHANGELOG.md).

<details>
<summary><b>What it does</b></summary>

* **Your library:** albums named from MusicBrainz and others, box sets disc by disc, classical by work and movement,
  every picture and PDF booklet in an album's folder.
* **Home:** tiles for your library, artists, genres, recently played, favourites, Smart Picks, Qobuz, Tidal and
  Spotify, with Album of the day and the Audio Time Machine.
* **Rooms:** Sonos, UPnP/DLNA renderers, Squeezelite players, Mandarin Bridge, and the phone itself or a USB DAC on it.
* **Sound:** each file sent as it is, or upsampled and converted where you ask; a signal path that says what reaches
  the DAC, with a ✓ when it is bit for bit.
* **Away from home:** the app over Tailscale, with nothing opened on your router; albums downloaded to the phone.
* **Stats, Your year in music, share cards** with an album's review and genres.

[Features](https://meltface-80.github.io/Mandarin/features.html) has each one and how to use it.
</details>

## Downloads

| What | Download |
| --- | --- |
| **Mandarin OS**, the system Mandarin installs with (a 64-bit Intel or AMD PC with UEFI) | [Downloads](https://meltface-80.github.io/Mandarin/downloads.html#os) |
| **Mandarin Remote**, the Android app (Android 8.0 or newer) | [mandarin-android.apk](https://github.com/meltface-80/Mandarin/raw/main/dist/mandarin-android.apk) |
| **Mandarin Bridge** for Android, Linux, and Raspberry Pi 4 and 5 (Mandarin Bridge OS) | [Downloads](https://meltface-80.github.io/Mandarin/downloads.html#bridge) |

<details>
<summary>Also</summary>

* The server program on its own, which Mandarin OS fetches by itself in Settings → Updates:
  [linux-x64](https://github.com/meltface-80/Mandarin/releases/latest/download/mandarin-server-linux-x64.gz) ·
  [linux-arm64](https://github.com/meltface-80/Mandarin/releases/latest/download/mandarin-server-linux-arm64.gz) ·
  [sums](https://github.com/meltface-80/Mandarin/releases/latest/download/mandarin-server.sha256)
* [How Mandarin finds and names your music](docs/Mandarin-music-scanning-guide.pdf), a guide in plain words (PDF)
</details>

## Install

Mandarin runs on an always-on computer of its own, wired to the same network as your speakers: a 64-bit Intel or AMD
PC with UEFI, such as a mini PC.

### Mandarin OS

1. **Download** `mandarin-os-<version>-x64.img.xz` from [Downloads](#downloads).
2. **Write it to a USB stick** of 4 GB or more with balenaEtcher.
3. **Start the computer from the stick** (Secure Boot off) and answer the installer's questions.
4. **Install Mandarin Remote** on your Android phone and open it on the same Wi-Fi: it finds Mandarin. Create your
   account, then copy your music to `smb://<box address>/data` or plug in a USB drive.

<details>
<summary>More on installing</summary>

* Write the stick from a Linux terminal: `xz -dc mandarin-os-<version>-x64.img.xz | sudo dd of=/dev/sdX bs=4M conv=fsync status=progress`
* Or from an Android phone with EtchDroid, using the plain `.img`.
* The installer asks for its disk, the shared folder's user and password, the network, and whether to install
  Mandarin Bridge for a DAC or HDMI receiver plugged into the same computer.
* Step by step, with pictures: [Mandarin OS](https://meltface-80.github.io/Mandarin/mandarin-os.html).
</details>

## Updating

**Settings → Updates** in the app updates the server, the app and every Mandarin Bridge. Mandarin OS updates itself
from its system page, `http://<box address>/`.

<details>
<summary><b>Guides</b></summary>

[Features](https://meltface-80.github.io/Mandarin/features.html) ·
[Mandarin OS](https://meltface-80.github.io/Mandarin/mandarin-os.html) ·
[Mandarin Bridge](https://meltface-80.github.io/Mandarin/bridges.html) ·
[Upsampling and output](https://meltface-80.github.io/Mandarin/upsampling.html) ·
[What each device is sent](https://meltface-80.github.io/Mandarin/formats.html) ·
[Away from home](https://meltface-80.github.io/Mandarin/away.html) ·
[Streaming services](https://meltface-80.github.io/Mandarin/services.html) ·
[Your account](https://meltface-80.github.io/Mandarin/account.html) ·
[Logs](https://meltface-80.github.io/Mandarin/logs.html) ·
[Troubleshooting](https://meltface-80.github.io/Mandarin/troubleshooting.html) ·
[How it works](https://meltface-80.github.io/Mandarin/how-it-works.html)
</details>

## License

MIT. The Sonos control is ported from Caldera Sonos Bridge and the UPnP to Sonos bridge, by the same author.
