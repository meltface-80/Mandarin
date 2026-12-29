# Changelog

## v0.3.36

- Changed - DSD reaches the Bridge in Mandarin's continuous stream, as Roon sends DSD to its endpoints (Mandarin's item 726): the Bridge says it takes it so, and Mandarin unpacks each DSD track's bits out of its file (DSF or DFF) and sends them one track on into the next while they are of one rate, as it sends PCM. The Bridge hands them to its DAC untouched, as native DSD where the DAC takes it at that rate, else as DoP, and no longer lets its DAC go and open again between DSD tracks: an album is gapless, DoP's markers carrying on from one track to the next. Nothing is done to the bits; the DAC's own volume, as before. A track at another rate begins a run of its own. Moving within a DSD track, refused before, now plays it from there. The queue edited in a DSD track's last seconds is met as for PCM (item 741). DSD made from PCM, and multichannel DSD, go as their files, as before
- Improved - Mandarin Bridge is 0.3.36

## v0.3.35

- Changed - The queue edited in the last seconds of a track no longer begins the track again (Mandarin's item 741): where the Bridge already holds the start of the track that was to follow (it holds 10 seconds), Mandarin tells it the exact sample the track playing ends on, and the Bridge lets go of what it holds from there, plays the track to its last sample and goes straight on into the new next, as a Roon endpoint does. On Linux and the Pi the engine drops what it holds from that sample; on Android what ExoPlayer read past it is never handed to the DAC. Too late to (the DAC on the sample itself, or on Android a few seconds from it where the next is a stream of its own), it says so and Mandarin begins the new next from its start. Each is in the Bridge's log
- Improved - Mandarin Bridge is 0.3.35

## v0.3.34

- Changed - On Android, the volume is made by Mandarin, in the stream it sends, as on Linux and the Pi (Mandarin's item 727): the Bridge says it takes it so, on its own loudness curve (10% at −60 dB, as its DAC's volume went), and hands its DAC what comes, the DAC's own volume at its top while it plays. Moved, the slider is heard at once: the seconds it holds are scaled by the difference until what Mandarin made at the new level reaches the DAC, then handed on untouched. A DSD track plays at the DAC's own volume, as before
- Changed - On Android, Fixed volume, the volume limit and the start-up volume are set in Mandarin (Settings → Audio Devices, on the player) and told to the Bridge, as on Linux and the Pi; its screen shows them. Met for the first time, it keeps the volume limit it had (80 unless changed), so it plays no quieter at its top
- Fixed - On Android, a hello after the first since it started says it reconnects, so a restart of Mandarin's keeps its volume rather than giving it its start-up volume
- Improved - Mandarin Bridge is 0.3.34

## v0.3.33

- Changed - On Linux and the Pi, the volume is made by Mandarin, in the stream it sends, as Roon makes it (Mandarin's item 725): the Bridge says it takes it so, and hands its DAC what comes, untouched. Moved, the slider is heard at once: the 10 seconds the Bridge holds, made at the old level, are scaled by the difference until what Mandarin made at the new level reaches the DAC. Its page and Mandarin's signal path say "made by Mandarin in the stream". Fixed volume, DSD and an MQA track sent to an MQA DAC go untouched as before
- Improved - Mandarin Bridge is 0.3.33

## v0.3.32

- Changed - Mandarin Bridge is a transport for the stream Mandarin makes, as a Roon endpoint is (Mandarin's item 724): it holds 10 seconds of it ahead of the DAC, where it held minutes (three at CD rate on Linux and the Pi, five on Android), taking the stream no faster than the DAC plays it
- Changed - When its connection to Mandarin ends (an update, a restart, the server switched off), the Bridge drops what it holds and the DAC goes silent at once; it used to play on for minutes. It connects again as before, and plays what Mandarin then says
- Improved - Mandarin Bridge is 0.3.32

## v0.3.31

- Fixed - A DAC slow to start no longer stops the track (Mandarin's item 716): a USB DAC that took no samples for about half a second after a track started (Linux says "Input/output error") was taken as gone, and the track stopped a second in, to play at the next press. The Bridge now starts the DAC again and carries on from where it was, nothing of the track lost; three times at most within ten seconds, then the track stops as before. Each time is in the Bridge's log
- Improved - Mandarin Bridge is 0.3.31

## v0.3.30

- Added - A software volume for Mandarin Bridge for Linux and the Pi's (Mandarin's item 711), on by default: Mandarin's volume slider now sets the Bridge's level, the engine scaling the samples (never DSD's, nor an MQA track sent untouched). It was always at full scale before, whatever the slider said
- Added - A start-up volume, 10% by default: what the Bridge plays at when it has just started (powered on, updated), until Mandarin sets another. Kept as it was when only Mandarin restarts
- Added - A volume limit, 40% by default: the Bridge never plays louder, whatever it is asked
- Added - All three are set in Mandarin (Settings → Audio Devices → the Bridge: Fixed volume off for the software volume, Volume limit, Start-up volume); the Bridge is told them as they change and keeps them across restarts. Fixed volume on gives full scale, the samples untouched, as before
- Added - The Bridge's own page, headless as on the Pi too, now shows them, read only: software volume on or off, the start-up volume, the limit, the level it plays at now, and when Mandarin last set them, so the Bridge can be checked against what Mandarin has. Nothing on it to set. The Now Playing page stays off when headless
- Improved - Mandarin Bridge is 0.3.30

## v0.3.29

- Added - Mandarin Bridge OS for Raspberry Pi (Mandarin's item 706): the Pi's card is now a system of its own, like Verox or Roon Bridge, for a Pi 4 or a Pi 5. Debian 13 with Raspberry Pi's kernels and firmware, and nothing else but the Bridge, its audio engine and ffmpeg. Flash it, plug in the DAC and an Ethernet cable, power on: no screen, no page, no login and nothing to set up. Its system is read-only, so pulling the power never harms the card; the Bridge's own (who it is to Mandarin, its settings, its updates) is on a partition of its own. It updates from Mandarin and its log is read from Mandarin, as ever
- Added - `--headless`: no web page and no Now Playing page, only what Mandarin reads and sets (its DAC, state and settings, its log, its updates). The Pi's card starts the Bridge so, as its own user; an update keeps it so
- Changed - The Raspberry Pi OS card (with its Now Playing screen on HDMI, for a Pi 3, 4, 5 or Zero 2 W) is no longer made. A Pi flashed with it goes on working and updating; a Pi 3 or a Zero 2 W keeps that card, or runs Mandarin Bridge for Linux
- Improved - Mandarin Bridge is 0.3.29

## v0.3.28

- Changed - Mandarin Bridge on a Raspberry Pi works on an Ethernet cable only (Mandarin's item 637): its Wi-Fi setup is gone (the "Mandarin Bridge Setup" network it opened where it had none, and the Wi-Fi section of its page), which any device on the home network could use to move the Pi to another network. The Pi image leaves Wi-Fi off; a Pi flashed before goes on starting as ever
- Fixed - Any device on the home network could move a Bridge onto dev's builds (Mandarin's item 637): a Bridge now takes that only from the Mandarin it plays for, or from the computer it runs on. A test build of Mandarin's server moves its Bridges onto dev's builds as before
- Improved - Mandarin Bridge is 0.3.28

## v0.3.27

- Changed - The Linux install (install.sh) checks the package it downloads before installing it (Mandarin's item 631): its SHA-256 against the checksum published beside it, and its signature by Mandarin's release key, the one the Bridge's own updates are checked with. A download that isn't the one published, or isn't signed, stops the install with nothing installed. openssl is installed with apt where it isn't there
- Improved - Mandarin Bridge is 0.3.27

## v0.3.26

- Changed - The USB driver Mandarin Bridge for Android shares with Mandarin's app counts the samples it holds at full scale (a gain up past it), and gives an Opus file's header gain back by the DAC's volume rather than on the samples (Mandarin's item 585)
- Improved - Mandarin Bridge is 0.3.26

## v0.3.25

- New - Mandarin Bridge for Android plays to a receiver or TV on its HDMI port (an Android TV box, a player with HDMI): chosen under Play to on its Settings, listed by the name Android gives it, with the channels it plays. 5.1 and 7.1 albums go to it as they are, every channel kept; Channels says what a soundbar or receiver behind a stereo TV plays. Now Playing says the channels ("5.1 · 24-bit / 96 kHz"), and the app is on an Android TV box's home screen
- Improved - Mandarin Bridge is 0.3.25

## v0.3.24

- Changed - Now Playing on the HDMI screen is drawn by the Bridge itself (mandarin-bridge --screen), no browser: the same cover, title, artist, album, how it goes out and progress, drawn with ffmpeg straight onto the screen. The Raspberry Pi image no longer carries cage and cog (WebKit, half a gigabyte), and the screen costs next to nothing while music plays
- Improved - Mandarin Bridge is 0.3.24

## v0.3.23

- New - Now Playing on the HDMI screen: the Raspberry Pi image shows the Bridge's own Now Playing full screen on a TV or the receiver's screen at boot (the cover, title, artist, album, how it goes out — "5.1 · 24-bit / 96 kHz · DENON-AVR (HDMI)" — and where in the track); any browser opens it at http://mandarin-bridge.local:49494/now
- Improved - Mandarin Bridge is 0.3.23

## v0.3.22

- New - Mandarin Bridge for Linux and Raspberry Pi plays to HDMI: a receiver or TV on a Pi 4 or 5's HDMI port (or a computer's) is listed, named as it names itself, with what it says it plays (its ELD: channels, rates, depths); a USB DAC is still the one played to unless HDMI is chosen
- New - Multichannel on HDMI: a 5.1 or 7.1 album Mandarin keeps whole (Mandarin's item 544) goes out with every channel, in ALSA's speaker order (FL FR RL RR FC LFE SL SR), so the centre and LFE come from their own speakers
- New - Channels on the Bridge's page for an HDMI output: as the receiver or TV says, or stereo, 5.1 or 7.1 whatever it says (a TV that says stereo with a Sonos soundbar behind it)
- Improved - Mandarin Bridge is 0.3.22

## v0.3.21

Everything since v0.3.15:

- New - Mandarin Bridge for Android plays a music player's own DAC (a FiiO R7, say) when no USB DAC is plugged in, at each track's own rate, never resampled: it tries each way Android offers to reach the DAC, and plays by the one that keeps the track's rate
- New - DSD as DoP to a player's own DAC, a switch to try in the Bridge's Settings. Leave it off on a FiiO R7, which plays DoP from an app as near-silent PCM: Mandarin sends DSD there as 24-bit/176.4 kHz PCM
- Changed - Now Playing and Mandarin's signal path say what the player's DAC is really fed, in the player's own words where it gives them
- Changed - The Bridge takes Android's audio focus while it plays to a player's own DAC, as a music app does
- Fixed - A FiiO R7 set up afresh is named "FiiO R7 USB", not "QUALCOMM FiiO R7 USB"

## v0.3.20

- New - DSD to a music player's own DAC as DoP (item 438), a switch in Settings → This device's own DAC, off until it is tried: on, the Bridge tells Mandarin it takes DSD as DoP at each multiple whose DoP rate the player's output reaches (DSD64 at 176.4 kHz, DSD128 at 352.8 kHz on a FiiO R7), Mandarin sends the DSF or DFF file as it is, and the Bridge packs it as DoP, the frames Mandarin's USB driver makes for a DAC that takes DSD only that way, played as 32-bit float (which carries every 24-bit DoP sample whole) through the way the output follows a track's rate. Where the player's DAC takes DoP it plays DSD natively, and its own display says so; one that doesn't plays a quiet signal far above hearing, so start at a low volume, and switch it off to have DSD sent as PCM again. Now Playing and Mandarin's signal path say DSD64 (DoP)
- Improved - Mandarin Bridge is 0.3.20

## v0.3.19

- Changed - The Android Bridge takes Android's audio focus for music when it plays through a music player's own DAC, and before it tries the ways to it (item 435), as a music app does when it plays. A FiiO R7 lets its output follow a track's rate by who holds it: after a restart no way followed (its own audio code saying updateParams=0 for every rate), while its record of the media app was USB Audio Player Pro every track's rate was followed and MQA unfolded. The Bridge plays on whatever another app does with focus, as it always has. Settings → This device's own DAC says whether it holds focus; /dac.json says it as "focus"
- Fixed - The own DAC's test (a moment of silence for each way) ran twice at once when the Bridge's service started twice in quick succession; now once at a time across the whole app
- Improved - Mandarin Bridge is 0.3.19

## v0.3.18

- New - A music player's own DAC at each track's own rate (item 434). Android has no public way to ask for its direct output, the one that isn't resampled; which an app reaches is the device's to decide by how its track is asked for. On a FiiO R7 the Bridge's track (media, float) left the output at 44.1 kHz, while USB Audio Player Pro's Hi-Res Direct driver had it at each track's rate. So the Bridge now tries every way an app may ask for a track (media; the music stream; power-saving; low latency; each in float, and 16-bit to see), each with a fifth of a second of silence at a rate of its own, and reads the rate the track went out at: Android's music output's, and on a FiiO its own audio code's word on it. The first float way that reaches the DAC at the track's rate is the one tracks are played by; it is then tried at every rate Android takes, and Mandarin is told the rates it reaches, converting any other itself. Where no way does, Mandarin is told the one rate the output stays at (as 0.3.17). Also tried: PCM offloaded, straight to the hardware on some Qualcomm devices; and, where no way follows, an ordinary track at each rate above 192 kHz Android takes (the R7's takes 768 kHz), which Android itself sends to a direct output where the device has one: those that reach the DAC are told to Mandarin beside the rate the output stays at. Settings → This device's own DAC lists every way tried and what came of it, the way played by and the rates it reaches; /dac.json says the same (way, ways_tried), and the Bridge's log too
- Changed - What the DAC is fed, on Now Playing and to Mandarin, is FiiO's own word on the rate its output runs at where it says one, so a track reaching a direct output isn't taken for resampled
- Improved - Mandarin Bridge is 0.3.18

## v0.3.17

- Fixed - A FiiO R7's own DAC (item 433): the Bridge said what it handed Android, not what the DAC was fed. The R7 takes every rate from an app, up to 768 kHz, but its output stayed at 44.1 kHz whatever a track's rate, Android resampling the rest, while Now Playing and Mandarin's signal path said each track went untouched at its own rate. Now the Bridge reads the rate Android's output runs at and says that: Now Playing shows "24-bit / 176.4 → 44.1 kHz", and Mandarin's signal path shows the DAC fed 44.1 kHz, untouched only where that is the track's own rate
- Changed - Whether Android's output follows a track's rate is tried when the Bridge starts on the player's own DAC: a fifth of a second of silence at 96 kHz, the output's rate read as it plays. Where it follows, Mandarin may send every rate Android takes. Where it doesn't (the R7, as set now), Mandarin is told the one rate the output runs at and converts every track to it with its own resampler, better than Android's, saying so in its signal path. Settings → This device's own DAC shows Android's output now, whether it follows, and Test again
- Fixed - A FiiO R7 says its maker is QUALCOMM: it was taken for a phone (its own DAC off by itself, a phone's note) and named "QUALCOMM FiiO R7". A music player is now known by its maker, its brand or the first word of its model, and a chip's maker is never its name: "FiiO R7's own DAC"
- Improved - Mandarin Bridge is 0.3.17

## v0.3.16

- New - A music player's own DAC (item 432): with no DAC on the USB port, the Android Bridge plays through the player's own DAC, the FiiO R7's say. It is on by itself on a music player (FiiO, HiBy, iBasso, Shanling, Cayin, Astell&Kern, Lotoo, Questyle, Hidizs, a Sony Walkman) and off on a phone, and is switched in Settings → This device's own DAC. Where Android lists the player's own DAC as a USB audio device, Mandarin's driver plays it, Android left out. Otherwise each track goes to Android's output at its own rate as 32-bit float (a 16- or 24-bit sample carried exactly), never resampled, mixed or scaled by the Bridge; the player's volume sets the level, and Mandarin's is fixed at 100%. Mandarin is told the rates Android takes from an app (up to 192 kHz on the R7's Android 10) and converts anything higher itself, and sends DSD as PCM. With This DAC decodes MQA on for the Bridge in Mandarin's Audio Devices, an MQA track reaches the player's DAC untouched, at full scale, to decode and unfold. Now Playing says "Playing to FiiO R7's own DAC" and the rate; Settings lists the rates taken and Android's outputs with what each says it takes, the same in /dac.json
- Improved - Mandarin Bridge is 0.3.16

## v0.3.15

Mandarin Bridge 0.3.15, since 0.3.10: the Android Bridge opens on Now Playing and passes MQA through untouched; the Linux Bridge and the Pi's record for SQ-tool and update themselves on Mandarin OS; every Bridge's lines in Mandarin's one log. Each Bridge updates from Mandarin's Settings → Updates.

- New - Now Playing (Android): the Bridge opens on what Mandarin plays on it: the album's cover, the track, its artist and album, the format the DAC is fed ("24-bit / 192 kHz", "DSD128") and the DAC it plays to. Nothing to tap: Mandarin chooses what plays. Until Mandarin has played something on it, it shows how to set the Bridge up. Its settings are behind the cog at the top left, and Back returns to Now Playing
- New - MQA passthrough (Android): an MQA track Mandarin sends untouched, to a DAC set to This DAC decodes MQA in Mandarin's Audio Devices, is played with no software volume, so the DAC is fed the file's samples with MQA's signalling intact. The DAC decodes and unfolds MQA; the Bridge doesn't. The Linux Bridge and the Pi's never change the samples
- New - The Linux Bridge and the Raspberry Pi's record exactly what they feed the DAC, for Mandarin's bit-perfect check and SQ-tool, as the Android Bridge does
- Changed - Every Bridge's lines are in Mandarin's one log, under its name; on Mandarin OS the box's own Bridge writes straight into it and keeps no log files of its own
- Fixed - The Linux Bridge updates itself on Mandarin OS and on other computers with systemd 256 or later (Debian 13, Ubuntu 24.10 and later), where it failed with "Permission denied"; installed again, it keeps who it is to Mandarin and its settings. An update a computer won't run says what to do
- Improved - Mandarin Bridge is 0.3.15

## v0.3.14

- Changed - Mandarin's one log (item 425): every Bridge's lines are in Mandarin's one log under its name, "[bridge <its name>]", with the time each was said, fetched by the server every minute (none taken twice, a server restarting included). On Mandarin OS 0.1.9 the Linux Bridge on the box keeps no log files of its own (those from before deleted), says each line on standard error with where it came from, which the box writes into its one log (the shared folder's Logs), and its /dac.json names no log, so the server doesn't fetch the same lines again. Anywhere else a Bridge keeps its lines as before until the server has them
- Improved - Mandarin Bridge is 0.3.14

## v0.3.13

- New - an MQA track Mandarin sends untouched to a DAC that decodes MQA (Audio Devices' This DAC decodes MQA, item 418) is played by the Android Bridge with no software volume: its request says so (X-Mandarin-Untouched), and as it becomes the track playing the USB driver's gain is 1 whatever the slider, so the DAC is fed the file's samples, MQA's signalling in them intact; muted, it is silent as ever. A DAC with its own volume or fixed volume was never scaled. The Linux Bridge (and the Pi's) never scales anything
- Improved - Mandarin Bridge is 0.3.13

## v0.3.12

- Fixed - the Linux Bridge couldn't update itself on Mandarin OS, or on any computer with systemd 256 or newer (Debian 13, Ubuntu 24.10 and later): "The update couldn't be installed: mandarin-bridge couldn't be run (ErrorStartingProcess, …, Permission denied)", with the download, its checksum and its signature all good (item 415). Its service ran as a DynamicUser, and from systemd 256 a DynamicUser's data folder is mounted so nothing in it can be run, the update the Bridge fetches into it included. It runs as a user of its own now, mandarin-bridge, which install.sh makes, with the same limits as before (the system read-only but for its data folder, its own /tmp, no new privileges). Installed again, a Bridge keeps its data folder (who it is to Mandarin, its settings, its logs): install.sh makes it the Bridge's (a DynamicUser's is nobody's, which systemd would still mount so nothing in it runs), and systemd moves it back from /var/lib/private. On Mandarin OS, Mandarin OS 0.1.7 does the same for the Bridge already installed. The Raspberry Pi image's Bridge runs as root, as it always has
- Improved - an update a computer won't run from the Bridge's data folder says so, and what to do (on Mandarin OS, update Mandarin OS; elsewhere, run the install line again), in place of .NET's "ErrorStartingProcess"
- Improved - Mandarin Bridge is 0.3.12

## v0.3.11

- New - the Linux Bridge (and the Pi's) records what it feeds the DAC for Mandarin's bit-perfect check and SQ-tool (item 412), as the Android Bridge does: the same /capture (a recording in one piece of up to two minutes, or a whole track in parts from the track played again), the same WAV and sidecar. The bytes are those Mandarin's audio engine hands ALSA for the DAC, after every conversion it makes: its 32-bit words, DoP under its markers, native DSD words either way round. Made only when asked, written on a thread of its own so a slow disk never holds the music up, kept in the Bridge's own data folder and let go as Mandarin fetches it. Before, Mandarin told a Linux Bridge's room to update an app that had no recording to update to
- Improved - Mandarin Bridge is 0.3.11

## v0.3.10

- Fixed - the Linux Bridge's update failed where systemd runs it (the Linux installer's service, Mandarin OS's): it has no HOME there, so .NET couldn't open its certificate stores and couldn't connect to GitHub securely, and its fallback, curl, failed as well, said only as "tar couldn't be run". With no HOME its data folder is its home now (and the installer's service sets it), so it connects as it should; and a program it can't start says which and why
- Improved - Mandarin Bridge is 0.3.10

## v0.3.9

- Improved - its log is always kept, as Mandarin's server keeps its own: in files that roll in its data folder (Logs/MandarinBridge_log.txt, then .01 to .10 older), each opening with which Bridge it is and each line dated in UTC with its level, so a restart, an update or a crash loses none of it. Before, the Linux Bridge and the Pi's kept their last 2,000 lines in memory alone, and the Android Bridge only what Android still held of the run. A crash is in it with its stack. Mandarin's server now keeps every Bridge's log beside its own too (item 389). Both Bridges
- Improved - Mandarin Bridge is 0.3.9

## v0.3.8

- Improved - security: the Linux Bridge (and the Pi's) installs an update only when it is signed with Mandarin's release key, now that there is one; an update replaced on GitHub, its checksum with it, is refused. A Bridge before 0.3.8 takes its update to 0.3.8 as before, and every one after it is checked (item 371)
- Improved - Mandarin Bridge is 0.3.8

## v0.3.7

- Fixed - a next track that couldn't be opened or read (a file gone, a stream refused) stopped the track playing there and then, with what was buffered of it: the next is read while this one plays, and its failure cut this one off. The track playing now plays out to its end, and the next's failure is said after it. The Linux Bridge and the Pi's
- Fixed - a DAC unplugged, or the network gone, was said to Mandarin as a track the DAC couldn't play, and Mandarin put the room's Output back to the last that played well. Each Bridge now says whether the track or the DAC failed: Mandarin keeps the Output for a DAC gone. Both Bridges
- Improved - Mandarin Bridge is 0.3.7

## v0.3.6

- Fixed - a Raspberry Pi just set up on Wi-Fi from its page could join the home network and then open its setup network again over it ("Mandarin Bridge Setup" back, the Pi gone from the home network) when NetworkManager took a few seconds joining: the setup network is now opened only where the Pi is still on no network
- Fixed - a Pi whose home network went for a minute (a router restarted) opened its setup network and stayed on it until someone joined the home network again from its page. It now closes it now and then for NetworkManager to join the home network it knows, and stays on it once it is back
- Fixed - security: a web page reaching a Bridge under its own site's name (DNS rebinding) passed its check of where a change comes from, the name and the page alike its own; a browser's change is now taken only under a name a home uses (an address, a bare name, .local, .lan, the tailnet's), as Mandarin's server takes one. Both Bridges
- Fixed - the Android Bridge stopped whenever any computer on the network sent it a request with a negative length; such a request is refused, and anything one request does wrong ends only that request
- Improved - Mandarin Bridge is 0.3.6

## v0.3.5

- Fixed - the Linux Bridge (and the Pi's) couldn't update where .NET's secure connection to GitHub failed before GitHub's certificate was seen: a DietPi's said "GitHub couldn't be reached (SecureConnectionError)" every time, though curl on the same computer (the install line's) fetched GitHub's releases. It now says what .NET said, and fetches with curl instead; the download is checked against its checksum (and signature) as before. A certificate refused (a wrong clock, missing certificates, an answer not GitHub's) is still said in words, and never fetched around (item 385)
- Fixed - installed again by hand, a Linux Bridge could go on running an older update it had fetched itself (kept in its data folder, run in place of the program installed). install.sh now clears it, and the Bridge never hands over to an update older than itself (item 385)
- Improved - Mandarin Bridge is 0.3.5

## v0.3.4

- Fixed - the Linux Bridge (and the Pi's) took an update the checksum beside it agreed with, which whoever could replace the release could replace with it (the security audit's ninth finding). Each Linux build is now signed with Mandarin's release key, its signature in the sidecar, and once a Bridge carries the key's public half it installs only a build signed with it, saying so where one isn't (item 371)
- Improved - Mandarin Bridge is 0.3.4

## v0.3.3

- Fixed - an update that couldn't make a secure connection to GitHub said only "GitHub couldn't be reached (SecureConnectionError)". It now says why: GitHub's certificate not valid on the computer's date, its clock wrong (a Raspberry Pi has no clock of its own, and one that hasn't set its time sees GitHub's certificate as not valid yet), with where to set it to sync; the computer's certificates missing or out of date, with the line that installs them again; or the answer not GitHub's (item 359)
- Improved - Mandarin Bridge is 0.3.3

## v0.3.2

- Fixed - the Bridge's port took changes from anything: it has no sign-in (a Pi just flashed has no Mandarin to sign in to), and it read any request's body as JSON, so a web page open in a browser on the home network could, with a plain form's POST and without the browser asking first, rename it, change its DAC or DSD mode, move a Raspberry Pi to another Wi-Fi network, start a recording of what the DAC is fed, or have a Linux or Pi Bridge install an older release. Now a change is taken only as JSON (application/json), which a page on another site can't send without the browser asking first, and the Bridge never says yes, and never from another site where the browser names where it comes from. Mandarin and the Bridge's own page send both already (item 352)
- Fixed - an update is never to a release older than the one running, on Android, Linux and the Pi: an older one may lack what a newer one fixed (item 352)
- Improved - Mandarin Bridge is 0.3.2

## v0.3.1

- Fixed - the Linux Bridge (and the Pi's) couldn't be updated from Mandarin's Settings → Updates: it asked GitHub without a User-Agent, which GitHub refuses. It now names itself, and an update that fails says why in words (item 327). A Bridge installed before this is installed again by hand once
- Improved - Mandarin Bridge is 0.3.1

## v0.3.0

- Fixed - the Linux Bridge (and the Pi's) sent DSD as DoP to a DAC that Linux offers native DSD: Linux 6.x lists a raw-DSD altset as "Format: SPECIAL DSD_U32_BE", and the Bridge read only the line's first word; it now reads every format the line names, native DSD up to DSD512 (item 325)
- New - the Linux Bridge (and the Pi's) says when the computer's kernel holds back a DAC's native DSD (item 323): it reads the DAC's USB descriptor, and where it says native DSD (as Mandarin Bridge for Android reads and plays it) and the kernel offers only PCM, so that DSD goes as DoP, its page, its log and /dac.json give the modprobe line that has the kernel offer it (`options snd-usb-audio vid=… pid=… quirk_flags=0x8000`, QUIRK_FLAG_DSD_RAW for that DAC alone)
- New - the Bridge is played one continuous stream of PCM by Mandarin over SlimProto (item 322): Mandarin decodes each track (and upsamples it, where its Output says) and sends the samples alone, one track on into the next while they are of one rate and depth, the format said in SlimProto's strm; the Bridge only plays what comes, its DAC never let go between tracks. Its hello says it takes it (ContinuousPcm=1); Mandarin tells it each track as it comes to it, for its screen, notification and page. A DSD track still comes as its file
- New - a change of rate between two tracks (16/44.1 after 24/96, PCM after DSD) is given half a second of silence at the new rate before the music, so the DAC settles without a click; the same rate, nothing between them, as before (item 322)
- Fixed - the Android Bridge was a new device to Mandarin each time its app was installed again (its identity made at random): it is now made from the device's Android ID, the same for the app on that device after a reinstall (item 321)
- New - the Android Bridge is a SlimProto player (as Squeezelite is), where it was a UPnP renderer: it finds Mandarin on the network by itself (port 3483), connects, and plays what Mandarin sends it, one track on into the next, gapless, as before. Its hello tells Mandarin its DAC's highest rate and where its own page is, so Mandarin reads its DAC (/dac.json), offers its updates and reads its log as before (item 315)
- Improved - Mandarin keeps what it knew of the Bridge as a UPnP renderer: the name you gave it, switched on or off, and its settings (item 315)
- Improved - the screen says whether Mandarin has been found, at which address, and when it was last heard from; Restart the Bridge and the rest say "the Bridge" where they said "the renderer" (item 315)
- Improved - UPnP is gone from the Android Bridge: no description, no SOAP control, no events, no SSDP (item 315)
- New - the Linux Bridge, and the Raspberry Pi's, are SlimProto players too: they find Mandarin on the network by themselves, or are pointed at it (`--server <address>`), and play through Mandarin's audio engine as before, gapless, bit-perfect; Mandarin keeps the name and settings it had for them as UPnP renderers. Their page says which Mandarin plays them and when it was last heard from. UPnP is gone from them as well (item 316)
- Improved - Mandarin Bridge is 0.3.0

## v0.2.3

- Fixed - the Android Bridge let go of the DAC between two tracks and took it again (35 ms, the DAC locking again to DSD256), dropping the last of the track before and starting DoP's marker over: now a track that goes to the DAC as the one before did follows on in the same stream, gapless, as the Mandarin app's USB direct does too (item 304)
- Improved - Mandarin Bridge is 0.2.3, on Android, Linux and the Raspberry Pi alike

## v0.2.2

- Fixed - Google Play Protect called the Android Bridge harmful: it could install its own update without asking. An update from Mandarin is a notification on the device now, whose tap downloads it in the browser, and Android's installer asks; the Bridge holds no permission to install apps (item 297)
- Improved - Mandarin Bridge is 0.2.2, on Android, Linux and the Raspberry Pi alike

## v0.2.1

- Improved - Mandarin Bridge is 0.2.1, on Android, Linux and the Raspberry Pi alike: the Linux Bridge (and the Pi's) takes the same version as the app, where it said the server's
- Improved - the app is Mandarin Bridge (it was Mandarin USB): the name on the screen and on the network, the APK (Mandarin-Bridge-<version>.apk) and its test build (the test-bridge pre-release); it installs over Mandarin USB and keeps its settings, and Mandarin knows an app not yet updated as the same renderer
- New - a recording of exactly what the DAC is fed, on request (POST /capture, then /capture.wav and its sidecar): the evidence for Mandarin's bit-perfect check, written as SQ-tool writes a USB capture
- Fixed - the driver from Mandarin's dev (its PR 602): every sample reaches the DAC as it is; a 24-bit sample went one step low in a 32-bit slot, and a 32-bit stream lost its lowest 8 bits
- Improved - Mandarin sets the renderer up from the DAC alone (with Mandarin's change on dev): /dac.json's depths are every one the renderer takes, up to the DAC's widest format (16-bit tracks for an SMSL SU-1, whose formats are 24 and 32), the DAC's own formats under dac_bits; and any change to what is said of the DAC (its depths, DSD mode, volume control, fixed) is a new description address, announced at once, not only a change of rates
- New - the app is a UPnP MediaRenderer: no sign-in; Mandarin (or any control point) finds it on the network and plays to it, gapless, with events; the Mandarin-zone protocol of 0.1.0 is gone
- New - what the DAC takes is advertised: a raw-PCM ProtocolInfo entry per sample rate (Mandarin reads them), the containers Mandarin sends, DSD where the DAC takes it; everything, and what plays now, at /dac.json; a DAC plugged in or taken out is announced afresh
- Fixed - on a FiiO R7 the driver took the R7's own DAC, which sits on a USB bridge inside and is listed first, never the DAC on the port: the DAC plugged in is chosen by itself now, and the screen offers the choice when there is more than one (the driver from Mandarin's session branch until that lands on dev)
- Fixed - /dac.json and the root page answered "Player is accessed on the wrong thread": the player's state is read on its own thread now, so Mandarin's read of the DAC's capabilities and the ✓ work
- Fixed - nothing played on the R7: the sink that refuses Android's mixer claimed every format, so ExoPlayer skipped the FLAC decoder and handed the USB driver raw FLAC; it claims raw PCM only now
- New - the device is held awake (CPU, Wi-Fi, multicast) while the renderer runs; the screen may go off
- New - start with the device, keep the screen on while in front, and a one-tap request to leave Android's battery optimisation
- New - the DAC's page: what it takes, what it is being fed, DSD mode, fixed volume, the volume limit, diagnostics to copy
- New - the driver and Mandarin's core module copied verbatim from Mandarin (`mandarin/`), with a nightly workflow that copies them afresh, builds, and opens a pull request when they changed
