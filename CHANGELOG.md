# Changelog

## Unreleased

- Fixed - Stats keeps every album heard in a database of its own (stats.db, beside the library's): its names, genres, tracks and cover, whatever later leaves the library (Clean up, a Spotify or Qobuz account removed, its folder gone). An album no longer in the library keeps its cover and its plays heard all through on Stats, in Your year in music and in Listening History, instead of a blank square. Albums already gone get the cover of the same album in the library, else one from MusicBrainz (the Cover Art Archive), looked for once. An album id the library has since given another album no longer counts that album's plays. stats.db goes into backups with the database and comes back with a restore

## v1.4.3

The Library's filter finds a band without its leading "The". With Mandarin OS 0.1.28 and Mandarin Bridge 0.3.36.

**What's fixed**

- Fixed - The Library's filter finds a band without its leading "The": "last din" finds The Last Dinner Party

### Every change

- Fixed - The Library's filter finds a band without its leading "The": "last din" finds The Last Dinner Party, as "the last din" did, on the app and the web page, and each artist of a shared credit too ("national" finds Phoebe Bridgers & The National). Before, an artist was matched only from the start of its whole name; an album's title already was found without its "The". Only a leading "The" is left out of an artist's name, and the filter still matches from the start of a name or title.

## v1.4.2

Mandarin Bridge plays as a Roon endpoint does: one continuous stream made by the server, its volume too, DSD natively and gapless, and the queue and playback behave as in Lyrion Music Server. With Mandarin OS 0.1.28 and Mandarin Bridge 0.3.36.

**What's new**

- New - DSD in a Mandarin Bridge's continuous stream, as Roon sends it: its bits untouched, natively or as DoP, a DSD album gapless, and a move within a DSD track now plays from there
- New - A Mandarin Bridge's volume (Linux, Pi and Android) is made by the server in its stream; a move of the slider is still heard at once

**What's changed**

- Changed - A Mandarin Bridge holds 10 seconds of the stream, and goes silent at once when the server goes
- Changed - The queue edited in a track's last seconds plays on into the new next without a gap, nothing heard again
- Changed - Queue and playback as in Lyrion Music Server: a queue edit reaches the player at once, paused too; Add to queue and Play next never start a room; a seek when stopped does nothing, and paused stays paused; Previous at the start of the first track goes to the last
- Changed - A player that was playing when the server stopped plays on once it is back; a Bridge that goes away plays on when it is back only if music was playing; while it is away, Pause, Stop and queue edits work

**What's fixed**

- Fixed - A track taken out of the queue is no longer heard on a Bridge or Squeezelite that already had it
- Fixed - Taking out the track a paused room is on keeps it silent
- Fixed - Pause while a track is still starting is kept
- Fixed - Random albums' Refresh gives a new order every time
- Fixed - The queue's select bar stays in sight while picking tracks

### Every change

- Changed - DSD to a Mandarin Bridge (Linux, Pi, Android) goes in its continuous stream, as Roon sends DSD to its endpoints: the server unpacks each DSD track's bits out of its file (DSF or DFF) and sends them one track on into the next while they are of one rate, as it sends PCM, and the Bridge hands them to the DAC untouched, natively where the DAC takes it at that rate, else as DoP. A DSD album is gapless: the DAC is no longer let go and opened again between tracks, and DoP's markers carry on from one track to the next. No volume is made in DSD (its bits can't be scaled without making them PCM): the DAC's own, as before. A track at another rate, or PCM, begins a run of its own. Moving within a DSD track on a Bridge, refused before, now plays it from there; the queue edited in its last seconds is met as for PCM. DSD made from PCM and multichannel DSD go as their files, as before; a Squeezelite is sent DSD as before. Needs Mandarin Bridge 0.3.36 (item 726)
- Changed - The queue edited in the last seconds of a track (the track after it taken out, moved or another put next) is heard on a Mandarin Bridge without a gap and with nothing heard again, as Roon plays to its endpoints: the stream to the Bridge is continuous, and where the Bridge already holds the start of the track that was to follow, the server tells it the exact sample the track playing ends on; the Bridge lets go of what it holds from there, plays the track to its last sample, then the new next. Before, the track playing was begun again from where it was. Only too late, in its last moment (on Android its last seconds), the new next is begun from its start. Needs Mandarin Bridge 0.3.35 (Linux, the Pi's and Android); an older Bridge, Squeezelite and UPnP go on as before
- Changed - A queue edit (a track added, put next, taken out or moved) is told to a Squeezelite or Mandarin Bridge at once, paused too, as Lyrion Music Server drops the track it has streamed ahead in any state. Before, it was told only while the room played: paused, a track taken out could still be heard after the one paused, once Play was pressed. A Squeezelite 2.0 or later now drops what it holds after the track playing without touching that track (its flush, as LMS asks it), where it was given that track again from where it was, a moment's gap; one before 2.0 still is, its flush stopping the track playing too. Also fixed: a paused Squeezelite, or one waiting for Play, was given the track after its own to start at once, which a Squeezelite starts playing by; it is now given it only while it plays. UPnP renderers are left as they were.
- Changed - While a Mandarin Bridge is away (updating itself, its power cut), its room takes Pause, Stop and the queue's edits that play nothing (add, play next, remove, move, clear), as Lyrion Music Server does for a player away. Any of them cancels its playing on by itself when it is back: it waits for Play. Before, each was refused ("isn't on the network"), and a Bridge that went while playing played on when it was back whatever was asked meanwhile. Play, Next, Previous and a seek are still refused while it is away.
- Changed - A Squeezelite or Mandarin Bridge playing when the server stopped (an update, a restart) plays on by itself once the server and the player are back, as Lyrion Music Server resumes its players at power-on: its track, from where it was last kept (kept every ten seconds, so a few seconds may be heard again; none are skipped). A room that was paused or stopped stays silent, a UPnP renderer is left as it is found (it keeps its own state: stopped there, it stays stopped), and anything asked of the room before its player is back (Play, Pause, Stop, a seek, a queue edit) is what it does instead. Within ten minutes, as a Bridge back. A Squeezelite or Mandarin Bridge told to play and sought at once (as Play on a list held at a place) now starts from there; before, it waited, loading, for ever.
- Fixed - Two tests of a slow Squeezelite paused or stopped as it starts (item 739) could fail on a busy machine, turning dev's checks red now and then: the fake player's 2-second track could end before the pause reached it. They play a 30-second track now. Nothing changes in Mandarin itself.
- Changed - Previous in the first 5 seconds of the first track goes to the last track, as in Lyrion Music Server; before, it began the first track again. Later in a track it still begins it again, and a queue of one track is begun again. On every player: Mandarin Bridge, Squeezelite, UPnP, Sonos and the phone
- Fixed - A Squeezelite paused or stopped in the moment after it was told to start (its answer still on its way, as over a slow network) could read as playing: a stopped one stayed so, and a queue edit then played on. What it says of a stream it was told to stop is now set aside, a pause is kept until it says it has paused, and what the server tells it goes in the order it was decided
- Changed - Add to queue and Play next never start a room, as in Lyrion Music Server: added to an empty queue, the music waits on its first track, stopped, for Play. Before, an add to an empty queue played at once. Only Play now plays straight away; Random Album Radio switched on in a silent room still starts it, and a Sonos speaker playing something else is no longer switched to its queue by an add
- Fixed - Random albums' Refresh could give back the same albums in the same order: the order was made by adding the seed to each album's name, so names alike kept their places, a dozen albums could come in only some 300 orders, and about one Refresh in two hundred changed nothing. Each seed now gives an order of its own (Random albums, a random sort of albums or artists)
- Fixed - Pause pressed while a Bridge or a Squeezelite was still starting the track it was told to play (buffering it, or told to go on and not yet heard) was forgotten: the room played by itself a moment after it was paused, or said it was playing when it wasn't. Now it stays paused, as in Lyrion Music Server, and Play starts it
- Fixed - A seek (the position slider) in a room that was stopped started it playing, and in a paused device playing an album as one stream it played too. Now as in Lyrion Music Server: stopped, a seek does nothing; paused, the room stays paused at the place sought to, and Play carries on from there
- Fixed - Taking the track a room is on out of the queue started the next one playing even when the room was paused or stopped: after an update, a Bridge's room paused, the album it was on removed, the next album played by itself with nobody listening. Now it is as in Lyrion Music Server: playing, the room plays on from the next; paused or stopped, it stays silent on the next, and Play starts it from its start
- Changed - The volume of Mandarin Bridge for Android is made by the server, in the stream it sends, as for the Pi's: the Bridge hands its DAC what comes, the DAC's own volume at its top. Each Bridge keeps its own curve: Android's the loudness curve its DAC's volume had (10% at −60 dB), the Pi's straight. A move of the slider is still heard at once, the seconds the Bridge holds scaled by the difference. Its Fixed volume, volume limit and start-up volume are set in Settings → Audio Devices, as the Pi's are, and its own screen shows them; met for the first time it keeps the limit it had (80), so it plays no quieter at its top. A DSD track plays at the DAC's own volume (Bridge 0.3.34)
- Fixed - A Mandarin Bridge that goes away, to update itself say, leaves its room paused where it was heard, that track and how far into it. When it is back, if music was playing when it went, it plays on from there by itself (where it is back within ten minutes); a room that was paused or stopped stays so until Play. The queue came back an album early after the Bridge and then the server updated (Billy F Gibbons had been playing, and the album before started again), and with the Bridge back the room had moved on to the next track by itself
- Changed - The volume of a Mandarin Bridge on Linux or the Pi is made by the server, in the stream it sends, as Roon does: the Bridge hands the DAC what comes. A move of the slider is still heard at once, the seconds the Bridge holds being scaled by the difference until the new level reaches the DAC. Runs to such a Bridge are made 32-bit so nothing of a quiet track is lost (Bridge 0.3.33)
- Changed - A Mandarin Bridge holds 10 seconds of Mandarin's stream ahead of its DAC, where it held minutes, so it plays the stream as the server sends it, as a Roon endpoint does; when the server goes away (an update, a restart) the Bridge goes silent at once instead of playing on for minutes (Bridge 0.3.32)
- Fixed - A track taken out of the queue is no longer heard on a Mandarin Bridge or Squeezelite player that already had it: the track playing carries on from where it is, a moment's pause, and what the queue now says follows it. The Kaiser Chiefs taken out went on playing while the screens said Mansun
- Fixed - In the queue, picking tracks: the bar with the count, ⋯ and Done stays under the tabs as the list scrolls, the queue going under it, so more can be picked further down and acted on without scrolling back up

## v1.4.1

Your year in music plays the season's scenes behind its cards, gains a Halloween look, and exports as a video or a PDF. With Mandarin OS 0.1.28 and Mandarin Bridge 0.3.31.

**What's new**

- New - Scenes behind Your year in music's cards: snowmen in a snowball fight and Santa's sleigh at Christmas; icicles, frost, the northern lights, a skater, a robin and a snowman being built in winter; flowers, butterflies and a rainbow after a shower in spring; waves, gulls and a beach ball in summer; gusts of leaves, a squirrel and geese in autumn
- New - A Halloween look, 15 to 31 October: jack-o'-lanterns, ghosts and bats under a big moon
- New - Export video (the whole report as it plays, saved to Movies) and Export PDF (a page a card, saved to Download) on the summary card
- New - A bin beside each saved report on Stats, asking before it deletes

**What's changed**

- Changed - Report shows a report without saving it; Save at the top saves it
- Changed - Nothing is saved by itself on 24 December: Home's Stats tile opens a new report until 6 January

### Every change

- Changed - Your year in music: Report shows the report without keeping it; Save at the top keeps it. The summary card's button is now Save picture
- New - A bin beside each saved report on Stats, asking before it deletes
- Changed - Nothing is saved by itself on 24 December: from then to 6 January Home's Stats tile opens a new report, kept only if you save it
- New - Your year in music has scenes behind its cards: snowmen in a snowball fight and Santa's sleigh at Christmas; icicles, frost, the northern lights, a skater, a robin and a snowman being built in winter; flowers opening, butterflies and a shower with a rainbow in spring; waves, gulls and a beach ball in summer; gusts of leaves, a squirrel and geese in autumn
- New - A Halloween look, 15 to 31 October: jack-o'-lanterns, ghosts and bats under a big moon
- New - Your year in music exported from its summary card: Export video films the whole report as it plays, animations and all (about 45 seconds, saved to Movies/Mandarin); Export PDF makes each card a page (saved to Download/Mandarin)
- Fixed - The Christmas snowmen no longer show a ring round each ball

## v1.4.0

Spotify joins your library (work in progress, 99.5% working), Mandarin OS rips CDs, and Stats and Your year in music arrive. With Mandarin OS 0.1.28 and Mandarin Bridge 0.3.31.

**What's new**

- New - Spotify (work in progress, 99.5% working): sign in, and your saved albums join the library; tracks play bit for bit in any room and on the phone, at home and away
- New - CD ripping on Mandarin OS: a CD is ripped as it goes in, checked with AccurateRip, tagged from MusicBrainz and filed in `CD Rips` or a folder you choose; Held CDs in Settings → Music folders
- New - Stats: minutes listened, albums, genres and your top 10, for this year or all time
- New - Your year in music: seven animated cards, with a card to share
- New - A volume limit for every audio device
- New - Mandarin Bridge OS for Raspberry Pi 4 and 5: flash the card, plug in the DAC and Ethernet, power on
- New - A software volume on Mandarin Bridge for Linux and the Pi

**What's changed**

- Changed - The bar along the foot is Home, Search, Settings
- Changed - A device's DSP section folds away while DSP is off
- Changed - Spotify plays in one room at a time

**What's fixed**

- Fixed - A Squeezelite player or Mandarin Bridge no longer goes to 100% after an update
- Fixed - A USB DAC slow to start no longer stops the track
- Fixed - A Bridge's progress no longer runs ahead before the sound starts
- Fixed - Android Auto carries on where it stopped when plugged back in
- Fixed - Smart Picks and Your year in music's buttons work first time

### Every change


- Fixed - A Spotify track proved 16-bit is said 16-bit (item 717): its signal path's source said "FLAC 16-bit 44.1 kHz, bit for bit from Spotify's player", while Now playing said "FLAC 24/44.1 kHz · as it is ✓", its output "FLAC 24/44.1 kHz" and the DAC "the 24-bit samples padded to 32 bits". Spotify's 16-bit samples go as they came in 24-bit FLAC; Now playing now says "FLAC 16/44.1 kHz · as it is", the output "Spotify's 16-bit samples as they came, in FLAC 24/44.1 kHz", and the DAC "the 16-bit samples padded to 32 bits". The same for Spotify Connect's stream. Nothing of the sound changed.
- Improved - A Spotify track being made is heard about 3 seconds sooner (item 715): its sound reached a room's Bridge 3.5 s after Soloist first played it, as the FLAC made of it was written in blocks of 256 KB and read ten frames ahead. It is now written frame by frame, in smaller frames, as away's Opus already is: what is heard is within half a second of what is made. The samples are the same (FLAC keeps every one); every other track is made as before.
- Fixed - A DAC slow to start no longer stops the track (item 716): a USB DAC on Mandarin Bridge that took no samples for about half a second after a track started gave "the device stopped: Input/output error", and the track stopped a second in, playing only when started again. Mandarin's audio engine (the Bridge's, and this server's own sound devices) now starts the DAC again and carries on from where it was, nothing lost, three times at most within ten seconds. Mandarin Bridge 0.3.31.
- Improved - A Spotify track waits less for its sound server (item 714): each Spotify track is played by a Spotify player of its own into a private sound server, and that sound server was started for it as you pressed play. One is now kept ready, so the track starts its player at once; another is made ready as each is taken and as a Spotify album's page opens, and one left unused for ten minutes is stopped. The log now says, for each track, how long its first sound took and how much of that was the sound server and how much the Spotify player.
- Improved - A Spotify album starts sooner when you press play (item 713): Spotify gives no file, only its player's sound, a few seconds after its player has started and signed in, where a Qobuz track starts at once. Opening a Spotify album's page in the app now has its first track made there and then, so Play reads a track already made, or well under way. It counts as a play of that track on your Spotify account. Nothing is made while a room plays Spotify, or where Spotify Connect isn't set up; opening another Spotify album has its first track made in place of the last, and anything you play goes first.
- Improved - The next Spotify track is made as soon as the one playing is (item 710): Spotify makes one track at a time, a little faster than it plays. A play made its first track and the one after ahead, but every track after those was made only when the speaker asked for it at the track change, and Soloist then took seconds to start: silence between tracks. Now, once the playing track is made whole, the next Spotify track in its queue is made straight away, so it is ready (or well under way) when the speaker comes to it.
- Fixed - A Mandarin Bridge's progress no longer runs ahead before the sound starts, then goes back (item 712): told to play, the Bridge says so at once, before any of the track is heard, and Mandarin took that as playing and moved the position on from there. A Spotify track being made takes a few seconds to be heard, so the app's progress ran those seconds ahead, then went back to the start as the sound began. Until the Bridge is heard, its room now says it is loading, at 0 s; from then on it is playing, its position the Bridge's own. How long each track took from being set to being heard is in the log.
- Added - A software volume on Mandarin Bridge for Linux and the Pi's (item 711): the Bridge played at full scale whatever the slider said, and its "Fixed volume" switch and the volume limit did nothing on it. A Bridge's volume is now Mandarin's slider, on by default, held at a volume limit of 40% by default, and it starts at 10% when it has just started (powered on, updated; Mandarin restarting keeps the volume it had). On its page under Settings → Audio Devices: Fixed volume (on for full scale, the samples untouched, as before), Volume limit, and a new Start-up volume, for a Squeezelite player too. The Bridge's own page, headless on the Pi as well, shows the three, read only, with the level it plays at now, so it can be checked against Mandarin's. Mandarin Bridge 0.3.30.
- Fixed - A Spotify album playing in a room is no longer cut short or held up by another device asking for a Spotify track (item 709): Spotify makes one track at a time, and a phone still fetching ahead from a Spotify list it no longer played took that making from the room. The room's track stopped part way, and the next one, which should have been made while the last played, wasn't, so it started late. While a room plays Spotify, a Spotify track that no playing room has in its queue is turned away before it is made (said once in the log), and the room's making goes on.
- Improved - A Spotify track away from home starts on a head start (item 708): Soloist makes a Spotify track only a little faster than it plays, so what the phone held of it grew by a tenth of a second each second, and started on the second and a half any track starts on, the first hiccup of a mobile network stopped it. Away, a Spotify track now starts once six seconds of it are held, and carries on after a stall once ten are, enough to ride out a dropout of as long. At home, and every other track, as before.
- Changed - Spotify plays in one room at a time, and says so (item 707): Spotify makes one track at a time for an account, so Spotify started in a second room (or on the phone) while another played it took the making from it, and both rooms' tracks were cut short, skipped and started again. Playing a Spotify track now while another room plays Spotify is answered "Spotify is playing in Lounge"; on an album's page the app asks "Play it here instead?", and Yes stops it there and plays it here. Your own music, Qobuz and Tidal, and Spotify queued after what plays, are as ever.
- Changed - Mandarin Bridge for Raspberry Pi is a card of its own, Mandarin Bridge OS (item 706), as Verox or Roon Bridge are: flash it, plug in the DAC and an Ethernet cable, power on, and Mandarin finds it. Nothing on it but the Bridge, its audio engine and ffmpeg, on Debian 13 with Raspberry Pi's own kernels and firmware: no screen output, no web page (the Bridge runs `--headless`), no login of any kind (root locked, no SSH, no login prompt), Wi-Fi and Bluetooth off, a firewall letting in only Mandarin's port from the home network. Its system is read-only, so pulling the power can't harm the card; what the Bridge keeps is on a partition of its own. It updates from Mandarin's Settings → Updates and its log is in Mandarin's. For a Raspberry Pi 4 or 5 (and the 400, 500, CM4 and CM5); the Raspberry Pi OS card it replaces (with its Now Playing screen on HDMI) is no longer made, and a Pi flashed with it goes on working and updating.
- Fixed - Mandarin's log says why Spotify Connect doesn't finish signing in (item 705): choosing Mandarin in the Spotify app's devices did nothing on a freshly installed Mandarin OS, and the log kept only Soloist's errors. Until Soloist is signed in, everything it says (the Spotify app reaching it, its sign-in) is in the log too, the account's name hidden; once signed in, only its errors again.
- Fixed - Spotify albums away from home no longer come as a garbled mess (item 704, bringing back item 605): as one track played, the phone fetched the next ahead into its cache, and Spotify, which plays one track at a time, stopped the playing one for it; the phone fetched it again from where it had got to, out of a new making. The playing track is now made to its end first, and the next waits for it.
- Fixed - A Spotify track plays on the phone away from home (item 703, bringing back item 603): asked for as Opus, it was made whole before any of it was sent, but Soloist makes a Spotify track only as fast as it plays, so nothing came for minutes, and the phone, which gives up after 8 seconds of nothing, started it again every few seconds, silent. Its Opus is now sent as it is made, from the first second, by the same chain as any Opus away (+3 dB in its header), and kept once whole, so playing it again is at once and the signal path confirms what the phone got.
- Fixed - Spotify's samples found back from the volume Soloist sets (item 702, bringing back item 601): Soloist sets its stream to one step under 100%, and its sound server scaled every sample by that, −0.0004 dB: inaudible, but not Spotify's (a 16-bit −2 came as 0xFFFE0006, the signal path amber, "not shown to reach Mandarin bit for bit"). Each sample so scaled lands on a value of its own, so Mandarin puts back Spotify's exactly, for a track played by itself and for Spotify Connect, and the signal path goes green once proved (the log says when they were put back). A sample that is still not Spotify's is said in the log the moment it is seen, not only once the track has been made
- Fixed - Spotify tracks are carried bit for bit, and the signal path says so (item 701, bringing back item 596): a sound server converting through floats writes Spotify's 24-bit samples scaled by 2^31 − 1, and a 24-bit FLAC keeps only their top 24 bits, a step below Spotify's own on every sample above half scale. Mandarin now puts each back as Spotify has it, for a track played by itself and for Spotify Connect. And a Spotify track made into FLAC at its own rate and depth was dithered, as a track brought down to fewer bits is, which moved samples a step at random: it is now made exact, with no dither. Each track's samples are proved as they are made, and the log says what they showed. The signal path's source and output are green ("bit for bit from Spotify's player", "Spotify's samples as they came") once half a second of its sound proves it, sent at 44.1 kHz and the depth proved or deeper with nothing done to it; until then they are pending, not amber
- Fixed - Spotify albums have genres, on the album page and the share card (item 700, bringing back item 597): Spotify gives an album none, and gives Mandarin's app no artist's genres either, so every Spotify album was without. Each now takes its artist's: those your own albums of that artist carry (files, Qobuz, Tidal), at once; else MusicBrainz's for the artist, looked up in the background an artist at a time (a request a second, shared with album identification) and kept, so the pages fill in as it goes
- Fixed - No gap between Spotify tracks on a Mandarin Bridge (item 699, bringing back item 595): a renderer is told its next track only once that track is whole, and a Spotify track is made as it plays, one at a time, so the next was never whole before the one playing ended. The Bridge's run ended with the one track and the next was started by hand some seven seconds after it fell silent. A Bridge reads its run as a stream, so a Spotify track is now told to it at once and made into its run the moment the one before has been made
- Fixed - Spotify's import says how far it is, and your albums fill the library as it goes (item 698, bringing back item 594): a large saved library (17,631 albums took 47 minutes) said only "Bringing your Spotify albums into the library…" for the whole of it, with nothing on the walls until the end, so it looked as if nothing was happening. Settings → Services → Spotify now says "Reading your saved albums on Spotify: 4,350 of 17,631…", then "Bringing your Spotify albums into the library: 2,000 of 17,631…", and the albums brought in so far are on the walls every couple of minutes (in the app)
- Fixed - Seeking in a streamed track, on a Mandarin Bridge and on the phone (item 697, bringing back item 592): a Bridge sent part way into a Spotify, Qobuz or Tidal track asks for it again from that point, which was refused; and the phone, whose player can't seek in a Spotify track while it is still being made, started it again (the app now asks for it from that point too, the position shown the track's own). A track already made is sent from that point in what was made; a Spotify track not made that far yet is played by Soloist from that point (sent there by its seek command, nothing from before it kept); Qobuz's and Tidal's at CD from the service's own copy. Tidal's hi-res, and Opus away, still can't be begun part way.
- Fixed - After a Spotify track had played to its end, every Spotify track after it was refused (item 696, bringing back item 593): once the track stopped, Soloist's sound server could write nothing more, and Mandarin waited on it for good, so the track never ended and nothing could stop it. The wait now ends: nothing for two seconds after the track is its end, and a track given way to stops at once.
- Fixed - Spotify tracks play to their end on a Mandarin Bridge and the phone (item 695, bringing back item 591): each track is made once by one Soloist run, which the track made ahead of play and the device's own fetch both read, where before each started Soloist and stopped the other; a device fetching the next track no longer stops the one playing; a track skipped from gives way at once. The track player goes by its own name on your Spotify account ("Mandarin (tracks)"), as Music Assistant's does, never Spotify Connect's, under which Spotify stopped it part way through. A track that ends short is never kept, and those kept short before are made again, so a three-minute track no longer plays for four seconds; the log says how far a track got and why it ended
- Fixed - Signing in to Spotify works while Spotify has Mandarin wait (item 694). A sign-in approved in Spotify's app during one of Spotify's holds was refused at its last step and left you signed out; now it is signed in at once, and your account's name and the saved albums' import follow by themselves when the hold ends.
- Changed - A device's DSP section folds away while DSP is off (item 693): only its switch and note show; turned on, the headphone profile, the parametric EQ, the headroom and the room correction show as they were kept.
- Changed - The row along the foot of the screen is Home, Search, Settings (item 692): Settings moves to the right, Home and Search one place to the left.
- New - A volume limit for every audio device (item 691): Settings → Audio Devices → the device → Volume limit. Mandarin never sets it above the limit, whoever asks (the slider, the steps, the phone's keys, a restart's kept volume); turned up past it with its own remote or app, a UPnP renderer, a Sonos room or a phone is set back to it. The volume slider still reads 0–100 and stops at a brass mark at the limit.
- Fixed - A Squeezelite player or Mandarin Bridge no longer goes to 100% when Mandarin is updated or restarted (item 690): the volume it was last set at is kept and given back as it connects; the first time after this update, the volume its queue was kept with.
- New - Spotify tracks play one by one, as Qobuz's do (item 689, bringing back item 588): a Spotify album plays and queues in any room and on the phone, among your own files, Qobuz and Tidal, each track made for where it goes as any track is (and as Opus 256 away from home). Mandarin's own Soloist plays each track by itself as Music Assistant does: Lossless, Spotify's normalisation off (Mandarin's levelling applies), the silence before and after it left out. Spotify plays one thing at a time for an account, so a track asked for now takes over from one being made, and only the next one is made ahead. It needs Spotify Connect set up and paired once (choose Mandarin in the Spotify app); before, a Spotify album played only through Spotify Connect and couldn't be queued
- New - Spotify is back (item 688, bringing back item 586): sign in from Settings → Services → Spotify, and your saved albums join the library beside your files, Qobuz and Tidal. Spotify can be a Home icon, as Qobuz and Tidal are (Settings → Home Screen): it shows your newest saved albums and opens Spotify's browser on Your albums, with New from artists you follow and search across all of Spotify. Spotify Connect through Soloist (your own Soloist API key), Lossless where your account has it, plays into the room you choose. Each Spotify album wears Spotify's mark on its cover and share card. Playing Spotify albums track by track through Mandarin comes back next, one item at a time
- Fixed - CD ripping: a disc whose first track starts without silence failed AccurateRip on track 1 and nothing was kept; track 1 is now checked as AccurateRip counts it.
- Fixed - Away, through Android Auto: plugging the car back in carried on the queue where it stopped, not from its first track.
- Fixed - Smart Picks: a pick you add shows ✓ Added, then Open, without leaving the screen.
- Fixed - Your year in music: Share card on the summary went back a card and Save did nothing; both buttons now work.
- New - Your year in music: a report like a year-in-review story, seven animated cards (minutes listened, your most played album on a spinning record, your top 10, genres, your months with your longest run and favourite time, and a summary to share or save as a picture), dressed for the time of year it is made: autumn leaves, winter snow, Christmas lights and snow, spring blossom or summer sun. Made on 24 December each year by itself (Home's Stats tile then names it and opens it), or at any time with Report on the Stats page; it covers the year so far (made 1–6 January, the year just ended). Every report is kept and listed on Stats to open again (item 683)
- Changed - Stats' most listened albums are now the ten most played, a play being the album heard end to end in one sitting (Qobuz and Tidal albums in the library too). Equal plays, the one played more often (less time between its plays) comes first, then the one played most recently; how long an album is no longer ranks it (item 682)
- New - Stats, from a tile at the foot of Home showing the last four albums played: minutes listened, albums played, albums played end to end, genres listened to, your most listened album and genres, for this year or all time (item 681)
- New - Mandarin OS rips an audio CD as it goes in: every track read by cdparanoia's secure read, put right for the drive's read offset (found from AccurateRip on the first disc it knows, then kept), checked against AccurateRip, saved as FLAC level 8 checked as it is written, and the disc ejected. A track that fails is read once more; a disc with a track failing twice keeps nothing, and the log says which and why. Rips are kept in the data folder for now: where they go, their full tags and covers come next (CD-2)
- New - A ripped CD is looked up on MusicBrainz by its disc ID and filed as its album: full tags in every file (album, artists, track and disc numbers, dates, genre, label, catalogue number, barcode, ISRC, the MusicBrainz IDs, the AccurateRip result), the front cover embedded and as `cover.jpg`, named `Artist/Album (Year)/01 Title.flac` (a set's discs as `1-01 Title.flac` in one folder), with `rip.log` beside it. Several releases of the one album are filed under the earliest; a disc MusicBrainz doesn't know, or whose releases differ, is held outside the music folders until chosen in the app (CD-5). (CD-3)
- New - "CD rips go to" in Settings → Music folders, on Mandarin OS: ripped CDs are filed in the storage drive's `CD Rips` folder, or a folder you choose (on a USB drive, say; one outside the music folders joins them). With no storage drive and no folder chosen, the chosen folder's drive out, or the folder full or not writable, a CD put in is ejected unripped, and the log and Music folders say why. (CD-4)
- New - Held CDs in the app, on Mandarin OS: Settings → Music folders says what the CD drive is doing (reading, checking with AccurateRip, encoding track 3 of 12…), and while a CD is held, Held CDs opens a screen of them: why each is held, the releases MusicBrainz found by its disc ID (date, country, label, catalogue number, barcode, its tracks) to file it as, a search of MusicBrainz by artist and album showing only releases with a disc of its number of tracks, filing it by its own CD-Text names (or Unknown Artist / Unknown Album), or deleting the rip. A held CD filed is tagged in full with what the rip found kept (its disc ID, the AccurateRip result, pre-emphasis), named and moved where CD rips go, and known as ripped when it goes in again. (CD-5)

## v1.3.18

Mandarin is its Android app now: it finds the server by itself, and Home, Settings and Genres are grids of tiles. Box sets and an album's Extra come from Rouen. With Mandarin OS 0.1.27.

**What's new**

- New - Box sets: an album of two discs or more opens with a Discs tab, each disc with its own page; classical albums are laid out by work and movement
- New - Extra on an album's page: every picture and PDF in its folders, with a viewer
- New - Qobuz and Tidal as Home icons, with a link to your Favourites
- New - Settings' tiles in your own order: press and hold, drag, then OK
- New - A switch for the review on the share card, beside the one for genres
- New - A Qobuz or Tidal album's tracks not streamed in your country are listed greyed as Unavailable

**What's changed**

- Changed - Mandarin is used from its Android app, which finds the server by itself: nothing to type
- Changed - Home is a grid of icons, each showing its first four albums; Album of the day is the size of an icon, with Random Album and the Audio Time Machine beside it
- Changed - Settings is one screen of tiles, the side menu folded into it; the bar along the foot is Settings, Home and Search
- Changed - Genres is one screen of fifteen genre families, each a tile with its icon and album count
- Changed - Albums in every grid are cards with the title, artist and year on a line each
- Changed - Recently played on Home opens your full listening history
- Removed - Shelf, the wall display, the waveform and SQ-tool

**What's fixed**

- Fixed - The share card of a Qobuz or Tidal album shows its genres, from its page and from Now playing
- Fixed - The date under an album's cover is its original release, whichever version is shown
- Fixed - Qobuz Favourites no longer time out
- Fixed - An album page's tabs fit a phone's width

### Every change

- Fixed - Now playing's share card of a Qobuz or Tidal album carries its genres too (item 680), as the album page's card has since item 678: with no page to take them from, it finds the album's page as a tap on the album's name does, only when the card wants genres and the server names none.
- Changed - Every album grid's cards are one height (item 679): the title, the artist and the year, each in one line ending with … when it is too long, never running onto a second. Cards no longer say how many versions an album has (its page's Versions tab still lists them). The library, every wall, Similar albums on an artist's page, Search and the Qobuz and Tidal browsers alike.
- Fixed - The share card of a Qobuz or Tidal album carries its genres (item 678), as its page shows them, while UI Settings' Genres on the share card is on. The server names genres only for its own albums, so a streamed album's card had none; the card now takes the album page's where the server names none. One of the phone's own albums opened from its page gets them the same way.
- Changed - Home's row under the greeting is laid out as its icons are (item 677): Album of the day is a card the size of a Home icon (its cover with ★ Today, its title under a hairline), and Random Album and the Audio Time Machine's tiles share the place beside it, two to a row in three rows, together the size of one icon. Today's album shows its title alone now, so it is no taller than the icons.
- Fixed - Genres' Alternative & Indie tile is named "Alt. & Indie", as the app shortens it elsewhere (item 675): the long name ran to two lines and pushed the tile's album count out of sight. Its wall is headed the same.
- New - Settings' tiles can be put in your own order (item 674). Press and hold any tile and they all wobble, as an iPhone's apps do. Drag a tile and let go over another's place: it drops there and the rest move along one. OK at the top, in the power button's place, keeps the order (on the phone) and stops the wobbling; Back leaves the order as it was. A tile added in a later version goes after the ones you've placed.
- Changed - Home's Recently played opens your Listening History (item 671): every track heard, newest first, with its search (title, artist, album), its sort and ✕ to take one off, headed Recently played. It was the side menu's History, gone with the side menu in item 670; Recently played's own grid of albums it replaces. The icon still shows the four albums played last.
- Changed - Genres is one screen of the parent genres, in Settings' style (item 673, the owner's render). Every genre the library has is in one of fifteen families: Rock, Metal, Alternative & Indie, Pop, Electronic, Hip-Hop, R&B & Soul, Jazz, Blues, Folk, Country, Classical, Reggae, World and Soundtracks, the narrower first ("Thrash Metal" is Metal, "Folk Rock" Folk, "Blues Rock" Rock, "Trip Hop" Electronic, "Pop/Rock" Rock); an album with genres in two is in both, and a genre no family claims ("Spoken Word") in none. Those with albums are tiles, each with its own icon (an amp, a bolt, a cassette, a microphone, a pulse, a turntable, a heart, a horn, a harmonica, an acoustic guitar, a hat, piano keys, a sun, a globe, a clapperboard), its name and how many albums, three to a row (five on a tablet held sideways), all of them on the screen at once. A tile opens random albums of that family, headed with its name. The genre cards (Rock/Metal, Pop and the commonest twelve) are gone. The server's /api/filters/parents lists the families, and /api/random-albums takes filter_type=parent.
- Changed - Albums in every grid are cards, as Home's tiles are (item 672): each on a raised, rounded card in a hairline frame, its cover inset, its title and artist under a hairline across it, a row's cards ending together. The Library and its walls, Search, an artist's albums and Similar albums, and the Qobuz and Tidal browsers alike.
- Changed - Settings is one screen (item 670): the side menu and Settings made one, everything on it seen at once with nothing to scroll. ✕, Settings and the red power button (Restart, Shut down) at the top, the Offline mode switch, Rescan library with how old the library is, then a tile each for Account, Music Folders, Services, Audio Devices, Library Scanner, Export library, Backup & restore, Home Screen, UI Settings, Smart Picks, Audio Time Machine, Pitchfork, Downloads, Away from home and Updates, three to a row (five on a tablet on its side), as Home's are. Setup is gone: its pages are tiles with the rest. The row along the foot is Settings, Home and Search; Listen later, Bookmarks, Qobuz and Tidal are Home's icons. The History screen comes back with item 671, in Home's Recently played.
- New - a Qobuz or Tidal album's tracks the service doesn't stream in your country are listed greyed in their places, each "Unavailable", as Qobuz's own app shows them (item 669). Before, they were left out: an album with none to stream ("NOW That's What I Call Christmas") had an empty page and Play said "Nothing to play". The page now says "Qobuz doesn't stream this album here" (or how many of its tracks), Play Now and Queue are off when none play, and the album's tile in the Qobuz and Tidal lists is dimmed and marked "Unavailable". An album already in the library with none to stream shows them the next time it is opened from the Qobuz or Tidal browser
- Fixed - Qobuz's Favourites (the browser's tab and Home's Qobuz icon) said "Couldn't load: timeout" now and then (item 668): every page of the account's favourites (13,305 on the owner's) was asked of Qobuz each time and kept a minute, longer than the app waited. The list is now kept on the server, and on disk across a restart, answered at once and asked again behind the answer; a favourite taken away here leaves it at once, one added here is in the next list. Tidal's the same. The app waits up to 30 s for a list the server asks a service for
- Fixed - since item 655 the Android app could sign itself out and stay on "Can't reach the server: 127.0.0.1:34500" on the home Wi-Fi, even with the address typed (item 667). Finding the server at another address forgot the phone's sign-in, and the connect screen kept an id the server no longer answered with, so the phone took its own server for another one and went away. A server found elsewhere now keeps the sign-in and id, and is followed only when it answers with that id; a server picked on the connect screen is home, with the id it answers with now; and Connect works while the look is still out
- Changed - The Android app finds Mandarin by itself (item 655): nothing to type. The connect screen looks as it opens (the server answers the broadcast Squeezelite players and Bridges already use; where nothing answers, as in Docker without the host's network, the phone's network is asked on Mandarin's port), connects by itself to the one it finds and lists them where there are several. Typing the address stays, behind Type its address instead, with no port box (an address carries its own port where it isn't 3500). And where the router gives the server another address, the app finds the same server again (by its id) and carries on there.
- Changed - Home's icons are cards (item 666): each sits on a raised, rounded card in a hairline frame, its four covers inset, and its name under a hairline across it. A Qobuz or Tidal section added to Home says its service before its name, on its icon and its page: "Qobuz Favourites", not "Favourites" beside the library's own.
- Fixed - An album page's tabs on a phone (item 665): the row was inset from the page's edges, so with Discs and Extra it cut Tracks and Extra off at its ends. It takes the page's whole width now, all five shown whole; it scrolls sideways only when they can't fit.
- Changed - Mandarin has no page any more (item 652): it is used from its Android app alone, on phones and tablets. A browser at Mandarin's address is told so in a line, with where to get the app; the page, its sign-in page, the links into it, and Shelf's and the wall display's pages are gone. The Android app has drawn every screen itself since v1.1.0, and creates the account on a new install. Mandarin OS's own system page, on port 80, stays as it was. Mandarin OS 0.1.26: installing or reinstalling Mandarin takes away the page an earlier version left in its folder
- Changed - Shelf and the wall display are gone (item 653), from the server and the app: the side menu's and the row's Shelf, Settings → Setup → Wall Display and Shelf, and what the server kept for them (its albums list, the display's content and both switches). Mandarin's backups no longer carry those three settings
- Changed - the waveform is gone (item 654): Now playing's seek bar is always the level meter, Settings → Audio Devices has no Waveform switch, and the server no longer decodes tracks for it. Each waveform an install kept, its switch, and Shelf's and the wall display's settings are cleared as the server starts
- Changed - SQ-tool is gone (item 661): its page, the recording of a zone for it (`/api/sq-tool/…`), the Python tool and its Settings row. The bit-perfect check stays. What SQ-tool kept in the data folder is cleared as the server starts. Mandarin OS 0.1.27: the image no longer carries Python's numpy, which only SQ-tool used
- Changed - Home is a grid of icons (item 657), its carousels retired: each row switched on in Settings → Home Screen is an icon showing the first four albums of its grid 2 × 2, its name under it, in Settings' order read left to right. Two icons to a row on a phone (held upright), three on a tablet upright, five on its side. The Library's icon follows its sort, Bookmarks' shows each bookmark's first album, Smart Picks' today's picks, and a Qobuz or Tidal section added from its browser its first four. Artists has an icon of its own (the Artists wall's first four, in its order), placed after the Library's in a layout saved before it. The genre cards are behind a Genres icon with a label symbol, on a screen of their own. Random Album, the Audio Time Machine and Album of the day stay as they were
- Changed - the row along the foot is Menu, Home and Search (item 656): the Library and Artists are opened from their icons on Home. Settings and the rest stay in the side menu
- Added - Qobuz and Tidal as Home icons (item 658), switched on and ordered in Settings → Home Screen like the others: each shows the account's four newest favourite albums and opens its browser on Favourites. The Qobuz and Tidal browsers have a Favourites tab after New Releases, the account's favourite albums newest first (`GET /api/qobuz/favourites`, `/api/tidal/favourites`). Signed out, the icon is off and Settings says to sign in
- Fixed - An album's date (item 664): the date under its cover is the original release, the same whichever version is shown, local or streamed. It was the date the server's write-ups found by the album's name, the same for every version and sometimes a reissue's (Kind of Blue showed 20 March 2025). A version that came out later says its own year in brackets after the album's name: "Kind of Blue (2025)". That year is the one written in Edit album's "This pressing's year", else its match's, else its own (a streamed album's, as its service gives it).
- Added - Box sets (item 659), as Rouen has them: an album of two discs or more opens as a box set. A DISCS tab (a section on a tablet held sideways) lists each disc with its cover, its name and "Disc 1 · 10 tracks · 41 min"; on the Tracks tab (and Works, for a classical box) each disc's tracks sit under a line with its cover and a round play button, numbered from 1 on each disc. A disc's cover or row opens the disc's own page in the box's place: its name as the title, "From {box} · disc 1 of 13" under it, its cover, its own tracks or works and movements, its own Extra (its folder's scans; the box's page keeps what lies outside the disc folders) and the review of the album it is, found by its name; Play, Shuffle and Queue act on that disc, and Back returns to the box. A disc's name is its DISCSUBTITLE tag, else what its folder's name says beside the disc ("CD2 - Get Your Wings"). Disc folders are found as before: a folder named with the disc first (CD1, Disc 2, Side A); one named "Toys in the Attic (CD3)" stays an album of its own.
- Added - Review on the share card (item 663): Settings → UI Settings has a switch for it under Genres on the share card. It is on until switched off, and kept on the server like the genres' switch, so both apps draw the same card and a backup carries it. Off, the card leaves out the review and whose words they are.
- Added - Extra on an album's page (item 662), as Rouen has it: every picture and every PDF in the album's folder and every folder inside it (Scans, Artwork, at any depth), whatever their names and formats (TIFF, PSD, JPEG 2000 and the rest shown through the server's JPEG of them). A phone or a tablet held upright has an EXTRA tab, last, a grid of tiles, three across on a phone and four on a tablet; a tablet held sideways has a button at the top right corner. A tile opens a viewer over the page: swipe through, pinch or double tap to zoom, "3 of 12" at the foot; a booklet's slide opens the booklet. A set split into disc folders shows the folder above them (its box covers) and each disc's scans. Another album's folder, a NAS's own folders and hidden files are passed over; the book button lists the booklets Extra finds

## v1.3.17

The audit's release: the password is asked again to switch the sign-in off and to download a backup, and devices let in without an account are signed out once the sign-in is asked for; another app on the phone can no longer play through Mandarin's player with your sign-in; the phone waits for the VPN before sending it away from home; app updates are checked before they install; a failed backup leaves nothing behind; and dead code is gone from the server, the page and the app. With Mandarin OS 0.1.25 (home network only, a drive's label never run, the share's user shown only with the password) and Mandarin Bridge 0.3.28 (checked installs; a Pi on Ethernet only).

- Changed - Behind the scenes, the Android app's dead code from the audit is gone (item 648): what the old in-app page alone asked of the app's downloads, sharing and USB DAC parts (the WebView is long gone, and nothing on the app's own screens called them), the WebView's markings on what is left, two values nothing read (whether the server was in reach for the old Downloads screen, and a count of sheets closed), and the shared code's values and functions nothing in the app used (three nothing used at all; ten more that a single line of a test alone used, gone with that line). The USB DAC's choice between several USB audio devices is kept, for a screen to offer it later. It also mends the app's build on this branch: an earlier change (item 640) gave the downloads' part two companion objects, which Kotlin refuses. Nothing changes in what the app does.
- Fixed - On the phone, the rest of the audit's for the app (item 647). Android's cloud backup of the app now leaves the downloaded albums out: they can be gigabytes, over the 25 MB a backup may hold, when Android makes none at all; a move to a new phone leaves them out too, to be downloaded again there. An app update is installed only when the checksum published beside it is there and matches; one without it is refused rather than installed unchecked. Tapping Update while the app was still looking for one as it opened said "Couldn't reach GitHub"; it now waits for that look and updates. The USB DAC's permission answer comes to a part of the app no other app can send to, so another app can no longer make it say permission was refused. The downloads' list of tracks, rebuilt in the background as a download finished, could keep what it held before, so a track already on the phone was fetched from the server again; a list built while something changed is now built again. And the player reads the sign-in as each track is fetched, not once as it starts, so after signing out and in it sends the new one.
- Fixed - Mandarin OS 0.1.25: the rest of the audit's for the box (item 649). Making a USB drive's files the shared folder's (Storage, the drive's row) no longer follows a link: a link on the drive to a folder elsewhere had that folder's files made the shared folder's too, and a link put in Storage/USB as if it were a drive could hand over whatever it pointed at; every entry on the drive is now changed itself, never what a link points at, and a link in Storage/USB is no drive. The system page refuses a request whose length is below nothing, which it read to its end before checking the password, and counts wrong passwords for each device, so another device at home guessing can no longer keep you out for five minutes. The log's line for a drive's files being made the shared folder's no longer names the shared folder's user, and nor does the system page until its password has been given there: the Network & Access tab's Shared folder card has Show, which asks for the password and, once it's right, names the user for ten minutes on that device (a wrong one counted like any other). The share still follows links where they lead, as before.
- Changed - Behind the scenes, CI from the audit (item 650): Mandarin's release, Mandarin Bridge's and Mandarin OS's numbered one are made from main only (Run workflow on main, or a version's tag on a commit main has; anywhere else the run stops before anything is published), where any branch could publish one as the newest version; Mandarin OS's run with no version, and dev's test-os, are as they were. The version typed into Run workflow reaches the scripts as a variable rather than written into them. CI's own runs may read the repository and nothing more. Mandarin OS's ffmpeg is built in Debian 13's image named by its digest, not a name that can be moved to another image (a newer one is put there by hand). The development tools' npm advisories are fixed: fast-xml-parser 5.12.1, semver 7.8.6, ESLint 10.17 with its minimatch, and cross-spawn 7.1.2 (none of them is in what Mandarin installs). The Raspberry Pi image's download (Raspberry Pi OS's latest) and ffmpeg's source signature are left as they were.
- Changed - Behind the scenes, the empty out1.wav at the top of the repository is gone (item 651): an empty file nothing used, which came in by accident with an older change.
- Changed - The page's dead code from the audit is gone (item 646): the parts the Android app's web view ran and nothing runs now that the app draws every screen itself (since v1.1.0). Gone: its native Home, Search and notices being told what the page showed, Settings' title sizing, the way its native screens handed work back to the page and laid the page's sheets over them, the album, Now playing, Library, wall and artist pages it took over from the page, and the share card's save to Pictures; and with them the page's side of the app's own things: Settings → Downloads and its albums, the downloaded albums and the phone's own music on Home, an artist's page and Music folders, an album's Download to this phone, Play on this phone, Settings → Updates' app row, Away from home's This phone, the USB DAC section, the menu's Offline mode switch and the offline dialog's app answers, the phone's Back for a booklet, and the page and stylesheet the server made for the app's web view (android.css). The app has all of these natively; the screens contract (docs/specs/screens.json) marks them the app's alone, and the app keeps every one. An Android app older than v1.1.0 loses the page's Downloads screen and those rows. In a browser nothing changes: the page's update banner and Settings → Updates update the server as before, the offline sign and dialog say the server can't be reached as before, and the page's two hand-offs still in use, the Shelf's room and an artist's page opened by address, stay. Unused leftovers went with them (a global nothing read, a Shelf style nothing used, comments still describing the desktop layout gone in item 616, and a comment saying the app joins the page's script).
- Fixed - The page's small faults from the audit (item 645). An album that failed to open (slow, or gone) after another album was opened no longer puts its error over the other album's Play and Queue; Listening History shows the answer to the newest search, where an older search's answer arriving last used to replace it; the page sends a form only to the server itself (form-action 'self'), and a link from a service (a review, a write-up, Tidal's sign-in) is offered only when it is a web address, http or https, anything else shown as plain words; a booklet whose PDF says it has more than 500 pages shows its first 500, where the page would have made a picture for every page it claimed; and the page's nine ways of making text safe for HTML are one, which also covers the apostrophe (five of them left it as it was, safe only because every attribute is double-quoted). An empty value is now no text, where one of them showed it as "null" or "undefined".
- Changed - Behind the scenes, the server's dead code from the audit is gone (item 644): members nothing called and values given that nothing read. The server's build now refuses a value given that nothing reads and a true-or-false compared with true or false, so none come back. server/README.md no longer describes Record labels.
- Fixed - The server's correctness, from the audit (item 643): a range asked for past what a number holds, on a DSF made from PCM or a WAV made as it plays, answered with the server's error; it is now "not satisfiable" from such a byte, and the whole file for its last such bytes, as a file kept already was. /api/health's conversion cache now counts the DSFs it holds, as the pruning always did. A failure at the end of a conversion other than a file's (a permissions change in the cache folder, say) could end the server; it is now said as the conversion's failure. A DSD making kept for the next track is now ended outside the lock other makings take, so the next track's making no longer waits up to two seconds behind it. A backup whose part says a negative size is refused as damaged, in words, rather than with a raw error. A folder watcher that couldn't be started is let go. Sonos's queue address is compared as plain text, and the server's build now refuses any comparison in the machine's culture.
- Changed - The password is asked again to switch the sign-in off and to download a backup (item 642), on the page and in the app: under Ask for a sign-in, and in the backup's card, as Change password asks for the current one. A signed-in device's token alone, from a lost phone say, could open Mandarin to the whole home network and tailnet, or carry away a backup with the services' tokens in it. With no account there is no password, and nothing is asked.
- Fixed - Security, the rest of the server's (item 642): a Bridge's log is read for no more than 15 seconds and never more than two megabytes of it held, where one that never ended (anything on the home network can answer as a Bridge) grew the server's memory and held up every Bridge's log; a renderer's announcement is taken only for a description on its own address, never fetched or controlled elsewhere for it; SQ-tool's page is guarded as Mandarin's own (framed only by Mandarin, its own scripts only) and takes no request over a megabyte through Mandarin; an update's bundle must be of the version it was fetched as, so an older signed one can't roll the page back; and with the sign-in off, no more than a hundred devices are made without a password, the one used longest ago let go past that.
- Fixed - Another app on the phone could hand the phone's player an address of its own to play, and the player sent the phone's sign-in with it (item 641). The player's media service is open to every controller (the lock screen, Bluetooth, Android Auto, a watch, widgets); now it plays only the albums the app itself offers them, and refuses anything else. Every controller works as before.
- Fixed - On the phone, Settings → Downloads' Clear cache, Wi-Fi only and Cache size did their disk work on the app's main thread, so the app stood still while gigabytes were deleted or every downloaded album was read, and Android could say it wasn't answering (item 640). Now they run on a thread of their own, one after another in the order chosen, and the page shows the result once done.
- Fixed - On the phone, choosing a smaller space for tracks kept ahead (Settings → Downloads) while a track was loading could freeze the app (item 639). The cache and the part that clears its oldest tracks each have a lock, and the two were taken in opposite orders, so each could wait for the other. Now they are always taken in the same order.
- Changed - Mandarin Bridge 0.3.28: Mandarin Bridge on a Raspberry Pi works on an Ethernet cable only (item 637). Its Wi-Fi setup is gone: the "Mandarin Bridge Setup" network it opened where it had none, the Wi-Fi section of its page and what set it, which any device on the home network could use to move the Pi to another network. The Pi image leaves Wi-Fi off. A Pi flashed before goes on starting as ever.
- Fixed - Any device on the home network could move a Bridge onto dev's builds (item 637). Now a Bridge takes that only from the Mandarin it plays for, or from the computer it runs on: a test build of Mandarin's server moves its Bridges onto dev's builds as before, and a newer numbered release is taken as before.
- Changed - Devices let in while "Use without an account" was on (a TV, a browser or a phone that never gave the password) stayed signed in after the account was made or "Ask for a sign-in" was switched back on (item 636). Now they are signed out at that moment, the device switching it on too, and each signs in with the username and password from then on. Devices signed in with the password are untouched.
- Fixed - A backup that failed part-way left an empty or cut-short file in the backups folder, and a scheduled backup that failed was tried again every minute, each try leaving another such file and a line in the log (item 635). A backup that fails now leaves nothing behind, and a scheduled one that fails is tried again an hour later; one that works is made once a day as before.
- Changed - Behind the scenes: the release workflow tests in a job of its own that holds no signing keys, so nothing installed for the tests can reach them; the workflows' checkouts no longer keep GitHub's credentials on disk (the APK publish, which pushes, still does); and Mandarin OS's image is built with mkosi from a fixed commit (item 634). Nothing changes in what is released.
- Fixed - On the phone, a track that kept failing once the server was back (four tries, the server answering each time) was tried again and again, the queue stuck on it (item 633). Now it is skipped, the next track playing, and the app's log says which track and why. While the server can't be reached at all, the phone still waits for it as before.
- Fixed - Away from home over the Tailscale app, the phone could send its sign-in before the VPN was up, to an address that on mobile data is the carrier's own range, and over the built-in Tailscale before the app's own engine held its port, where another app could be listening (item 632). The app's other requests already waited for both; the player's track fetches, the downloads, the app's backup and the offline site's copy didn't. Now each of them waits as the rest do. At home nothing changes.
- Changed - Mandarin OS 0.1.24 and Mandarin Bridge 0.3.27: installing Mandarin Bridge checks what it downloads before running anything in it (item 631). Mandarin OS's Install Mandarin Bridge ran the Bridge's install.sh from GitHub unchecked, and the Bridge's install.sh installed the package it downloaded unchecked; each now checks the package's SHA-256 against the checksum published beside it and its signature by Mandarin's release key, the one Mandarin's and the Bridge's updates are checked with, and installs nothing that fails either.
- Changed - Mandarin OS 0.1.23: Mandarin's ports (the system page, Mandarin, the share, the Bridges') answer the home network only (item 630): IPv4's private ranges, IPv6's link-local and ULA, and the IPv6 prefix the router hands the home network, kept up to date as it changes. Away from home, the built-in Tailscale reaches Mandarin as before.
- Fixed - Mandarin OS 0.1.22: a USB drive's label could run a command, as root, as the drive was mounted (item 629). The drive's type, label and id are now each read as plain text, never run; its folder under Storage/USB is named as before.
- Fixed - The Pages site's language test (choosing a language and English putting every text back) failed on every run once v1.3.16 was out, turning main and dev red (item 628). The page asks GitHub for the newest versions (item 626) and puts them in place of the ones it was written with; the test let it ask the real GitHub, whose answer, a newer version than the page's, arrived between the test's reading of the English and its putting it back. GitHub's list never answers in the test now, so the page keeps the versions it was written with, as its other browser test of the site does. The site itself was right: it shows the newest version, in every language.

## v1.3.16

Away from home with Opus chosen, the tracks after the playing one now come as Opus rather than the original file over mobile data; the README and the Pages site show the newest versions from the releases themselves.

- Fixed - Away from home with Opus chosen, the tracks after the playing one came as the original file over mobile data when the phone had left home with them not yet wholly fetched (item 627). At home the phone fetches the next tracks ahead as the file itself, and each kept that form after the phone left. Now, on leaving home, a track ahead follows the new place and comes as Opus, unless it is already wholly on the phone, when it plays from there with no data. The playing track, and the next once the player has begun reading it, finish in the form they started in, as before. Coming home, the tracks ahead come as the file itself again.
- Changed - The README and the Pages site show the newest Mandarin (the server and the Android app), Mandarin OS and Mandarin Bridge from the releases themselves (item 626), so a release no longer needs them edited. The README's versions are badges that read the newest release of each; on the site, the home page's badges, the Downloads page's versions, Mandarin OS's files and release, the Bridge's one-command install, and the versions on Install, Mandarin OS and Mandarin Bridge are brought up to the newest release of each as the page opens (GitHub asked once an hour at most), in every language. With no answer from GitHub a page shows the versions it was written with; what is about an older version on purpose ("From 0.1.4") is left alone.
- Fixed - A pull request that changed only os-image.yml (Dependabot raising an action's version) failed the "Mandarin OS's version raised" check, on its own pull request and again on the next dev-to-main one, though Mandarin OS hadn't changed (item 625). The check now asks for a new os/VERSION only when something under os/ changed; a change to Mandarin OS itself is refused without one, as before.

## v1.3.15

The Audio Time Machine's tiles play on: Spin a Year, Time Drift, A Year Ago and Turning keep albums coming until stopped. With it, Wall Display and Shelf on one Settings page, one charcoal on every screen, and Qobuz's and Tidal's favourites kept so their lists open at once.

- Changed - Qobuz's and Tidal's favourites are kept (item 623), so every list of a service's albums (its browser, search, new releases, an artist's) opens without waiting on the service. They were asked of the service for each, kept a minute and dropped at any change to the library; now they are asked once, kept on disk across restarts, changed at once when you add or take away a favourite here, and asked again behind the scenes once a few minutes old (and by the watch every two minutes, as before). A streamed album's page in the library still checks with the service as before, as the library is brought into line with what it says there and then; its answer now serves the lists too. A sign-in or sign-out forgets them.
- Changed - Settings → Setup → Wall Display is Wall Display and Shelf (item 622), on the page and in the Android app: Shelf's switch is on it, under the wall display's, and Shelf has no Settings page of its own. The notes that send you there (/display and /shelf while off, the app's Shelf while off) name it.
- Changed - One charcoal (item 624): every screen stands on the same ground, #17191c, on the page and in the Android app. Settings and its pages, Pitchfork and the Qobuz and Tidal browsers were a step lighter, the booklet and the app's connect and sign-in screens darker, the sign-in page the old grey, the wall display black and /display and /shelf while switched off a near-black; cards, sheets and drawers over a screen keep their lighter step.
- Changed - The Audio Time Machine's tiles play on (item 621), on the page and in the Android app. One tap of Spin a Year, Time Drift, A Year Ago or Turning plays an album at once in the zone chosen and goes on playing albums by the tile's rule, another on the end of the queue as each comes to its last seconds, until the room is stopped or something else is played (an album only queued after it lets it go on). Spin a Year picks a year and plays its albums; tapped again, it spins another year. Time Drift plays the albums in the order they came out, its clock moving on with each. Turning plays the albums reaching a birthday set in the settings, the soonest first. A Year Ago plays what was played on this day a year ago, in the order it was first played that day, and nothing until Mandarin's first play is a year old (a tap says the day it begins). No album is played twice in one run; a run with none left ends. Random Album Radio waits while one plays. On This Day's tap offers one album, as before; it alone now looks to the days either side.
- Fixed - A browser test of the page's errors in the log failed now and then (item 620): it read the log as soon as the refused promise was in it, before the last of the page's three errors, written a moment later, had arrived. It waits for all three now; what it checks is the same.

## v1.3.14

The page laid out as the Android app's: a computer's browser shows the Wall Display alone; a tablet and a phone have the app's screens, the mini player docked and Shelf as the app draws it. With it, Audio Time Machine presets, its genres as tick boxes, and an exact release day for every album.

- New - Presets for the Audio Time Machine (item 614), on the page and in the Android app: six boxes across the top of Settings → Audio Time Machine, in Home's tiles' brass sleeves. Hold one (or tap an empty one) to keep the page's settings in it, under a name if you like (Eighties Rock); tap it to load them again. The one in use is lit. A preset holds every setting on the page but where Time Drift has got to, which keeps going whichever is loaded. Kept on the server for every device, and in backups
- Changed - Settings → Audio Time Machine's genres are a dropdown of tick boxes (item 612), on the page and in the Android app: it says how many genres are left out (All genres, All but 4) and opens a tick box for each, ticked let in and unticked left out, with Cancel and Save at its foot. What is ticked is sent only on Save; Cancel throws it away; either shuts the list. The crossed-out chips are gone
- Fixed - In the Android app, a setting's list too narrow for its words showed only the first (Each album moves the clock on read "3" for "3 months")
- Fixed - Many albums had no release day for the Audio Time Machine, only a year (item 613). Each album's day is now found, and kept in the database, from more than MusicBrainz's title search: its own files' tags read again for a day written in ways the scan doesn't take (ID3v2.3's TDAT, RELEASEDATE, dates like 2024-3-1), the match Identify applied (its release group's first release), the same album on Qobuz or Tidal (their own release day), and the release group the tags name (MUSICBRAINZ_RELEASEGROUPID), asked for by its id. The title search leaves out the edition ("(Deluxe Edition)", "- 2011 Remaster", never "(Live)") and asks about ten albums at a time rather than twenty, so fewer are crowded out. Look up in Settings → Audio Time Machine asks again at once about those missed; its count takes in Qobuz's and Tidal's albums once they are let in
- Fixed - In the Android app, Now Playing's cover changed size from one track to the next (item 615): the words under it took a line more or less with the track. The room under the cover is now always kept for a title of two lines (a longer one ends in "…") and two format lines, so the cover stays one size. The format line no longer ends in "Android’s audio", which is the signal path's last step and stays in its sheet.
- Changed - Mandarin's page is for phones and tablets, laid out as the Android app's (item 616). A computer's browser (a mouse) now shows the Wall Display alone: the page and Shelf send it to /display, and with the Wall Display switched off it is a page saying to turn it on from a phone, a tablet or the app. Gone with the desktop: Now playing's Reduce size, the mini player moved about and the album beside it, and the +75% and +100% text sizes (a +100% kept is read as +50%, the largest now, as the app has it).
- Changed - On a tablet (a screen whose short side is 600 or more) the page is laid out as the Android app's tablet screens (item 617): Home rows of one line of tiles, two genre columns, the app's 14-point gutters and tile text, the Focus sheet docked at the foot no wider than 640, Now playing on the app's one screen, Settings full screen rather than a drawer, the album's back corner ‹ at every size, and the mini player docked to the foot with its meter above the title. A tablet lying sideways shows the album in the app's three columns (30, 33 and 37 parts, 24 in from the sides and 28 apart).
- Changed - On a phone the mini player is docked as the Android app's (item 618): on the row along the foot, edge to edge and square, its meter along its top, play/pause 48 and the other buttons 46 at every width, its row 10 apart. It was a pill floating over the row, its buttons smaller on a narrow phone.
- Changed - Shelf on a tablet is the app's, a phone's (item 619): it opens on the shelf with the choices and the queue away (nothing is kept from last time), the choices come over the whole screen with their Show button, the queue is a drawer at most 270 across, the choices' tiles are a phone's size with as many more across as fit, and the bar has a hand's sizes with the count and Spin on a slim row above. On a phone too, Spin keeps its word, as in the app.

## v1.3.13

Audio Time Machine: six small tiles under Home's greeting, Album of the day at the right edge, each choosing an album by when it came out or when you played it; Settings → Audio Time Machine for the tiles and what they choose.

- New - Audio Time Machine on Home and in Settings (item 611), on the page and in the Android app: under the greeting, Album of the day now sits at the right edge, and beside it six smaller tiles in two rows of three: Random Album, On This Day, Turning, Time Drift, A Year Ago and Spin a Year. A tap offers the album chosen as Random Album does (Play now, Play next, Queue), saying why it was chosen (Released 11 December 1973, Turns 40 on Tuesday). A count in a tile's corner says how many it has to choose from today. Settings → Audio Time Machine sets the tiles and their order, the years and genres they keep to, On This Day's widening, Time Drift's first year and pace, the birthdays Turning marks, and shows how many albums know their release day, with Look up to ask MusicBrainz now
- New - Audio Time Machine on the server (item 610): what Home's new tiles play. On This Day (albums out on today's day and month in any year), Turning (albums reaching 10, 25, 40 or 50 this week), Time Drift (the albums in the order they came out, from a year you set), A Year Ago (what you played on this day before) and Spin a Year, each keeping to the years and genres set for it (Christmas, Spoken Word and Comedy left out at first). The tiles and their settings come to Home and Settings next (item 611)
- Fixed - The Opus test could fail on some build machines (item 590): libopus 1.6, which Mandarin OS's ffmpeg is built against, codes each side of a mono file doubled to stereo on its own, so on some processors the two sides come back apart by the float's rounding (−150 dB at most, below 24-bit's smallest step and inaudible). The test now holds them the same to within half a 24-bit step rather than bit for bit; the Opus made is as before

## v1.3.12

Opus away from home made as Mallard makes it, Qobuz and Tidal too; Lossless to the phone as it is; the phone's signal path, checked byte for byte; no clipping on a USB DAC; genres on the share card from the start.

- Changed - Opus away from home is made as Mallard makes it: the file in 64-bit float, 3 dB of headroom, 48 kHz by soxr at its very high quality, Opus 256 from 32-bit float, and +3 dB written into its header. Every Opus made before is made again the first time it is asked for
- Changed - A Qobuz or Tidal track away from home comes as Opus 256 by the same chain, made once and kept, where before it came as the service's hi-res FLAC over the phone's data
- Changed - Lossless to the phone is the file as it is, at home and away, up to 24-bit/192 kHz, where before anything above 24/48 was converted first
- New - The phone's signal path: on This phone, tap the lines under Now playing for every step, from the source to the app's USB driver or Android's audio. The phone says what it received and the server checks it: the ✓ only where the phone holds the very bytes sent (web and app)
- Fixed - Opus away to a USB DAC on the phone no longer clips: the header's +3 dB is given back by the DAC's volume, not on the samples (with fixed volume it plays 3 dB quieter); samples held at full scale on the way are counted and shown in the signal path
- Changed - The share card carries the album's genres from the start; switch them off in Settings → Setup → UI Settings (web and app)
- Fixed - A long main genre after the album's length ("Alt. & Indie") is shown in full (web and app)
- Fixed - The app's Settings → Setup → Downloads says how Opus 256 is made

## v1.3.11

Bookmarks; Qobuz and Tidal sections on Home; the queue goes with the phone; the Shelf as a list on a phone; genres on the album page and the share card; Offline mode by itself.

- New - Bookmarks: the Library's Focus and Sort saved under a name, opened from beside Focus and Sort, the side menu or a Home row; kept on the server for every device and in backups (web and app)
- New - A Qobuz or Tidal section on Home: hold one of the browser's section pills (New Releases, Best Sellers…), then Add to Home; a row at the top of Home, its title opening all its albums; moved or switched off in Settings → Setup → Home Screen (web and app)
- New - The queue goes with the phone, as in Mallard: leaving home, the Android app takes the queue of the last zone that played; home again, it goes to the Default Home Zone unless that zone is playing; each waits for Play. Settings → Audio Devices (web and app)
- New - The Shelf on a phone or tablet held upright is a list: cover, artist and title, genre, quality and year; tap to open, Spin moves it (web and app)
- New - Genres as Mallard shows them: an album's main genre after its length, and up to four on the share card (Settings → Setup → UI Settings, off at first) (web and app)
- New - The Android app switches Offline mode on by itself when the server still can't be reached three minutes after going offline
- New - Offline, Qobuz, Tidal, Pitchfork, History, Rescan library and Export library in the side menu say "Offline" for a moment (web and app)
- Changed - Qobuz's and Tidal's mark at the top right of every cover of theirs, in proportion to it; the share card's Pitchfork score now top left (web and app)
- Changed - The zone picker looks like Mallard's: All zones' Pause, Mute and Unmute and Group zones and Device power as buttons; the volume slider matches it (web and app)
- Changed - Home's genre tiles are smaller; a long name wraps inside its tile
- Fixed - A change to the music folders heard while a scan was reading no longer reads the library once more afterwards with nothing changed, nor keeps a core busy until that scan ends

## v1.3.10

Tidal in hi-res; Qobuz and Tidal asked for what each player takes; History; Smart Picks rebuilt; one backup of everything; every MusicBrainz release in the pack.

- New - Tidal hi-res (up to 24/192): Settings → Services → Tidal → Sign in on tidal.com, then paste back the address Tidal shows. A link-and-code sign-in stays CD at most
- New - History, under Listen later (web and app): every track heard through, newest first; search, sort, play again
- New - Smart Picks: artists new to you near the ones you play most, via ListenBrainz, their albums from Qobuz or Tidal; Why these picks and Tune (web and app)
- New - An album's Versions list the same album on Qobuz and Tidal; ⊕ adds one to that service's favourites, ⊖ takes it off
- New - Mandarin Bridge for Android plays to a receiver or TV over HDMI, 5.1 and 7.1 as they are (Bridge 0.3.25)
- Changed - Qobuz and Tidal are asked for what each player takes as it is: CD untouched for a Sonos room or a 16/44.1 DAC, not hi-res converted down
- Changed - The signal path shows what the service sent, and any conversion as its own step, with no ✓
- Changed - Backup & restore is one backup of everything, Qobuz and Tidal sign-ins included, kept on the server: every day if switched on, the last 7 kept
- Changed - The MusicBrainz pack holds every release and its artists: an album without a barcode is identified by title and artist, without asking musicbrainz.org
- Changed - One heart per album across its versions
- Fixed - One Tidal track only at CD no longer makes every later track CD
- Fixed - An album taken off your Qobuz or Tidal favourites no longer shows ✓ for a minute
- Fixed - Smart Picks made no picks while MusicBrainz was busy, or when Qobuz or Tidal was signed in after the library was read
- Fixed - A page in use is no longer reloaded when the first scan's albums arrive
- Fixed - Now Playing's ✓ is no longer lost when the Bridge reports while the room is read
- Fixed - A backup restores on a test build of the release that made it

## v1.3.9

Multichannel to a receiver or TV over HDMI, with Now Playing on its screen; the phone's own albums dated offline.

- New - Multichannel as it is: 5.1 and 7.1 go to a player that plays them with every channel kept; any other gets stereo
- New - Mandarin Bridge for Linux and Raspberry Pi plays to a receiver or TV over HDMI, in the right speaker order (Bridge 0.3.24)
- New - Now Playing on the TV: the Bridge draws it on its HDMI screen; on Mandarin OS 0.1.17 too, with the Bridge beside Mandarin
- Fixed - A 5.1 DSD file plays on a DSD player, as stereo, where it failed
- Fixed - The phone's own albums, the server off: the release date from the files' tags, and the playing track marked
- Fixed - The app's share card has the Mandarin logo with the server off

## v1.3.8

An even album page with a + to add Qobuz and Tidal albums, one Random albums set, and the page fixed on older iPads.

- Changed - An album's page is even: title and artists centred; the heart, Play Now, Queue and ⋯ on one row
- Changed - A Qobuz or Tidal album not in your favourites there has a + in the heart's place to add it
- Fixed - Random albums is one set: Home's row matches the Random albums screen, new only on Refresh, after 24 hours, or every ten minutes in Android Auto
- Fixed - The web page works on older iPads (iOS 16): the menu, Search, Artists, the mini player, Random Album and album pages
- Fixed - An album added to your Qobuz or Tidal favourites says so under the artist at once

## v1.3.7

Fixes for Android Auto, the app, Qobuz covers and Mandarin OS updates; iBroadcast removed.

- Changed - Android Auto's top row: Random albums, Smart Picks, Downloaded albums
- Changed - The app's Home rows sit closer together
- Removed - iBroadcast: experimental and not working as required, so fully removed rather than patched
- Fixed - Android Auto shows Random albums and Smart Picks as soon as the car connects
- Fixed - The app's Home rows no longer shift as you scroll one sideways
- Fixed - The app's Settings no longer opens with its heading too low
- Fixed - Qobuz and Tidal covers come back after restoring a backup on a new install
- Fixed - Mandarin OS 0.1.16 starts the new version after an update

## v1.3.6

One library from everywhere your music is: an album you have in several places shows once with its versions, an artist's page shows their whole discography from your default service, and iBroadcast albums get their folders' covers and booklets and can be merged or deleted. Spotify is gone.

- New - Default service, in Settings → Services: an artist's Discography lists that service's albums of theirs you don't have yet, under More on Qobuz (or Tidal)
- New - An album you have in several places (your files, Qobuz, Tidal, iBroadcast) shows once; its Versions tab lists every copy with where it is from, its edition and year, and the default service's copy is the main one
- New - Merge albums, from the selection menu: albums of your own files, or iBroadcast's, made one, the first disc first; a merged album offers Unmerge
- New - Delete from iBroadcast, from the selection menu: iBroadcast albums deleted from your iBroadcast account and from Mandarin, after you are asked twice
- New - iBroadcast albums you uploaded with Mandarin show their folder's cover and booklets, kept in Mandarin so they show with the drive away, and carried in backups
- Changed - Mandarin carries its own AcoustID and FanArt.tv keys: nothing to enter for matching albums by sound or for artist photos
- Removed - Spotify and Spotify Connect; what they left in the library goes at the first start
- Removed - Last.fm (scrobbling, and Settings → API Keys): similar artists and albums come from Deezer
- Removed - Record labels: the Labels screen, Label of the week on Home and labels in search
- Fixed - No iBroadcast album was traced to the folder it was uploaded from, so none had its folder's cover; an album with no picture showed an empty square, and now shows a drawn cover
- Fixed - iBroadcast discs uploaded as albums of their own ("The Wall (Disc 1)", "The Wall (Disc 2)") are one album
- Fixed - iBroadcast: the library read failing where iBroadcast moved a track to another album, the first Play Now of an album new to the library, signing in while iBroadcast is slow, and an upload sending files again before iBroadcast had listed them
- Fixed - Away from home, screens opened at home follow and play in this phone's room; and Now playing no longer shows the phone's own queue for a server's room after a moment offline
- Fixed - A cover no longer fails to draw now and then when many are asked for at once
- Fixed - On a new library, streamed albums brought in before the first scan finished are no longer renamed and added again

## v1.3.5

Uploads to iBroadcast are easier to live with: a limit on how much of your internet upload they use, any number of drives at once, and files with long or accented names kept.

- New - Upload bandwidth, in Settings → Services → iBroadcast: enter your upload speed and choose how much of it uploads may use (25, 50, 75 or 100 %), leaving the rest for everything else
- Changed - iBroadcast's Upload from: "All music" is now All drives, and any number of drives can be chosen at once
- Changed - An upload's speed is shown in Mbps
- Fixed - iBroadcast now keeps files with long or accented names, such as an opera box set's tracks
- Fixed - A file iBroadcast takes but doesn't keep is no longer sent again on every upload: it is left, and listed with iBroadcast's reason
- Fixed - Upload from "All music" sent nothing where your drives aren't music folders
- Fixed - An iBroadcast album chosen to play while MusicBrainz is busy is matched by sound the next time you choose it

## v1.3.4

Mandarin now works with iBroadcast: sign in, and your iBroadcast library is in Mandarin's, plays everywhere Mandarin plays, can be kept on the phone, and is where your own library is uploaded to.

- New - iBroadcast in Settings → Services: sign in with a code, and your iBroadcast albums are in Mandarin's library, on the walls, in search and Smart Picks
- New - iBroadcast albums play in every room, on every Bridge and on the phone, each track as you uploaded it, at its own rate
- New - Upload to iBroadcast: Upload now or on a daily schedule, from all your music or one drive, each file as it is (DSD and files over 1.5 GB as FLAC), never sent twice. Choose how many files at once, and whether it goes on while music plays at home or away. An upload under way carries on after a restart
- New - iBroadcast albums can be downloaded to the phone, and changed in Edit album as your own albums are
- New - The Album Scanner identifies iBroadcast albums too, and matches one by sound when you choose it to play or in Edit album
- New - Export library, in the side menu: your library as a CSV for Mandarin Migration
- New - Qobuz tracks are upsampled to DSD as your own files are
- New - Mandarin Bridge for Android plays a music player's own DAC, such as a FiiO R7's, at each track's own rate, with DSD as DoP to try on players that take it (Bridge 0.3.21)
- Changed - Settings → Services is a list: Qobuz, Tidal and iBroadcast, each on its own page
- Changed - Rescan library also brings your Qobuz, Tidal and iBroadcast albums up to date
- Fixed - The Android app runs smoothly on an album's page while it plays
- Fixed - A DAC plugged into the Mandarin box no longer gets stuck on "starting" when a track can't be played
- Fixed - Settings → Updates says why a check failed, such as GitHub's hourly limit, instead of "Check failed"
- Fixed - The server no longer fails as it restarts into an update

## v1.3.3

Mandarin now names and completes your albums by itself: the Library Scanner under one switch, identification that finds the edition you have and can match an album by its sound, covers found for albums with none, and two releases merged into one album taken apart. MQA is recognised and passed through untouched to a DAC that decodes it; SQ-tool compares two songs; everything Mandarin says is in one log; and Mandarin Bridge for Android opens on Now Playing. With Mandarin OS 0.1.12 and Mandarin Bridge 0.3.15.

- New - Library Scanner: one switch, Album Scanner, identifies albums, measures ReplayGain and finds missing covers, with one Progress readout, an optional schedule, and the albums left to place by hand in Unidentified and To confirm. It waits only while Mandarin's own music plays in a room you use, and says which
- New - Covers found automatically: an album with no cover of its own is given one from Apple Music, Deezer or the Cover Art Archive, only when its title, artist and tracks all agree. A cover in its folder or its files, or one you chose, is never touched
- New - Identification finds the right edition: a disc set as one album, a CD rip by its tracks' exact lengths, a compilation as Various Artists, and the pressing that best fits your copy, the other editions a tap away
- New - Every match says how sure it is and why, in plain words. To confirm has Apply, Not this and the other releases found, and Mandarin learns from you: a release you turn down is never proposed again, and the kind of edition you choose for an artist is preferred for their other albums
- New - Matching by sound: with a free AcoustID key in Settings → Setup → API Keys, an album no name search can place is fingerprinted on the server and matched by AcoustID; Match by sound in Edit album does one album at once
- New - Edit album's Version: the pressing's name, label, catalogue number, barcode, country, year and format, from the match or the files, each yours to change and kept through rescans and backups
- New - Two releases merged into one album come apart: by folder at the next scan, or in Edit album's Folders and copies with Split… and Join back; Library clean-up lists the albums that look like two copies merged
- New - MQA passthrough: MQA files are recognised and marked with their original rate (MQA · 24/352.8 original, MQA Studio), and found under Focus → Format. Mandarin sends MQA untouched (no upsampling, DSP, ReplayGain, dither or volume) to a DAC set to This DAC decodes MQA in Settings → Audio Devices. Mandarin does not decode or unfold MQA itself: a DAC that decodes MQA, fully unfolding it, is needed; any other room plays it as ordinary PCM
- New - SQ-tool compares two songs: song A null-tested against song B, with a verdict in plain words, where in the spectrum they differ, spectrograms, loudness, and the difference to download
- New - SQ-tool's bit-perfect check works with Mandarin Bridge for Linux and the Raspberry Pi (Bridge 0.3.11 and later), as with Android
- New - Mandarin Bridge for Android opens on Now Playing: the album's cover, the track, the format the DAC is fed and the DAC it plays to; its settings behind the cog (Bridge 0.3.15)
- New - The Pages site in nine languages, and a shorter README
- Changed - One log: the server, Mandarin OS, every Mandarin Bridge, the Android app and the page, a line each in time order in one plain-text file, without personal data (no passwords, keys, emails, account names or internet addresses). On Mandarin OS it is the shared folder's Logs (smb://<box>/Data/Logs); there is nothing to switch on or save in the apps
- Changed - Mandarin OS 0.1.12, which a box on 0.1.4 or later updates itself to: the one log, internal storage that formats and mounts from the system page, and its upkeep waiting only for Mandarin's own music
- Fixed - A backup restored on another computer keeps that computer's music folders and finds the albums' files there; the database copies kept before a restore can be restored from Backup & restore
- Fixed - Last.fm no longer scrobbles a track twice when the server restarts while it plays
- Fixed - Android no longer ends the app for its Tailscale engine while the phone's player is paused away from home
- Fixed - Mandarin Bridge for Linux updates itself on Mandarin OS and on other systems with systemd 256 or later
- Fixed - Mandarin OS's internal storage: Format on the system page now mounts the drive as Storage/Internal, writable over the shared folder; a drive formatted before is mounted at the next start, nothing on it touched
- Fixed - Mandarin OS no longer puts off its update or restart for music that isn't Mandarin's, such as a Sonos playing the TV
- Fixed - The MusicBrainz pack says plainly when GitHub can't be reached

## v1.3.2

Mandarin OS 0.1.6, which keeps the box's settings when Mandarin is reinstalled; the app is no longer ended by Android for its built-in Tailscale; and Mandarin OS's addresses given by the box's address.

- Changed - Mandarin OS 0.1.6 (it updates itself in place, from 0.1.4): Reinstall Mandarin keeps the box's settings, and the reinstaller's folder, Installer, is at the top of the shared folder
- Fixed - Android no longer ends the app for its built-in Tailscale: the engine stops itself when idle or busy for nothing, and starts again in seconds when the app is used
- Fixed - Back home, the phone plays from home, no longer through Tailscale
- Fixed - The README and the Pages site give Mandarin OS's addresses by the box's address, which its screen shows

### Every change

- Changed - Mandarin OS 0.1.5 and 0.1.6 (items 405, 406): Reinstall Mandarin keeps the box's settings for it; its folder, Installer, is at the top of the shared folder, beside Storage rather than in it
- Changed - CI: dev's builds of the server are published for testing, signed and checked as a release is (item 405)
- Fixed - Android ended the app for its Tailscale engine's CPU (item 404): twice on 13 Nov, 65% and then 28% of a core over five minutes, with nothing but the app's background requests going through the engine, or nothing at all. Home again, the phone's player went on playing its queue over the engine, and the app's stop at home waited on a timer that Android froze with the app. The phone's player now plays from home once home; at home the engine stops at once when the app goes off screen or the phone's player stops, unless it plays; and the engine stops itself, whatever the app is doing: after two and a half minutes with nothing real going through it while the app is neither on screen nor playing, or when it uses more than a fifth of a core for a minute with nothing passing through. Its stop is said in the app's log with what was busy and its last lines, and it starts again in seconds when the app is used
- Fixed - the README and the Pages site gave Mandarin OS's addresses by its name (http://mandarin/, http://mandarin:3500, smb://mandarin/data), which only some devices and routers find (not an Android phone on a router that doesn't name the devices on its network). They give the box's address, which its screen shows, say to reserve it in the router, and that computers and iPhones usually find mandarin.local, mandarin works where the router names its devices, and an Android phone often finds neither.

## v1.3.1

Mandarin OS arrives: a lightweight system made only to run Mandarin Server, with its own page to watch over everything, and now the recommended way to run Mandarin, with Mandarin on Linux as the alternative. Logs are always on and download as one file; and a handful of fixes, with Mandarin Bridge 0.3.10.

- New - Mandarin OS 0.1.4: a lightweight operating system made only for Mandarin Server, installed from a USB stick, with its own web page (http://mandarin/) to watch over everything. The recommended way to run Mandarin; it updates itself in place and goes back by itself if an update doesn't start
- New - Mandarin on Linux natively (Debian, Ubuntu, Raspberry Pi OS): a one-line installer, the alternative to Mandarin OS
- Changed - Logs always on, on the server, every Mandarin Bridge, every app and the page; Download all logs (Settings → Setup → Logs) gives them as one text file in time order
- Fixed - A large library's backup now restores
- Fixed - MusicBrainz lookups pause while MusicBrainz is turning requests away
- Fixed - A Mandarin Bridge switched on stays on; Mandarin Bridge 0.3.10 updates itself on Linux under systemd
- Fixed - The app pauses between tries when the server can't be reached

### Every change

- New - Mandarin OS 0.1.4 updates itself in place (item 401): a newer Mandarin OS is written beside the version running, onto the system disk's second system partition, its checksum and signature (the release key) checked, and started, from the system page's Settings (**Update and restart**, **Check for updates**) or by the weekly upkeep while nothing plays. A version that doesn't start, or starts without what the box needs, is tried three times, then the computer goes back by itself to the version that worked, untouched, and the system page says so. Nothing on the data partition or on USB drives is touched; the box's settings, the shared folder's password and its user's number, the network, Mandarin Bridge and a newer Mandarin are carried over. The boot test proves both on the image CI builds. 0.1.3 and earlier reinstall once to get it (Mandarin's backup copied off the box first). The README and the Pages site say 0.1.4 and how it updates.
- Fixed - Mandarin OS 0.1.3 (item 399): a Linux drive (ext4) from another computer can be made the shared folder's from the system page's Storage tab, so its music can be moved, renamed and deleted over the shared folder ("Access denied" before: its files keep the owners they were given on the computer that wrote them); and the system page's "The box isn't answering" no longer stays up for good after one unanswered read. The README and the Pages site say 0.1.3, with the drive's button.
- Fixed - the Android app asked the server again and again, with no pause, while it couldn't be reached (item 400): in the owner's log, some 500 times in 4 s while Mandarin started again after a backup was restored. The now-playing notification's pause after each miss (2 s, then longer) ended at once while a wake asked for before the miss was still set; the miss now spends it.
- Changed - the README and the Pages site for Mandarin OS 0.1.2 (item 398): what it is and why, making the USB installer three ways (balenaEtcher, a Linux terminal, EtchDroid on an Android phone), installing it and using it (the system page, the shared folder, USB drives, the box's own screen, its weekly upkeep), on a page of its own (docs/mandarin-os.html) and in Downloads; the Linux installer's options and how to remove it
- Fixed - Mandarin kept asking MusicBrainz while it was turning requests away (item 396): "[credits] <act>: HTTP 503" every few seconds for hours. On a 503 every MusicBrainz lookup rests (a minute, twice as long after each one more, an hour at most), said once in the log, a lookup asked for meanwhile not asked of it; the release days and the write-ups rest with them. And a whole number in a lookup was asked as "[object Object]" (MusicBrainz's limit=), now as the number
- Fixed - a backup of a large library couldn't be restored: "The backup's server.json is too large" (item 395). server.json carries your collection, and a large library's is more than the 64 MB a part could be (the Node server's limit for a string); a part may be 512 MB now
- Fixed - a Mandarin Bridge switched on in the app's Settings → Audio Devices didn't stay on (item 390): the app makes its changes one after another, and Qobuz's Update library now, which runs for up to ten minutes, was made among them, so a switch tapped meanwhile waited for the import, then went through with every tap after it (on, off, on…). Long calls (Update library now, Look again, the scanner's actions, adding a music folder, a restore) are made beside the changes now, never holding one back. And a change the server refuses is said, on the device's page and in the list, until a change is made (the list cleared it at once, the page showed it only when it couldn't be read), and written to the app's log; the server logs each refused change with the device and the reason
- Fixed - Mandarin Bridge for Linux couldn't update itself where systemd runs it, as on Mandarin OS (item 391, Bridge 0.3.10): with no HOME, .NET couldn't open its certificate stores to connect to GitHub, and the curl it fell back on failed too, said only as "tar couldn't be run". Its data folder is its home where it has none, and a program it can't start says which and why (bridge/CHANGELOG.md)
- Changed - Settings → Logs → Download all logs gives one text file, not a zip of many (item 392): every log Mandarin keeps (its own, every Bridge's, every app's, the page's) merged in time order, each line saying where it came from, a line with no time of its own (a stack trace's) under the line before it, and at its head what this server is and each log's own header. The zip is still at /api/diagnostics/zip for the timeline tool (npm run logs)
- Fixed - Mandarin OS 0.1.1: USB SSDs were never mounted (udev names a USB SSD's bus "ata", and the rule asked for "usb"); the installer's last screen said to take the USB stick out before pressing Enter, and the installer, running from the stick, failed with an Input/output error (Enter now switches the computer off, and the stick comes out then); the system page tidied (states on the right, the tab chosen outlined in brass, a drawn power button). And a USB stick written from a phone (EtchDroid) didn't start the computer, the image being published only compressed; it is published as it is (.img) too. Each change to Mandarin OS raises its version, checked on every pull request (os/CHANGELOG.md)
- Fixed - two more messages fit how Mandarin is installed (item 389): a music folder gone says, on Mandarin OS, to plug the drive in again, and an update that couldn't put Mandarin in place says, on Mandarin OS, to use Reinstall Mandarin on its system page. The app says the same
- Changed - Shut down in Mandarin, on Mandarin OS, shuts the computer down too, and says its power button starts it all again (item 389): there is no shell there to start Mandarin again from. Mandarin asks Mandarin OS by a file only it can write, which Mandarin OS acts on for "poweroff" alone; the app says the same. Its question elsewhere for the Linux installer's service is now the app's too
- New - Mandarin OS's system page, http://mandarin/ (item 389): its status, storage (USB drives ejected, internal storage formatted), network (DHCP or static, put back by itself if it loses the box), Mandarin Bridge, the logs and Reinstall or Reset Mandarin, and restart or shut down, each change asking for the shared folder's password (os/CHANGELOG.md)
- Fixed - the rest of what Mandarin says fits how it is installed (item 389): no Sonos rooms (speakers on the same network appear by themselves), the server's own discovery words, Away from home's built-in Tailscale, the scanner's higher priority, an update taking a while, no music folder, and, in the app, the forgotten password, a server not answering and the daily build's hour. Mandarin OS says passwordreset at its screen

- Fixed - what the page says to do is for how Mandarin is installed (item 389): under the login, a forgotten password and an empty library had one answer for every install, wrong on Mandarin OS (no shell) and on Linux. The server says how it is installed (install, in /api/auth/status and /api/status), and the page says what to do there: at Mandarin OS's screen, type passwordreset; for music, copy it into smb://mandarin/data's Storage or plug in a USB drive. "Can't reach Mandarin" no longer guesses how it runs

- New - Mandarin OS 0.1 (os/, item 389), building: Debian 13 with Mandarin installed natively, installed from a USB stick onto a computer's own disk, its share smb://mandarin/data, USB drives mounted as they are plugged in, no login and no SSH, a firewall, and a weekly upkeep that waits for nothing to be playing. Built and tested in a virtual machine by its own workflow; dev's image on the test-os pre-release. For it: /api/health, asked from the same machine, says whether anything is under way (a room playing, a scan, a track being made); and the Linux installer takes --data, --no-start and --no-apt

- New - Mandarin on Linux natively (tools/linux/install.sh; Debian, Ubuntu, Raspberry Pi OS, x64 or arm64): one line as root installs what it needs from apt, a user of its own in the audio group (so a DAC plugged into the computer plays through Mandarin's own audio engine), the latest release's page and server into /opt/mandarin, each taken only signed with Mandarin's release key, its data in /var/lib/mandarin, and a systemd service started now and with the computer, started again if it fails but not after Shut down. Run again, it updates and keeps the music folder chosen; --uninstall removes it and keeps the data (--purge, that too). After that it updates itself from Settings → Updates. The server knows it is installed so: Shut down says how to start it again (systemctl, or the computer), its audio and Tailscale engines are fetched for it, and the log's head says so. Mandarin OS will install Mandarin with it

- Changed - the app's log is always on, as the server's and the Bridges' are (item 389): Settings → Setup → Logging has no switch now, only what it keeps, Save log and Clear log. Each line is dated in UTC with the year and its level, as the server's are (it was the phone's local time with no year), and Android's own lines as Android writes them in UTC, so every device's lines sort together; three of the app's parts that wrote to Android's log under names it never read (the home Wi-Fi watch, the random album tile, the Now Playing widget) are read now. The app sends its new lines to your server with each five-minute snapshot and when the log is saved, kept there in Logs/Apps/<the phone's name>.txt beside every other log, scrubbed again, and in Download all logs

- New - Settings → Setup → Logs, in a browser (item 389): Download all logs, one zip of everything Mandarin keeps (the server's log, every Mandarin Bridge's, the page's and the apps', with what this server is), and the server's newest lines, narrowed by level and by what they hold. What goes wrong in the page itself (an error thrown, a promise refused, that nothing caught) is now sent to the server and kept in Logs/Web beside its own log, under the browser's name, scrubbed as the server's lines are; the same error once a minute at most, 20 a minute from a page and 600 a minute in all, so a page in a loop can't fill the disk. `npm run logs -- <zip>` reads such a zip as one timeline, every device's lines in time order, narrowed by level, text, source or time.

- Changed - every Mandarin Bridge's log is kept too, as the server's is (item 389), and all in one place: each Bridge keeps its own in files that roll (Mandarin Bridge 0.3.9), and the server adds every Bridge's new lines to Logs/Bridges/<its name>.txt every five minutes, scrubbed as its own. What the built-in Tailscale engine and the upsampler say is now in the server's log line by line (at most 60 lines a minute each, the rest counted), where before the engine kept its last lines in memory and the upsampler's were read only when it failed. The Tailscale engine's sign-in link is taken out of the log as a key is

- Changed - the server's log is always on, kept in plain-text files that roll (item 389) in the data folder's Logs (MandarinServer_log.txt, then .01 to .20 older, 8 MB each), each opening with what the server is (version, how it's installed, the system, memory, time zone, data and music folders, mounts) and each line dated in UTC with its level (INFO, WARN, ERROR), the same in the console. It can no longer be switched off: an app that asks is told it is on, and the log from before (diagnostics.log) is kept as MandarinServer_before.txt. A line every five minutes says how the server is (memory, threads, free space). What ASP.NET says when a request throws is now in the log with the exception and its stack, where before it was thrown away and the page saw an empty 500; and an exception nothing caught, or a task's no one waited on, is a line before anything else. What is the owner's alone is still taken out of every line, as before

## v1.3.0

Update following a code review: several under-the-hood fixes and improvements.

- New - Last.fm scrobbling, from every room, Mandarin Bridge and the phone
- Changed - An artist's page in tabs (Overview, Discography, About); genres in English everywhere; similar albums from your own library
- Removed - Playlists and Dynamic Playlists
- Fixed - Plays, scrobbles and covers kept right through skips, drives mounted late and a DAC unplugged; Mandarin Bridge 0.3.8
- Improved - Security, speed and reliability across the server, the page, the app and Mandarin Bridge

### Every change

- Fixed - the Shelf: the album view it shows (the page in a frame, made once and kept hidden behind the shelf) started the whole page behind it: Home and its rows, the rooms read every 15 s, the zone-state and library long-polls, the update, notice and Settings checks; about 24 asks in 25 s while the Shelf asked the same itself. The frame is now the album view alone: the rooms read once, the Shelf's room still sent to it and Play playing there; nothing else asked.
- Fixed - the app: a command sent to "This phone" (play, pause, next, the volume) could be done twice. Woken again within half a minute of going idle, the phone's player started its look for commands while the old one was still out, and both went on from then, each handed every command; now a look from before is dropped when it comes back, and each command is done once whichever look brings it. And signed out by the server, then signed in again, the phone didn't come back as a room (the server lets a silent phone go after 45 s) until its player had sat idle off screen for five minutes and been woken again; it is back as soon as you sign in (audit A-M1, A-M2)
- Fixed - security: an update from Settings checked the new program against the release key, but not the bundle that comes with it (the page, package.json and SQ-tool's Python, which the server runs), which was downloaded and unpacked unchecked; and where a release had no bundle, GitHub's source tarball, which no one signs, was taken instead. The release's bundle is now signed as the program is (`musicd-server-<version>.tar.gz.sig` beside it), and the server takes only the bundle of that name, signed with the release key, checked before anything is unpacked; anything else is refused with nothing changed, also where the program is left out of updates (MANDARIN_SERVER_UPDATE=0). A release already published with its bundle but no signature for it gets both again when the Release workflow runs for it. Installs from before carry no key and take the next update as before; a build that carries the key but not this fix (dev's) ignores the bundle's signature and checks the program alone (the audit's I-H3)
- Changed - the album walls are lighter: each tile's cover is no longer read back through a canvas once it loads (it set a glow colour nothing used; the album page's own glow is as it was), and the tiles no longer carry about ten listeners each for their tap and long press: one set on the page does it for every tile, on the walls, a label's albums, an artist's page, search and Home's rows alike. A tap, a long press, a tap while selecting and the missing context menu work as before
- Fixed - the page: while a Mandarin Bridge's update was under way, every page open (Settings closed, a tab in the background) asked for the Bridges every 3 s, and the server asked every Bridge each time, for as long as an update waited on a device; it is now asked only while Settings → Updates can be seen. Check for update no longer stays "Check failed" until Settings is opened again; an update that took over three minutes can be tapped again; a search typed just before closing it no longer fills the wall opened since; the Qobuz import's progress and the labels list are no longer asked again and again by timers that stacked; each share card's download is let go when the next is made; and a booklet opened over another lets the first one's go
- Fixed - two rooms playing at once, each a track upsampled or made DSD as it plays: the second room was sent nothing, for good, while the first was paused mid-track, or while its next track was made ahead and not yet played. One making ran at a time and kept its turn while it waited ahead of its device. Still only one runs at a time, so it has all of playback's cores, but now a making waiting ahead of its device gives its turn to another room's. When two rooms both need more, the one closer to running out goes first, and the log says when this server can't make enough for both. A room's next track still waits for the one it plays now. And each room's next track keeps its own gapless join, which another room's track used to break. Windows has no way to pause a making, so there it works as before
- Changed - dead code taken out, nothing you see changed: code left behind by the Node server and the app's WebView that nothing calls any more. The server: the hub's unheard "track" hook, two zone fields written and never read, the jobs' set that was always every job (and the branches for the jobs it never left out), the update status's `isDowngrade`, `viaLauncher` and `csharp` (always false or null) and what read them on the page and in the app (the "Roll back" and "C# server vX" words), a second backup stamp, a Tailscale start just before a restart that starts it anyway, and a few unused helpers. The page: the radio switches' code (the switches went from Settings long ago), globals only the WebView called, the Smart Picks menu entry's half of the side menu's switch and the request it made at every start, CSS rules for elements no longer drawn, and reads of a `three_line` the server never sends. The app: functions nothing calls, an unused icon, a similar album's Last.fm address, a signal step's action and button, the offline answers nobody asks for (/api/discover, /api/phone-music/albums) and a kept setting the server no longer has. And a test helper nothing requires, and the Android workflow's conditions for the v0.8 test branches.
- Improved - security: Mandarin's releases are signed with the owner's release key, and the server's updater and Mandarin Bridge 0.3.8 install only an update signed with it; a release replaced by someone who could write to the repository, its checksum with it, is refused. Installs from before take their update to this version as before (they carry no key), and every update after it is checked. A dependabot branch no longer builds the Linux Bridge or the Pi's image (it could not be signed)
- Changed - CI: poppler, which the booklet tests need, is fetched from other mirrors of Ubuntu's archive when the runner's own don't answer (11 Nov 2026 they were out for hours, and every run failed before a test ran); nothing is skipped without it
- Fixed - the app: a USB DAC pulled out while playing went on playing through the phone's loudspeaker a few seconds later (on a train, say); it now pauses, as a track does when headphones come out. The automatic downloads let yesterday's album of the day go even while it was playing, and playback stopped; it now goes once nothing plays from it. And plays the phone made offline, sent again when the answer was lost to a network change, were written to the history and scrobbled to Last.fm twice; each is now kept once
- Changed - the Library wall is drawn a window at a time: it added 60 albums a page as it was scrolled and never took one away, so at Z a library of 15,000 albums was 15,000 tiles in the page. Now only the rows on screen and two screens either side are tiles, a spacer standing for the rest so the scrollbar is the whole wall's, and the pages still come 60 at a time near the end. A selection (its ticks and count), Previous and Next on an album's page, a deleted album taken off, Qobuz's and Tidal's results under a filter and Back from an artist's page (to the same place) are as before; a change of columns, list view, the window's width or UI Settings' sizes keeps the first album seen in view. And Back from an artist's page on a touch screen no longer lands further up the wall than it was left (its tiles came back at a stand-in size). The other walls, a few dozen albums each, are drawn whole as before (audit W-M7, stage 3)
- Fixed - a DAC unplugged from a Mandarin Bridge (or its network gone) was said as a track the device couldn't play, so Mandarin put the room's Output back to the last that played well (your DSD256 back to Original, say). The Bridges now say whether the track or the DAC failed: a DAC gone stops the room saying so, the Output kept; only a track the device can't take puts it back
- Fixed - Mandarin Bridge 0.3.7: a next track that couldn't be opened or read (a file gone, a stream refused) stopped the track playing there and then, through a Mandarin Bridge or a Mac's own device: the next is read while this one plays, and its failure cut this one off with what was buffered of it. Now the track playing plays out to its end, and the next's failure is said after it
- Fixed - Mandarin Bridge 0.3.6: a Raspberry Pi set up on Wi-Fi from its page no longer opens its setup network again over the home network it just joined, and one that lost the home network for a while goes back to it by itself instead of staying on its setup network; a web page can't change a Bridge by reaching it under its own site's name (DNS rebinding); and a request with a negative length no longer stops the Android Bridge
- Fixed - security: an install still used without an account could have its account created by a web page in a home browser, posting across sites or reaching the server under its own name (DNS rebinding), and the page then held a password-made sign-in that works from anywhere. Creating the account now needs the server's own page or app under a name used at home, as everything else the sign-in off lets in does (item 172). And a backup kept on the server, which holds the services' sign-ins, is readable by the server's own user alone, not by everyone on the machine
- Fixed - an album's cover asked for while its drive wasn't mounted yet (the server started before the drives) was drawn as its placeholder and kept as the cover for good, on the server and for a week in every browser and phone: the album showed the placeholder long after the drive was back. A missing file is now a cover not to be had for now, asked again after five minutes or the next scan. A drive mounted inside a music folder after the server started is now heard (its new music read without waiting for the six-hourly scan), and a network share mounted inside a music folder is looked at every half minute as one chosen directly is. The /music line of docker-compose.yml ends in rslave, so a drive mounted there after the container starts shows up in it
- Fixed - a drive not mounted at a scan lost every track it held unless it was a folder directly in the music folder the server started with: a drive one deeper (a pool of drives, /music/pool/d3), or under a folder added in Settings, unmounted or late after a restart, had its tracks removed with their plays, edits and loudness. Every drive mounted under a watched folder is now remembered; while one isn't mounted its tracks are kept, and Home says the folder is empty with Forget beside it, as for a music folder. A drive whose folder is gone too was taken away, and its tracks go. And the scan no longer takes tracks for ones in a folder let go when the music folders setting couldn't be read, and a track whose file wasn't there when its loudness was measured is measured again at the next scan instead of failing for good
- Fixed - a track picked from the queue (Play from here, Next or a jump on a UPnP renderer, a Mandarin Bridge or a phone) was never in the play history, never scrobbled to Last.fm and never Last.fm's now playing: the room's state shown at once was written over the one kept, so when the player then said it was playing the new track, it was taken for the one before, already played. On a renderer that moves to each track by a jump, only the first track of a play was recorded. Listen later, the radio's "not heard lately" and Smart Picks read the same history. And a Sonos room read back after a command beside its own poll could record a play twice
- Removed - Playlists and Dynamic Playlists, on the page and in the app: the Playlists and Dynamic Playlists screens and their side-menu entries, Home's Playlists row, Add to playlist… on albums, tracks and selections, a playlist's Share and Import a playlist, and your Qobuz and Tidal playlists and favourite tracks brought in as playlists (favourite albums still are). The playlists saved are deleted at the server's first start, and a backup no longer holds them; one made before restores without them. The old Roon playlist routes the page still asked are gone with them
- Changed - tests: on CI a test that needs the built server or ffmpeg fails where they are missing, as the audio engine's already did, instead of skipping and passing; the C# runner fails when no tests are listed or the test host stops mid-run, where it passed with none run; a cached ffmpeg that doesn't run is fetched again
- Changed - similar albums are your library's alone: Last.fm's suggestions you don't have, each a "Last.fm ↗" link out of the app, are gone from an artist's page and an album's. Where Last.fm suggests none you have, an artist's page shows your albums by the acts Deezer relates instead. On the page and in the app
- New - Last.fm scrobbling: save your Last.fm API key's shared secret beside the key (Settings → Setup → API Keys), tap Connect to Last.fm and allow Mandarin on Last.fm's page. Everything played is scrobbled, every room, Bridge and phone, at Last.fm's own point (a track over 30 s, half way or four minutes in), stamped when it started, and Last.fm shows it as now playing as it starts; plays the phone made offline go when it is back, stamped when they were played. Plays made while Last.fm or the network is down are kept and sent when it is back (up to the 14 days Last.fm takes). Disconnect stops it; if Last.fm stops accepting the sign-in, Settings says so. The secret and the sign-in travel in a backup's keys
- Fixed - the app's Home kept Browse by genre (and Label of the week) as it first read them in a run of the app, so after the server began saying genres in English its genre cards still said "Électronique" and "Alternatif et indé". Both are now read again whenever Home's other rows are, the cards shown kept until the new ones come
- Changed - an artist's page: Overview's row of their albums, and Similar albums under it, are the album tiles of Discography and Home (their corners, quality and source badges, title and artist), in Home's row; every heading of the page sits as Discography's, 30 under the tabs with its tiles 16 under it. On the page and in the app
- Changed - an artist's page is in tabs, every artist's page the same, as an album's page has its tabs: their picture, what they are, their genres and Play and Shuffle on top, then Overview, Discography and About. Overview: their albums in a row that scrolls sideways, See all opening Discography, then similar artists and albums. Discography: their albums, those they appear on, their bands' and those they are credited on, the grid as before. About: the biography and a band's members or a person's bands. The page no longer waits on the biography: it is asked for only when About is opened (or for a portrait the server hasn't found). Their links (Official site, Wikidata, Discogs and the rest) are gone from the page and from /api/artist. On the page and in the app
- Changed - genres are in English everywhere: an album bought from Qobuz in French is tagged "Électronique", "Musique de chambre" or "Bandes originales de films", and showed so beside the rest of the library's English ones. They now show as Electronic, Chamber Music and Film Soundtracks, one genre with the albums already tagged so, on album and artist pages, the genre walls, Home's genres, the Library's filters and the Qobuz browser. Your files are not changed, and a genre wall kept from before still finds its albums
- Changed - the share card's shaded glass is the whole card: it sat 48px in from the card's edge with rounded corners and a rim of the blurred cover round it. It now reaches every edge, and the room the rim took goes to the cover (424 to 464px) and the review (31 to 33px across a wider column); the longest review still comes through whole. On the page and in the app (item 387)
- Fixed - devices on your tailnet were taken as the internet, never home, through the built-in Tailscale: the engine joined before the server had chosen the port of its own (item 362), was sent to the main port, where its word on who asked isn't believed, and kept that for as long as the server ran. The log said "a request from 127.0.0.1 named who asked through a proxy that isn't trusted" at every start. The port is now chosen before the engine starts, and said on the server's first line (item 383)
- Fixed - Settings → Updates offered a Mandarin Bridge the version it already ran, over and over ("Try the update again"): a Bridge from dev's test build and the release of the same version are built from different commits, and the commits alone were compared. A Bridge is now offered a newer version, or, following dev's test builds, a newer build of its version; asked to update to anything else, Mandarin says it is already on the newest (item 384)
- Fixed - Mandarin Bridge 0.3.5 for Linux and the Pi: an update whose secure connection to GitHub fails before GitHub's certificate is seen says what .NET said, and is fetched with curl instead, checked as before; installed again by hand, a Bridge no longer goes on running an older update it fetched itself (item 385)
- Fixed - the container stopped, and was started again over and over, where it couldn't hand a folder to the user the server runs as (a data folder on an SMB share, or on NFS with root_squash): it now says so and starts. And the server kept only PGID's group, so music readable through another group (a NAS's "media", say), which the server read as root, it couldn't: it now keeps the groups that own the music folder and the folders directly in it, never root's (item 386)

## v1.2.5

Versions of one album are one album, the highest resolution its main; an album's page on a phone redesigned, its tabs held at the top; clipping shown when upsampling, with Headroom to prevent it; how fast a track is made, and a safety net that puts back an Output the server can't keep up with; the music folders followed as they change, network shares included. Every finding of a security audit fixed: the Docker image runs as a user, not root; forwarding headers trusted only from named proxies; covers never fetched from your network; links handed to devices expire; the Bridges' ports guarded; signed releases. Mandarin Bridge 0.3.4. Settings → Updates works in Docker again with the server running as a user. Items 345 to 382; 1.2.3 is folded in, and there was no 1.2.4.

- New - Versions of one album are one album (an original and its remaster), "2 versions" under the tile, the highest resolution the main or the one you choose; the album's page lists every version
- New - Clipping when upsampling is counted and shown in red on Now playing, and Headroom when upsampling (Auto) turns a track down by just what its peaks need
- New - The signal path says how fast a track is made ("Keeping up at 4.2× real time"), and an Output the server can't make in time, or the device can't play, is put back to the last that played well
- Changed - An album's page on a phone: the cover on top, the title across the page, tabs for Tracks, Credits, About and Versions held at the top with the page cut off under them, Share card in ⋯, no previous and next buttons
- Changed - The music folders are followed as they change: an album shows as it is copied in, and a network share's or mergerfs folder's changes within half a minute
- Changed - Search's count is under the search field, which keeps its width; "Extended" ends an edition's title
- Fixed - Security: The Docker image runs the server as user 1000, not root (PUID and PGID), its data handed over at the first start
- Fixed - Security: Forwarding headers are believed only from TRUSTED_PROXIES and the built-in Tailscale; a reverse proxy on the same machine needs TRUSTED_PROXIES=127.0.0.1
- Fixed - Security: Covers from elsewhere are never fetched from the server's machine or your network (ART_HOSTS names exceptions)
- Fixed - Security: Addresses handed to devices expire after 30 days, and a speaker gets only what it was handed
- Fixed - Security: Mandarin Bridge's port takes changes only as JSON from its own pages and never updates backwards; a page on another port can't use the browser's sign-in
- Fixed - Security: Scripts run only from Mandarin's own pages; with the sign-in off only your own Tailscale devices count as home; releases can be signed and updates checked against the key; plain http from outside is logged
- Fixed - An album of mixed sample rates played nothing with Albums as one stream on
- Fixed - An album deleted from the music folders stayed on its artist's page
- Fixed - The built-in Tailscale wouldn't start after the change to a non-root container
- Fixed - The Android app's album tabs were squashed into a column of letters
- Fixed - Mandarin Bridge's update said only "SecureConnectionError"; it now says why
- Fixed - Settings → Updates couldn't update the server in Docker once the server ran as a user, not root
- Fixed - The Linux Bridge's install line and the server's update stopped at GitHub's first passing download error (504); each now tries again

### Every change

- Fixed - the v1.2.5 release stopped at its build of the server for in-app updates: "cp: cannot create regular file 'bin/mandarin-server': Text file busy", a server one of the tests before it had left running from that file. server/build.sh now puts the program in place by a rename, which replaces it while one runs from it (item 382)
- Fixed - the Android app's and Mandarin Bridge's builds failed before they began while GitHub's release service answered Gradle's own download 504 (on 9 Nov 2026, for many minutes on end): the wrapper fetches it once a try. Gradle is now fetched ahead by curl, trying again for up to ten minutes, put where the wrapper looks, and checked by the wrapper against Gradle's published SHA-256, now pinned in both apps (item 381)
- Fixed - a download from GitHub that failed for a moment stopped what needed it: GitHub's download service answers 502 or 504 now and then for a file that is there, and the Linux Bridge's install line stopped ("curl: (22) The requested URL returned error: 504"), as did the server's update from Settings ("download HTTP 504"). The install line now tries five times, a few seconds apart, saying so, and the server's update four, for a 5xx, a timeout or a lost connection; a file GitHub says isn't there is said at once (item 380)
- Fixed - Settings → Updates couldn't update the server in Docker: "Couldn't start update: Access to the path '/app/.update' is denied". Since the server stopped running as root (item 354) it can't write the image's /app folder itself, only its own files in it, and the update unpacked itself there, and would have laid the README, changelog and licence there too. It now unpacks in a temporary folder where the install's folder can't be written, lays in what the server's files are (its pages, package.json, SQ-tool, its program) and leaves those three papers out. /app itself stays root's: the image's entrypoint, run as root, is there (item 378)
- Fixed - every update Dependabot proposed (item 365) showed a red APK check: its branch's push built the app and Mandarin Bridge as a build that may be published, which since item 364 fails without the signing key, and a push of Dependabot's is given none. Its branches are now built by their pull request alone, which uses the debug key as any pull request does (item 376)
- Changed - the Android and Bridge workflows use actions/setup-java 6.2.0 and actions/cache 6.1.0, the cache the version the other workflows already used: Dependabot's update (#723), closed while its checks were red over item 376, applied here (item 377)
- Fixed - the built-in Tailscale wouldn't start after the update that stopped running the server as root (item 354): "failed to migrate existing TPM-sealed state file ... permission denied". A data folder that was the user's already (one mounted from the host, say) was taken as handed over, though what the root server had written inside it, the Tailscale state among it, was still root's, and the server could no longer open it. At start the whole data folder (and the program and page) is now handed over whenever anything in it isn't the user's; nothing to do but update (item 374)
- Fixed - a speaker could have any track or cover without a signature (the security audit's eighth finding): a request from one of the speakers' own addresses was let have every stream and every cover, so a speaker not to be trusted could copy the whole library. A speaker asking unsigned now gets only the addresses this server handed out (a track queued on it, its cover) while they are good, kept across a restart so a queue made before it still plays; signed addresses are as before (item 369)
- Fixed - an update from Settings was checked only against a checksum published in the same release (the security audit's ninth finding), so whoever could replace the release, its checksum with it, could have every install take what they put there. Releases are now signed with Mandarin's release key, the server's builds each with a .sig beside it and the Linux Bridge's in its sidecar, and once the programs carry the key's public half (made with tools/release-key.sh, its private half the RELEASE_SIGNING_KEY secret) an update not signed with it is refused, the server and the Linux Bridge alike; until then the checksum alone, as before. Mandarin Bridge 0.3.4 (item 371)
- Fixed - an APK could be published signed with the debug key committed to the repository (the security audit's tenth finding): the app's and Mandarin Bridge's builds fell back to it whenever the signing secret was missing, and anyone can sign with that key, so a phone with such a build would take anyone's APK as an update. A build that may be published now fails without the signing secret; only a pull request's build, which is never published, may use the debug key. Builds made with the signing secret, as every published one has been, are unchanged (item 364)
- Changed - "Extended" makes an album's title end an edition, as Deluxe, Limited Edition and Remastered already did: Radical Optimism (Extended), Radical Optimism [Extended] and Radical Optimism - Extended are versions of Radical Optimism, one tile, "Extended" what tells it apart; before, it was an album of its own (item 361)
- Fixed - the workflows ran actions named by a tag (actions/checkout@v7 and the like), which whoever holds an action's repository can move (the security audit's fourteenth finding), in jobs that hold the APK signing key and the image registry's login. Every action is now pinned to its full commit, its version in a comment beside it, and Dependabot proposes new versions into dev (item 365)
- Fixed - an album that mixes sample rates played nothing to a device with Albums as one stream on, when its Output makes DSD (or upsamples to the highest rate): its tracks were joined into one stream by an address that doesn't say a track's own rate (DSD256 from 44.1 kHz and from 48 kHz are both .d256; 705.6 kHz is the highest from 44.1 and from 88.2), and a stream must be of one rate, so the server refused it, then the rest of the album from the next track, and so on; a Mandarin Bridge said "400, Bad Request" each time. A stream now goes on only while the tracks' own rate does: an album of two rates is two streams, one after the other (item 360)
- Fixed - the pages had no script policy (the security audit's thirteenth finding): they now send Content-Security-Policy script-src 'self' with object-src 'none' and base-uri 'self', so a title or tag that ever slipped past the page's escaping as markup couldn't run as script. The sign-in page's one inline script (its light or dark look) is a file of its own; nothing else on any page changes (item 366)
- Fixed - an album deleted from the music folders stayed on its artist's page: the page, in the app and in the browser, was kept for a quarter of an hour and drawn as it was, so the album's tile stayed and opening it said it was no longer in the library. When the library changes, the artists' pages kept are asked afresh when next opened, and an artist's page open in the app reads its albums again there and then (item 357)
- Changed - Search's count ("1 artist, 60+ albums") is under the search field, in the app and on the page: beside it, it took the field's width, more the longer the count; the field is now the same width whatever the count says (item 372)
- Changed - an album's page on a phone: Share card is in its ⋯ menu, no longer a button at the top, and the previous and next album buttons are gone, leaving Back at the corner. Tracks, Credits, About (and Versions) sit centred, clear of Back, with nothing behind them, in their place and held at the top as the page scrolls. In the app and on the page (item 373)
- Changed - an album's tabs held at the top of a phone's screen: the tracks passed under them and showed through their words, making both hard to read. Held, the page is now cut off at a line just under the tabs, the full width of the screen, so above it is the screen's own background and the cover's glow, as if nothing were there, and the tracks disappear at that line instead of under the tabs. No bar is painted, which never matched the glow. In the app and on the page (item 375)
- Changed - no dark bar behind an album's tabs on a phone: in their place under Play Now and Queue, over the cover's glow, Tracks, Credits and About have nothing behind them; held at the top as the page scrolls, their row is filled with the page's colour so the tracks don't show through, and empties again back in place. In the app and on the page (item 358)
- Fixed - a request from the server's own machine was believed about who sent it (the security audit's fourth finding): its X-Forwarded-For, X-Real-IP or Forwarded named the caller, so a raw forward, a tunnel or a proxy passing a client's own header on let a request from the internet claim a home address, create the account on a fresh install or come in with the sign-in off. Now only the proxies named in TRUSTED_PROXIES and the built-in Tailscale (on a port of its own, on this machine alone) are believed; a request naming a caller through anything else is taken as the internet, never home, and the log says once how to trust a proxy of yours. A reverse proxy on the same machine (nginx, Caddy, `tailscale serve`) now needs `TRUSTED_PROXIES=127.0.0.1`. The built-in Tailscale, and devices reaching the server directly, need nothing (item 362)
- Fixed - with the sign-in off, the tailnet was all of Tailscale's range, 100.64.0.0/10 (the security audit's eleventh finding), which is carrier-grade NAT too, given by some mobile and fibre providers, and holds nodes shared in from other people's tailnets: all of them came in as home. With the built-in Tailscale, the engine now says which addresses are your own devices (signed in as your account), and only those are the tailnet; without it (Tailscale on the host), the range, as before (item 370)
- Fixed - the library following the music folders: an album copied in showed only once the whole copy had paused for twenty seconds, so a copy of ten albums showed nothing until it ended, and a network share's or a mergerfs folder's changes (which the file system never reports) waited for the six-hourly scan or Rescan library. A deletion is now read about five seconds after it; a copy is read at least every 30 seconds while it goes on, so each album shows as it is copied in; and a folder whose changes can't be heard (a network share, a FUSE folder, or more folders than the system's limit) is looked at every 30 seconds, its folders' times compared, and read when one moves (item 356)
- Fixed - a page on another port of the server's machine could change things with a signed-in browser's sign-in (the security audit's fifth finding): the browser's cookie is SameSite=Lax, which another site never carries, but another port of the same host is the same site, and a form there could post with it, running a change that needs nothing more (Rescan library). A change sent with the browser's cookie now must come from Mandarin's own page (the browser's Sec-Fetch-Site, or its Origin where it sends none), as one let in with the sign-in off already had to; reads are never asked, and the Android app, which signs in another way, is let be (item 363)
- Fixed - the album page's tabs in the Android app: on a phone held upright, Tracks, Credits and About were squashed into a column of letters at the left, a letter a line, and under them the Tracks and Credits headings said again what the tab already said. Each tab is now as wide as its word, its brass bar under it as wide; under the tabs no heading repeats them, in the app or on the page (item 355)
- New - the server's log says when a request arrives over plain http from outside the home network, once a day for each address (the security audit's twelfth finding): Mandarin speaks plain http, which is safe at home and over Tailscale, but over a port forwarded to the internet the app's sign-in would cross it unencrypted. The README says to reach Mandarin away from home through Tailscale, never a port forward (item 367)
- Fixed - the server's container no longer runs the server as root (the security audit's third finding): a fault in it, or in ffmpeg or a picture library reading a file, had the whole container's rights, and wrote what it liked to the data volume and to any folder mounted writable. It now runs as user and group 1000, or the PUID and PGID given (PUID=0 keeps root). On its first start it takes over its data volume and its own program and page, so an install that ran as root keeps its library, and Settings → Check for updates still puts a new release in place. It keeps one of root's rights, a port under 1024 (PORT=80), and SYS_NICE where the container is given it. Music only needs to be readable by that user; a pack folder mounted writable must be writable by it (item 354)
- Fixed - the addresses handed to speakers and players never expired (the security audit's seventh finding): one that leaked, in a device's log, a screenshot or a proxy's log, gave its holder that track or cover for good. Each now carries its expiry, thirty days on, signed with it, and is refused after it or with it changed. Thirty days, so a Sonos queue played again from the Sonos app days later still plays; what Mandarin plays again gets new addresses. Addresses handed out before this version are taken for thirty days from its first start, so nothing queued stops at the update (item 368)
- New - versions of one album are one album: the original Metallic 'KO and its 2015 remaster were two tiles with nothing to tell them apart. Albums of one MusicBrainz release group (their tags', or their applied match's), else of one act and one title once its version words are off ("(2015 Remaster)"), are versions of one album; never two of different release groups, nor one title from different years with no edition between them (Peter Gabriel's four "Peter Gabriel"); a compilation, a box set's disc and a Qobuz or Tidal album each their own. The lists (the Library wall, an artist's page, search, Home's rows, labels, Smart Picks, Random Album Radio) show the main version alone, "2 versions" under its artist; the main is the highest resolution (the newest release where two are alike), or the one chosen on the album's page, kept across scans. The album's page lists every version, each saying what tells it apart ("2015 Remaster · 24/96", "Original · 16/44.1"), a tap opening it, and Make this the main version; on the page and in the app (item 345)
- New - keeping up, and a safety net for Output: a track made as it plays (upsampled in a filter, or made DSD from PCM) now says in its signal path how fast it is being made as it goes, as Roon says its processing speed ("Processing · Keeping up at 4.2× real time", "Made at 6.1× real time, the whole track ready"), read over the last ten seconds it worked, never the time it was held ahead of the device; slower than real time, Now playing says it is falling behind. Each device keeps the Output that last played well (a track 20 s in, made with room to spare, or nothing made). Set to more than the server can make in time (slower than real time over ten seconds), or to what the device can't play (a SlimProto player saying it couldn't play the track), the device's Output is put back to the one that played, the track plays on under it from where it was, the device's page says what happened, and choosing that Output again says what happened last time. Never for a Qobuz or Tidal stream, and never when the Output was changed since the track began (item 346)
- Fixed - dev's Android build failing on a download: when GitHub's release downloads (where Gradle and some of Kotlin's jars come from) answered 504 for hours, every dev APK failed before it was built, however often it was run again. A Gradle step that fails fetching what it needs is now tried again, three tries in all (a build that fails on its own is not), and dev keeps Gradle's cache as main does, so its builds take Gradle and the libraries from it rather than downloading them each time (item 350)
- Fixed - the Android build's last download from GitHub's release service: libopus, which the app's native code is built from, was fetched by CMake during every build, and failed the APK whenever those downloads did. CI now fetches it once ahead of the build, with retries and Xiph's own downloads as a second source, checks it and keeps it; CMake builds from that copy, else fetches it from either source, and whichever it is must match libopus 1.5.2's SHA-256. A Gradle step that fails on CMake's download is tried again too (item 351)
- Fixed - Mandarin Bridge's port could be changed by a web page: with no sign-in, and any body taken as JSON, a page open in a browser on the home network could rename a Bridge, change its DAC, move a Pi to another Wi-Fi network, start a recording or have a Linux Bridge install an older release. A change is now taken only as JSON and never from another site, and an update never goes backwards. Mandarin Bridge 0.3.2 (item 352, the security audit's first finding)
- Fixed - a cover could be used to make the server fetch an address only it can reach: a picture from elsewhere (a "u-" cover key: a radio station's logo, a Sonos queue item's cover, Last.fm's) was fetched from whatever address it named, so whoever could ask for a cover could have the server ask the home network's devices, the machine's own services or a cloud's metadata address. Every connection it makes for a picture, each redirect's too, is now checked as it is made: an address on this machine or a private network (IPv4 and IPv6) is refused, and the connection is made to the address checked, so a name answering differently the second time gets nowhere. The Sonos speakers' own addresses are allowed (their queue's covers are served there), and so are hosts named in the new `ART_HOSTS` (item 353, the security audit's second finding)
- New - clipping, and Headroom when upsampling: a track mastered to full scale has peaks between its samples above it, and upsampled, PCM's word couldn't hold them, so it was clipped there, silently. Each making now counts the samples it clips and says so as it goes: the upsampling line on Now playing turns red, on the page and in the app, its Signal path step saying how many and how far over. A device's Output has Headroom when upsampling, Auto by default or Off: Auto turns a track Mandarin upsamples, or makes DSD of, down by what its peaks between samples need after its levelling, and half a dB more, from its true peak as the loudness scan or an upsampling of it measured it; a track that doesn't need it keeps its level, and DSD's own 2.9 dB of room is allowed for. With the DSP's Auto headroom it adds to it; a headroom set by hand is left as set. The signal path shows it as a step of its own (item 348)
- Changed - an album's page on a phone, redesigned: the cover on top, centred, with the date, rate and length on one centred line under it; the title across the page in Young Serif, the artists under it; Play Now, Queue, the heart and ⋯; then tabs, Tracks, Credits, About and, where it has them, Versions, held at the top as the page scrolls. The album's genres, label and score are About's. The version pills, which grew into blocks with long edition names and pushed the tracks off the screen, are gone: the Versions tab lists them, a row each with its cover, edition, rate, tracks, length and year, the main one and the one open tagged, its ⋯ playing it or making it the main version. A version chosen there is shown in the page's place: only its tracks, length and rate change, the title stays as it is (without its version's words), and nothing the album's own (its date, credits, write-ups) is fetched again. Make this the main version is in the album's ⋯. Two versions told apart by nothing else are labelled by their tracks. On the page and in the app; a tablet's three columns, and the page from 720px wide, keep everything showing at once (item 349)

## v1.2.2

Two acts of one name are two artists (Airbag from Norway and Airbag from Argentina), told apart by MusicBrainz's ids in the files or Mandarin's own matches, each with its own page, picture and facts; the signal path in as few steps as it can be, with Now playing's short line; the share card the card alone, its review always and bigger; logging on by default. Fixes: a queued album stopped the one playing; the Android Library wall's filter and sort; the Library Scanner stopped by iTunes matches. Items 330 to 343.

- New - Two acts of one name are two artists (Airbag from Norway and Airbag from Argentina), told apart by the MusicBrainz artist ID in their files or Mandarin's own matches, each with its own page, picture and facts
- New - The signal path in as few steps as it can be, and Now playing's line under the title is its short version ("Gaussian steep ×16 · 7th-order · DSD256")
- Changed - The share card is the card alone: its review always on it, and bigger; its links, suggestions and settings are gone
- Changed - Logging is on by default, in the server and the Android app
- Fixed - Queuing an album, or Play next, stopped the one playing where Mandarin made it as it played (DSD from PCM, upsampling)
- Fixed - The Android app's Library came back filtered to an old search, and lost a sort chosen there
- Fixed - The Library Scanner kept stopping ("MusicBrainz isn't answering") over albums iTunes had matched
- Fixed - An artist's page showed another act of the same name, and the app kept showing it after the server had found the right one
- Fixed - A track stopped on purpose was logged as failed

### Every change

- Improved - a release's notes, on GitHub and under Settings → Updates, are its summary and one short line for each change, where they were every entry of the changelog in full: a version's section opens with them, and "### Every change" heads the entries (item 344)
- Fixed - a test of the Shelf's album view failed now and then on a busy machine ("the view ends at the bar"): it measured the view a fixed 0.6 s after the album was up, and the view unfolds out of its case for 0.7 s, so a quick album or a slow moment measured it mid-way. It is measured once its unfolding is over (item 343)
- Fixed - an artist's page could keep saying who another act of the same name was after the server had found the right one (Airbag from Norway still "Band · Spain · since 1998" while the Artists wall had their picture): the app kept a page for fifteen minutes and asked nothing of it again in that time, and the server, while it looked the act up again, answered with the other act's entry. Who they are is now asked at every visit, and asked again every few seconds while the server is still looking, in the app and on the page; meanwhile the server no longer says the other act (item 342)
- Fixed - the Library Scanner kept saying "MusicBrainz isn't answering; trying again in a few minutes" and stopped identifying ten minutes at a time, over and over: the lookup of each match's act (item 333) asked MusicBrainz for matches iTunes had made ("Ask iTunes too", an id MusicBrainz has no release for), MusicBrainz refused each (HTTP 400), and three refusals in a row were taken for MusicBrainz being away; nothing kept them as asked, so the same albums were asked again at every turn. A match of iTunes's is not asked of MusicBrainz, and a release MusicBrainz refuses or doesn't know is kept as asked, once, and never taken for MusicBrainz away (item 341)
- Fixed - an artist's page said who another act of the same name was: the owner's nine albums by Airbag from Norway showed "Band · Spain · since 1998" and the Spanish band's picture and links. Who an act is was looked up once on MusicBrainz by the name alone (the first Airbag it found) and kept for the name. The page and the background lookups now take the act the library's albums are by: the MusicBrainz id their tags or matches say, else the act MusicBrainz credits with their titles; one kept for the name that is another act is looked up again by itself. Acts that share a name in the library (item 330) are each looked up and pictured as themselves, on their page and on the Artists wall (item 340)
- Fixed - the Android app's Library wall lost a sort chosen there ("Recently added" back to "Release date") once an album or Now playing had been opened over it and closed: the wall was built again in the view it had been opened with. Its sort, Focus, filter and room are now kept through whatever is opened over it, and its filter no longer comes back or goes (item 339)
- Improved - the share card is the card alone: its review is always on it, a fifth bigger (26 to 31 px, the card growing to hold it), with whose words they are as before; "If you like this" (the three acts suggested under it), the places to hear or read about the record and Settings → Setup → Share Card (the Review switch, the services and their default, the review sites) are gone, from the page and the app, with all that made them: the server's suggestions, its search links, its Qobuz app link and the settings kept for them (item 336)
- Fixed - the Android app's Library wall came back narrowed to the last name typed in its filter ("airbag": 34 of 13,917 albums), with no field to see or clear it: the app kept the name filter with the wall's sort and Focus, for the next visit and the next start, where the page keeps it for the moment only. The filter is no longer kept (one kept already is let go), and a wall opened with a filter shows it in its field (item 338)
- Fixed - queuing an album while another played stopped the one playing, where Mandarin made it as it played (DSD from PCM, upsampling, an album as one stream): queuing told the making to keep only the queued album's tracks, and the stream the device was playing was stopped, the device falling silent mid-track. Queuing now stops nothing; playing an album at once, or skipping, still stops what is no longer wanted, but never what a device is still to play (item 337)
- Fixed - the MusicBrainz lookup that files albums under their act (item 333) read the whole library again, and wrote the album edits' backup (covers included), for every album it filed, every few seconds through a whole library; filing an album is no edit: the library is now read again once a minute at most while it works, and once it is done, the backup left alone (item 335)
- Improved - logging is on by default, in the server and in the Android app (Settings → Setup → Logging): a fault seen once is in the log when it is saved, where it was off unless switched on, and an app installed again (a test build over a release) started with it off. Switched off it stays off, across restarts and updates; each log is kept to a few megabytes, without what is yours alone, as before (item 334)
- New - two acts of one name are told apart by Mandarin's own MusicBrainz matches too, where the files carry no MusicBrainz id: an album identified before item 330 kept its release but not the act's id, so each such applied match's release is asked of musicbrainz.org once (the pack keeps the act's name alone), the act's id and MusicBrainz's word for it kept, and the album filed under that act at once, no file touched. Names with the most albums go first (a name with one album is never two acts); it takes turns with identifying new albums and keeps to the identification scan's hours. Albums never identified still need their files tagged, or the artist renamed on their page (item 333)
- Fixed - a track Mandarin stopped making on purpose (another album played, or skipped from while it waited its turn) was logged as "transcode failed … another play", though nothing failed; it is now logged as stopped, with why ("no longer made: skipped from"). It also failed dev's test run on a slower machine, where the earlier track was still waiting its turn (item 332)
- Improved - the signal path in as few steps as it can be: Source ("FLAC 16-bit 44.1 kHz 2ch"); Bit depth conversion ("16-bit to 64-bit float"), where Mandarin works the samples (upsampling, DSD made from PCM, the DSP: it decodes them to 64-bit float and works them there; a stream it only passes on has no such step); Volume levelling where it is on ("−7.3 dB · ReplayGain"); then what goes out in one line ("Gaussian steep ×16 · 7th-order · DSD256", "Long ×2 · 24/88.2 kHz", the dither with it where Mandarin makes it), where upsampling, the DSD modulator and the output were three; and the device's own word on what its DAC is fed, as before. Now playing's line under the title is that same short line (item 331)
- Fixed - two acts of the same name (Airbag from Norway and Airbag from Argentina) were one artist, their albums run together on the Artists wall, the artist's page and "More by". Every album is now filed under an artist of its own in the library (an `artists` table, each act its own id, the same name allowed on many), told by the act's MusicBrainz id: from the files' tags (MusicBrainz Album Artist Id, else Artist Id, as Picard writes them in FLAC, MP3, M4A and the rest), else from the album's applied MusicBrainz match. Acts that share a name are each their own artist on the wall, in search and on their page, each told apart by MusicBrainz's word for it (from a match) or its albums' years; an album's link to its artist and its "More by" open its own act, on the page and in the app. A name only one act has stays one artist, its tagged and untagged albums together. The next scan reads every file's tags once more for the id (item 330)

## v1.2.1

Mandarin Bridge sent a continuous stream of PCM over SlimProto, made by Mandarin, the DAC never let go between tracks and given half a second of silence where the rate changes; Squeezelite players too. New upsampling filters (Gaussian, Long and Very long, minimum phase for each), shaped dither at the DAC's real bits, three DSD modulators and Output as recipes, with far less of the processor; albums as one stream, a renderer's own player (MPD); the Linux Bridge says when the kernel holds back a DAC's native DSD, and a Linux server leaves its USB DAC to Mandarin Bridge for Linux. Mandarin Bridge v0.3.1. Items 295 to 329.

- Fixed - a Linux server looked for its own sound devices once after it started and never again: with none of its own to list, the look round was over at once, before it was kept as under way, and stayed kept so; a sound card from before was forgotten only if that first round saw it. A round over at once is no longer kept (item 329)
- Fixed - updating Mandarin Bridge for Linux or the Raspberry Pi from Settings → Updates always failed, leaving "Try the update again": the Bridge asked GitHub for the release without saying what it was (no User-Agent), and GitHub refuses every such request. It now says it is Mandarin Bridge, and where an update fails, why is said in words ("GitHub answered 503", not the program's own error code) and shown under the Bridge's row, in the app and on the page; the Android app's row gave a Bridge's long name the room and left its button a few letters a line, as the page now does too: the button's words on one line up to half the row, the name wrapping beside it (item 327). A Bridge already installed can't update itself past this: install it again by hand this once
- Fixed - Mandarin Bridge for Linux and the Raspberry Pi sent DSD as DoP to a DAC that Linux offers native DSD (the owner's SMSL SU-1 on DietPi, kernel 6.12): Linux 6.x lists a raw-DSD altset as "Format: SPECIAL DSD_U32_BE", and the Bridge read only the line's first word. It now reads every format the line names, and sends native DSD, up to DSD512 where the DAC takes it (item 325)
- Improved - a Linux server plays no sound device of its own: a USB DAC on the computer Mandarin runs on is played by Mandarin Bridge for Linux, installed beside it, which plays it as a room of its own (native DSD where the kernel offers it, the DAC kept between tracks). The server's own USB output kept dropping the DAC and competed with the Bridge for it. A sound card the server had in Audio Devices is forgotten by itself, and Audio Devices says how to play a DAC there until a Bridge is listed; the image no longer carries the audio engine, and the container needs no --device /dev/snd or --privileged for sound. SQ-tool's recording of a DAC on the server (off its USB bus) goes with it: Mandarin Bridge records what its DAC is fed. A Mac's own sound devices are played as before (item 324)
- New - Mandarin Bridge for Linux and the Raspberry Pi say when a DAC's native DSD is held back by the computer's kernel: Linux's USB audio driver offers a DAC native DSD only where its own list knows the DAC's maker, so any other DAC is given DSD as DoP even where it says it takes DSD natively (as it did over Mandarin Bridge for Android, whose driver reads the DAC itself). The Bridge now reads the DAC's own USB descriptor, and where it says native DSD and the kernel offers none, its page, its log and /dac.json give the one line that has the kernel offer it for that DAC (an `snd-usb-audio` option in /etc/modprobe.d), to apply and replug (item 323)
- New - Mandarin Bridge (Android, Linux and the Raspberry Pi) is played one continuous stream of PCM over SlimProto: Mandarin decodes each track itself (and upsamples it, or whatever the Bridge's Output asks) and sends the Bridge the samples alone, one track on into the next in the same stream while they are of one rate and depth, so the Bridge only plays what comes and its DAC is never let go between tracks. Where the next track is of another rate or depth (16/44.1 after 24/96), the stream ends with the last sample of the one before and the next begins a stream of its own, given ahead. A DSD track goes as its file, natively or as DoP, as before. Now playing follows the track heard from where the Bridge is in its stream, and the Bridge's screen and notification are told each track as it comes. A seek makes the track again from there, the track after it still following. Squeezelite players are sent each track's file as before (item 322)
- New - a change of rate between two tracks is given half a second of silence at the new rate before the music, so the DAC settles without a click or pop: on Mandarin Bridge (Android, Linux and the Raspberry Pi), on the Android app's USB direct, and on the server's own sound devices. Tracks of the same rate still follow one another with nothing between them (item 322)
- Fixed - a Mandarin Bridge whose app was installed again showed up as another device each time, in Audio Devices and in Settings → Updates (five rows for one FiiO R7), as did its log: a Bridge that connects from the address an earlier one had, now gone, is that Bridge. It keeps the name and settings it had and the earlier one is forgotten, and Settings → Updates lists each Bridge once (item 321)
- New - a device's Output opens with Sound, its settings as recipes: Bit-perfect; where it takes more than 48 kHz, Upsampled with the Standard filter, with the Gaussian ones, with them in minimum phase, and with the Very long filter and shaped dither; where it takes DSD, DSD at its highest multiple with the 7th-order modulator. Each says what it does for that device (its highest rate, its real bits, its DSD rate), the one in use marked; a tap sets what it names and leaves the rest. Custom, or any row changed, opens Advanced, where every row of the Output is as before; DSD as PCM, the player, Gapless and Fixed volume stay outside it (item 320)
- Fixed - the Standard filter's words say again that for PCM it is SoX's filter, Mandarin's own on the way to DSD and in minimum phase (item 320)
- New - Phase on a device's Output, Linear or Minimum, for both its filters: in minimum phase each filter keeps its levels at every frequency and puts all its ringing after a sound (0.15 ms before it at most, where the linear filters ring 0.2 to 47 ms before). Every filter but Gaussian steep, which keeps every sample of the file only in linear phase. The filter list's Minimum phase is now the standard filter with Phase set to Minimum; a device set to it is kept so. The list's notes now say each filter's measured figures (item 318)
- New - two long filters on a device's Output, Long and Very long: the standard filter's design made 8 and 32 times as long (262,145 and 1,048,577 taps at ×16), flat to 21.8 and 21.9 kHz for a CD and 270 and 284 dB down from 22.1 kHz, where the standard filter is flat to 21 kHz and 113 dB down there; their ringing, either side of a sound, 28 and 47 ms where the standard's is 8, at 22 kHz. They run as fast as the standard filter; a track takes 0.15 s and 0.6 s longer to start, and Very long takes some 400 MB while it plays. Mandarin's own, made as the track plays, joined to its album's neighbours as the others are (item 317)
- Fixed - an album's track made DSD on into the next one could wait for ever where the next was shorter than the upsampler holds back (a quarter of a second with the standard filter, seconds with the long ones): its file is now finished from what is in (item 317)
- Improved - upsampling and making DSD take far less of the processor, with the same output: PCM as DSD256 now takes 37% of one core per second of music where it took 68% (DSD128 20% from 41%, DSD64 15% from 28%; measured on a 2.1 GHz Xeon), and upsampling ×16 runs 1.5 times as fast. The filter's transform and the doublings to the DSD rate work four samples at a time, giving the same bits as before; the modulator's sums are taken in an order that waits less between samples (its measured noise unchanged), and one core now runs both channels' modulators, where each took a core (item 319)
- New - where Mandarin makes the PCM (upsampled, not made DSD), a device's Output sets how its last bit is rounded: the DAC's real bits (as sent, or 23 to 20, the bits it resolves above its own noise, the dither put in at that bit and those below left at zero) and the Dither, Flat (the default, as before) or Shaped of the 3rd or 5th order, its noise moved above the audio band. Measured on a tone at half scale at 705.6 kHz and 20 bits: Flat −130 dB in the band, Shaped 3rd −192 dB, Shaped 5th −233 dB, each with more noise above the band. Shaped is made at 88.2 kHz and up; at 44.1 and 48 kHz, Flat. Mandarin's own, made as the track plays; Now playing's signal path says it (item 301)
- New - Mandarin Bridge for Linux and the Raspberry Pi play from Mandarin over SlimProto as the Android one does, where they were UPnP renderers: found by themselves (or pointed at Mandarin with `--server`), their DAC read as before, its ✓ shown, updated and their logs read from Settings → Updates; their name and settings kept (item 316)
- New - Mandarin Bridge for Android plays from Mandarin over SlimProto, where it was a UPnP renderer: it finds Mandarin by itself, and Mandarin reads its DAC from it as before (its rates, its ✓, its updates and its log in Settings → Updates). Each track Mandarin sends it says what it is, for the Bridge's screen and notification. A Bridge Mandarin knew as a UPnP renderer keeps its name, whether it was on, and its settings. Mandarin Bridge is 0.3.0 (item 315)
- New - a Squeezelite player's page has Output, as a renderer's: upsampling (×2, ×4, Max), the filters, the bit depth, DSD as PCM, PCM as DSD and its modulator; its rates and DSD are its own word, from its hello. Gapless says it plays one track into the next from its own buffer, with nothing to set, and how its -r option pauses at a change of rate. About says it connected to Mandarin, over SlimProto (item 313)
- New - seeking on a Squeezelite player: it can't seek within what it fetches, so the track is fetched again from that point; upsampled or made DSD it is made from there, as an album's stream is begun part-way (item 313)
- Fixed - the ✓ on Now playing for a Mandarin Bridge could never come for a track: Mandarin asks the Bridge what it feeds its DAC once a track has played a couple of seconds, and where that one ask went unanswered, or the Bridge said it played nothing (busy, or between tracks), it never asked again for that track. It now asks again at the next read until it has the Bridge's word (item 314)
- New - Squeezelite players (and Squeezebox-compatible hardware) play from Mandarin over SlimProto: Mandarin answers on port 3483, a player finds it by itself or is pointed at it (`squeezelite -s <server-ip>`), and appears in Settings → Audio Devices under the name it gives; switched on, it plays the queue one track into the next from its own buffer, never stopping between them, with Pause, Next, Back and the volume. To pause at a change of rate so the DAC settles without a click, start Squeezelite with a rate list and delay (e.g. `-r 44100-768000:500`). Seeking, and choosing upsampling on a Squeezelite player's page, follow (item 312)
- Fixed - a command the server doesn't have (one typed wrongly, or from a newer Mandarin) started a second server inside the container beside the one running, its jobs and Tailscale with it, until it fell over on the port: it now says there is no such command, lists those there are, and stops (item 310)
- Fixed - upsampling to PCM played nothing on a Chord Poly or a Mandarin Bridge on a FiiO R7: a device whose bit depth was Auto, and which listed 32 bits, was sent 32-bit FLAC, which neither could decode. Auto is now 24 bits; 32 goes out only where a device is set to 32 (item 308)
- New - a device's own player (Settings → Audio Devices → a device → Output → Player): where a renderer has MPD beside it, as a Chord Poly does, Mandarin can hand MPD the queue instead of UPnP, and MPD plays one track into the next by itself, gapless, as it plays its own library; Mandarin follows it from what MPD says (item 306)
- Fixed - Albums as one stream on a Chord Poly went a track at a time, with a long gap at each: the Poly named the track it had been playing for a moment after the album started, and Mandarin took that for the album stream having ended. It now stays one stream (item 305)
- Fixed - PCM at 705.6 and 768 kHz played nothing on a Chord Poly, which can't decode FLAC at those rates: it goes as WAV again, as before. With Albums as one stream at those rates, an album goes as a few streams of under 4 GB each (12.7 minutes at 32-bit/705.6 kHz), the most a WAV can say (item 307)
- New - a choice of three DSD modulators for PCM made DSD (Settings → Audio Devices → a device → Output → Modulator): the 7th order (as before), the 7th order wide, which holds its noise down to 50 kHz (DSD128 and DSD256), and the 9th order, quieter in the audio band (DSD64 and DSD128); each measured and shown with its figures, and the signal path says which one made the track (item 303)
- New - Albums as one stream (Settings → Audio Devices → a device → Output → Gapless): an album's tracks go to the device as one stream, start to end, made in one (upsampled, or made DSD), so it plays gapless however it joins files; Mandarin still shows each track, and a skip or a seek starts the stream again there (item 300)
- Fixed - Mandarin Bridge for Android, and the app's USB direct, let go of the DAC between two tracks and took it again, dropping the last moment of the track before and starting DoP's marker over: a track that goes to the DAC as the one before did now follows on in the same stream, gapless. Mandarin Bridge is 0.2.3 (item 304)
- Fixed - a Chord Poly moving on by itself from one track made DSD to the next: Mandarin stayed on the first track, and near the end of the second started it again from the beginning. Mandarin now follows any device that goes on naming the first track (item 299)
- New - three Gaussian upsampling filters: Gaussian (smooth, very short ringing, the top of a CD a little down), Gaussian steep (flat almost to 22 kHz, every sample of the file kept) and Gaussian hi-res (for 88.2 kHz and up), each made as the track plays, PCM or on the way to DSD (item 298)
- New - each device has a filter for CD-rate sources and one for hi-res sources (or the same): two rows in Settings → Audio Devices → Output, each opening the list of filters with what each does (item 298)
- Fixed - Google Play Protect called Mandarin Bridge for Android harmful: it installed its own updates without asking. Now Update in Settings → Updates puts a notification on the device, whose tap downloads the update in the browser for you to install; Mandarin Bridge is 0.2.2 (item 297)
- Improved - the menu is the first button of the bar along the foot, so it opens from every screen; Home's own menu button is gone (item 296)
- Improved - Now playing keeps the bar along the foot, its cover smaller to make room (item 296)
- Fixed - the favourite heart is a proper heart: both halves alike, one point at the foot (item 296)
- Fixed - the Release workflow tests as CI does: it builds Mandarin Bridge for Linux and installs SQ-tool's numpy before its tests (item 295)

## v1.2.0

A big update: Mandarin Bridge on Android, Linux and the Raspberry Pi, updated and logged from Mandarin; SQ-tool, to prove a DAC gets exactly the file; the signal path in plain words; and a new website with a Downloads page. Items 226 to 294.

- New - SQ-tool (Settings → SQ-tool): proves your DAC gets exactly the file. Mandarin plays a song to a zone, records what its DAC is fed and compares every sample, with spectrograms and charts
- New - High-quality upsampling: ×2, ×4 or to the most a device takes, with Standard, Min phase or Gentle filters made as the track plays; PCM made DSD64, DSD128 or DSD256; a highest rate for each device; all gapless
- New - Mandarin Bridge: an Android device, a Linux computer or a Raspberry Pi with a USB DAC is a bit-perfect room, updated from Settings → Updates, its log in Save log
- New - the signal path on Now playing: every step from the file to the DAC, in plain words
- New - room and headphone correction from an impulse response (REW, Dirac or a headphone measurement)
- New - DSD to a USB DAC on the server, natively or as DoP; DFF files play as DSD
- New - Album of the Day: one you haven't played in a year or more, all day, with its own switch
- New - a new website, with a Downloads page
- Fixed - the Android app's USB driver is bit-perfect, and on a FiiO R7 plays the DAC on its port
- Fixed - streamers such as the FiiO SR11: the right track shown, none skipped, taps in a row no longer stall it
- Fixed - new albums appear by themselves moments after they're copied
- Fixed - away from home, the Android app keeps its connection after Tailscale restarts
- Improved - a saved log says what went wrong, hiding only what is yours alone

- `259-dsd-on-demand` (item 259): **PCM as DSD, and the shaped filters, made as they play.** A track made DSD from
  PCM had to be made whole, ahead (items 243, 254): its filter was one as long as the track (237, PGGB's way), so
  nothing of it could go until the end of it had been read, and its first play was always PCM, the standard filter's,
  DSD only the next time (264 s for a 4:37 track on the owner's server). Now each is made as it plays, as HQPlayer does:
  the upsampler is a filter of a fixed length, 2048 of the track's samples (46 ms at 44.1 kHz), run a block at a time by
  overlap-save (Upsample/StreamUpsample.cs): Standard (flat to 95% of the band, linear phase, its delay taken off so
  the output is the input's length times the factor), Gentle (from 90%) and Minimum phase (Standard's levels, the
  cepstrum's phase); against the exact tones it is some 210 dB out, the same however the input comes in blocks. The
  device asking for the track starts `mandarin-server upsample` (UpsampleCommand.cs, Upsample/MadeAsPlayed.cs): the
  track decoded a block at a time, upsampled, each channel's doublings and modulator on threads of their own, the
  DSF's header written first (its length from the track's) and each block after it as both channels have it; the
  device is sent the file as it grows, as a conversion is, and it is kept, so the next play is the file whole. One is
  made at a time, on every core; the next track is made in its turn and armed once whole; another play stops what was
  being made for the one before. A peak past +2.9 dB over full scale, between the samples, is held there (70% of the
  modulation, inside what the modulator holds): a track is no longer scaled to its own peak, which needed all of it
  first. Here DSD256 is made at 5.8× real time (it was 4.2×), DSD64 at 11×; each making's speed is logged and Output
  says it under PCM as DSD ("made the last at 1.4× real time, fast enough to keep up"; under 1.15× it says it is too
  slow and that half the rate is half the work). Min phase and Gentle for PCM are made the same way, from the first
  play; Standard for PCM is SoX's as before. Whole track is gone from the page, the app and the server (a device left
  at it has the standard filter; the setting is refused), and with it the queue of makings, the PCM sent while a DSF
  was made and Now playing's "being made" and "next play". Tests: the upsampler against the exact tones, its length,
  its blocks, its shapes' ringing and levels; a DSF never made sent as it is made, its header right, then kept and sent
  whole; a renderer's first play of an album as DSF from the first track, its signal path, its speed said, the next
  armed whole, another play stopping what was made; Minimum phase for PCM from the first play; the page's and the
  app's words.

- `260-cpu-for-making` (item 260): **the making on playback's cores.** A track made as it plays (item 259) is
  playback, but its `mandarin-server upsample` was started like any child of the server's and so ran where the server
  runs: on the cores playback doesn't keep, beside the scans and the library's re-reads, while the core kept for
  playback sat idle (htop on the owner's four-core server: cores 0 to 2 full, core 3 at 2%). Now, while one is made and
  for 30 s after (`MANDARIN_CPU_MAKING_HOLD_MS`, so the next track's, begun in its turn, finds them kept), playback keeps
  all the cores but one (Cpu.Making.cs; Cpu.Decide's `making`), and the making is placed on them and moved with them
  when the split changes, as a conversion a device waits for is (MadeAsPlayed.cs: Cpu.Place, Adopt, Forget). Measured
  here, DSD256 went 1.4× real time on one core, 3.4× on two, 4.6× on three. New setting, Settings → Library Scanner →
  Processor → Cores for upsampling and DSD: Auto (all but one) or 1 to 3, never every core (`POST /api/cpu
  { making_cores }`, kept as the setting `making_cores`; `GET /api/cpu` says `making` and `making_cores`); shown where
  the cores are split. The Processor line says "(making as it plays)" while it lasts; the app the same (Scanner.kt
  cpuLine, makingChoices). Tests: CpuTests (the split while making, Auto and as set), PowerCsharpTests (the route, its
  refusals, kept), ScannerTest (the line and the choices), scanner-page.test.js (the choices drawn, one tapped and kept).

- `261-dsd-48k-family` (item 261): **48 kHz's family made DSD in its own family.** PCM as DSD made a 96 kHz track
  DSD256 by taking it down to 88.2 kHz with SoX, then ×8 to 705.6 kHz and DSD256 at 11.2896 MHz (Now playing: "To 44.1
  kHz's family, 96 → 88.2 kHz"), as items 242 and 243 had it. Now a track of 48 kHz's family goes ×2^n to 768 kHz as it
  is and is made DSD of 48 kHz's family, 3.072, 6.144 or 12.288 MHz (DsdChain.InRateFor: two, three or four doublings
  from 768 kHz, as from 705.6 kHz; the modulator already shaped to its own rate), where the device takes PCM at the
  rate DoP carries that DSD on (192, 384 or 768 kHz: DsdPlan.BaseFor, the plan's `dsdBase`); a device that doesn't has
  it as before. Its cache file is its own (`-dsd256x48`); the signal path says "×8 to 768 kHz" and "12.288 MHz"; the
  audio engine reads a DSF of 48 kHz's family and sends it to a DAC on the server as DoP (its native DSD is 44.1 kHz's).
  Tests: DsdPlanTests (the plan where the device takes 768 kHz and not where it doesn't, the key, the job and the DSF
  made: 12.288 MHz, 96000 × 128 bits), DsdModulatorTests (the chain from 768 kHz at 3.072 and 12.288 MHz, its length,
  level and noise), UsbDsdTests (3.072 MHz to the DAC as DoP at 192 kHz, every bit).

- `262-gapless-made-as-played` (item 262): **gapless, made as it plays.** With PCM as DSD (or Min phase or Gentle) an
  album wasn't gapless. The next track was told to the device only once its file was whole, and as one is made at a
  time it was begun only once the track before was made: on the owner's server, near the end of that track, so the
  device came to the end with nothing to follow, stopped, and was started again by hand. And each track was made on
  its own: its filter saw silence before its first sample and after its last, its modulator started from rest, its
  DSF's last block was filled out with silence, so that an album that runs on (Dark Side of the Moon) dipped and
  clicked at every join. Now:
  - A DSF made as it plays is told to the device as soon as its making has begun (Players.Commands.cs Ready), and sent
    with its length, its header's, known before the first bit is made, and its byte ranges as they are made
    (Transcoder.TailFollow; DsdPlan.FileBytes): the device has it in hand long before the track before ends.
  - A track is made joined to its album's tracks either side (Upsample/Joins.cs) where they are lossless files of the
    library at its rate: the upsampler starts on the end of the track before and looks ahead to the start of the one
    after, so that PCM upsampled in a shape is, joined, the very samples of the two made as one (to 1e-9).
  - A DSF of a joined album ends on a whole block, the frames short of one left for the next file, which begins with
    them (each block where the album's running sum of frames puts it): no padding is played at a join.
  - The making of a DSF goes on into the start of the next track (16384 frames, past all the upsampler holds back)
    and is kept (Upsample/Warm.cs, two minutes, `MANDARIN_MAKE_WARM_MS`); the next track's making, in its turn, is
    handed to it where its file is the one it looked ahead to (its key the same, its gain too), and it goes on into
    it, the upsampler and the modulators as they were (Upsample/DsdRun.cs: one stream, each file a window of it), so
    that the two files are one stream: two modulators started apart make different noise, and the switch from one to
    the other at a join was a click of its own (-43 dB here). The log says "on from the track before".
  - Files made so are named apart from those made before ("j"), which are not mixed with them.
  Tests: JoinTests (a signal cut in two at no block's frame: as DSD, the two files laid end to end against the whole
  made at once, at the join no more than the modulators' noise elsewhere, where made alone they click; the first
  file whole blocks; as PCM upsampled, the very samples), DsdPlanTests (Song 1's DSF sent with its length and a range
  while it is made, to its last whole block; Song 2 made on from Song 1, its file beginning with Song 1's frames short
  of a block), renderer-playback.test.js (the device told of Long 2 before it was made, and Long 2 made on from Long 1).
  ShapePlanTests no longer compares the bytes ffmpeg writes into a FLAC's STREAMINFO once it has made the whole (its
  frame sizes, samples and MD5): a FLAC sent as it is made has them yet to come, and the test failed one run in six.

- `264-transport-one-at-a-time` (item 264): **a renderer told one thing at a time.** On the owner's FiiO SR11, Next
  and Back did little, and then Play and Pause stopped working: the SR11 answered nothing more ("not responding:
  timed out", every command and every poll). Every tap was a jump of its own, each telling the renderer of a track and
  to play it, all at once, and the app sent each tap as it came, some sixty in thirty seconds; and what was being made
  as it played went on being made for the track skipped from, the track skipped to waiting its turn behind it while
  the SR11 waited for its first bytes. Now (Renderers/Players.Jump.cs) a jump moves the queue's place at once (the next
  tap goes on from there, Now playing says it), and what the renderer is told waits its turn on the player's own
  queue, as Play, Pause, Stop, seeking and the next track's SetNextAVTransportURI do: a jump that comes to its turn
  after a later one was asked for is passed over, so that taps in a row are one jump to where they end. And a jump
  stops what was being made for any track but the one jumped to and the one after it (MadeAsPlayed.Only, "skipped
  from"). A renderer's words for a call it didn't answer are its own ("not answering: timed out"), not a Sonos's.
  Tests: renderer-playback.test.js (Next, Next, Back on a renderer slow to answer SetAVTransportURI: two told, not
  three, and the room on Long 2; a skip while Song 1 waits to be made stops it, Song 2 made in its place).

- `263-processing-order` (item 263): **levelling, headroom, DSP, then upsampling.** The owner's order is 16/44.1 →
  64-bit float → volume levelling → headroom (allowing for the levelling) → DSP → upsampling → out at the Output
  settings. It was not quite that: a conversion to another rate ran the bands after the resample, at the rate sent
  (705.6 or 768 kHz for a track upsampled ×16); a track upsampled as it plays had them after the upsampler; a
  track turned up by levelling whose peak isn't known could go over full scale and the DSP then clip it; and PCM as
  DSD was refused while DSP was on. Now the headroom and the bands, and a room correction, run at the track's own
  rate in 64-bit float, after the gain and before any resample, upsampling or modulator (Dsp.Filters, Dsp.At;
  MadeAsPlayed.PcmJob, whose encode is the requantise alone; DsdPlan.Before). A DSD file's DSP is still after its
  resample, since DSD's own rate is no rate to run a filter at. The headroom allows for the levelling
  (Playback/Levelled.cs). Levelling never takes a track whose peak is known over full scale, so for those the
  headroom is the DSP's own, the same for every track: one that changed with each track's peak would undo the
  levelling. A track turned up whose peak isn't known (tagged or measured) is taken as peaking at full scale, and its
  headroom is the DSP's plus however much the gain could take it over. It is worked out where the file is made
  (Transcoder.Start), so the file's name is still the one the device was promised. A headroom set by hand is used as
  set. A device set to PCM as DSD is made DSD with its DSP on; the DSP part names the
  DSF, and the stream route reads the zone's DSP for it (?o=). Every file made with DSP has a new name ("-o"), so none
  made in the old order is served again. The signal path says the DSP runs at the track's rate, before anything is
  upsampled. A phone's own DSP, which the app runs on the phone, still keeps the phone on PCM. Tests: DspOrderTests
  (the bands before the resample, in the decode before the upsampler and nothing after it, a DSD job's bands at
  96 kHz then SoX to 88.2 kHz; the headroom rule; a 200 Hz tone levelled up 6 dB and lifted 6 dB by a band has the
  band's 6.5 dB taken off when its peak is known, and 6 dB more when it isn't). DspTests and the kept conversions and streams
  answers are brought to the new order and names; every kept answer that changed is a DSP case.

- `265-phone-usb-output` (item 265): **a phone's USB DAC has a streamer's Output.** The app's own USB driver plays a
  DAC bit-perfect at the rate it is sent, and DSD natively or as DoP (Stage 9), but what it was sent was the file as
  it is: no upsampling, no PCM made DSD, as a renderer has. Now a phone with a DAC in use (its usb_caps) has the
  renderer's Output on its page, page and app alike: Mode, Highest rate, Filter, Bit depth, DSD as PCM, PCM as DSD,
  from the DAC's own rates, depths and DSD (Phones.UsbChips); no Fixed volume (the phone's volume is its own: refused).
  Its stream target takes them (Phones.TargetFor, Players.OutputInto for both), so the server makes what it plays as
  it does for a renderer: upsampled in a shape as it plays, or a DSF made from PCM (with 262's gapless joins), which
  the app's DsdExtractor reads by its header and its USB driver gives the DAC as it gives a DSD file. With the
  phone's own DSP on, which runs on PCM, nothing is made DSD for it. A change of Output plans the phone's queue
  again, as a DAC coming or going did. Away from home it is Opus as before. Tests: phone.test.js (the DAC reported:
  Output and the DAC's rates and DSD on the phone's page; ×4 in minimum phase and then DSD128 each planning the queue
  again, the DSF served DSD128; the phone's volume refused; back, and without a DAC no Output), AudioDevicesTest (the
  app's page shows Output only while a DAC is in use, and says so).

- `258-ir-per-rate` (item 258): **room correction, one response a rate.** A device's DSP held one impulse response,
  made at one rate and resampled to every track's. A measurement is made at a rate, and REW or Dirac give one a rate,
  so the DSP now keeps a set of them, one a rate (Playback/Convolution.cs): Load takes several WAVs at once, or a zip
  of them (its WAVs only; one with none is refused), each checked and measured as before, and a response at a rate
  already loaded takes its place; Remove takes off one rate's, or all. A track runs through the one made at its own
  rate, else the nearest of its family (44.1 kHz's multiples or 48 kHz's), else the nearest of all, resampled; the
  headroom covers the loudest of the set. The signal path says which ran ("room.wav, made at 48 kHz, resampled to
  44.1 kHz"). A device that kept one, as item 252 kept it, has a set of one. Item 252's resampled response came out
  a few hundred samples late (the resampler's lead); the track is now padded and trimmed by it, so it is on time.
  And a response is now used at its own level whatever ffmpeg runs it (Playback/Convolution.cs): ffmpeg 7.0 on scales
  one to a norm of 1 unless told not to (afir's irnorm, where 6.1 had gtype), which left a response resampled to the
  track's rate some 9% too quiet on CI's ffmpeg, and would on a Mac's from Homebrew; each is told by what its help says.
  The page and the app list the set, a row each with its Remove. Tests: a set loaded, replaced, zipped, refused and
  taken off one rate at a time; a track played through its own rate's response and through its family's, resampled,
  on time; the page's and the app's rows; the signal path's step.

- `256-usb-dsd` (item 256): **DSD to a USB DAC on the server, as DSD.** The audio engine made every track 32-bit PCM
  through ffmpeg, DSD files too, and a sound device here listed no DSD, so PCM as DSD wasn't offered for it. A DAC's
  own descriptor, as the kernel lists it (/proc/asound/cardN/stream0), says what it takes, a format to each altset
  with its rates (Local/UsbFormats.cs): its PCM rates are now those of its PCM altsets only (a DSD_U32 altset's
  88.2 kHz is DSD64's words a second, not a PCM rate), and a DSD_U32_BE or DSD_U32_LE altset is the native DSD it
  takes, on in its DSD chips as "advertised" with no tick. DoP can't be read from a descriptor (the DAC sees PCM),
  so a DAC with no native DSD that takes the rate DoP needs (176.4 kHz for DSD64) is offered DSD, off until ticked.
  The engine reads a DSF itself (engine/Mandarin.Audio/Dsd.cs, Engine.Dsd.cs) and hands the device its bits, each
  byte turned round so the first bit goes first: natively in 32-bit words at the DSD rate over 32, the device opened
  directly (hw:, ALSA's plug layer has no DSD), or as DoP, 16 bits a frame under the markers 0x05 and 0xFA in turn
  at the rate over 16. No volume is put on DSD. The engine is told the native DSD at start (--dsd-native
  DSD_U32_BE:64,128,256); anything else goes as DoP. The device's own word on what it plays (hw_params) confirms
  DSD at those rates too. A Mac's devices take DoP only. UsbDsdTests reads a native DAC's descriptor and a DoP-only
  one's, and plays a DSF as DoP and as native DSD to the tests' device, every byte of its audio as the file has
  it; with the markers swapped or the DSD rates taken as PCM, they fail. Tested here against descriptors and the
  bytes sent; a real DAC is the owner's to try.

- `257-scan-end-status` (item 257): **a scan is under way until its albums are read.** /api/status said a scan had
  ended a moment too soon now and then: the scan's own ticks, every half second, went on after it ended and before
  it said its result, and the last could say "not running". A page that saw that asked for the albums before the
  server had read them again and got the ones from before the scan (ScanEndTests, 5 runs in 113 on 3 November). What
  the scan says is now under way until the server itself ends it, once the library is read (Scans.Mirror). A test
  holds the moment open (the scan waits 1.5 s between its end and its result, MANDARIN_SCAN_END_WAIT_MS): before,
  the albums answered 0 of 1; now 1.

- `255-modulator-headroom` (item 255): **the modulator holds to SACD's highest level.** SACD's reference is 50%
  modulation, and its signal may peak 3.1 dB above it, at 71.4%. Mandarin's seventh-order modulator, its gain out of
  band 1.4, was measured stable only to about 62%: at 65% it was reset twice in half a second, at 71% hundreds of
  times. It never went that high, each track being scaled so its true peaks fall at full scale (50%), but the margin
  was 1.6 dB. Its gain out of band is now 1.3 at DSD64 and 1.25 at DSD128 and DSD256 (DsdOut.Hinf), each measured
  with no reset to 75% or more. The noise in the band is a little higher, still below what any DAC resolves: −126 dB
  at DSD64 (was −139), −161 dB at DSD128, −204 dB at DSD256 (was −228). Tests hold each rate to no reset at 71.4% and
  75%, on a tone, on three tones and on noise; with the gain of 1.4 they fail.

- `252-convolution` (item 252): **room correction from an impulse response.** A device's DSP (a renderer, or a sound
  device on the server) gains Room correction: Load a response… takes a WAV (16, 24 or 32-bit PCM, or 32 or 64-bit
  float; one channel or two; up to 10 seconds and 32 MB), checks it, measures the most it lifts anything from 20 Hz to
  20 kHz, keeps it beside the database by its hash and saves its facts with the DSP setting (POST and DELETE
  /api/audio-devices/:id/impulse; Playback/Convolution.cs, ImpulseRoutes.cs). Played, the track runs through it with
  ffmpeg's afir in 64-bit float at the track's own rate, before it is upsampled, as it is streamed and in a whole track
  made ahead alike; a one-channel response is used on both sides. A response made at another rate is resampled to the
  track's, its level put back (a resampled response's gain moves by the ratio of the rates; left alone it lost 1.8 dB)
  and a few samples of silence laid before it so its start isn't cut; within 0.0004 dB of exact. The auto headroom
  takes what the response lifts as it does the bands'. The page and the app show what is loaded (name, rate,
  channels, length, the most it lifts) with Load another… and Remove; a phone's DSP has no room correction. A test
  loads and measures responses, refuses a non-WAV and takes one off, and plays a track through a response of −1 to
  see it come out turned over, streamed and made ahead. Two things met on the way: the DSP's fingerprint threw for a
  device with no DSP setting at all (the C#-against-Node comparison caught it), and 254's minimum-phase test used
  70 s of its file's 150 on the long album's makings; it plays the short album now (14 s), and still fails on the
  old Now playing words.

- `254-dsd-plays` (item 254): **PCM as DSD that plays as DSD, and says so.** A FiiO SR11 at Max, Min phase and DSD256
  (3 November) never seemed to play DSD256, and Now playing said "Standard filter" under a filter set to minimum phase.
  The log showed why. A track that starts before its DSF is made goes as PCM, and its making was then dropped for ten
  minutes so that the tracks after it came first. Nothing took it up again, so Now playing's "DSD256 next play" was
  never true. Its sheet even read "for this track's next play: next play". It is now put after the tracks still to
  come (WholeJobs.Skip); one under way is stopped and made again in its turn. Meanwhile the PCM standing in for it
  says why its filter is the standard one: "Standard filter · until the DSD256 (minimum phase) is made". The Being
  made step says "waiting its turn", "being made now", or "made: this track plays as DSD next time". A stream's log
  line says WAV where it is sent as WAV ("as WAV: FLAC stops at 655.35 kHz → FLAC 24/705.6 kHz" before). The
  renderer test sees Long 1 made after Long 2, and the stand-in's words with a device set to minimum phase; with the
  old code, Long 1 is never made and the line is "Standard filter". DsdLowpassTests counts a stream's frames by
  decoding it, not from STREAMINFO, which a stream read while it is made has as 0 (253's cause; met on a busy run).
  Output's Filter, with PCM as DSD on, said "a track not yet made plays with the standard filter" and showed the
  makings twice, under it and under PCM as DSD. Its note now says it is the filter each track is made DSD with
  (minimum phase, gentle, or the whole track's linear one) and that a track playing first goes as PCM with the
  standard filter; the makings are shown once, under PCM as DSD (page and app; device-filter-note-page.test.js,
  AudioDevicesTest).

- `251-dsd-faster` (item 251): **DSD made three times faster.** A 220 s track at DSD256 took 456 s on the owner's server.
  Measured here, 60 s at DSD256 took 38.9 s: the whole-track step 6 s; the doublings 60% and the modulator 25% of the
  rest. Each doubling is a half-band filter: its even taps are its centre and nothing else, and its odd taps are the same
  either side. So an even output is now its input, delayed, and an odd one is 8 multiplications of paired taps, where
  33 were done. Each doubling works in a buffer kept from push to push, where megabytes were made anew each time. The
  seventh order's four sections run with their states in locals, the same arithmetic in the same order. Each channel's
  modulator runs on a thread of its own beside its doublings, the writer taking both channels' bits under one lock. 60 s
  at DSD256 now takes 11.6 to 12.7 s. Nothing in the file changes. A doubling matches the whole 33-tap filter to 7×10⁻¹⁶,
  the seventh order's own path makes the same bits as the loops, and a pipelined track is the same file, byte for byte,
  as one made in turn (DsdSpeedTests). Noise in the band is as before: −139 dB at DSD64, −229 dB at DSD256.

- `253-whole-play-flac-header` (item 253, a test's): **"one play, one file" held to the file, not to its header.**
  WholeTrackPlayTests compared each read of the standard filter's file, byte for byte, with the first. When the first
  read came while the conversion was still being made (sent as written, Transcoder.TailFollow), it had STREAMINFO's body
  as ffmpeg leaves it till the end: the frame sizes, the samples in all and the MD5, written last by seeking back.
  Every later read then "differed" ("7 of 7 reads", "11 of 11", on busy runs), the audio the same. Measured: a copy
  taken mid-encode differs from the finished file in bytes 13 to 41 only. Reads are now the same file when all but
  STREAMINFO's body (bytes 8 to 41) is the same. A copy with that body cleared counts as the same file, and one audio
  byte changed does not. With the server's hold broken, the test still fails ("1 of 6 reads").

- `250-filter-label` (item 250): **the Filter's buttons fit a phone.** Four to a row, "Minimum phase" was cut to "Minimum
  p…" in the app (seen on 3 November). It is "Min phase" on the button, on the page and in the app alike (the contract's
  label); its note still says minimum phase in full. A test holds every Filter label to the length of "Whole track", the
  longest that fits a quarter of the row.

- `248-filter-shapes` (item 248): **Minimum phase and Gentle.** Output's Filter had Standard (SoX's, as it plays) and
  Whole track (one transform as long as the track, linear phase, made ahead). It gains two shapes of the whole-track
  filter, made the same way and kept as files of their own (Upsample/WholeShape.cs). Minimum phase has the same levels
  as Whole track and the one phase that puts all its ringing after a transient, none before. It is worked out by the
  cepstrum on the output's grid: the whole upsampling filter is made causal, not just the band at the input's samples,
  which would still ring before a transient between them. A click shows nothing before it to some 180 dB down. The band
  is flat to 10^-9 dB to 20 kHz, and a track done in sections matches the same done whole to 145 dB. Gentle is linear
  phase, rolling off from 90% of the Nyquist frequency instead of 95%: −0.1 dB at 20 kHz and −6.7 dB at 21 kHz for a
  CD, and its ringing a millisecond from a click 15 dB lower. The shape takes PCM made DSD to 705.6 kHz too, and the
  Filter is offered with PCM as DSD on although the file is sent as it is. A stream's address says the shape (?f=min,
  ?f=gentle). Its file is named for it, before the endings a file's kind is read from (-w-min.flac, -w-min-wav.wav,
  -min-dsd256.dsf). A standard conversion and the PCM sent while a DSF is made carry no shape. Now playing and its
  signal path name the filter ("Minimum-phase filter", "Standard filter · minimum phase being made"). The device's
  Output counts the tracks made in any shape. HQPlayer's own filters are Signalyst's and closed; these are Mandarin's.

- `247-signal-path` (item 247): **Now playing's signal path.** The line under the album said everything at once ("WAV
  24/705.6 ↑×16 · standard (whole track being made) · DSD256 being made"). The server now says it as lines, centred
  under the album (what goes out, with its upsampling; how it was made: the filter, the modulator, a low-pass, the
  DSP, the ReplayGain; what is being made for next time), and as the steps from the file to the room: the source, the
  ReplayGain, DSD's low-pass, the DSP, the move to 44.1 kHz's family, the upsampling and its filter, the modulator, the
  output to the device by name, the device's own confirmation, what is still being made, and a Qobuz or Tidal stream
  that plays as PCM though the device is set to DSD (now_playing.signal, SignalPath.cs). Each step says what was
  actually done to the stream the device is reading, never what the settings would do next: lossless (nothing changed),
  enhanced (on purpose), lossy, or pending. A tap on the lines opens the Signal path sheet, on the page and in the app
  (SignalPathSheet.kt), each step with its dot. A phone or a Sonos room, whose way is known only as its badge, shows
  the badge as before.

- `246-dsd-album-stops` (item 246): **an album with PCM as DSD plays on, and only what's playing is made.** On 3
  November an album played on a FiiO SR11 set to Whole track and DSD256 stopped at the end of its first track. The
  log said why. A DSD256 track took 456 s to make for a track of 220 s, so the second was never ready; the PCM that
  stood in for it was a whole track's, queued behind the DSFs and made half an hour later, so nothing was ever armed
  next; and the SR11, at the end of a WAV whose length is left open, says PLAYING and waits, so it was never started
  by hand either. The first track's DSF was made too, though it went as PCM: the play queued it before the track was
  started, and its making was already on its way when it was dropped. Now: the PCM that stands in for a DSF is the
  standard filter's (DsdPlan.cs); it is converted from 150 s before the end of the track playing, and armed in the
  last 30 s if the DSF isn't made (Players.Dsd.cs); a making dropped is remembered, refused or stopped at whatever
  stage it is (WholeJobs.cs); a new play drops what was being made for the one before (the Lorde album was still
  being made upsampled whole after several others were played); and a renderer still PLAYING at a track's end, its
  position standing there or run past it, with nothing to go on to, has the next started by hand (Players.End.cs).
  The device's note says Qobuz and Tidal play as PCM, as they always did.

- `243-dsd-output` (item 243): **PCM sent as DSD.** Output gains PCM as DSD (Off, DSD64, DSD128, DSD256), offered
  where the device takes DSD and only at the multiples it takes. Set, each track of the library that isn't DSD is made
  DSD ahead of playing by item 242's modulator and kept as a DSF beside the conversions (`-dsd64.dsf`), then sent as
  it is in the device's own word for it (`/stream/t<id>.d64.dsf`, DsdPlan.cs). A track of 48 kHz's family is made
  from the 44.1 kHz rate below its own (96 → 88.2 kHz) by SoX's resampler at its finest; the ReplayGain goes in
  before the modulator; a DSP setting, a service's stream and DSD already DSD stay as they were. A DSF promised is a
  DSF, so a track's queue entry carries its PCM beside it: a track started before its DSF is made goes as PCM (and the
  tracks after it are made first); the next track is armed as its DSF once made, or as PCM in the last 30 s of the
  one playing if it isn't (Players.Dsd.cs). Three tracks are made ahead, no more: a DSD256 track is a gigabyte of the
  cache. Now playing says "DSD64 from PCM", or the PCM sent and "DSD64 being made"; the device's Output says how the
  making goes. DSD64 takes about a third of a track's length to make, DSD256 about its length.

- `242-dsd-modulator` (item 242): **PCM made DSD.** The engine for DSD output (item 243): a one-bit delta-sigma
  modulator of the seventh order in 64-bit floats (DsdModulator.cs), its noise transfer function of optimal zeros
  (the roots of the Legendre polynomial, spread over the audio band) and a Butterworth high-pass's poles set for a gain
  out of band of 1.4 (DsdNtf.cs). Measured on its own bits at SACD's level (full-scale PCM is half the modulation): the
  noise from 20 Hz to 20 kHz is 139 dB below full scale at DSD64 and 228 dB at DSD256; the loop holds to 60%
  modulation and on three tones and noise together, a guard starting it again (and counting) should it ever be
  overloaded. A track reaches it upsampled whole to 705.6 kHz (item 237), then doubled to the DSD rate by half-band
  filters (DsdChain.cs), each channel on a core of its own, and is written as a DSF (DsfWriter.cs) exactly as long as
  the track; ffmpeg reads it back at the source's level, 6 dB down as SACD has it. `mandarin-server upsample` makes it
  given `{ dsd, out }`. DSD256 takes about as long as the track on two cores; DSD64 a third of that.

- `241-dsd-lowpass` (item 241): **DSD played as PCM, its modulator's noise above the band taken off.** DSD64
  carries its noise above the audio band, rising from some 20 kHz. A DSD-capable DAC is sent the file as it is and
  filters it itself; a device that takes PCM was sent PCM decoded from it (ffmpeg's decoder, 352.8 kHz for DSD64)
  and resampled to its rate, the modulator's noise passing through up to that rate's Nyquist frequency: at
  176.4 kHz, from 20 to 88 kHz, some 40 dB below a half-scale tone at the top. Output gains DSD as PCM: Off (as
  before), 50 kHz or 30 kHz. Set, the track goes through SoX's resampler twice, down to 110.25 or 66.15 kHz and
  back up: a linear-phase low-pass as steep as the resampler (on a DSD64 tone, the noise above 33 kHz falls from
  some −40 dB to the dither's floor near −144 dB), the band below untouched (within 0.001 dB to 24 kHz), with no
  delay and no tail, so gapless play stays gapless. It applies only where it does something: DSD going out as PCM
  at a rate above the one it passes through (DsdLowpass.cs). The address carries it (`?lp=`), the cache keeps it
  apart (`-lp66150`), and Now playing's reason says "low-passed at 30 kHz". DSD that a device takes as DSD goes
  bit for bit, its noise the recording's own.

- `245-length-of-an-open-wav` (item 245): **Now playing keeps a track's length when a device misreads it.** A
  track sent as WAV above FLAC's rates (item 238) is written as it plays, its length left open in its header; the
  FiiO SR11 read that as 419:57:09 and Now playing showed it. The length the device reports is still taken, unless it
  is more than ten seconds from the track's own, when the track's own is shown (Players.Poll.cs).

- `244-whole-track-from-the-queue` (item 244): **whole-track upsampling works from a queue.** On 3 November an
  album played on a FiiO SR11 set to Whole track showed "standard (whole track failed: see the log)", and the log
  said why for every track: "the factor must be a power of two". A track's whole-track job divides the plan's rate by
  the track's own; a plan made for a queue (what an album, a playlist or a radio plays) carried no rate of the
  track's own, so the factor came out as the plan's rate itself (705,600) and every job failed, and failed again
  each time the queue was looked at. Only a track asked for by its address alone, as the tests had it, carried the
  rate. The plan now carries it wherever it is marked to be upsampled whole (WholePlan.cs), and a job without one
  says so plainly. A renderer test now plays an album with Whole track on and holds the server to all its tracks
  made ahead, none failed on the way (it failed so before the fix, exactly as on the SR11).

- `240-rate-limits` (item 240): **a highest rate for each device, set by its owner.** A device's rates are what it
  reports or what its owner switched on, and Max upsampling went to the highest of them; to keep a FiiO SR11 below
  ×16 its owner had to switch its top rates off. Output gains Highest rate: Auto, or 96, 192, 384 or 768 kHz (only
  those below the device's own top). It is named by 48 kHz's family and holds 44.1 kHz's to the rate that matches
  (88.2, 176.4, 352.8, 705.6 kHz). Nothing goes above it, upsampled or not: a file above it is converted down to it,
  and Max stops there. The device's rates are left as they are (RateCap.cs, applied where the device's rates
  become the plan's ceiling). The example under Output follows it.

- `239-whole-track-shown` (item 239): **whole-track upsampling shows itself.** Only the server's log said whether
  a track went out upsampled whole. Now playing's badge now says it: "↑×16 · whole track" when the track's own file
  went out; otherwise the standard filter's, and why: "whole track being made", "whole track next play", or "whole
  track failed: see the log". A device's Output, set to Whole track, says how the making goes: the tracks made and
  kept, the one being made, and how many are waiting. And one play keeps one file: a renderer reads a track in more
  than one request (a range at a time, again after a seek), and a track whose own file was finished while it played
  would have been handed that file part-way through. A track sent with the standard filter now keeps it until half
  an hour has passed without a request for it (WholeServed.cs).

- `237-whole-track-upsampling` (item 237): **upsampling with one filter as long as the track.** A renderer or a
  sound device of the server's (not a Sonos room, not a phone) set to upsample gains a Filter under Output: Standard
  (SoX as it plays, as before) or Whole track. Whole track takes the track to the frequency domain in one transform,
  lays its spectrum into one two to sixteen times the size with nothing above the original band, and brings it back:
  a linear-phase filter as long as the track, flat to 95% of the original Nyquist frequency and falling along a
  raised cosine to nothing at it, its error some 190 dB down in the tests. A track too long for the machine's memory
  in one transform (2^28 points from 12 GB) is done in overlapping sections that join without a trace. Where its
  peaks between samples go over full scale, the whole track is scaled to −0.1 dBFS, one gain, never clipped. It
  needs the whole track before it can give anything, so it is made ahead: in a process of its own
  (`mandarin-server upsample`) on the cores playback doesn't keep, one at a time, the queue's next tracks first,
  some 30 seconds for a six-minute track at ×16 on a four-core machine; a track asked for before it is made plays
  with the standard filter, and from its own file once it is. It only uses the rates the device reports or that are
  set for it, ×2, ×4, ×8 or ×16, for tracks of the library (a Qobuz or Tidal stream comes as it comes). The files
  are kept with the other conversions and pruned with them (`TRANSCODE_CACHE_GB`); above FLAC's rates they are WAV
  (item 238). The server's log says each one made, how long it took, and any gain it needed.

- `238-high-rates-as-wav` (item 238): **upsampling to 705.6 and 768 kHz plays, as WAV.** A FiiO SR11 set to Max
  (×16) showed tracks playing and played nothing: the owner's log held 215 conversions failed, "705600 Hz not
  supported" and "768000 Hz not supported". FLAC's frames name rates up to 655,350 Hz; above that, neither the ffmpeg
  in Mandarin's image (Debian's 5.1) nor the FLAC decoders most streamers carry will have it. A plan above 655,350 Hz
  now goes out as WAV where the device lists WAV among its formats (the SR11 does): PCM at the depth chosen, its
  length left open in its header so the device plays it as it is made (`-seekable 0`), cached as `.wav` beside the
  `.flac` files and pruned with them. A device that doesn't take WAV gets the highest rate of its family that FLAC
  carries (×8 from a CD) and is told why. Now playing says WAV for it. WAV at 705.6 kHz/24-bit is about 34 Mbps and
  250 MB a minute in the conversion cache (`TRANSCODE_CACHE_GB`). The conversion's plan and job moved from
  Transcoder.cs to TranscodePlans.cs for room.

- `236-album-of-the-day` (item 236): **Album of the Day is chosen by the owner's rule, and stays all day.**
  The tile beside Random Album (★ Today) was any album of the library, by the day's hash, so it was as likely to be
  last night's as one not heard in years; and it went once played, leaving the space empty for the rest of the day.
  It is now an album never played or last played more than twelve months ago, never one played lately. For a newer
  listener, with less than twelve months of plays, it is also nothing like what has been heard lately: no album by an
  artist, or in a genre, played in the last 30 days. Where that leaves nothing (a small library, nearly all of it
  heard) the rule is eased a step at a time, the genres first, then the artists, then an album not played for 30
  days (DayPick.cs). Home on the page and in the Android app asks with `keep=1`, and the day's album stays all day,
  played or not; the plain answer is unchanged. A pick kept by the old rule is chosen again at once, and the server's
  log says why the day's album was chosen. Settings → Home Screen gains an Album of the Day switch beside Greeting and
  Random Album, on this device only as they are: off, its tile is gone (with Random Album off too, the strip) and it
  isn't asked for at all; on again, it is asked for at once.

- `235-log-keeps-more` (item 235): **the log kept for the app hides what is the owner's alone and keeps what helps.**
  Since item 121 the server kept only its own words and numbers of each line, and the app hid every address, name,
  title, file and quoted word too: on 2 November the server's log held 30,767 Qobuz watch failures and not one said
  why. Asked, the owner set the rule: hide tokens, keys and passwords, their name and account logins, and internet
  (WAN) and Tailscale addresses; home-network addresses (192.168.x.x and the like) are fine, and help tell the
  players apart. The server's LogScrub and the app's LogRedact now hide just that: keys, tokens and passwords
  (`token=[…]`, `Bearer […]`, a run of 32 or more letters and figures, a login in a web address), email addresses,
  the Mandarin account's name and the Qobuz and Tidal logins (put into their lines as Personal), internet addresses
  (`[wan]`), Tailscale's addresses and names (`[tailscale]`), and the user's own folder in a path (`/home/[user]`).
  Home-network addresses, rooms' and devices' names and ids, titles, files and error messages stay. The app's
  Logging note says so, and its hand-offs and room changes now name what they hand on.

- `234-qobuz-watch-misses` (item 234): **a favourite the service won't give is rested, not asked for every two minutes.**
  The watch brings in each Qobuz (or Tidal) favourite not yet in the library, every couple of minutes. One the service
  wouldn't give (gone from its catalogue, or refused) failed every time and was asked for again on the next watch: on
  2 November 125 Qobuz favourites failed every two minutes all day, a request each to Qobuz and a line each in the log,
  30,767 lines. One that fails now rests: 30 minutes the first time, twice as long each time after, a day at most; once
  read it is forgotten. Its first failure is said in the log once, with the error's name and the service's status, so
  the cause can be seen; its later ones are not.

- `233-renderer-names-next-early` (item 233): **Play now on a FiiO SR11 shows track 1, not track 2, while track 1
  plays.** For gapless playback the server hands a streamer the next track (SetNextAVTransportURI) a moment after an
  album starts, and reads back which track it plays. The SR11 names the next track as soon as it is given it, while
  it goes on playing the first, and the server took that for the device having moved on: track 2 on screen at once,
  then 3, and Play now again only sometimes put it right. A move to another track is now believed when the track
  playing has come to its end, or the position has gone back to the start of another; the SR11's own move at the end
  of a track is followed as before, gapless. The log says so once a track ("a renderer names track 2 1 s into track
  1 of 245 s"), in words that survive the log's redaction.

- `232-library-live` (item 232): **albums added show up by themselves in the Android app, and at once in the page.**
  Copied into a watched folder, an album was read by the server's scan some 20 seconds after the copy went quiet, but
  the app's Library wall kept the albums it had loaded for its sort for as long as the app ran: sorted by Recently
  added, the new album only came by changing the sort and changing it back. The page has read its rows again since
  v0.8.43 when the server's mark of which albums there are moves, but heard of a move only with another answer, or by
  asking every ten seconds once it had heard nothing for twenty. The mark (/api/library/mark) can now be waited on:
  asked with the mark a screen has, the server answers the moment a new copy holds other albums. The app follows it
  while it is on screen: the Library wall near its top is read again in place, the new albums first under Recently
  added (further down it stays put until scrolled back up), and Home's Library row while Home is showing. The page
  waits on it too, in place of its ten-second asks. The 20-second quiet before a scan stays, so an album still being
  copied isn't read half-way.

- `231-actions-current-majors` (item 231): **the build's GitHub Actions moved to their current versions, on Node 24.**
  Every run warned that checkout, setup-node, setup-dotnet, cache and the rest ran on Node 20, which GitHub has
  retired and runs on Node 24 in its place until it stops altogether. All fifteen are now at their current major
  (checkout v7, setup-node v7, setup-dotnet v6, setup-go v7, setup-java v6, cache v6, upload-artifact v7,
  download-artifact v8, setup-android v4, the five Docker actions at build-push v7, login v4, metadata v6, buildx v4
  and QEMU v4, and setup-gradle v6), each out for months and with nothing in its breaking changes that the workflows
  use. setup-gradle keeps its open-source cache (`cache-provider: basic`): from v6 its default is a proprietary one.
  Nothing changes in Mandarin.

- `228-engine-probe-ping` (item 228): **away over MusicD's own Tailscale, the app's check of the way to the server
  asks the server's ping.** It asked /api/health, which waits on a busy server (the library being read again); over
  Tailscale's relay that took longer than the check's four seconds, so the app took a working tunnel for broken and
  dropped its connections every quarter of a minute: on 29 October, two and a half minutes of "connection reset" after
  the engine restarted, while the music's own requests were getting through. The check now asks /api/ping, which the
  server answers at once, and /api/health only of a server from before it.

- `227-library-reads-spaced` (item 227): **the server re-reads the whole library at most a tenth of the time while its
  jobs go on.** A scan's steps, the release days and the credits each tell the library they changed something, and it
  was read again as often as every couple of seconds in a storm of them: at 13,900 albums a reading took 2.4 s, and on
  27 October it was read 83 times in an hour (your server's log). A reading in the background now also waits nine
  times the last one's length after it (some 22 s at 2.4 s), so reading takes a tenth of the time at most. A change you
  make yourself (an edit, a merge, a scan's end) is still seen at once.

- `226-refuse-other-servers` (item 226): **away over MusicD's own Tailscale, the app sends nothing until its own
  engine is forwarding.** The app reaches the server at 127.0.0.1:34500 on the phone, which its engine forwards; until
  the engine held it, the port was anyone's. On 30 October another app's Tailscale held it (Rouen's, which had taken
  the port from the code it came from), and the phone's player said hello to Rouen's server, refused forty times over
  seven minutes. Every request now waits for the app's own engine to be forwarding, and goes nowhere meanwhile.

- `230-golden-day-unpadded` (item 230): **a test of the answers the Android app reads no longer fails in the first
  nine days of a month.** The album of the day's day is written as the server always has ("2026-11-2"); the test
  took it as changing from run to run only when it had two figures each for the month and the day, so from the 1st to
  the 9th (and from January to September) it said the answer had changed. It now takes one figure or two, as the Node
  suite's own test of that day does. Nothing changes in Mandarin.

- `229-shelf-test-steps-both-ways` (item 229): **a test of the Shelf's album view no longer hangs now and then.** It
  stepped right along the shelf until Kind of Blue was in front; with the Jazz genre chosen the shelf holds three
  albums, which don't wrap, and when it came to rest past Kind of Blue the loop never ended and the browser was given
  up on after 90 seconds. It now steps toward the album by the shelf's own order, a few steps at most, and says if it
  never got there. Nothing changes in Mandarin.

- `284-dff-as-dsd` (item 284): **A DFF played as DSD, as a DSF is.** The audio engine read only a DSF itself; a DFF
  went to ffmpeg, which made it PCM, so on a DAC on the server or on the Linux Bridge it was never DSD (the server
  sends a DFF as it is). `Dff.cs` walks its chunks in the order they come (the server's stream is read once from its
  start): `PROP` for the rate, the channels and the compression, the chunks of no use let go (padded to an even size),
  then the `DSD ` chunk's bytes, a byte of each channel in turn, first bit first, packed by `Dsd.Pack` as a DSF's
  blocks are but without turning the bytes round, and nothing past the chunk's end (an ID3 after it) sent. A seek goes
  to the 4-byte word it falls in. A DST-compressed DFF, which the engine can't unpack, is said ("the DFF is
  DST-compressed…"), not played as noise. `UsbDffTests`: every byte of a DFF's audio as the device got it, as DoP
  (markers in turn, the DSD rate over 16) and as native DSD (big-endian words, the rate over 32), the 48 kHz family as
  DoP; a seek to 1.5 s plays on from that word, what lay between never sent; a DST one said, nothing sent. Shown
  failing with the DFF sent to ffmpeg, a DST one played, the seek ignored, and the chunk after the audio sent.
- `293-bridge-check-for-update` (item 293): **A Bridge's row checks, as the server's does.** A Bridge's button on
  Settings → Updates said only how it stood: Up to date did nothing when tapped, and GitHub's answer was kept a
  minute, so a newly published build showed late. Where nothing is to be done (Up to date, Nothing published) the
  button now says Check for update, as the server's and the app's rows: a tap asks GitHub again (`GET
  /api/update/bridges?fresh=1`, `BridgeUpdates.List(fresh)`), and the row becomes Update available, or says Up to
  date or Nothing published for a few seconds, then Check for update again. Page (`app/bridge-updates.js`) and app
  (`SettingsUpdates.kt`, core's `BridgeUpdates.answer`, `BridgeRow.checked`) the same; `settings-system.bridge-update`'s
  label is Check for update. `bridge-updates`: on the page, Check for update, Up to date, then a newer build published
  (the list still saying none, GitHub's answer kept) found by a tap; `BridgeUpdatesTest`: each row's words and what a
  check of it says. Shown failing with the row's words as before, the page's check not asking afresh, and the server
  ignoring `fresh`. And SQ-tool's recording says it is done (or failed) only once its folder is cleared: it said so
  first, so a recording begun at once (Record again) could have the same folder taken from under it by the last one's
  clearing: the next one's first step, emptying the folder, ran beside the last one's and found a file already gone
  (`sq-tool-record` failed so once under the whole suite's load: "Could not find … part3.wav", before the device was
  asked). And Mandarin Bridge is v0.2.1 (`versionName`, `versionCode` 3), the owner's number for the next Bridge update; the Linux Bridge (and the Pi's) takes its version from the same `versionName` (`build.sh`, the Linux workflow's sidecar), where it took the server's from `package.json`. `bridge-updates`: the Linux Bridge says the `versionName`, shown failing with the server's version.
- `291-bridge-updates` (item 291): **Mandarin Bridges updated from Mandarin.** A Bridge was updated on its device, by
  hand. Each build published now has a sidecar (`bridge/sidecar.sh`: its commit, version and SHA-256), and each Bridge
  says its commit in `/dac.json` (`commit`, `updates`, `update`; Android's from `BuildConfig.COMMIT`, Linux's after its
  version's `+`, stamped by `build.sh`). Settings → Updates lists every Bridge Mandarin has seen (`GET
  /api/update/bridges`, `Admin/BridgeUpdates.cs`), the build published for its machine (`test-bridge` for a test
  build of Mandarin's, else the newest `mandarin-bridge-v…`), and Update available where the commits differ; a tap
  (`POST /api/update/bridges/apply`) asks the Bridge to update itself to that release's tag. The Bridge fetches the
  release from GitHub itself, never an address it is handed (its port has no sign-in), and checks the download
  against the sidecar. Linux (`Update.cs`): unpacked into its data folder's `app/`, it stops, and started again the
  program installed hands over to it (`Program.HandOver`; stopped, it stops the update too), letting one go that fails
  as it starts. Android (`Updater.kt`): installed with the package installer, Android asking on the device the first
  time (a notification to allow installs, one to confirm), silently on Android 12 and later after that;
  `MY_PACKAGE_REPLACED` starts it again. The page's rows (`app/bridge-updates.js`) and the app's (`SettingsUpdates.kt`,
  core's `BridgeUpdates`) say the same: Update available, Updating…, Finish on the device, Try the update again,
  Update by hand once, Not answering, Nothing published, Up to date (`settings-system.bridge-update`).
  `test/bridge-updates.test.js`: Mandarin Bridge for Linux and a GitHub of the test's own: listed with its build and
  the one published, on the page's Updates, a download that isn't the release's refused, updated and started again
  into the update, an update that fails as it starts let go, a tag that isn't a release's refused; `BridgeUpdatesTest`:
  each row's words. Shown failing with the checksum unchecked, the hand-over left out, and the update left running
  once the Bridge is stopped. And each Bridge's log is in Mandarin's: the app's Save log (Settings → Setup → Logging)
  adds, after the server's, every Bridge's own (`GET /api/diagnostics/bridges`, `Admin/BridgeLogs.cs`), under its
  name, platform, version and build, each line through `LogScrub` as the server's are. A Bridge answers its log at the
  path its `/dac.json` names (`log`, only a path on the Bridge): Linux its last 2,000 lines kept in memory
  (`Kept.cs`, as well as journald), Android its own lines of Android's log (`BridgeLog.kt`, `logcat --pid`); an older
  Bridge, or one not answering, is said to be. `test/bridge-logs.test.js`: Mandarin Bridge for Linux's own lines, a
  fake Android one's with an email and a token taken out, an older one and one gone said so, nothing unsigned; and
  what an older app's `/dac.json` leaves out is nothing on Settings → Updates too (`BridgeUpdates.Said`), where it was
  "undefined" (its platform, so the wrong build looked for, and its commit). Shown failing with the lines unscrubbed,
  the Linux Bridge's lines not kept, its `log` not named, and a field not said read as "undefined".
- `290-sq-tool-for-mandarin` (item 290): **SQ-tool, Mandarin's own.** SQ-tool came as it was standalone: record two
  players on a Loopback sound card (Roon, then Mandarin) and compare them. It is now the proof that a Mandarin zone's
  DAC gets the file. A test is a song and one recording: on the test's page a zone is chosen (`/api/sq-tool/zones`:
  each room, and why one can't be recorded) and Record asks Mandarin (`/api/sq-tool/record`, `SqToolRecord.cs`) to
  play the song there alone, from its start, and record what the DAC is fed, the whole track: the recording of the
  bit-perfect check (`Check.Recorded`, now shared, and `Players.RecorderFor`: a Mandarin Bridge's `/capture` in parts
  joined into one, or a USB DAC on the server off its bus). Mandarin hands the recording to SQ-tool (its new
  `POST /api/tests/<id>/recording`, the zone named), which compares it with the song as it always has, and draws its
  verdict, spectrograms, charts, details and downloads for the one recording. The song is played as the library's
  track at that path (one not in the library is said to be). Gone: SQ-tool's own recording (`alsa.py`, `usbmon.py`,
  `songend.py`, the Recorder, `capture` and `status` on its command line, and their tests), its second player and the
  comparison of two, its settings, the upload of a song, its Dockerfile, and from Mandarin's image `flac`,
  `alsa-utils` and `kmod`. Its page says what it is for Mandarin (and its help, what can be recorded and what a
  bit-perfect result needs). `test/sq-tool-record.test.js`: a fake Bridge recorded in parts: the zones (the Bridge can,
  a Sonos room can't, and why), bit-perfect with the zone's name, a decibel down not bit-perfect and its level said,
  and refused: a room that can't be recorded, a test not there, a song not in the library, a second recording at once;
  shown failing with the song looked for by the wrong path and the zone's name not filed. SQ-tool's own tests:
  Mandarin's recording handed over (bit-perfect in 32-bit words, scaled), the API's refusals, no `b` or `ab` left.
- `294-bridge-release-every-build` (item 294): **A numbered Bridge release with every Bridge's build.** The
  Mandarin Bridge release workflow (`bridge-release.yml`) built and published the Android APK alone, so a numbered
  Mandarin, which offers its Bridges the newest `mandarin-bridge-v…` release, had nothing for a Linux Bridge or a Pi
  ("No build is published for this Bridge's machine"). It now builds them too (`bridge-linux.yml` and `bridge-pi.yml`,
  the Pi's now callable), checks each was built, and as the version released, and publishes them beside the APK: the
  Linux packages and their sidecars, an `install.sh` whose downloads come from that release, and the Pi image.
  `test/bridge-release.test.js` reads the workflow as written and runs its release step with gh stood in for: every
  build published, the install line on the numbered release, and none made where a build is missing or holds another
  version. Shown failing with the workflow as it was.
- `292-bridge-recording-asked-whole` (item 292): **A Bridge's recording asked so it hears it.** SQ-tool on the
  FiiO R7 failed after half a minute: "the device's recording ended early: done". The server asked for the whole
  track in parts with `PostAsJsonAsync`, which sends its body in chunks with no Content-Length; the Bridge's
  `HttpServer.kt` reads a body by its Content-Length alone, so it heard no ask, and recorded its default, 30 seconds
  in one piece, from that moment. The server waited for parts that never came. The ask now goes with its length
  (`DeviceRecorder.Ask`), and the Bridge's answer is read: where it says it took no parts, the recording fails at once
  saying so, not when its one piece ends. And SQ-tool's clock showed `recorded`, which rose only as each minute's part
  was taken; it now shows the seconds the device has recorded (`Check.Run.Live`, the part under way among them).
  `test/fake-capture.js` reads an ask as the Bridge does (by its length) and answers with what it took;
  `sq-tool-record`: the clock at 2.5 s while held with no part done, and a device that takes the ask as one piece
  said at once. Shown failing with the ask sent as before (`sq-tool-record`, `bitperfect-parts`: "ended early: done",
  as on the R7), the clock on `recorded` alone, and the answer not read.
- `289-signal-path-plain-words` (item 289): **The signal path in plain words, and the ✓ only on the device's word.**
  A 16-bit track to a 32-bit DAC read "the 16-bit samples in 32-bit words", jargon that left the owner asking what a
  word was. It now says "padded to 32 bits for the DAC" where the device says the samples go untouched, and "sent as
  32-bit" where it doesn't (scaled, or not said). And the ✓ (`ZoneState.Confirmed`) needed only that the device didn't
  say the samples were changed, so an older Bridge (on an R7), saying nothing of them, still had one; it now needs the
  device to say they go untouched (`Fed.Untouched == true`). A WiiM's own API says only the format, so it has none.
  `test/signal-path-facts.test.js`: the plain words, "words" said nowhere, and an older app (a 16-bit track to its
  32-bit DAC as on the R7, and 24-bit) with no tick; `renderer-playback`, `zone-small-fixes`: the WiiM's word kept for
  the track, no tick; `mandarin-bridge`: the ✓ with the app saying the samples go untouched. Shown failing with the
  tick on a device's silence and with "in 32-bit words" again.
- `288-sq-tool-in-mandarin` (item 288): **SQ-tool inside Mandarin.** SQ-tool, the recorder and comparer that proved
  the server bit-perfect to a USB DAC, was a program of its own to install. Its code moves into `sq-tool/` (from
  meltface-80/SQ-tool, its page reading its API relative to where it is served, nothing else changed) with its own
  tests run in CI ("SQ-tool's own tests"). `SqTool.cs` starts it the first time `/sq-tool/` is opened, behind the
  sign-in, on a port of the computer only (127.0.0.1) with Mandarin's music folder and its data in `<data>/sq-tool`,
  and hands each request to it and its answer back as it comes (a WAV, a spectrogram, an upload, the length handed on
  since Python's server reads a body by it); stopped with the server. Where it can't start, its page says why (no
  Python 3, no numpy, its folder missing) and what to install. Settings → SQ-tool, on the page and in the Android app,
  opens it in its own tab, as it looks on its own. The image gains `python3`, `python3-numpy`, `flac`, `alsa-utils`
  and `kmod` (what SQ-tool records and reads with), the smoke test checking numpy and SQ-tool there.
  `test/sq-tool.test.js`: `/sq-tool` sent to `/sq-tool/`, its page and script served, its music root Mandarin's, its
  settings saved and read back from `<data>/sq-tool`, nothing of it reachable unsigned; with no Python, and with a
  Python without numpy, the page that says so. Shown failing with it not served, the body chunked, no reason given,
  its API asked from the root, it ahead of the sign-in, and its last words read before they had come in. Next (item 290): SQ-tool records a Mandarin zone's USB output itself, Mandarin Bridge's or
  the server's DAC, and its verdict is what the signal path may call bit-perfect.
- `287-signal-path-facts` (item 287): **The signal path tells only sourced facts.** It said "· bit-perfect" when the
  server sent the file as it is, a claim about the DAC no one had measured, and "Confirmed by the device" by a rule
  that never confirmed a 16-bit track fed in 32-bit words (the values unchanged) yet would have for samples the
  phone's volume scaled. Each step is now a fact with its source: the file, what Mandarin did and sent ("· as it is"),
  and last, what the device reports feeding its DAC (`Fed` on the zone's state, `SignalPath.Fed`): Mandarin Bridge's
  `/dac.json` `now`, which now says its `volume` (fixed, dac, software), `level` and `untouched` (the Android app from
  its driver's gain, the Linux one always fixed and untouched); Mandarin's audio engine's opened format and gain for a
  DAC on the server; a WiiM's own API's format, nothing claimed of its samples. Lossless only where the device says
  the samples go untouched in the format sent; lossy where it says otherwise; pending where it doesn't say. The ✓
  needs the format sent and nothing done to the samples. The bit-perfect check's step and button are gone from Now
  playing, the page's and the app's (`now-playing.signal-check` out of the contract); proof is SQ-tool's to give.
  `test/signal-path-facts.test.js`: 16-bit in 32-bit words untouched (lossless, ✓), the volume in software (lossy,
  no ✓), another rate (lossy), an older app (its format only, pending), and "bit-perfect" nowhere; shown failing with
  "bit-perfect" said again, the device's word left out, scaled samples called untouched, 16-in-32 unconfirmed, and the
  tick given despite scaling.
- `286-bitperfect-whole-track` (item 286): **The bit-perfect check records the whole track, and keeps its verdict.** A
  check of a 3:39 track on a FiiO R7 said 95%: its report showed the first recording begun on the playback before the
  restart (16 ms of 2:01) and ended by it, so 0:00–0:04 went unrecorded, and a 1.3 s gap after every 30 s recording
  while the server fetched it and asked for the next. Mandarin Bridge now records in parts on its own (`Capture.kt`,
  asked with `part` and `after_flush`, `/dac.json` saying `capture_parts`): from the first byte after the restart's
  flush (begun again should a second flush follow within its first second), each part begun on the byte after the
  last's, fetched and let go (`DELETE /capture/N`) as it is done. The server (`Recorder.cs`) collects every part and,
  where their sidecars' `first_frame` say they follow on, joins them into the one recording of the track
  (`Parts.cs`), compared whole. An older app is asked as before. Whatever no recording covered is named after the
  verdict and listed as `unrecorded`; each room's last check is kept beside the data (`Kept.cs`), so the track's step
  says its verdict after another track or a restart (with the day), another track's step names the last check, and
  `/api/bitperfect` has it. A recording that can't be read is said, never a check left at "comparing" (a WAV chunk
  said to run past the file was read past it). `test/bitperfect-parts.test.js` (the fake Bridge recording in parts):
  asked once, from the restart, every part fetched and let go, compared as one, every sample, kept after another
  track and a restart, a corrupt part said; `BitPerfectGapsTests`: the unrecorded named. Each shown failing with its
  part taken out.
- `285-mac-ci-waits-for-a-runner` (item 285): **The Mac check waits for a Mac.** Its job's 15-minute limit counted
  the wait for one of GitHub's macOS runners too, so on a busy day (4 November, again and again) it was cancelled
  before it had one, no step run, and a pull request it should have checked went without. The job may now wait an
  hour and a half (`mac.yml`), and each step has a limit of its own, 5 to 15 minutes (a whole run takes about three),
  so a hung step is still stopped soon, as the 15 minutes were there to do.
- `283-bridge-pi-image` (item 283): **Mandarin Bridge for Raspberry Pi.** An image to flash (`bridge/pi`): Raspberry Pi
  OS Lite (64-bit) with the Bridge, the audio engine and ffmpeg, the Bridge started at boot, the Pi called
  `mandarin-bridge`, made by `build-image.sh` on GitHub's ARM runner (`bridge-pi.yml`, which checks the Bridge and
  ffmpeg run inside it and puts the image on the `test-bridge` pre-release). With no screen, its Wi-Fi is set from its
  page (`Wifi.cs`, through NetworkManager, with `--wifi`, which the image runs it with): where it has no network a
  minute after starting it opens its own, *Mandarin Bridge Setup*; the page lists the networks in reach and joins the
  one chosen, the setup network closed first, and opens it again should the join fail. `test/bridge-wifi.test.js`,
  against a stand-in for nmcli: the setup network opened, the networks listed strongest first (a colon in a name
  read whole), a wrong password said and the setup network opened again, the right one joined and the setup network
  kept closed, and no Wi-Fi without `--wifi`; shown failing with the setup network not closed before a join, the
  colon not read, no setup network opened, and the setup network opened though on a network.
- `282-bridge-linux` (item 282): **Mandarin Bridge for Linux.** The Android app's twin for a computer with no screen
  (`bridge/linux`, C# built ahead of time to one native program for x64 and arm64): the same UPnP MediaRenderer
  (SSDP, the description and SCPDs, AVTransport, RenderingControl and ConnectionManager, eventing) and the same
  `/dac.json`, so Mandarin finds it, reads its DAC whole and confirms what the DAC is fed as it does the phone's. It
  plays with Mandarin's own audio engine (`mandarin-audio`): each track at its own rate, untouched, gapless into the
  next given ahead, DSF as native DSD where the DAC takes it, else DoP. The DAC is read from `/proc/asound` (each
  altset's format and rates); one plugged in or taken out is announced afresh. Told to play with no DAC plugged
  in, it says so (STOPPED, ERROR_OCCURRED, "No USB DAC plugged in"), as the Android app does, and plays the track
  once one is (`test/bridge-no-dac.test.js`, shown failing with either half taken out). The address it says it is at
  is the one it reaches the network by (its default route), never a Docker or VPN bridge's. Its own page at `:49494/` shows the
  DAC and the choice of it, what plays, its name, the DSD setting, who last played to it and the details to copy, and
  sets them. `install.sh` installs it with the engine and a systemd service; `bridge-linux.yml` builds both
  architectures and puts them on the `test-bridge` pre-release; CI builds it for the tests. The file-length gate
  covers `bridge/**/*.cs`. `test/bridge-linux.test.js`: Mandarin's server finds it on a computer with a Mojo, reads
  every rate and DSD to DSD256, plays an album to it, confirms the DAC is fed 96 kHz, finds half a second of the
  track bit for bit in what the engine wrote, goes on to the next track gapless, and takes the name set on its page;
  shown failing with the gain not 1, the rate said wrong, native DSD not read, the name not kept, and the next track
  not given ahead.
- `281-mandarin-bridge` (item 281): **Mandarin USB is Mandarin Bridge.** The renderer app is named for what it is
  to be, Mandarin's bridge to a USB DAC on a device of its own (on Android now; Linux and a Raspberry Pi image to
  come): `usb-renderer/` is `bridge/`, its workflows `bridge.yml` and `bridge-release.yml`, its APK
  `Mandarin-Bridge-<version>.apk` on the `test-bridge` pre-release (the old `test-usb-renderer` one is no longer
  updated), a version's tag `mandarin-bridge-v<version>`. The app says Mandarin Bridge on its screen and as its UPnP
  model. Its package id, its settings, its native library and the server's profile id are as they were, so it
  installs over Mandarin USB and keeps what was set. The server (Renderers/MandarinBridge.cs, once MandarinUsb.cs)
  knows both names, so an app not yet updated is the same renderer (test/mandarin-bridge.test.js, shown failing with
  the old name no longer known).
- `280-page-tour-search-says-why` (item 280): **a search begun while the page starts is kept.** The page paints Home
  from its last visit at once, then waits for the server and the rooms, and only then lands on Home (`bootstrap`'s
  `showHome()`), which closed the search and emptied its results. A search typed in that moment was lost; on a loaded
  machine the page tour's Search step was (its intermittent failure, at a desktop and at a phone). The landing now
  keeps a search that is open (`showHome({ keepSearch: true })`), its results and its banner, and still reads Home's
  rows; every other way back to Home clears it as before. `test/search-while-starting.test.js` holds the rooms' answer
  back for 2.5 s and types meanwhile (shown failing with the landing as it was). The page tour's Search step now says,
  should it fail, what the page showed and each call that cleared the search, with where from.
- `275-bit-perfect-usb-on-server` (item 275, third part): **the bit-perfect check of a USB DAC on the server.** The
  check (BitPerfect/Check.cs) now takes what records the DAC's feed as a recorder (Recorder.cs): a Mandarin USB
  renderer's /capture as before, or, for a sound device on the server that is a USB DAC, its USB bus, read through
  the kernel's usbmon as SQ-tool reads it (Usbmon.cs, UsbRecorder.cs). The DAC is found on the bus from ALSA's own
  files (the card's `usbbus`, its playback endpoint in `stream0`); every isochronous transfer to that endpoint is
  written as it went down the cable into a WAV in the DAC's slot (S16, S24_3LE, S32, S24 in the low bytes of 32,
  native DSD words either way round; DoP found by its markers), from the next stream begun after the check asked (the
  old track's stop, or a start that sent only silence, waited out), the whole track in one recording, and compared
  as Mandarin USB's are. What usbmon couldn't keep up with is said, and found as frames lost. The step is offered on
  Now playing for a USB DAC on the server; asked where usbmon isn't loaded or can't be read, it says what to do. The
  recordings go once compared. `mandarin-server bitperfect` reads a usbmon capture too, which is how it is tested
  (UsbmonTests: each slot, another DAC's and the feedback endpoint's traffic on the bus, a transfer lost, no stream
  begun).
- `279-folder-is-an-album` (item 279): **a folder is an album on the phone too.** The phone keyed an album by its
  album artist and title alone, so Deep Purple's Machine Head in three folders — the 1972 original, the 2012
  remaster and the 2024 remix, each tagged "Machine Head" — was one album of 31 tracks, its quality the highest of
  them. Its albums are now keyed as the server's are (Scanner.cs: artist, title and folder), by core's
  `PhoneAlbumKeys`: the same tags in two folders are two albums, and a disc folder ("CD1", "Disc 2", "Side 1", the
  server's own rule) is its parent's, so an album's discs stay one. An album whose tags are in one folder only keeps
  the key it had, so its cover, its links and what was saved of it stay. The server already kept two folders apart
  (AlbumFoldersTests), and a streaming service's albums are each its own release; neither changes.
- `278-usb-renderer-in-mandarin` (item 278): **Mandarin USB brought into Mandarin's repository.** The app that makes
  an Android device with a USB DAC a UPnP renderer played through Mandarin's own USB driver was its own repository
  (github.com/meltface-80/Android-USB-Driver, taken here at its main, f4d957a: the DAC said whole to Mandarin, and
  the recording of what it feeds the DAC for the bit-perfect check), with Mandarin's driver files and :core copied
  into it each night and a pull request opened when they changed. It is now `usb-renderer/`, and builds from
  Mandarin's files where they are: the driver's sources and USB device filter (`usb-renderer/driver-files.txt`) put
  beside its own at build time, `usb_jni.cc` compiled from Mandarin's app, and `:core` a project of its build. The
  copy (`mandarin/`), its sync script and its nightly workflow are gone: a change to the driver is one pull request,
  built for both apps (`.github/workflows/usb-renderer.yml`, run when its files, the driver's or :core change). A
  push to dev puts its APK on the `test-usb-renderer` pre-release, never "latest"; a version is cut by hand with
  `usb-renderer-release.yml` (the tag `mandarin-usb-v<version>`, never marked latest, so the server's updater still
  reads Mandarin's own). Signed as before: Mandarin's release key where the secrets are set, else the committed
  shared key. Its own history is in the old repository; its changelog is `usb-renderer/CHANGELOG.md`.

- `275-bit-perfect-now-playing` (item 275, second part): **the bit-perfect check on Now playing.** Where the device
  can record what it feeds its DAC (a Mandarin USB renderer whose /dac.json says "capture", kept with the device as
  it is found), the signal path has a step for it, in the page and the app alike: "Bit-perfect check", what it
  does, and a Check button (a step may now carry an action: `action`, `button`). Asked for, the step says how far
  the check has got (recording, so many seconds of the track; comparing), the room's state bumped as it goes, so
  Now playing follows it; done, "Bit-perfect to the DAC" (green) or "Not bit-perfect to the DAC" (red) with the
  report's sentence, and Check again. A device that can't record has no such step, and the check asked for anyway
  is refused with why, said in a toast. Tests: `bitperfect-check.test.js` (the step offered on the device that
  records and not on the other, and its verdict once done), `NowPlayingViewTest` (the step's button read).

- `275-bit-perfect-check` (item 275, first part): **the bit-perfect check, end to end, on the server.** The
  owner's idea: SQ-tool's comparison (github.com/meltface-80/SQ-tool) inside Mandarin, the server doing it, as it
  holds what it sent. `POST /api/bitperfect {zone_or_output_id}` on a Mandarin USB renderer whose app records what
  it feeds its DAC (/dac.json's "capture", the Android USB driver's /capture): the device is asked to record, the
  track is played again from its start, and each recording (two minutes at most, so a longer track is recorded in
  turn) is fetched, with its sidecar. What was sent is then fetched from this server as the device fetched it (the
  file, the cache's, a DSF made as it played) and each recording is found in it and walked with it frame by frame
  (BitPerfect/Compare.cs): PCM as left-justified 32-bit words, so a 16-bit track in a 32-bit slot is the same
  numbers; DSD as its bits in the order they play, from a DSF, DoP or native words big- or little-endian. The
  verdict is SQ-tool's: bit-perfect, dropouts (an underrun's silence, frames lost or played again), altered,
  not bit-perfect (by how many dB, where the level was changed), resampled, or not the track that was sent.
  `GET /api/bitperfect?zone=` gives where it is and the report: how much of the track was compared, where it first
  differed, the dropouts, the format the DAC was fed, the USB driver's underruns and flushes. `mandarin-server
  bitperfect` compares files as the check does. Next: a DAC on this server's own USB recorded off the bus (usbmon),
  and the check on Now playing. Tests: `BitPerfectTests` (PCM in 32- and 24-bit slots, from the start and from the
  middle; an underrun, frames lost, one sample changed, 1 dB down, another track, another rate; DSD as DoP and as
  native words both ways, a byte changed), `bitperfect-check.test.js` (a fake Mandarin USB renderer: bit-perfect,
  1 dB down, the next track recorded, an app that can't record).

- `276-dev-image-not-starved` (item 276): **dev's server image kept up with the test app.** The image's run waits
  some 25 minutes for CI on its commit before it builds, and each newer push to dev cancelled the run before it.
  With pull requests merged faster than that (272, 273 and 274 here, #600 and #602 from the Android USB driver's
  work), no image was published after 271: ghcr's :dev said 1.1.15-t47 while the test APK, built at once, was t50.
  Now a run under way is never cut short: a newer push waits for it, and of those waiting only the newest runs
  (`.github/workflows/docker-publish.yml`, `cancel-in-progress: false`), so :dev is at most one build behind and
  an older run still never pushes over a newer one. Test: `publish-after-ci.test.js` (the image's run never cut
  short on any branch, the test APK's as before).

- `277-pace-test-race` (item 277): **the pacing test waits for the making to stop, however busy the machine.**
  `PaceTests` read a track's first bytes, then took the making's file three seconds later and again 1.5 s after,
  and wanted the two the same. On a busy runner the socket's buffers were still filling at three seconds, so the
  server still read on and the making went on a little (6.43 MB, then 6.63 MB): the test failed once and passed
  alone. It now waits, up to 30 s, until the file stops growing, and then holds it as before to well short of the
  track (with the pacing broken, the making runs to the end and the test fails).

- `274-fiio-sr11-profile` (item 274): **the FiiO SR11 known by its model.** A streamer on the network says what
  formats it takes (GetProtocolInfo: FLAC, WAV, DSF…) and almost never what rates or depths: UPnP has no way to
  ask. A DAC on the server's own USB says its rates itself (ALSA), a WiiM says what its decoder runs at, a
  Mandarin USB renderer reads its DAC whole; every other renderer gets the rates of a profile of its model, or,
  with none, only 44.1 and 48 kHz until they are ticked on its page. The SR11 had none, and showed 44.1/48 alone.
  Now it has one (Renderers/Profiles.cs), FiiO's figures for its USB output to a DAC: PCM to 768 kHz/32-bit and
  DSD64–256 as DoP, gapless by SetNextAVTransportURI; its note says its coaxial and optical outputs stop at
  192 kHz and DSD64, to untick there (the SR11 doesn't say over UPnP which output it uses). What you have ticked
  stays as it is. Tests: `audio-devices.test.js` (the profile by maker and model, its chips on), the profiles'
  table in `renderers-csharp.json` with the new row.

- `273-named-early-not-moved-on` (item 273): **a track no longer passed over on the FiiO SR11.** The SR11 names the
  next track (the one SetNextAVTransportURI handed it) as soon as it is given it, all through the track before
  (item 233). The server took the move as made once the track playing was in its last 15 s, so for those 15 s it
  showed the next track at the first's position; and where the next track is shorter than where the first's clock
  then stood, it found that track "still playing at its end" and started the one after it by hand. On the owner's
  Old Sock, Angel (track 2, 3:53) came after a 5:43 track 1: "still playing at the end of track 2 (342 s of 233 s);
  track 3 started by hand", and Angel never played. Now a renderer that has named the next track early all along
  has moved on only when its position goes back to the start (5 s back, or a third of a short track, and under
  15 s in); one that names it only at the change is believed at a track's end as before. Test:
  `renderer-names-next.test.js` (a 40 s track before a 5 s one, the next named all along: the first on screen to
  its end, and the second played, nothing started by hand).

- `272-seek-while-made` (item 272): **a seek in a track made as it plays.** The FiiO SR11, playing PCM made DSD256
  as it plays, seeks as in any file: it asks for the bytes where the time falls. Asked for bytes not yet made, the
  server waited for the making to get there, at a little over twice real time from where it was: a minute and more
  for a seek to the middle of a track. The SR11 gave up waiting and went silent; Back (a seek to the start) on that
  stuck stream played nothing, and only the next track, sent anew, played. Now, as Roon begins its DSP again where
  you seek, a device asking for bytes more than 3 s of music past what is made has the making stopped and begun
  again from there (Upsample/Resume.cs): the track decoded from the frame that byte holds (a DSF's block, a WAV's
  frame), the file written from that byte on, what was made before it kept, and nothing ever sent from the gap
  between. Read again from the start (Back) and played on, the making is begun again where the first part ends,
  5 s before the device gets there, and the file is whole again; one left with a gap when its making ends is not
  kept, and the next play makes it whole. Only the newest of a file's readers moves the making. And Back, or a seek,
  to a device still starting its track long after it was sent (TRANSITIONING for more than 8 s) or stopped on it
  sends the track again, as the next track is sent, and seeks there after. `TailFollow` moved out of Transcoder.cs
  into Transcoder.Follow.cs for room. Tests: `SeekMadeTests` (a DSD64 track sought to 75 s while 2 s is made: the
  bytes in under 8 s, the sine at its phase there, then read whole from the start with every part of it the track;
  a ×16 WAV sought to 30 s, likewise), `renderer-stuck.test.js` (a renderer stuck in TRANSITIONING: Back sends the
  track again, a seek sends it and seeks).

- `271-making-paced` (item 271): **the making paced as Roon paces its DSP.** A track made as it plays was made as
  fast as the processor allowed: DSD256 on the owner's server at about three times real time, every core given it
  full for the first third of the track, idle for the rest (htop beside Roon's: two cores near 100%, a third busy;
  Roon a fraction of one). Roon processes as it plays, at playback's pace: its "processing speed", 1.6x there, is
  how much faster it could go, 1.3x the least it should be, one core by default, two at most with its parallel
  sigma-delta modulator; the work per second of music is much the same, spread over the whole track. Now a making
  whose length is known before its first byte (a DSF from PCM, a WAV above FLAC's rates) is held some 30 s of music
  ahead of what the devices reading it have asked for (Upsample/Pace.cs: SIGSTOP while that far ahead, SIGCONT once
  they have read on to half of it, and at once when one asks for more than is made, as a seek forward does;
  MANDARIN_MAKE_LEAD_S sets it, 0 for none). The next track is made that far as before, and waits for the device to
  start on it; a ×16 WAV is armed as the next track once its making has begun, as a DSF is (its length is its
  header's since item 270), or a paced one would never be whole in time. Its speed in the log and on Output is
  counted by the time it worked, not the time it was held ("…, 41 s of it held ahead of the device"). ×2 to ×8 into
  FLAC, made at five times real time and more, and armed only once whole, are made as before. Tests: PaceTests (a
  minute's DSD64, its start read and then nothing: made only so far, and still while it waits; read on, made to its
  end and sent whole; without the pacing, made on regardless).

- `270-wav-length-known` (item 270): **×16 gapless: a WAV that says its length.** PCM above FLAC's rates goes as WAV
  (×16 to 705.6 kHz, Playback/HighRates.cs), written by ffmpeg with -seekable 0 so a device can read it as it is made;
  its header's sizes were left at 0xFFFFFFFF, 4 GB, even once whole, so the FiiO SR11, told every track ran some
  17 minutes, didn't know where one ended and waited at the end of each before the next: the owner's ×16 albums
  weren't gapless. Now a WAV made as it plays (minimum phase, gentle) is written by the making itself
  (UpsampleCommand.Pcm, Upsample/WavHeader.cs): its header first, saying its length, the track's frames at its rate
  ×16 as the making is held to (Joins.Frames, as a DSF's: item 262), ffmpeg making only the samples; and it is sent
  with that length (Streams.cs). A WAV ffmpeg makes (the standard filter) has its sizes put right once whole
  (Transcoder's Finish), as the next track is armed and every later play has it; the first of a play, sent as it is
  made, still says none. One over 4 GB (17 minutes and more at 24/705.6) says 0xFFFFFFFF as before. A ×16 file made
  before has a name of its own ("h"), so none is sent again. Tests: WavLengthTests (×16 in minimum phase: sent with
  its length, its header saying the same, the track's frames ×16; before, no length and 4 GB; the standard filter's,
  once whole, its sizes its own; before, 4 GB); ShapePlanTests (the name).

- `268-phone-24-bit` (item 268): **a phone's 32-bit DAC sent 24 bits.** Since item 265 a phone's stream target
  took the DAC's deepest depth as it was, and with Output upsampling a DAC that takes 32 bits (the owner's SMSL SU1 on
  the FiiO R7) was planned 32-bit FLAC: a stream the server refuses where its ffmpeg doesn't write 32-bit FLAC (the
  image's, bookworm's 5.1), and one Android's FLAC decoder may not read. A renderer's target was already held to what
  ffmpeg writes. The phone's is now held to 24 bits (Phones.TargetFor): its player hands the USB driver floats, which
  the driver packs into the DAC's own slots, 32-bit words for the SU1, so the DAC is fed 32 bits all the same. Tests:
  phone.test.js (a DAC of 24 and 32 bits upsampled ×4: 24-bit FLAC, and made; before, 32-bit).
- `269-ffmpeg-32-bit-flac` (item 269): **32-bit FLAC.** A renderer that takes 32 bits was sent 24: the image's
  ffmpeg, Debian 12's 5.1, can't write 32-bit FLAC, and the ffmpeg of 6.1 on writes it only when told
  -strict experimental, else 24 bits without a word; the server asked without it, so its probe said no everywhere
  (Transcoder.Writes32) and Bit depth's 32 stayed off. The image is Debian 13's (trixie, ffmpeg 7.1, since PR #594), and
  both the probe and every 32-bit FLAC conversion ask with -strict experimental
  (Playback/HighRates.Args, beside WAV's own; a made-as-played track's encode is the same). A renderer set to Bit
  depth Auto or 32 that takes 32 bits now gets 32-bit FLAC; one that can't read it is set to 24 on its page. A phone
  stays at 24 (item 268). CI checks the image's ffmpeg writes 32-bit FLAC. Tests: ConversionsCsharpTests (the
  32-bit file made end to end is 32 bits a sample, its STREAMINFO read; it was 24 behind an ffmpeg that writes 32;
  the suites' own probe of ffmpeg asks as the server does);
  the kept answers of the two 32-bit conversions and of the 32-bit cases of held_args carry the flag, every changed
  answer checked to differ by it alone.

- `267-making-leaves-the-server-two-cores` (item 267): **DSD256 made as it plays keeps up, and the server keeps two cores.** Since
  item 260 a track made as it plays kept all the cores but one, and the one left was all this server had: its own
  threads, which answer the app and stream each track to the device, are kept to the cores playback doesn't keep
  (Cpu.cs, so that the library's reading and the scans keep off playback's), and they shared it with the library's
  re-reading (4 to 8 s each). On the owner's four-core server, playing DSD256 to the FiiO SR11, the app's requests
  timed out after 6 s in bursts (17 in a minute) and the SR11, which fetches its track before it answers, stopped
  answering Play. Every burst fell while a making held cores 1 to 3 (the log of 3 November, 23:26). Now Auto keeps all
  the cores but two where there are four or more (two of four, six of eight), and all but one on a machine of two or
  three, as before; a number set by hand (Settings → Library Scanner → Cores for upsampling and DSD) is kept as set.
  The page's and the app's words say so. And the making itself: one carried on into the next track of an album (item
  262) waits for it, and the cores kept for making are given back 30 s after the last; when the next track's making
  took it again, playback had its three cores back but the making stayed on the one it was moved to while it waited
  (Cpu.Keep moved a process only off cores taken from it, never onto cores given it). Every DSD256 track made "on from
  the track before" in the owner's log was made at 1.15 to 1.19× real time, one core's speed, the device fed barely
  faster than it played; the first of each album, on three cores, at 2.9 to 3.3×; PCM ×16 and DSD128, which a core
  makes at 5.6× and more, played as they should. Now a process is moved whenever its cores aren't the ones its kind
  has. Tests: CpuTests (Auto, with and without DSP, on three, four and eight cores; three set by hand);
  CpuAloneTests, for real on four cores (an album's first track made DSD256 and the making kept for the second, moved
  to playback's one core while it waits, then onto the two kept for making once the second is asked for; before, left
  on the one).

- `266-tidal-refresh-once` (item 266): **a stale Tidal token renewed once.** Two calls refused at once with a token
  that had stopped working both renewed it when the second's refusal came after the first's renewal had finished
  (TidalApi.Refresh was one at a time, but only while one was under way): a renewal more than needed, and the test
  of it ("a token that stops working is refreshed, unasked") failed when the server's own call for the featured
  lists ran beside the test's search. Now a call refused with a token that has since been replaced is made again with
  the one kept, and only a call refused with the current one renews it (TidalApi.Renewed). Test: tidal.test.js (two
  calls refused with a stale token, the second's refusal held until the first has renewed it: renewed once).

## v1.1.14

Tweaks - altered share card copy function, Android app copies it to the clipboard. Items 223 to 225.

- New - the server and the Android app each have their own Check for update button
- Redesign - the update notes are a short list of what changed
- Tweaks - altered share card copy function, Android app copies it to the clipboard

- `225-release-notes-tweaks` (item 225): **"Tweaks - …" is a short line the update page shows**, beside Fixed, New,
  Redesign, Improved, Changed and Removed (`Admin/ReleaseNotes.cs`, `tools/release-notes.js`): the owner's own note for
  1.1.14 is one.

- `224-share-card-copy-image` (item 224): **in the Android app, the share card's Copy image puts the card on the
  clipboard, in place of Share….** The card is pasted where it is wanted, a forum's post among them, rather than sent
  to an app chosen from Android's share sheet. Android's clipboard holds an address to the card's picture, which the
  app it is pasted into reads, as Rouen's app does since its 1.9.72-t22. "Copied!" says it went; what went wrong, if
  anything, is said under the card. Download stays. The browser's card is as it was.

- `223-separate-app-server-updates` (item 223): **Settings → Updates has a row for the server and one for the Android
  app, each with its own button.** "Server v1.1.13" and "Android app v1.1.13", each with Check for update, which
  looks for that one's update alone and becomes Update available once one is found; tapped again it installs that
  one alone, the server's under the banner on Home as before, the app's through Android's installer. Opened, the page
  says what was last found. Under both, what the update brings: "What's new in v1.1.14" and its short lines,
  "• Fixed - …", "• New - …", "• Redesign - …", once for a version both bring. One button for both meant the app's
  update ran first and the page had to be opened again for the server's.
  - Each version's section here now opens with those short lines (`- Fixed - …`, `- New - …`, `- Redesign - …`, and
    Improved, Changed or Removed), above the entries. The server shows them alone from the release's notes
    (`Admin/ReleaseNotes.cs`), with no branch, item or test build; the app's are written into `dist/latest.json` with
    its APK (`tools/release-notes.js`, `.github/publish-apk.sh`). A release without them shows no notes.
  - The browser's Updates is the server's row alone, as before.

## v1.1.13

Additional work to the Android app for better device type support based on screen size. Items 220 to 222.

- `222-ci-blobless-history` (item 222): **CI's quality gates no longer run out of time fetching the history.** The gates,
  the Android build and the image's build fetch the whole history (for where a branch left dev, and a test build's
  number), and the history carries every APK published, 107 of them at some 12 MB each. Fetching it ran past the gates'
  10 minutes three times on 28 October, cancelling them before a check ran. They now fetch the commits without every
  file's every version (`filter: blob:none`), 22 MB in seconds; a file of an older commit is fetched when it is read.

- `221-android-portrait-phones-fold-tablet` (item 221): **the Android app on a phone, a tablet and a foldable.** A
  phone is held upright, whatever its rotation setting; a tablet, and a foldable opened, turns freely and is laid out
  as a tablet, the album's three columns among it. The line is Android's own, a screen whose shorter side is 600 dp or
  more: a Pixel Fold folded is a phone, opened a tablet, and the app follows it as it is folded or opened without
  starting again. The browser is as it was.
  - The Shelf's choices on a wide screen (a tablet, a foldable opened) are the size a phone held upright shows them,
    as many more across as fit, not three tiles stretched across the screen.

- `220-shelf-genre-order-chip` (item 220): **in the Android app, the Genres tab's #N, A → Z and Z → A show the order
  chosen.** The genres were put in the new order, but #N stayed lit: the pills were skipped when the tiles were drawn
  again, as the order they read isn't something the screen watches. They are now handed the order chosen.

## v1.1.12

**The Shelf's album view is the library's album view.** An album opened on the Shelf is the library's own album
page, in the Shelf's room: its track times, the heart, Play now, Queue and ⋯, its credits, more by the artist and
similar albums, and its three columns on a big screen. The Android app's album page is in three columns on a tablet
held sideways, and the Android Shelf's Remote no longer sits over an open album. Items 201, 218 and 219.

- `219-shelf-remote-over-album` (item 219): **in the Android app, the Shelf's "‹ Remote" no longer sits over an open
  album's Back.** An album opened on the Shelf now covers the Shelf's corners as it does in the browser: the way back
  to the remote and the choices' tab hanging from the top show on the shelf only, and the album's own Back takes
  their place.
- `218-shelf-album-is-library-album` (item 218): **the Shelf's album view is the library's own album view**, on the
  page and in the Android app, so the two are the same screen: track times, the heart, Play now, Queue and ⋯, the
  credits, more by the artist and similar albums, and in three columns where the library's are. On the page the
  Shelf holds the library's album view in a frame, in the Shelf's room; in the Android app the Shelf opens the app's
  own album page above its bar.
  - The Android app's album page, from the library or the Shelf, is in three columns on a tablet held sideways (a
    screen whose shorter side is 600 or more, wider than tall): on the left the cover, the head, its buttons, the
    credits and the rows of more by and similar; in the middle About this album and about its artist, with Read
    more; on the right the tracks. A phone either way round, and a tablet upright, keep the one column.
  - Choosing tracks on the Shelf is now the library's: hold a track, tap the others, then Play now or Queue from
    the selection menu. More by and similar albums open in the Shelf's place; an artist, a label or a genre leaves
    the Shelf for the library's page of it.
  - The library's Play now on chosen tracks plays those tracks alone; before, the rest of the album followed them.

- `201-tests-tmp-cleanup` (item 201): **the test suites no longer fill the machine's temp directory.** Every fixture
  library, server, update bundle and browser profile the Node and C# suites made stayed in `/tmp`: some 290 MB a
  run, and over 20 GB in a few days on a machine that runs them often. Each test process now has a folder of its own
  there (`musicd-run-…`), which everything it starts writes into and which goes when the process ends, passing or
  failing (`test/tmp-run.js`, and `TempRun` in the C# suite). The ports registries stay in the shared temp directory.
  Nothing changes for Mandarin itself.

## v1.1.11

**The Shelf in the Android app, and the album view in three columns on a big screen.** The Shelf is brought up to
Rouen's: one look of spines, the album opened over the whole screen, a slimmer bar with the remote's volume, and eight
tabs of choices, with Labels, Types, Formats and Favourites new among them; #N, A → Z and Z → A put the genres in
order, and the shelf goes by artist, by label and catalogue number, by catalogue number, by year or at random. The
Android app now draws the Shelf itself. On a computer, a TV or a tablet held sideways the album view fills the screen
in three columns: the cover and what goes with it, the write-ups with Read more, and the tracks. On a phone or a
tablet Home's menu is at its top left and Shelf is in the row along the foot, and a tablet's mini player is docked on
that row as the Android app's is. Items 206 to 215.

- `215-tablet-mini-docked` (item 215): **on a tablet, either way round, the mini player is docked on the row along the
  foot**, edge to edge and square, as the Android app has it, not a pill floating over it. A phone keeps the pill.
- `214-album-three-columns` (item 214): **the album view in three columns on a desktop, a TV or a tablet held
  sideways** (wider than tall, 1000 by 600 at least; a phone either way round, and a tablet upright, as before), over
  the whole screen, each column scrolling on its own and all ending above the mini player:
  - on the left the cover, the album's head and its buttons, then its credits, more by the artist, what they appear
    on, similar artists and similar albums;
  - in the middle About this album and, new there, about its artist, fitted to the screen: each as tall as its words,
    the two shortened together when they don't both fit, with Read more, which opens the whole of both (Read less
    shortens them again);
  - on the right the tracks.
- `213-shelf-genre-sort` (item 213): **#N, A → Z and Z → A are the Genres tab's**, as in Rouen (1.9.70-t5), on the page
  and in the Android app: three buttons above the genre tiles put them in order, #N (the most albums first) by default,
  and each device keeps the one chosen. The Order tab is Rouen's again: A → Z by artist, by label and catalogue №, by
  catalogue №, by year and random; A → Z by album is gone, and a device that kept it opens by artist.
- `211-shelf-album-order-freeze` (item 211): **the Android app's Shelf froze when put A → Z by album**, and Android
  ended it: for each of the library's titles it made three search patterns afresh, twice over, on the screen's own
  thread (13,874 albums: over ten seconds). Each pattern is now made once. Each album's names are worked out once
  per sort instead of at every comparison, so the label and catalogue orders and finding the record that is playing
  are quicker on a large library too.
- `210-home-menu-bottom-bar` (item 210): **the menu at Home's top left, and Shelf in the row along the foot**, in
  the Android app and on a phone's or a tablet's page:
  - The side menu opens from a button at the top left of Home, the side it opens from, with the greeting beside
    it (or alone there with the greeting off); it was the row's first button.
  - The row along the foot is Home, Library, Artists, Shelf and Search, evenly across. Shelf is there only while it
    is switched on (Settings → Setup → Shelf), and not offline; without it the other four share the row evenly.
- `209-shelf-tiles-tab-highlight` (item 209): the Shelf's choices, after a look at them on a phone:
  - **Genres and Formats** tiles are the size of the Types and Years tiles, three to a row on a phone: a genre's
    name and its count, without the fan of covers. Labels and Favourites keep theirs.
  - **The open tab** is outlined in brass, and in the Android app it now follows the tab you are on: it stayed on
    Genres whichever was open, and its counts didn't move either until the choices were opened again.
- `208-shelf-format-favourites` (item 208): **Formats and Favourites** in the Shelf's choices, on the page and in the
  Android app, so there are eight tabs in two even rows of four: Genres, Artists, Years, Labels, Types, Formats,
  Favourites and Order.
  - **Formats**: a tile for each format the library has, each album under one: PCM by bits and rate ("16/44.1",
    "24/44.1", "24/96"), DSD by its rate and channels ("DSD64 2CH", "DSD128 Multichannel"), anything over two
    channels marked Multichannel ("24/96 Multichannel"), and the rest by name ("MP3", "AAC"). Choose as many as
    you like; they narrow the other choices as those narrow each other.
  - **Favourites**: one tile, with a fan of their covers and how many, showing only the albums you have hearted. A
    heart added or taken off reaches the shelf on its next look.
  - The server's shelf list now says each album's format tile and whether it is a favourite, with the tiles in
    order; the channels come from the most any of an album's tracks has.
- `207-android-native-shelf` (item 207): **the Shelf in the Android app**, drawn by the app itself instead of
  opened in the phone's browser. Shelf in the side menu opens it full screen, for the room the app is playing in:
  - **The shelf** as the page draws it: the spines in their 3D row with the album in front, swiped along one at a
    time, flicked to run on, a case tapped to bring it to the front and the one in front tapped to open it; Spin
    lands somewhere at random, and the record playing is brought to the front as it opens.
  - **The choices** (Genres, Artists, Years, Labels, Types, Order) over the whole screen, with the same tiles,
    counts, chips, Undo and Show N albums; the order chosen is kept on the phone, random apart.
  - **The album view**: Play now, Add to queue, tracks to choose and play, next or queue, About this album and More
    by the artist.
  - **The bar**: what's playing and its progress, the album count, the order, Spin, the zone and the volume sheet
    with − and +; **the queue** drawn in from the right, Play from here on a track to come.
  - The help on first opening, as the page shows it, and Don't show again.
  - Its shelf, choice and motion rules are the page's own (orders, shuffle, the spring, a case's place), held in the
    app's core and checked number for number against the page's.
- Dev's numbering: the version the merges take comes from the last release again (1.1.11-tN), not from a version
  written in `package.json`.

- `206-shelf-rouen-1969` (item 206): the Shelf brought up to Rouen's v1.9.69-t1, everything its shelf gained since
  v1.9.66:
  - **One look**, the spines, as tall as the screen allows: each spine one line, the artist, the album and its
    version ("Deluxe Edition") down from the top, the format ("FLAC 16/44.1", "MP3", "Qobuz"), the year and the
    catalogue number up from the foot, on a phone too. Where the stage is taller than the cover is wide (a phone held
    upright, or the choices open beside it) the case in front is a tall card, its cover over the same names.
  - **The album view**: tapping the case in front opens the album over the whole screen above the bar, with Play now
    and Queue under its cover, then About this album (the review the album page shows) and More by the artist. A tile
    of More by turns the shelf to that album and opens it; one the choices leave off says so. Tracks chosen on it are
    played or queued from under the cover.
  - **A slimmer bar**, one row: what's playing, the album count, the order and Spin, then the zone and the volume.
    The volume is the remote's sheet, centred over the shelf just above the bar, with the level, 0 and the top under
    the slider, and − and +.
  - **Labels and Types** tiles to narrow the shelf, and the orders **by label and catalogue number**, **by catalogue
    number**, **by year** and **random**, beside A → Z by artist and by album. The order chosen is kept on the
    device, random apart.
  - **On a phone** the choices open over the whole screen, and **Show N albums** at their foot takes them away.
  - The server's shelf list now carries each album's label, catalogue number, kinds (from its applied MusicBrainz
    match, or a compilation), format and version, with the labels counted; a new `/api/album/more` gives an
    artist's other albums for More by.

## v1.1.10

**A smoother Android app that rests when it isn't needed.** No new features: the Android app's Settings pages open as
you last saw them instead of with their defaults and then changing, a switch moves as soon as you tap it, and moving
between screens no longer shows Home for a moment. In the background, the app no longer keeps its own Tailscale
engine running at home when nothing is playing, after Android ended it on 26 October for the engine's CPU; its phone
player rests once it has been idle off screen for five minutes, and the phone's music folder is read again every few
minutes only while the app is on screen. A phone album's share card has its cover, and Now playing opens the phone's
own album. Items 197 to 205 (205 is the test suite's own: GitHub's runners moved to Ubuntu 26.04 on 26 Oct).

- `205-scan-test-file-times` (item 205): the C# suite's scan test failed on GitHub's runners from 26 Oct, when
  `ubuntu-latest` became Ubuntu 26.04: it took each file's time from the `stat` command to make the cover keys it
  expects, and 26.04's `stat` (uutils coreutils) gives the nanoseconds rounded to the tenth of a microsecond, so the
  keys matched the server's for some albums and not others. The test now takes each file's length and time from
  node's own `fs.statSync`, the figures the keys were defined by. The server was right throughout.

- `204-folder-reread-on-screen` (item 204): the Android app read the phone's own music folder again every three
  minutes for as long as the app's process lived, on screen or not: 179 reads in a day, most with the app in the
  background. Off screen it now relies on Android's change notices for the folder alone, and reads again when it
  comes back on screen; the read every few minutes is made while it is on screen only.

- `203-idle-player-dormant` (item 203): the Android app's phone player, off screen and not playing for five minutes,
  asked to stop and nothing happened: Android keeps a media service bound (its media controls, Bluetooth's browsing,
  Android Auto), and a bound service isn't ended that way. It stayed up for as long as the app lived, its heartbeat
  every ten seconds and its long poll of the server's commands every 25 seconds, and said it was stopping every five
  minutes. It now goes dormant: the heartbeat and the long poll end, and it still asks to stop, for Android to end it
  once nothing has it bound. A play from the app, a download, a controller connecting or a Bluetooth play wakes it.

- `202-engine-idle-at-home` (item 202): on 26 Oct Android ended the Android app in the background for "excessive CPU
  usage, caused by child process": the one process Mandarin runs beside itself, its own Tailscale engine, had used 131
  seconds of CPU in five minutes while the app sat swiped away at home. At home the engine was kept joined and idle
  for as long as the app's process lived, so that leaving the house needn't wait for it.
  - At home the engine is now kept only while the phone's player is playing, and stopped once it has been idle for
    two minutes; away again it is started in seconds, its sign-in kept on disk.
  - The phone's interface list, which the app handed to the engine on every look at the network (a signal-strength
    change among them) and which makes the engine look at the network again whenever it differs, is sent only when it
    changed and at most once in ten seconds, a change in between sent when the gap is up.
  - The engine says its CPU time, which the app's snapshots log with how much it used since the last, and when the
    engine is stopped the log says why, with its CPU time and its last lines (addresses taken out); the note on the
    next start names the engine when Android's words say a child process.

- `200-switches-move-at-once` (item 200): a switch on the Android app's Settings pages moved only once the server had
  answered, so a tap did nothing for a moment: Account's Ask for a sign-in, every switch and choice on a device's
  page (DSP's among them), a device's row in Audio (two round trips), the Scanner's switches and Measure ReplayGain,
  Away from home's Built-in Tailscale, and Downloads' Offline mode and lists. Each moves as it is tapped, the server's
  answer taking its place after; refused, it goes back where it was and says why, as the Setup pages' switches have.

- `199-no-gaps-between-screens` (item 199): on the Android app, tapping Settings in the side menu, or Library or Artists
  in the row, showed Home for a moment: the menu went at once, every screen over Home was closed, and only then was the
  next one opened. An album opened from Now playing or Pitchfork, and the Playlists from a playlist opened elsewhere,
  closed the screen first and opened after, showing what was under it for a frame.
  - The screen chosen opens over Home in one step, the screens between taken away with it; a screen that takes
    another's place does so in one step too.
  - The menu stays until the screen chosen has been drawn under it, then slides away over it with its dim fading; a
    tap on it or beside it while it goes does nothing.

- `198-settings-open-as-last-seen` (item 198): the Android app's Settings pages opened with their defaults and changed
  as the server answered. Account drew Ask for a sign-in on, then off, with Change password and Sign out of this
  device shown and then taken away. Music Folders had no folders, and its Music on this phone said "No folder chosen".
  The Scanner's switches, Smart Picks, Record labels, Wall Display, Shelf, Waveform and Share Card's Review all drew in
  the default position, and Audio, a device's page, Away from home, the services and Backup were blank until the answer
  came.
  - Each page opens as it was last seen, then follows the server, as the side menu has since item 122. The server's
    last answer to each of Settings' reads is kept in memory and on the phone, for that server only, and only the
    server's own answers are kept, never the phone's offline ones. API keys are never kept.
  - A change is followed by the reads it affects, made again behind it, so the next opening isn't from before the
    change.
  - Opened for the very first time, with nothing kept yet, a switch isn't drawn until its answer comes, rather than
    drawn wrong; on Account, what hangs on it waits too.
  - Reads that waited on each other are asked together: Account's, Audio's rooms and waveform beside its list, Record
    labels' two, Backup's and the phone's own backups, and Home Screen's.
  - Away from home no longer shows "Couldn't ask the server" for one read that wasn't answered; two in a row still do.

- `197-phone-album-cover-and-now-playing` (item 197): the phone's own music (Settings → Music Folders, Music on this
  phone), which the server has never seen, on the Android app.
  - Its share card had no cover: the card asked the server for the album's cover, and the server has none. A phone
    album's cover is read from the phone now, as its page and Now playing already read it.
  - Its name on Now playing said "Album not yet indexed — try again in a moment": a tap searched the server's library
    for it, and it is never there. Playing on the phone from its own music, a tap opens the phone's own page of the
    album; anything else is found in the library as before.

## v1.1.9

**A full review: safer, steadier playback, a sturdier app.** No new features: a review of the whole of Mandarin (the
server, the page, the Android app and how they are built) and everything it found, fixed. Safer: with the sign-in off,
only your home network and your tailnet come in without one, and only Mandarin's own page and app can change anything;
guesses at the password are held to five at a time; a renderer's event, a request's body and an artist's name can no
longer be used against the server or the page. Steadier: a WiiM, a Poly or another renderer back on the network no
longer starts the next track by itself, skips one at a track's end or shuffles by changing its mind every second, and
every room is read on its own, so one silent device no longer slows the others. An update can no longer stick or leave
a new program among old files, and music copied in during a long scan is found when it ends, not hours later. The
Android app keeps its UI settings on every screen, shuffles the phone's own music, signs in away from home, keeps a
removed download removed and no longer closes itself during an update. Items 166 to 196.

- `196-renderer-events-retry` (item 196): a renderer whose event subscription went unanswered (asked while it was
  off the network for a moment) was asked again only ten minutes later, and until then it was polled, a playing one
  read every few seconds where its events would have said at once. One left unanswered is now asked again after 15 s,
  then 30 s and so on up to the ten minutes; one the device says no to still waits the ten minutes. Back on the
  network, it is evented again within seconds, and the log says so.

- `195-renderer-outage-between-reads` (item 195): a renderer gone from the network for a moment and back stopped could
  still start the next track by itself, as before item 184. Only a read that failed counted as the device being away;
  a call to it that went unanswered between reads (a command, the next track armed, its events renewed, a WiiM's
  rate check) did not, and a renderer with events is read only every five seconds when nobody is looking. Any call it
  doesn't answer at all now counts (a fault is still an answer), and only a read asked after the last of those hears
  it playing again: a slow read from before says nothing of after. Its log says when it stops answering. The test of
  it waited for any four refused requests, which in CI were not a failed read; it now waits for the server to have
  noticed, and two more cases hold the gap between reads.

- `188-playback-thread-safety` (item 188): playback's shared state read under the lock it is written under.
  - Conversions made ahead of play ran more than TRANSCODE_CONCURRENCY at a time: the count was checked under the
    queue's lock but added to only once the conversion had started, outside it, so many asking at once all found room
    (sixteen at once against a limit of one, in the test). Its place is taken under the lock now, and given back if
    nothing is left running.
  - What the rooms are (their state), the phones' queues and the Sonos players' models were read in places without
    the lock they are written under (a queue kept for a restart, the gains planned for a zone, a room's model): read
    under it now.

- `187-renderer-small-fixes` (item 187): three small things about rooms and renderers.
  - A renderer's ✓ on Now playing (a WiiM says it plays what it was sent) vanished at the next read of the device, a
    second on: it stays for the track now, and is asked again for the next one (or the same one played again).
  - Move to another room, to or from a renderer, from a queue with something in it that isn't the library's (the
    Sonos app's own) before the track playing, started one track on (or more): what isn't the library's is left out,
    and the start is counted among what is kept. Picked up at the same second only when that track itself was kept.
  - A volume nudged before the server had read it went from nought: up 5 on a Sonos room at 20 set it to 5. A Sonos
    room is nudged with its own relative step now, from where it is; a renderer is asked its volume first, and the
    nudge is refused if it can't say.

- `186-phone-local-queue-ops` (item 186): the phone playing a list of its own (its downloads, its own music), which
  the page shows as the queue. Remove and Play next were done to the server's queue for the phone behind it, which
  isn't playing (and the app, rightly, dropped them): the wrong tracks gone from it, and nothing changed on the phone.
  They are refused in words now ("change it on the phone"): the app takes no removal or move in its own list, and a
  track of the phone's own music can't be handed back to it. And Move to another room sent that queue behind it, not
  what was playing: it sends the phone's own list, from the track it is on, when every track in it is the library's,
  and says so when one isn't.

- `185-radio-busy-cleared` (item 185): Random Album Radio switched on (or a room's queue running low) with no album to
  give, an empty library on a new install say, marked the room busy with the radio and never let it go: the radio was
  dead for that room until the server restarted, music or not. It is let go on every way out.

- `184-renderer-stop-and-poll` (item 184): a renderer (a WiiM, a Poly) and the rooms beside it.
  - A renderer started on the next track by the server when it stops at the end of one (one without
    SetNextAVTransportURI) took any stop for that end. Gone from the network while playing and back stopped, or
    stopped while the server restarted, the room still said "playing" from before, and the next track started by
    itself. A stop counts as the end of a track only after the device was heard playing (or started by the server).
  - It was read by more than one thing at once (the second's reading, the device's events, a command's read-back): at
    the end of a track two reads each started "the next", and a track was skipped. It is read once at a time; a read
    asked for meanwhile is made when that one has answered; and a stop read before a jump of the server's has finished
    is the track jumped from, not the end of the new one.
  - Every Sonos room and renderer was read in one round each second that waited for every answer: one device not
    answering (10 s before a Sonos room is given up on, 8 s a renderer) held every room's state to every 9–20 s. Each
    is read on its own now, asked again only once its last read has answered.

- `183-renderer-shuffle-next` (item 183): shuffle on a renderer (a WiiM, a Poly, a sound device here). The track after
  the one playing was picked again at every read of the device, about once a second: SetNextAVTransportURI was sent
  again each time with another track, and a conversion of each started. It is picked once for the track playing and
  kept while that track plays, the one picked still in the queue and not played, and the modes as they were. And what
  shuffle has played is the tracks themselves, not their places in the queue: a track removed, added or moved made it
  play one twice and skip another (or say "Nothing after this" with tracks still to come).

- `181-scan-again-after-running` (item 181): music copied into a folder a long scan had already looked in waited up
  to six hours. The folder watcher heard it, but its scan was turned away while one was running and the change was
  dropped: a change heard since the running scan began now has one more scan made once that one ends (a change from
  before it is that scan's to read). And with Tailscale built in, an engine let go of by a restart (a sign-out, the
  watchdog) that left after the next one had started stopped the new one's checks, said the engine had stopped and
  set about starting one: only the current engine's leaving counts now.

- `180-updater-stuck-and-swap-order` (item 180): an update could stick, and could leave a new program among old
  files. A check whose answer was cut off (a dropped connection) wasn't caught, and an Update that began with that
  check stayed "checking" for good, every later Update turned away at once: the check ends in its error now, and so
  does the Update, each time it is asked. The new program was put in place of the old before the release's files were
  laid in, so a failure laying them in left the new program with the old pages and no way back (and the scans ran the
  new one meanwhile): it is fetched and checked first, kept beside the old, and swapped in last, the old one kept as
  `mandarin-server.prev` and put back if anything fails after the swap. A folder or file the release is laid over that
  can't be written is refused before anything is changed, saying which.

- `179-rows-left-for-removed-albums` (item 179): albums' and tracks' ids are given out again, and some rows outlived
  theirs, so a new album could show another's. A gone service's albums (item 152) were deleted with foreign keys off:
  their tracks stayed, with their tags, loudness and tag checks, under ids the next albums were given. They go with
  foreign keys on now. An album's credits never went with it, so a new album under its id had them and counted as
  looked up: a trigger on albums takes them, however the album goes (a scan, a service, a start), and the credits
  finder reads again what was looked at when the library changes; credits found for an album gone meanwhile aren't
  kept. A track gone while its loudness was measured had its loudness kept, and the next track under its id was
  never measured: it is kept only while the track is still the file measured. What was left before is taken away
  once, as the server starts.

- `194-phone-shuffle-start` (item 194): Shuffle on the Android phone's own player always began at track 1: an album of
  the phone's music, or a download played in the phone's room offline, went onto the player in its order from the
  first track, with the player's shuffle switched on. That shuffle then stayed on, so every album played after it was
  shuffled too. Now Shuffle plays the album in a shuffled order, as the server does: its first track is any of them,
  and the player's own shuffle (Now playing's button) is left as it was.

- `193-server-reach-one-loop` (item 193): the Android app's look at whether the server is still there, every quarter
  of a minute while on screen, could run twice over, then three times and more. Coming back to the app, or a network
  dropping, while a look was out started another loop beside the one already running. The server was then asked more
  and more often, and two loops counted each other's misses. It is one loop now, however often it is started again.

- `192-update-now-destroyed-activity` (item 192): the Android app could close itself during an update. The update
  offer kept the screen it installs from, and once the server's update was done (or the app's own had downloaded) it
  showed its dialog on that screen even when it was gone: the phone turned meanwhile, or the app was closed. A dialog on
  a screen that is gone brings the app down. The update now uses the screen only while it is still there; with none,
  nothing is shown, and the app's own update is offered again at the next look.

- `191-download-removed-midway` (item 191): on the Android app, an album removed while it was downloading came back:
  its folder was deleted, but the download still running wrote it again when its track finished (or as it stopped),
  and it was back in Downloads. A download now writes only while its album is still on the phone, and a removal takes
  it away first, so a removed album stays removed. And the space Downloads said it took (and the limit it is held to)
  was every file in each place downloads go: a chosen download folder's other music, tracks half downloaded, folders
  waiting to be deleted. It is the downloaded albums' own files now.

- `190-ui-settings-observed` (item 190): a setting changed in the Android app's UI Settings was kept, but the Library,
  the walls, an artist's page, the search, Smart Picks, the labels, the playlists and Pitchfork went on drawing the old
  one until the app was started again; only Home followed. The screen settings were a plain value, read once when the
  app's frame was drawn. They are Compose state now, and each screen reads them where it is drawn, so a change draws
  the screens again at once, those already open under Settings included.

- `189-sign-in-away-address` (item 189): the Android app's sign-in screen always asked the home address, so away
  from home (Tailscale) it said the server didn't answer and could not sign the phone in. It asks on the way the app
  is using now, home or away. Before it makes an account, joins or signs in, it checks that the server answering is
  this phone's own (the server id kept since item 158), so another Mandarin server at the same address is not taken
  for it. It now has a Try again button after the server didn't answer, or couldn't be set up from where the phone
  is. Making the account (Settings → Account, Ask for a sign-in, with no account yet) sends this phone's sign-in, so
  the server replaces the device the phone was without an account and no longer leaves that device in the list.

- `172-open-mode-hardening` (item 172): with the sign-in off (item 161), a security review found five gaps, each
  fixed. A web page open in any browser at home could post to the server behind your back (restart it, ask for the
  sign-in again, restore a backup), and a page that pointed its own name at the server (DNS rebinding) could read it
  and make itself a device: what the sign-in off lets in by its address must now be asked for by a name used at home
  (an address, a bare name, .local, .lan, .home.arpa, .ts.net and the like), and anything but a read must come from
  Mandarin's own page or the app; another site gets a 403. A device made without a password worked from anywhere,
  the internet too: it is marked so, and works on the home network and the tailnet only (on an install with no
  account, every device already there is taken as one). Restoring a whole database took Ask for a sign-in from the
  backup: today's is kept. A browser that keeps no cookies was made a new device on every page it opened: one per
  address and browser now, the same one again for an hour, and none for a page's own requests. And a proxy on the
  same machine that says who asked with X-Real-IP or Forwarded but not X-Forwarded-For made the internet look like
  home: those are believed, and a proxy that names nobody leaves the caller unknown, never home.

- `174-sign-in-hardening` (item 174): holes in signing in, from a review. Five wrong passwords lock an address
  out, but a password was counted only once found wrong, after the wait every wrong password adds, so guesses sent all
  at once were all let in while the first was still being checked: hundreds where five were meant. A password now
  takes its place among the five as it comes in and holds it until it is found right or wrong. An IPv6 address was
  locked out alone, where its network hands out any of 2^64: the lockout is the /64's. And every address that asked
  was kept, wrong password or not, so a flood of new ones could push a locked-out address off the list (5,000 kept):
  only addresses with a wrong password are kept now, and past 5,000 the one wrong longest ago goes. A sign-in begun
  (the challenge) could be asked for without limit, and past 500 held one was given up at random, the owner's
  half-way through as likely as any: an address holds ten at most, its oldest given up for an eleventh, and the
  oldest of all goes first. And the sign-in page went on to `/\evil.com`, another site to a browser, which reads a
  backslash as a slash: where it goes next is read as the browser reads it, and must be on this server.

- `173-http-input-hardening` (item 173): three ways a request's body was read too trustingly, from a review. A
  renderer's event (NOTIFY, taken before the sign-in and before the 2 MB limit) was read whole into memory, so anyone
  who reached the port could send one of any size and take the server's memory: no more than 1 MB is read, past it a
  413. A body was read as JSON whenever its type had "json" anywhere in it, "text/plain; x=json" too, a type any site
  may send without asking first: only application/json and the …+json types are, their parameters aside. And a
  body naming a field twice ({"a":1,"a":2}) was a 500 with nothing said on the sign-in and settings routes, the
  second name found only when the route read it: the whole body is read at once and the last one kept, as the Node
  server's JSON.parse kept it and as every other route here reads a body.

- `178-update-message-test-builds` (item 178): Check for updates, with dev's server (a test build, 1.1.9-tN) ahead of
  the app, said "App v1.1.9-t2 is on its way — try again in a few minutes" every time, in the page and in the
  Android app's own Settings, and it never came: the app updates only from main's dist/, which never carries a test
  build. A release's server ahead of the app still says the app is on its way (it is, a few minutes behind); a test
  build's says what is true: "Server v1.1.9-t5 is a test build — the app's test builds are installed from the
  test-android page", the same words in both. And the Android app's Updates row drew its name one letter a line
  down the left edge whenever the button's words were long (that message), the button taking the whole row: the
  name keeps its width now and the button's words wrap inside it, as the page's row does.

- `177-tv-wall-cards-fit` (item 177): on a TV (1600px wide and up) the wall display's cards, twice the size since
  item 163, no longer fitted. A long review or biography ran past its card, so its last lines and whose words they
  were were cut off; the "More from" card's second row of covers and their titles ran past its foot. The review is
  cut at a whole line, 7 rather than 10, under a heading of two lines at most, in a card up to 76% of the screen's
  height, its attribution under it; the covers' card goes up to 78%, so both rows and their titles show. Each stays
  clear of the bottom strip. The sizes now follow the screen's height as well as its width, so a screen shorter than
  16:9 (a browser window not full screen, a wide monitor) fits the same: twice the size at 1920 x 1080 as before.

- `176-artist-name-escaped` (item 176): an artist's name was put into the artist page as the page's own markup, in
  its "No albums found" line, and the error said beside it the same: a name from the tags, MusicBrainz, Last.fm or the
  credits such as `<img src=x onerror=…>` ran in the page. Both are shown as text now. A look through the whole page
  for the same found two more, made text as well: a label's logo search said the server's error (which can carry
  Discogs' words) as markup, and the album editor's match line a MusicBrainz release's year.

- `175-dev-apk-after-ci` (item 175): dev's test APK went out without waiting for CI. The image waited for CI on its
  commit; the APK's wait ran on main only, so a dev commit whose tests failed still reached the phone. Every APK
  published, dev's test build and main's dist/ alike, now waits for CI on its commit. The APK's and the image's
  workflows run one at a time for each branch, so an older run finishing late no longer puts its test APK or its
  :dev image over a newer one's: on dev, a branch or a pull request a newer push cancels the run before it; main's
  and a tag's are never cut short, a newer one waiting its turn. And the release runs a Node test file that failed
  under load once more on its own, as CI does (a pass then is a warning; failing again still stops the release).

- `171-test-version-count-pr-merges` (item 171): dev's builds after v1.1.8 were numbered 1.1.8, 1.1.8, 1.1.9-t1,
  1.1.9-t1, 1.1.9-t2: the first two said they were the release itself, and two builds shared a number. To keep a
  merge of main back into dev from counting, every merge commit had been left out (item 161), and pull requests merged
  with a merge commit (#466, #470, #472) then counted for nothing. Each pull request counts again, merged or
  squashed; only a merge of main back into dev, which brings nothing new, is passed over. Dev is 1.1.9-t4 as of #473.

- `170-android-test-build-every-dev-push` (item 170): every dev build of the server now has an Android test build of the
  same number, as the owner's rule is. The server's image was built on every push to dev, the APK only when the app,
  the page or its workflow changed: after items 165 to 169 (tooling and tests alone) dev's server moved on while
  the test APK stayed at the misnumbered 1.1.9-t224. A new workflow (android-dev.yml) builds the APK on every dev
  push, calling the Android workflow whole; that workflow leaves dev to it, so a push builds the APK once.

- `169-native-settings-seen-wait` (item 169): the test that a Settings page opened from the app is seen and can be
  tapped failed now and then on a busy machine: it looked at the middle of Back once, the moment the app was told, and
  the page was still sliding in. It looks until Back has come to rest (within 10 s, as its other waits); a page never
  seen still fails it.

- `168-loudness-order-pid-wrap` (item 168): the loudness test's measuring order failed now and then on a busy
  machine (New first, where Old and Single had been measured first). The server measured in the right order; the test
  read the order from the measuring processes' ids, and ids wrap round at the system's limit (32,768 on the test
  machine, which a whole run of the suite goes past). It orders them by when each began (/proc's start time), the id
  only between processes started in the same tick, with a check of a wrapped run.

- `167-settings-desktop-test-slow` (item 167): the desktop Settings test took two minutes against its two-minute
  limit, so on a busy machine it ran out of time. Each step waited for everything on the page to stop moving, and
  Home's unheard disc, turning behind Settings for 12 seconds, held every run's first steps to their 8 s limit. It
  waits only on what its steps move now (the Settings sheet, the side menu, the top bar): 66 s, the same checks. The
  album view's tablet test waited the same way and waits on the album view now.

- `166-release-ci-after-apk-commit` (item 166): the v1.1.8 release stopped before it began. Its first step waits for
  CI on main's newest commit, and that was the APK's own "Publish mandarin-android.apk" commit, which starts no CI (a
  bot's push doesn't): ten minutes, then a failure. A commit that only publishes the APK (dist/) now has its parent's
  CI stand for it, in the release, the image and the APK alike; anything else in the commit still needs its own CI.

## v1.1.8

**An account optional, and Mandarin on a TV.** From users who want the shelf or the wall display on a TV, where a
username and password are hard to type: a new install can be used without an account, and an existing one can stop
asking for a sign-in (Settings → Account), the home network and your own Tailscale network then coming straight in;
anywhere else still signs in. And on a big screen read from across the room: toasts and the wall display's review and
"More from" cards twice the size on a 1920px TV, and on a desktop an album opens beside the mini player instead of
under it. Items 161 to 165.

- `165-test-version-before-tag` (item 165): dev's builds are test builds of the coming release (1.1.8-tN up to v1.1.8),
  but once v1.1.8 was made on dev and before main tagged it, they called themselves 1.1.9-t224: with no v1.1.8 tag
  yet, every commit since the first was counted, as a test build of the release after. They stay test builds of
  v1.1.8 until it is tagged, counted on from v1.1.7 (1.1.8-t5, -t6), so v1.1.8 is offered over them as before.

- `164-desktop-mini-beside-album` (item 164): on a desktop (a TV with a mouse, say) the mini player stays on screen
  over an open album and can be dragged anywhere, but the album opened in the middle of the screen whatever it
  covered. It opens beside the player now: the player on the right (its corner, or dragged to the top right), the
  album in the room on its left; the player dragged to the left, the album on its right; it follows the player as it
  is dragged. Where the room beside it is under 600px, and on touch screens, the album is centred as before.

- `163-wall-reviews-big-screen` (item 163): on a 65" TV the wall display's review card and its "More from" covers
  were too small to read from across the room. On a screen 1600px wide or more they grow with its width: the
  writing twice the size at 1920px (the review 38px, its heading 52px, More from's heading 64px), the covers as big as
  two rows of them, their titles and the heading still fit (1166px across at 1080px high, from 820). A laptop's stay
  as they were.

- `162-toasts-big-screen` (item 162): on a 65" TV the toasts' writing was too small to read. They follow the page's
  text size now (UI Settings, the size for every other piece of text), and on a screen 1600px wide or more they grow
  with its width: twice the size at 1920px (28px), the box they are written in with them. Settings' ⓘ notes too. A
  laptop's stay as they were.

- `161-account-optional` (item 161): **an account is optional.** A TV showing the shelf or the wall can't easily have
  a username and a password typed into it, so asking for a sign-in is now a choice.
  - **A new install** offers "Use without an account" on its setup page (and in the Android app's first screen): the
    browser or phone goes straight in.
  - **An install with an account** keeps asking for a sign-in after the update until it is switched off: Settings →
    Account → Ask for a sign-in (the page and the app alike).
  - **With it off**, anything on the home network or on your own Tailscale network comes straight in, every browser
    and app still a device of its own (phone zones, the devices list); a browser is let in as it opens a page, the app
    joins without a password. From anywhere else (a port forwarded to the internet) a sign-in is still needed, and with
    no account there is none to give. Switching it on with no account makes the account first; devices already in
    stay in (sign any out from the list).
  - Test builds are numbered from the pull requests since the release only: bringing the release back into `dev`
    counts for nothing, so this is 1.1.8-t1.

## v1.1.7

**The Android app, at home and away, without the waiting.** From an audit of the app and its way to the server (the
owner's log and a performance test with 13,660 albums): the app finds its way to the server (home or away) before it
asks anything, and every screen that couldn't load asks again the moment the server answers; away from home its own
Tailscale comes up by itself, it no longer flips to "away" at home when the server is busy, and it takes a Wi-Fi for
home only when its own server answers there; smoother screens, a smaller optimised app (R8), covers kept on the
phone, less battery off screen; and a server that a scan or a job no longer stalls, with history, Not played and
artist pages answering at once. Opus away from home plays again (item 160). Items 157 to 160; there was no v1.1.6.

- `160-opus-r8-keep` (item 160): away from home, the first track ended the phone's player with "NoSuchMethodError:
  SimpleDecoderOutputBuffer.init" (1.1.7-t3 and -t4). The release build's R8 (item 158) had taken out a method nothing
  in Java calls but libopus calls from native code, to hand back each decoded block of Opus. It is kept now, and a test
  checks every class the app's native code names is kept.

- `p3-minor` (item 159, the audit's P3): the smaller things.
  - **Errors in words:** every screen and Settings page says what went wrong as "Couldn't reach the server" or the
    server's own words, never the connection's message with addresses and ports ("Failed to connect to
    /127.0.0.1:34500").
  - **Lighter Home away:** its Favourites and Listen later rows ask for the first thirty (`?count=` on both lists, new),
    not the whole list.
  - **Long waits let go:** a phone waiting on the server for a change holds no database connection meanwhile, and a phone
    gone (asleep, out of range) ends its wait at once rather than after 25 s (`/api/status` counts the waits).
  - **Covers that aren't there:** a missing cover is remembered for ten minutes (until the library is read again) and
    answered at once, and the phone is told not to ask again for five (it took up to a second, asked again and again).
  - **Away over the Tailscale app:** nothing is sent until its VPN is up (the address is the carriers' own range on
    mobile data too, and the phone's sign-in went with every request).
  - **Album pages:** previous and next keep the 32 lists last used, letting the oldest go one at a time (all were cleared
    at once); a page restored after Android ended the app no longer picks up another list.
  - **The log:** one NAV line a move; slow frames counted only while on screen; the phone player's track length the
    track's own until the player has read it.

- `p2-slow-battery-security` (item 158, the audit's P2): slow, battery, security.
  - **Stutter:** the playing track's disc turns in its own layer (the album page drew the row again every frame);
    Home's random disc asks for no frames while still; Now Playing and the mini player redraw only the seek bar and
    meter as the track plays (everything, twice a second, before); the release build is optimised (R8, the app's own
    code kept as written) and carries its start-up profile; the album page reads whether it's downloaded off the main
    thread.
  - **Covers:** kept on the phone too, by cover and size (every start away from home fetched them all again over
    Tailscale; home or away it's one cover), at most six fetched at once, and a tile scrolled past before its turn
    fetches nothing; the phone's own albums' covers are read at the size shown (a 3000-pixel scan was 36 MB a tile);
    let go when Android asks for memory. The server draws covers as many at a time as it has cores (2 to 4), and after
    each scan draws the tile sizes of albums that haven't them yet, one at a time in the background (about 20–30 KB an
    album; Random and Not played no longer wait on a cover being drawn).
  - **Battery:** Settings pages look again only while the app is on screen (Music Folders every 1.5 s all night); the
    Now Playing notification bows out after 5 minutes of nothing playing (was 20, keeping the app awake), stops away,
    and isn't brought back by Android from the background; offline and off screen, the server is looked for less and
    less often, up to every five minutes.
  - **Away and home:** the server is called unreachable only after three looks and ten seconds (refused at once while
    the app's Tailscale came up, it went offline for nothing); downloads look at home or away before they start.
  - **Security:** "home" is the home address answering as this phone's own server (its id from `/api/ping`, kept once
    it took the phone's sign-in): another network with the same address isn't taken for home and given the sign-in,
    and another Mandarin there can't sign the phone out. The app's Tailscale port, if something else holds it, is an
    error, never another port the app would not be asking.
  - **Faster server answers:** play history, Not played, Most played and the Played filter read a new index (history
    40 ms → under 1, Not played 44 → 3.5 on 40,000 plays); an artist's page waits for MusicBrainz a second at most and
    doesn't ask again for an hour after a failed lookup; Last.fm's similar albums and artists are kept through a restart.
  - **Fixed along the way:** Back with the side menu open closes the menu, not the screen under it; a download gives up
    after a dozen tries (a 416, a sign-out or a changed file used to retry for ever, or join two files); the Library
    wall never shows an album twice (two tiles of one album ended the grid).

- `p1-breaks-the-app` (item 157, from the owner's log after v1.1.4): what stopped the app working at home and away.
  - **Opening the app after Android ended it:** it no longer asks the server the way it had last time (away over
    Tailscale, 127.0.0.1:34500, though it was now home): the first look at home or away is made at once and every
    request waits for it, a few seconds at most. A screen's requests go the way the app is as each is asked.
  - **Screens ask again:** a screen whose load failed asks again at once when the server answers again, else after 2 s,
    doubling to half a minute, while it is up: the Library ("Couldn't load: Failed to connect…" until opened again),
    every album wall, Home's rows, Search, Playlists and a playlist, Dynamic Playlists, Smart Picks, Pitchfork, Artists,
    an artist and an album. Favourites, Listen later, Recently played and Not played are read on every visit, what was
    there shown meanwhile; lists the phone answered while offline aren't kept once the server is back.
  - **Away without the app's own Tailscale started:** the app knows it has joined MusicD's own Tailscale by its own
    note as well as the engine's state, so it starts it away (it went to the Tailscale app's address, with no Tailscale
    app, for twelve minutes); one that needs signing in again is said in the log; with neither, no fifteen-second waits.
  - **False "away" at home:** on the home Wi-Fi, home is left only after three missed looks a second apart, asked of the
    server's new `/api/ping` (answered at once, whatever the server is busy with; `/api/health` on an older server).
  - **Tailscale repairs:** run on their own, so coming home isn't held up by one; a first miss after the phone's sleep
    rebinds without dropping the music playing; the engine is started afresh at most once in three minutes.
  - **The server no longer stalls:** a database write held elsewhere (a scan, a job) held up every request, even ones
    that read nothing, for seconds (`phone/state` took up to 3.4 s away): when a phone was last seen is now kept in
    memory and written aside, the database's connections are kept open and reused, and a scan commits a few hundred
    albums at a time. A job's steps (a scan's progress, release days, the credit finder) have the library read again
    in the background, the requests meanwhile answered from the copy there is; steps told close together make one
    reading (an evening of the owner's had some 175). `/api/health` counts the conversions' cache in the background.
  - **`GET /api/ping`:** answered at once, before anything else, with the server's version and its id (made at its
    first start and kept, through a restore too).
  - Test builds from `dev` are numbered 1.1.7-tN.

## v1.1.5

**Mandarin on a Mac again.** Mandarin installs on a Mac with one line in Terminal (README, Install on a Mac), Apple
silicon or Intel, and does there what it does on Linux: Sonos rooms, renderers, the Android app, a USB DAC plugged
into the Mac (played through Core Audio at each track's own rate, held for Mandarin while it plays), and away from
home with the built-in Tailscale. It starts at login, a Mandarin icon on the desktop starts it again after a Shut
down, and updates come from Settings as on Linux. Nothing changes for an install in Docker.

- `154-mac-install`: Mandarin installs on a Mac with one line again (README, Install on a Mac). It installs Homebrew's
  ffmpeg and poppler, downloads the latest release (its page and the server built for the Mac, checked against the
  release's sums; no git, so no Xcode tools first), asks for the music folder in a Finder window, starts Mandarin now
  and at every login, and puts a Mandarin icon on the desktop that starts it again after a Shut down. Run again, it
  keeps the library, the account and the settings.
- `156-mac-away`: away from home with a Mac, as with Linux. The server's built-in Tailscale (Settings → Away from
  home) runs on a Mac too: the engine for Apple silicon and Intel Macs is built and published with Linux's (the
  `engine` pre-release) and fetched by the server, checked against its sums, the first time it is turned on.
- `155-mac-dac`: a Mac plays its own sound devices, a USB DAC among them, as Linux does: Mandarin's audio engine
  plays through Core Audio.
  - **Bit-perfect:** the device is set to each track's own rate (never resampled; a rate it can't take is said, as on
    Linux), held for Mandarin alone while it plays so nothing else is mixed in, and handed Mandarin's samples as they
    are (Core Audio carries up to 24 bits exactly).
  - **Settings → Audio Devices:** each of the Mac's outputs is offered, with every rate it takes as Core Audio lists
    them (`mandarin-audio --devices`), off until you turn it on, as on Linux. Its page says how a Mac plays it.
  - **The engine on a Mac:** fetched by the server from the `audio-engine` pre-release (Apple silicon and Intel
    builds, published with Linux's), checked against its sums. CI's Mac builds it and checks it runs there.
  - **Not yet tried on a real DAC:** GitHub's Macs have none. Tell me how it plays.
- `153-mac-server`: Mandarin's server runs on a Mac again, its first step back (v1.0.3 dropped it).
  - **The server for a Mac:** built for Apple silicon and Intel Macs (`osx-arm64`, `osx-x64`), signed to run there.
    Its folders are read with macOS's own calls, its music folders watched with FSEvents, and Settings → Check for
    updates fetches the Mac's build, signed again on the Mac if its signature didn't come through.
  - **Shut down on a Mac:** the login item is unloaded, and the page says to double-click Mandarin on the desktop to
    start it again (it also starts at the next login).
  - **Settings → Audio Devices on a Mac:** the Mac's own sound outputs are counted, and the page says they can't be
    played from Mandarin yet. Playing them through Core Audio is item 155.
  - **Checked on a Mac, briefly:** a workflow of its own (`mac.yml`, a few minutes) starts the Mac's build on a
    library of one album and checks it comes up, scans it and is healthy. The whole suite stays on Linux, where it
    runs on every push: running it on GitHub's few, slow Macs is what held builds up before v1.0.3, and lost its
    logs when one hung. Nothing else waits for the Mac's check: the image, the Android app and Linux's release
    don't. A release's Mac builds wait for it, and are added to the release once it passes.
  - Still to come before a Mac can have it: the install line (item 154), a Mac's USB DAC (155), and away from home
    (156).

## v1.1.4

**Artist pages and the Shelf.** An artist's page is in a new order: who they are, their members folded under a
heading until tapped, then their discography, the albums they appear on, similar artists and similar albums (Last.fm's
with a key, else from Deezer), and it opens at once when visited again. An artist credited under another name on a
sleeve (Mariana Semkina for Marjana Semkina) is one artist, with that album in their discography. The Shelf has no
album details under it, so its cases are bigger; no spines show through a case as it turns; and tracks chosen on the
back of a case play from the bar. A renderer's late answer no longer takes the room back a track.

- `152-remove-spotify`: Spotify taken out of the dev builds. What it left behind goes as each next starts: on the
  server, its albums, playlists, settings and its folder in the data folder; on the phone, the Soloist test's files.
- `151-artist-same-mbid`: an artist is one artist however an album credits them.
  - **The problem:** MusicBrainz credits *Disillusioned* to "Mariana Semkina", the name on its sleeve, while the
    artist is Marjana Semkina, one entry with one id. Mandarin knew artists only by name, so the credit became a second
    artist on the Artists wall, and the album sat under "Appears on" on Marjana Semkina's page.
  - **The fix:** names that Mandarin's own artist lookups find share a MusicBrainz id are now one artist, everywhere:
    the Artists wall, the artist page (the album in the discography), the album's own artist line, and Library's sort
    and search.
  - **The name it's written as:** MusicBrainz's own name for the artist, or the spelling most of the library uses.
  - **Left alone:** a name that belongs to two artists (two ids), as it says nothing about which.
  - **Lookups:** an artist looked up by name is also found under a MusicBrainz alias ("Mariana Semkina" finds Marjana
    Semkina). When a lookup turns up a second name for an artist, the library is read again at once.
- `150-renderer-stale-answer`: a renderer (UPnP) whose answer from before a skip or a jump came in after it no longer
  puts the room back on the track before. Previous went from that stale track (Long 3 to Long 2 in the tests, which
  failed now and then on a busy machine).
- `149-shelf-spines-bar`: three Shelf changes, as Rouen's v1.9.66:
  - **Spines:** no spines show through a case as it turns during a swipe. The cases are now drawn one over another,
    nearest the front on top. Before, they were left to one shared 3D depth, where a half-turned cover swung back
    behind the spines beside it.
  - **No album details under the shelf:** the shelf takes their room. In Spines the cases are bigger: half the width,
    0.6 on a phone held upright, up to 680px. In Covers they grow where height held them back.
  - **Chosen tracks play from the bar:** Play now, Play next and Queue for tracks chosen on the back of a case are in
    the bar, where the album's own Play now and Queue are; those step aside while tracks are chosen.
  - **The bar keeps its height and fits:** it is the same height whether tracks are chosen or not. Where the shelf's
    column is too narrow for one row (it's measured, not the screen, since the panes beside it take room), the buttons
    go on a row of their own above the rest.
- `141-test-versions`: test builds say which they are. The server image and the Android app built from `dev` call
  themselves the next release with `-tN`, N the changes merged into `dev` since the last release (`1.1.4-t3`, then
  `1.1.4-t4`…), worked out as they are built (`tools/test-version.js`; nothing is committed, the version in the files
  stays the release's). Settings and the app show it, and the updaters order it as they order `-RC`: a test build is
  newer than the last release, so that isn't offered, and the release after it is newer than every test build, so
  `v1.1.4` is offered over `1.1.4-t7` as any update is. The server now knows itself by its whole version (it read only
  its first three numbers, which would have made `1.1.4-t7` look like `1.1.4` and the release not offered).
- `140-artist-page-order`: an artist's page in the owner's order, in the app and on the page. Under who they are
  (picture, facts, genres, links, Play and Shuffle, biography): their members (or a person's bands) folded under the
  heading, which says how many, until it is tapped; then their **Discography**, the albums they **Appear on**, their
  bands' albums and those they are credited on; then **Similar artists** and **Similar albums**, last of all, where
  similar artists were over the albums. Similar albums are Last.fm's with a key (each similar act's best-known
  album, the library's own where it has it, else its Last.fm page), else the library's albums by the acts Deezer
  relates. An artist's page opened again within a quarter of an hour is drawn at once as it was, its picture with it,
  rather than asked for again. New: `GET /api/artist/similar-albums?name=`.

## v1.1.3

**Artists.** Every act in your library gets a wall and a page of its own, in the Android app and in the browser. On a
phone or tablet the row at the foot of the screen has an Artists button (its five buttons now evenly spaced; offline
is said by a pill at the top of the screen instead). An artist's page shows their picture, where from and when, their
links and biography, their genres, a band's current members or a person's bands with that band's albums from their
years in it, similar artists, and Play and Shuffle for all their albums. An album's page lists its credits under the
tracks (who played, sang, wrote and made it, from its tags and MusicBrainz) and its genres as chips; a tap on a name
or a genre opens its page. "10,000 Maniacs" and the like stay one artist.

- `139-genres-tags`: an album's page and an artist's page show their genres, in the app and on the page: a row of small chips
  under an album's sleeve (its own tags), and on an artist's head the genres their albums are tagged with, the most
  used first, five at most. A tap opens that genre's wall. New in `GET /api/artist`: `genres`.
- `138-artist-play`: Play and Shuffle on an artist's page, in the app and on the page, under the links: Play plays
  their albums (their own and their bands', else those they appear on) in order in the room chosen; Shuffle plays
  every track of them in a random order. `POST /api/play-multi` takes `kind: "shuffle"`.
- `136-thousands-comma`: "10,000 Maniacs" is one band again. A comma inside a number (a digit before it, three
  after) no longer splits an album's artist into acts, which made "10" (with another act's picture and facts) and
  "000 Maniacs". Commas between names still split.
- `137-similar-artists`: an artist's page shows similar artists, in the app and on the page: a row of round
  pictures under the members, each opening that artist's page here, in the library or not. From Last.fm when a key is
  set (Settings → Setup → API Keys), else Deezer's related artists, which need no key (kept a week). New:
  `GET /api/artist/similar?name=`.
- `133-artist-enrichment`: an artist's page as the owner asked after trying it. A band's members are those in it now,
  as Wikipedia lists them (a band that has ended: its last line-up), not everyone who ever played in it. A member's
  own page shows their bands' albums from their years in them ("With Iron Maiden": Janick Gers from 1990), counted
  in the heading, where it said "0 albums". The official site is Wikidata's where it has one, and a link MusicBrainz
  marks ended (an old site) is left out; acts looked up before are looked up again when their page opens. No
  MusicBrainz pill among the links. In the app, an artist's page that loses the server for a moment asks again
  rather than showing "unexpected end of stream". New in `GET /api/artist`: `band_albums`.
- `135-artist-head-overlap`: in the app, an artist's picture no longer sits over the heading ("6 albums · A.A.
  Williams"): the head of an album grid (the heading, the picture, links, biography, members) stands one part under
  another, on every screen that has one.
- `132-album-credits`: an album's page shows its credits, in the app and on the page. Under the tracks, over "About
  this album": who played, sang, wrote and made it, players first, then the writers, those who made the record and
  its art; each a row with their picture (or first letter), their name, and their parts, with the tracks they are on
  when not all ("Organ · track 1", "Lead vocals · tracks 1–3, 5"). Eight at first, More for the rest; a tap opens
  their artist page, and Back returns to the album. From the album's own tags and its MusicBrainz release (item 129).
- `134-offline-toast`: the row along the foot has its five buttons evenly across again, and offline is said at the
  top of the screen instead: a small pill in the middle, "Offline — tap for more", over every screen for as long as the
  app (or the page on a phone) is offline; a tap says why, as the sign in the row did. On a desktop the sign stays in
  the top bar.
- `131-artist-page`: an artist's page shows who they are, in the app and on the page. Over their albums: their
  picture (their own once the server has found one, else the biography's portrait), what they are, where from and
  when ("Band · Manchester · 1982–1987"), their links as pills (MusicBrainz, official site, Wikipedia, Wikidata,
  Discogs, AllMusic, Bandcamp, Last.fm, SoundCloud, YouTube; each opens in the browser), and the biography as before.
  A band's members, or a person's bands, follow in a row of round pictures with what each played and when; a tap
  opens their own page, even when the library has nothing of theirs. Under the albums and those they appear on, a
  new "Credited on" section lists the library's albums they played on, wrote or produced, saying as what.
- `130-artists-tab`: an Artists wall, in the app and on the page. The row along the foot has an Artists button
  (Menu, Home, Library, Artists, Search, five equal buttons; the Offline sign keeps a seat of its own between Home and
  Library, so the row doesn't shift when it comes). The wall shows every act in the library as a round picture (their
  own once the server has found one, else their first album's cover) with their name and how many albums, in the
  album wall's own columns, sizes and grid or list view (Settings → UI Settings), read a page at a time as you
  scroll. Sort at the top right goes round A to Z, most albums and random, and is kept; Search in the row finds an
  artist by part of the name across the whole library. A tap opens the artist's page, and Back from there comes back
  to the wall where you left it. New: `GET /api/artists?q=` finds by part of the name (accents and case aside).
- `129-artist-credits`: the server finds who played, sang, wrote and made each album, and who each act is, for the
  artists' pages and the album credits to come (items 130–132). An album's credits come from its files' own tags
  (PERFORMER "Name (drums)", PRODUCER, ENGINEER, ID3's credit lists) and, where the album has a MusicBrainz release
  (its tags' album id, or the identification scan's applied match), from that release: who played and sang on each
  recording, who wrote each work, who made the record. An act's members or bands, years, place and links (Wikidata,
  Wikipedia, Discogs, AllMusic, its own site) come from MusicBrainz, and its picture from FanArt.tv (with a key),
  Wikidata (Wikimedia Commons) or Deezer. It works in the background, one album and one act at a time at
  MusicBrainz's pace of one request a second, the library's album artists first; a page that asks before it has got
  there has its answer found there and then. New: `GET /api/album/credits`, `GET /api/artist`,
  `GET /api/credits/status`; `GET /api/artists` gives each act's own picture (`photo_key`) once found. Kept in tables
  of its own (`album_credits`, `album_credit_state`, `artist_info`), made the first time something is found.

## v1.1.2

**Reliability updates.** No new features: the Android app is steadier in everyday use. At home it talks to the
server over the Wi-Fi even when Android prefers mobile data, so a weak Wi-Fi no longer makes screens fail or flips
the app away and back; an album that can't be read says so plainly and tries again by itself. Left paused in the
background, "This phone" stops itself after five minutes rather than being ended by Android, and Android tidying
away an idle app no longer brings up "Mandarin stopped in the background" (it is still in the log when logging is
on). The test build of the app keeps one file rather than a copy of every version.

- `128-test-android-one-apk`: the `test-android` pre-release keeps one APK, `mandarin-android-test.apk`. Each build
  of `dev` also uploaded a copy under its version's name, and 46 of them (13 to 20 MB each, from 0.8.0 on) had built
  up. The version built is still said in the pre-release's notes.
- `127-home-over-wifi`: in the Android app, at home the app's connections go over the Wi-Fi. At 06:48 on 22 October
  the Wi-Fi was still up (what was already open on it went on answering), but Android judged it poor and sent new
  connections over mobile data, which can't reach the server's home address: for half a minute every new request
  failed, and an album's page showed "failed to connect to /192.168.0.57 (port 3500) from /192.0.0.4 …" with no way
  to ask again. Now, home on the Wi-Fi, the screens, the player's streams and downloads are tied to it, and the
  check of the home address asks over it too (so a poor Wi-Fi no longer flips the app away and back); away, or the
  Wi-Fi gone, they are let go at once. An album that can't be read says "Couldn't reach the server. Trying
  again…" and asks again by itself, less and less often, while its page is up (core `Route.overWifi`, `Failure`).
- `126-backup-ending-no-note`: in the Android app, Android ending the app after waking it for a task of its own no
  longer brings up "Mandarin stopped in the background". At 04:05 on 22 October it ended the app with a signal, at
  230 (perceptible: neither on screen, in view nor playing) and with no words of its own, after waking it overnight:
  the nightly backup, which ends the app it backed up. A note now needs the app to have been on screen, in view or
  playing; the note calls 230 "woken by Android" rather than "in view", and with logging on the ending is still in
  the log ("no note: …").
- `125-frozen-idle-no-note`: in the Android app, Android ending the app while it is idle in the background and frozen
  no longer brings up "Mandarin stopped in the background" at the next start. It happened again at 18:49 on 21
  October, six minutes after the phone's player had stopped itself (item 124), with no player and no media session
  left: another app called on the frozen app and had to wait for it ("Sync transaction while frozen"), and Android
  ends a frozen app for that, whoever the caller. The app loses nothing it doesn't bring back (the screen it was on,
  the phone's queue, paused), so this is Android's clean-up, like being short of memory, which never had a note. With
  logging on, such endings are still written in the log ("no note: …").
- `124-frozen-in-background`: in the Android app, "This phone" stops itself when it has not played for five minutes
  and the app is off screen, so Android no longer ends the app in the background. Paused, Media3 keeps the player's
  service in the foreground for ten minutes and then lets it go; Android then froze the app with the player's media
  session still open, and ended it when another app asked that session something ("Sync transaction while frozen",
  21 October 17:16), or, on 1.1.0, for the player's long poll running on ("too much CPU"). Opened again, the app
  starts the player, and the server puts its queue back, paused (core `PlayerIdle`).

## v1.1.1

**Logging has been added to the server and the Android app, and is off by default.** When something isn't right,
switch it on in the app (Settings → Setup → Logging), use the app as you normally would for 24 hours, then tap Save
log: the app's log and the server's are saved together to Downloads/Mandarin on the phone, for you to send to the
developer. While logging is off, nothing is collected. The log is made without personal data: no IP addresses
(home, Tailscale or internet), no names of people, rooms or devices, nothing you play or search for, no files or
folders and no account details. Please look through it before you send it. Clear log empties it, and switching
logging off deletes it, the server's part too. What it captures and what it leaves out:
[Logs](https://meltface-80.github.io/Mandarin/#logs).

Also in the Android app: the screen you are on stays put when the server goes or comes back; away from home the
screens play on this phone; leaving the Wi-Fi switches to the way away at once; the app asks the server for less
while it's off screen; the side menu opens as it was last seen; a cover changed in the album editor shows on the
Library at once.

The details, item by item:
- `123-library-new-cover`: in the Android app, a cover found or changed in the album editor shows on the Library wall,
  the other walls and the search at once. They are kept as loaded while the app runs (and a playing phone keeps it
  running, the screen made again or not), and nothing told them the album's cover had a new key: two albums given
  their covers still showed the drawn placeholders. Now the album's page, each time it reads the album, puts its cover
  right wherever a kept list shows an older one (core `AlbumCovers`, `LibraryWall.coverIs`).
- `122-glitch`: in the Android app, the side menu opens as it was last seen. It opened as the page's markup has it,
  Labels and Shelf drawn, then took them away when the server answered they were switched off, and the rescan line
  ("13,549 albums · checked 2 hours ago") came in under them and moved Settings down: at every opening, a moment after
  it slid in. Now the rows and the server's status are kept on the phone (core `Menu.keep`), the menu opens with them,
  and only a change at the server changes it (the log says so, marked). Settings' foot likewise opens with the version
  last read rather than "Mandarin" and then the version.
- `121-logging-switch`: logging in the Android app, for sending to the developer when something is wrong: Settings →
  Setup → Logging, under API Keys. Off unless switched on, and off nothing is collected. On, the screen says to use
  the app as usual for 24 hours and then tap Save log (to Downloads/Mandarin), that the log is made without personal
  data, and that it is the user's to look through before sending it; Clear log empties it, and switching off deletes
  it. The log holds the app's lines (the log build's, item 116: the screens' moves and what didn't flow, each request
  and how long it took, the way to the server, the phone's player, the app's own lines of Android's log, crashes and
  freezes) and the server's. No personal data goes in: each app line goes through core `LogRedact` (addresses of
  every kind, room and device ids, what is played or searched for, anything quoted, files and folders, keys), and the
  server keeps, while on, only its code's own words and, of the values put into them, numbers, errors' names and its
  own addresses (`LogLine.cs`, `Diagnostics.cs`, `/api/diagnostics`): no name, title, address or message.
- `120-background-polling-trimmed`: the Android app asks the server for less while nobody is looking. With the app off
  screen and nothing playing it asked 11 to 14 times a minute until Android froze it: the room followed by the
  screen's mini player as well as by the notification, the rooms before every wait on the room, the server's status
  and today's album every minute. Now the screens' repeated asks (the room followed, today's album, the notices,
  Settings → Away from home's Tailscale status) run only while the app is on screen (`NativeShell.onScreen`, between
  MainActivity's onResume and onPause), and are asked at once when it comes back; the notification looks at the rooms
  every five minutes, woken at once by a room chosen in the app. Offline, the phone's answer about its room is held as
  long as asked (20 s, as the server's), not 1.5 s, which had a screen asking 40 times a minute.
- `119-away-phone-room`: in the Android app, away from home the screens play in this phone's room, the only one the
  server offers there (core `Route.room`, `Store.playRoom`), and in the room kept again at home. They stayed in the
  Sonos room kept from home: the mini player asked for it every 2 s and the server refused each time ("Away from home,
  only this phone plays"), 46 times in two minutes one morning. And a room that isn't answered is asked for less and
  less often, 2 s up to half a minute (core `Retry`), not every 2 s for as long as the screen is up.
- `118-away-way-at-once`: in the Android app, the way to the server (home or away) is taken as soon as it is decided,
  before it is connected (`Away.check`). Off the Wi-Fi the app used to go on asking the home address while it waited
  for the way away to come up: 22 s for the Tailscale app at 07:53 one morning, every request waiting out its 5 s.
  And a phone signed in to MusicD's own Tailscale stays on it (127.0.0.1:34500) while its engine comes up or starts
  afresh after a stall (core `Route.way`); before, it was moved to the Tailscale app's address, which nothing answered
  on that phone, and went offline until the engine was back. The Tailscale app is asked only on a phone not signed in
  to MusicD's own.
- `117-stay-on-screen-offline`: in the Android app, the server going or coming back no longer takes you to Home. Both
  closed every screen over Home (`OfflineNow.goOffline` and `goOnline`), so Wi-Fi coming back while Settings → Away from
  home was open left you on Home with the way back in to tap again; going offline did the same from an album's page or
  Now playing. Now the screen on show stays and the side menu stays open; Home's rows are read afresh for when it is
  next shown, in the room that plays now.

## v1.1.0
- `115-menu-settings-close` (folded into v1.1.0): in the Android app, Settings, Playlists and the side menu's other
  pages couldn't be closed when opened from Home (their ✕ and ‹ did nothing). The menu's "every screen over Home
  closed" found none to close on Home and then closed Home itself, so the page opened had nothing under it. Every way
  back to Home now goes through one step (`toHome`) that keeps Home, and puts it back if it is ever missing. The app is
  built again as 1.1.0 with versionCode 327; `.github/publish-apk.sh` publishes the same version over itself when its
  versionCode rises, and `dist/latest.json` says the code it carries.
- `111-webview-gone`: the Android app has no web view (O2 in old/plan-android-native.md): it opens on its own
  Home (`ShellRoute.HOME` the first route), and `MainActivity` holds the shell, the pickers and the volume keys, the
  server's reachability moving to `ServerReach.kt` (the same looks and timings; the copy of the server's last answers
  refreshed while it answers). What the screens handed to the page is the app's own (`ShellHand.kt`): the row's
  buttons; the screen settings the page kept (core `ScreenPrefs`: the UI Settings, the Library's view, the share card's
  service) and the room (`Store.zone`, written as it is chosen or grouped), with a backup's "page" part made from them
  under the page's own `rra-*` names and restored to them; Now playing's album (core `NowAlbum`, the page's matcher:
  the playing track's own album, else a search matched by credited name); the update offer (core `UpdateBanner`,
  updater.js's words and steps; `UpdateNow.kt` looks for it while Home is up and installs the server's update, then
  the app's; Settings → Updates hands its find to it; `AppUpdate`'s own dialog is gone); the server's gate shutting on
  the phone (core `GateWatch`: a 401 saying "Sign in to Mandarin", not a wrong password) opens the sign-in screen; the
  side menu's Shelf opens `/shelf` in the phone's browser; Android's stretch past a list's ends is off for every screen
  (`MandarinTheme`), as it was for the WebView (v1.0.7). Deleted: `PageFrame`, `PageGuard`, `PageCurtain`,
  `PageRelay`, core `PageWatch`, `AppBridge`, `BackupBridge`, `OfflineSite`'s page copy and the APK's `bundleSite`
  step, the `androidx.webkit` library, `test/offline-bundle.test.js` and its C# twin. The page's Android glue stays on
  the server until the next release, for older apps.
- `112-server-notices-native`: the server's notice at the head of the app's Home is worked out by the app (O2-5 in
  old/plan-android-native.md): core `ServerNotices` reads /api/status as the page's server-notice.js does (the
  data not kept, no music folder, a first scan, no audio found, starting up, a music folder gone with Forget or Remove
  the missing ones and its question, no Sonos rooms; none offline, nor a folder or the rooms away), asked again as the
  page asks; `Notices.watch` keeps it while Home is up, and Forget asks its question and forgets the folder itself
  (`/api/library/forget-folder`). `test/server-notices-words.test.js` holds every phrase to the page's. The page now tells
  the app the update offer alone.
- `113-mini-player-steady`: the docked mini player no longer dips when moving between screens. Each native screen
  draws its own mini player, and one just opened followed its room from nothing (no track known, no cover fetched), so
  the bar was first drawn without its cover and room line, shorter, then grew back. `followRoom` now keeps each room's
  state while the app runs and a screen starts from it, and `rememberImage` keeps what it fetched (as the tiles' covers
  are kept), so the bar's first frame on a new screen is the last screen's.
- `110-downloads-retry-native`: the app's old Downloads screen (`DownloadsActivity`, a View screen) is deleted, with the
  error panel's On this phone that opened it and the page-load error's automatic open of it (both dead since the page's
  copy took over offline). Its two buttons move, as the owner asked: Try again on a download that failed, in Settings →
  Downloads' albums (`settings-downloads-albums.retry`, the page's and the app's; `MusicdDownloads.retry`), and Try the
  server again in the Offline dialog when the server can't be reached (`offline.retry`; `MusicdApp.lookForServer`, the
  server looked for now rather than at its next look). An album's ⋯ → Downloading… (`MusicdDownloads.open`) opens
  Settings → Downloads' albums (`ShellRoute.settings("downloads-albums")`).
- `109-offline-native`: offline, the Android app stays native (O1's switch-over, old/plan-android-native.md).
  With Offline mode on or the server out of reach, MainActivity no longer loads the page's copy kept in the APK: it
  parks the page (stopped, blank) and the native screens stay in front (`OfflineNow`), asking the phone the same
  questions they ask the server (`Store.screenClient`: core `PhoneAnswers` through a `LocalTransport`; the services keep
  the server's client). The row along the foot is the app's own offline too (Home, the Library wall, the side menu, the
  search, the Offline sign's dialog saying why); the page's sheets, which need the server, aren't offered. The menu's
  Offline Mode switch no longer reloads the page under a picture of the screen. Home's rows are read afresh on each
  switch (`HomeKept.reset`).
- `108-phone-album-native`: one of the phone's own albums (Home's Music on device, its wall) opens the app's own album
  page (`ShellRoute.PHONE_ALBUM`), read from the phone (core `PhoneShelf.phoneView`) and played on it as the page's
  `invokePhone` plays one, with its toasts (picked tracks too, as the page's playTracks); About this album comes from
  the server when it answers. Its other buttons are the page's for now; Download isn't offered, as on the page. `AlbumScreen.kt`
  gives its head's lines and ⋯ menu to `AlbumHeadParts.kt`, and `NativeShell.kt` its hand-off helpers to `ShellRoutes.kt`.
- `107-offline-phone-room`: step 3 of O1 (offline natively). The rest of the app's offline answers move into core:
  `PhoneRoom` (this phone as the one room: its zone and output, what it plays, its queue, the plays and transport sent to
  its player through a `Deck`), `PhoneFormat` (the format badge) and `PhoneAnswers` (the router: the server's own status,
  the library, the room, a setting as the server last gave it, and "Not available offline" for anything else). The app's
  `OfflineApi` becomes an adapter giving them the phone (its player as a `PhoneDeck`, its audio device in
  `PhoneDevices.kt`, its covers). A selection of albums played offline was queued twice (the app sends a selection's
  albums both as items and as offsets, and both were read); now once.
- `106-offline-phone-shelf`: step 2 of O1 (offline natively). `ServerClient` asks through a `Transport`: over HTTP
  (`HttpTransport`, the code it had) or answered in the app (`LocalTransport`), so the native screens can be answered
  offline without a change of their own. The library on the phone moves into core as `PhoneShelf` (from the app's
  `OfflineApi` and `LocalMusic`): the wall sorted and paged, random albums, search, an artist's albums, an album's page
  (the one saved, or made for an old download), the phone's own music with its badge, downloads as the library has
  them, and the rows the phone keeps nothing for, empty. Today's offline mode answers from it already. Random Album
  offline now plays one of the phone's albums; it asked for `/api/pick-unheard`, which offline answered with nothing.
- `105-offline-dialog-native`: the first step of O1 (offline natively, old/plan-android-native.md). The Offline
  sign in the app's row along the foot opens the app's own Offline dialog, the page's (server-notice.js openOffline)
  drawn natively: the heading, why only the music on this phone shows, and Switch offline mode off beside Close when
  Offline mode is on. Its words live in core (`Offline.kt`), held to the page's by `test/offline-words.test.js`; the
  dialog is a contract screen (`offline`) with the page's keys on `#offline-overlay`.
- `104-one-prompt-one-share-sheet`: the Android app had grown three name boxes (`NamePrompt.kt`, one inside
  `SmartSheets.kt`, `PromptDialog.kt`) and two playlist share sheets (`PlaylistShareSheet.kt`, `ShareTracksSheet.kt`),
  each a copy of the page's one drawn a little differently. Now one of each: every name is asked in `NamePrompt.kt`, and
  a Dynamic Playlist's Share opens the playlists' sheet, its file read into the same `ShareFile` with what reading found
  as its `ShareCaveats`. The duplicate `share-tracks` screen leaves the screens contract (the page's sheet is keyed
  `playlist-share` alone); `TrackShare` keeps only the reading of a Dynamic Playlist's tracks.
- `103-scanner-pack-null`: Settings → Library Scanner's MusicBrainz pack read "null" after the folder's free space in
  the Android app. Android's JSON reader gives the word "null" for a field the server sends empty (the JVM's gives
  nothing, so the core tests never saw it); the pack's folder problem, the check's error and the job's error showed it
  whenever there was none. The scanner's every text read from the server now takes an empty field as nothing, held by
  tests that read the JSON as Android does. Choosing the pack's folder no longer shows the toast "The pack’s folder is
  set", in the app or on the page.
- `102-mini-player-docked`: the Android app's mini player docked, as the owner chose it from renders: the full width of
  the screen, straight on top of the row along the foot, solid in that row's own colour with a hairline above it, not
  rounded and no shadow; the track's progress along its top, the full width, above the cover and the words. It does
  what it did and shows where it showed; the app's own bar and the page's in the app (android.css) alike. A browser
  keeps the floating bar.
- `101-settings-no-subtitles`: every Settings page with nothing under its heading, as the owner asked: the line saying
  what the page holds ("Qobuz and Tidal", "Where your library is read from", Setup's list of its pages), Account's
  "Signed in as …", Downloads' counts and a device's model are gone, on the page and in the Android app alike; the
  heading keeps the room the line used to end with (18). The page's Change password keeps the name signed in itself
  rather than reading it back from the line.
- `100-audio-devices-crash`: the Android app crashed opening Settings → Audio Devices. A list's words (the choice made,
  else the list's first) were read from the zones' list before the zones had come, and the first of none threw. A list
  with nothing in it yet now shows nothing; every list in Settings reads its words the same way.
- `99-library-wall-away`: away from home (mobile data, a VPN) the Android app's Library stayed on its grey skeletons for
  good. The Library's wall, kept while the app runs, set its "a page is on its way" when it asked for its first page and
  cleared it only once the page came: the Library left or drawn again before then, the request was called off and the
  flag stayed up, so every visit after asked for nothing. Seldom at home, where the first page comes at once. The flag
  is now let go however the request ends; and a first page that failed ("Couldn't load") is asked for again when the
  Library is opened again.
- `98-offline-mode-one-line`: the side menu's Offline mode row on one line, as the owner asked: "Offline Mode - On" or
  "Offline Mode - Off", where it read "Offline mode" with "On · only the music on this phone" or "Off" under it; in
  the app's own menu and the page's alike.
- `96-native-phone-album-and-menu`: the last of the page's screens the Android app's own screens still handed over to
  outside Settings and the playlist sheets. A server notice's Forget (a music folder gone) did nothing in the app: its
  question was asked by the page hidden behind the native Home, so the folder was never forgotten. The page now hands
  each button's question to the app with the notice, the app asks it as the page's yes-or-no sheet, and the page does
  its work once told it was answered Yes. The side menu's Restart and Shut down are now the app's own too: the
  question (Shut down saying how the server is started again), then the screen over everything while the server is
  away, as the page's (`power-cover` in the screens contract), until it answers again, the page under the app read
  afresh with it. Shelf stays the page's, a page of its own; the Offline dialog and the signed-out state go with the
  offline work (O1); a Music on device album's page is still the page's.
- `94-native-playlist-import-share`: a playlist's Import and Share sheets natively in the Android app, as the page's.
  Import (Playlists → Import): what to paste and why, the box to paste a shared playlist into, Choose a file… (the
  phone's own file picker, for a `.musicd` file), then Import: how many of its tracks the library has, those it couldn't
  match and those found on another album, each listed, and Save as a playlist, which asks its name in the app's own name
  box (the page's, natively) and makes it, the Playlists screen and Home's row taking it at once. Share (a playlist's ⋯ →
  Share): how many tracks and what was left out, what sharing means, the playlist as text; Copy, Download (the `.musicd`
  file to the phone's Download/Mandarin folder, where Import's Choose a file… finds it) and Done. The page's sheets and
  name box are keyed for the screens contract (`playlist-import`, `playlist-share`, `prompt`). On the page, Choose a
  file…'s words sit in the middle of the button (they sat at its top), and the name box's field is in the page's face, not
  the browser's.
- `95-native-smart-playlist-sheets`: a Dynamic Playlist's sheets natively in the Android app, as the page's, over the
  screen that asked: New (Albums or Tracks, each with what it means), then the Focus sheet led by the playlist's own
  Order and Playlist size, open from the start; Edit (that sheet over the playlist's own view, its size and order kept);
  the name box (Save as… from the Library too), the save made on the app's lane of changes to what Home shows, what it
  plays of the albums that match said, the playlist or the list read again; Share (its tracks read album by album, the
  server's file shown with how many tracks went in and every reason it holds less, Copy to the clipboard, Download to
  Downloads/Mandarin). Show albums or Clear all from a playlist's Focus open the Library in that view, as the page's
  do. The page's sheets are keyed for the screens contract (`smart-new`, `prompt`, `share-tracks`); its hand-offs stay
  for an app not yet updated.
- `89-native-settings-audio`: Settings → Audio Devices natively in the Android app (plan T6), as the page's: the zone the
  controls play to; every player the server sees, a row each (its icon, name, what it is and whether it plays) with its
  switch where it can be switched off; Hide / unhide (the rows ticked, OK, and what came of it said) and Look again;
  Waveform. A row opens the device's own page: on or off, Random album radio, a phone's Other devices can play here, its
  name (and Use the network name), About, its capabilities as chips (tapped on or off where they can be set), Output
  (the mode, the depth, Fixed volume), Volume levelling with its level, the DSP (a headphone profile found on AutoEq by its
  name or pasted, the bands' curve drawn from the same maths the server runs, each band's type, Hz, dB and Q, Add band,
  the headroom Auto or set, Save), this phone's USB DAC (Allow, what it takes, USB direct, fixed volume, the limit, how
  DSD goes, what it is being fed, Copy), and Forget this device. The page's are keyed for the screens contract
  (`settings-audio`, `settings-device`).
- `92-native-settings-backup-updates`: Settings → Backup & restore and Settings → Updates natively in the Android app
  (plan T9), as the page's. Backup & restore: the parts to put in, each ticked or not with what it holds (the whole
  database with its size), a passphrase, Back up to a file on this phone (Android's own "save as") or to the server, and
  what came of it; Restore from a file on this phone (Android's own "open"), and every backup, the server's and this
  phone's, newest first, each with where, when, what version, how big and what it holds, Restore… (its parts, a sealed
  one's passphrase, Restore now, asked first), Download (one of the server's, saved to this phone and listed with its
  files) and Delete (asked first). A restore is made on the app's lane of changes; this screen's own settings travel
  with a backup and come back with a restore (handed to and from the page, where they live); once the server is back
  from its restart the app starts again on what was restored. Updates: Check for updates looks for the server's update
  and the app's at once, then offers to install what it found, in brass, with the server's release notes, or says how
  things stand; installing is handed to the page's update banner on Home, where its progress shows. The pages are keyed
  for the screens contract (`settings-backup`, `settings-system`).
- `90-native-settings-scanner`: Settings → Library Scanner natively in the Android app (plan T7), as the page's: the
  schedule (on or off, its start and end chosen on the phone's own clock, what runs now); Identify albums and Ask
  iTunes too; the MusicBrainz pack (what is downloaded and from when, Download, Update or Remove, the download's progress
  every second, its folder, and Change… among the server's drives and folders); identification's progress and Check the
  proposed and unidentified again; Measure ReplayGain and how far it has got; Clean up, each kind with its Remove,
  asked first; the processor; and the proposed, unidentified, applied and declined albums, each opened by its name, with
  Accept and Reject, Undo or Check again, and Barcode… to match it by a barcode or a MusicBrainz link, the first 60 of
  each until Show all. Each block is drawn from its own answer as it comes and asked for again every five seconds. The
  page's is keyed for the screens contract (`settings-scanner`).
- `97-label-logos-status-gap`: the server's label scan said, for a moment, that nothing was running between two passes:
  between a logo pass and the one asked for while it ran (a second API key saved during the first pass), and between
  the label lookups and the logo pass that follows them. Whoever waited for the scan to end (the page's and the app's
  Record labels, and the label-logos test, which failed on dev for it) could read the logos before the next pass had
  looked. The running pass now hands over to the next without letting go.
- `93-native-add-to-playlist`: Add to playlist natively in the Android app, as the page's sheet, from an album's ⋯, from
  tracks picked on an album's page, and from albums picked on a wall or an artist's page: how many are being added and
  ✕, then ＋ New playlist… (named in the app's own name prompt, My playlist suggested) and each of your playlists with
  how many tracks it holds. What came of it is said as the page says it (how many tracks, from how many albums, a
  playlist now full, an album that couldn't be read, named). Made on the app's lane of changes to what Home shows, so
  Home's Playlists row has it when Home is back. The page's sheet and name prompt are keyed for the screens contract
  (`add-to-playlist`, `prompt`).
- `91-native-settings-downloads`: Settings → Setup → Downloads natively in the Android app (plan T8), as the page's: the
  Downloads row (how many albums, the space they take, how many are on the way) opening the albums; Offline mode;
  Downloading (the quality, where to save, the download folder chosen, changed or forgotten, Allow for the all files
  access it needs, Move all here for the albums saved elsewhere, the size limit, Wi-Fi only); Playing away from home;
  Cached ahead (on Wi-Fi, on mobile data, the cache's size, how much is ahead, Clear cache); Automatic downloads. The
  albums: each with its cover, title, artist and how far it has come, Play on this phone, Remove; Select (each ticked,
  Select all or none, Done, Remove the ones ticked) and Clear all, each asked first; an album tapped opens its page.
  Read again every two seconds while open, so a download is seen moving on; Home's Downloaded albums row follows a
  removal. The page's pane is keyed for the screens contract (`settings-downloads`, `settings-downloads-albums`), its
  switches and lists named for their rows; the page test and the page measurements stand the app's bridge in and ask
  for the page as the app does (its user agent, so the server adds android.css), through new `init` and `app` options.
- `88-native-settings-folders`: Settings → Music Folders natively in the Android app (plan T5), as the page's: the
  server's folders as cards (icon, name, path, how many tracks, or that it isn't there or can't be read and what to do),
  Remove where there is more than one (asked first); Add a folder, which browses the server's folders (Cancel, where it
  is, the mounted drives and shares, Up, the folders in it, those in the library marked, Add it or that it is in the
  library already); what is said of them (what a container must mount); then Music on this phone with its ⓘ: Choose a
  folder, or the folder with its albums, tracks and when it was read, Read again, Change folder and Forget (asked
  first). The page's is keyed for the screens contract (`settings-folders`). On the page, Add a folder opens the
  folder browser at once, its folders filling in when the server answers, where it waited for the server first.
  The contract's labels in core are written in parts of 300 at most (`ContractLabels1.kt` …, joined by `Contract.kt`):
  one file had reached the length watch, and each screen made native adds to it.
- `87-native-settings-services`: Settings → Services natively in the Android app (plan T4), as the page's: Qobuz and
  Tidal, each under its title with its ⓘ. Signed out, Qobuz's email and password and Sign in; Tidal's Sign in on
  tidal.com, which opens tidal.com, then the link, the code to type there and Cancel, waited for until it lands. Signed
  in, the stream quality, the favourites in the library on or off, Update library now, Sign out, and what the library
  holds of the service, asked again while it is being brought in. The page's is keyed for the screens contract
  (`settings-services`). On the page, the box of a Tidal sign-in under way (its note and Cancel, with no link or code)
  no longer stands under Sign in on tidal.com when no sign-in is under way: its `display: flex` outranked the hidden
  attribute. A test of item 83's that took the first of two saves to be still under way when the second was asked for,
  which it need not be, now holds the first until the second is asked.
- `85-home-rows-after-marks`: in the Android app, an album put on Listen later (from its page, or picked on a wall)
  showed in Home's Listen later row only once the app was started again, sometimes; a favourite likewise. The change was
  made beside Home's read of its rows, which could be answered first, and from the screen that asked, which dropped it
  if that screen closed first. The app's changes to what Home shows (Listen later, favourites, the rows' order) are now
  made one at a time, in the order asked, to the end whatever becomes of the screen, and Home reads its rows once those
  under way are made.
- `84-listen-later-removed-crash`: the Android app crashed a moment after an album was taken out of Listen later (or out
  of any of Home's rows, emptied or shortened under it). Each of Home's rows of tiles was told how many tiles it had when
  Home was drawn, and looked each up in the row as it is now: an album taken out between two frames left it asking for a
  tile the row no longer had. A row now draws its tiles from a copy of the row as it was when drawn.
- `83-home-order-after-settings`: in the Android app, Home's rows put in a new order in Settings → Home Screen showed in
  that order only once the app was started again. Home reads its layout from the server the moment it is back on
  screen, and that read could be answered before the new order was saved; the save's own answer was dropped when the
  page closed. Home's layout is now read and saved one call at a time, in the order asked, so Home's read waits for a
  save under way, and a save finishes and lays Home out from the server's answer whether the page is still open or not.
- `82-settings-pages-unresponsive`: in the Android app, a page of Settings the app doesn't draw itself yet (Music
  Folders, Services, Audio Devices and the rest; Home Screen too, before item 81) left the app unresponsive until it was swiped away. The
  page was put in front of the app's Settings to show it, but the rule that keeps the rest of the page out of sight
  while one of its sheets is over an app screen hid the Settings sheet too: an empty, clear page took every tap. The
  Settings sheet is now shown when it is the one asked for, and the page comes in front only once its sheet is seen,
  so a sheet that stays out of sight can never cover the app's screen again.
- `81-native-settings-home`: Setup's Home Screen page natively in the Android app (plan T3), as the page's: the
  greeting and Random Album, each on or off on this phone; Home's rows in their order, each with its handle, its name
  (and why it can't be switched: a setting behind it off, or Downloaded albums while albums are on the phone) and its
  switch. Held by its handle a row follows the finger and the rows it passes step past it; let go, the order is saved,
  as a switch is at once, and the native Home is laid out from it straight away. On the page, Downloaded albums' reason
  now reads on its own line under the name, as a row whose setting is off already did, instead of run into the name and
  cut off. The page's is keyed for the screens contract (`settings-homescreen`). With it, every page of Setup is the
  app's own.
- `80-native-settings-share-away`: the last two of Setup's pages natively in the Android app (plan T2), as the page's:
  Share Card (the review on the card on or off, the services and the review sites to link to, each on or off, and the
  default service chosen from those on, the same default the card's held chip sets) and Away from home (the server's
  built-in Tailscale on or off, its status, name and address, Sign in, which opens Tailscale's page, or Sign out, what
  Tailscale warns or what went wrong, read again every three seconds; This phone, the app's own Tailscale). The page's
  are keyed for the screens contract (`settings-sharecard`, `settings-away`). Every page of Setup is now the app's own.
- `78-native-settings-setup`: five of Setup's pages natively in the Android app (plan T2), as the page's: Smart Picks
  (on or off, the hour the day's picks are built, Rebuild today's picks now), Record labels (on or off with how many
  labels, logos and tagged albums the server has, a label's albums in order or shuffled, the fewest albums a label
  needs, Force rescan and what came of it, the label from a folder's depth), UI Settings (album and artist text, grid
  screen title, menu and Home text, grid layout, tile size), Wall Display (on or off, how often it turns over) and
  Shelf (on or off), each setting's ⓘ with its help. A list opens as the phone's own list of choices, as the page's
  did in the app. What the server keeps is saved there at once; what the page keeps on this device (UI Settings, a
  label's order and minimum) is handed to the page (`page-pref`) and kept by the app, whose screens follow it. Share
  Card and Away from home follow.
- `79-settings-freeze`: opening Settings from the Android app's side menu froze the app. The native Settings' icons
  were the page's SVG paths as written, an arc's flags run into the number after them, a form none of the app's other
  icons uses; every arc's numbers are now each set apart, and `test/android-vectors.test.js` holds every drawable to it.
- `77-album-editor-heading-serif`: the native album editor's heading, Edit album, is in Young Serif as the page's is (it
  was in Manrope); a test holds every title the page sets in the serif to be drawn in the serif by the app.
- `76-native-settings-account`: Settings natively in the Android app (plan T1), from the side menu, as the page's: the
  list over the whole screen (✕ and Settings in the serif, a row a section with its brass icon, the server's version and
  View on GitHub at the foot); Setup's list (the app's Downloads in it); Account (who is signed in, the devices signed in
  with when each was last seen, Sign out on each but this one, Sign out of this device, which takes the app to its
  sign-in, and Change password, proved with the current one as the page does it); API Keys (Discogs, FanArt.tv and
  Last.fm, each with its ⓘ, the box saying what the server has, its ✓ or ✕ once checked, Save). The pages not yet
  native open on the page alone over the app's Settings, each as its row opens it, and their Back comes back to the
  app's list. The page's Settings is keyed for the screens contract (`settings`, `settings-setup`, `settings-account`,
  `settings-keys`).
- `75-native-share-card`: the Share card natively in the Android app (plan B4), from an album's native page and from
  Now playing, as the page's: a panel over the screen (centred above the mini player and the row where they show), ✕
  in its corner, the card drawn by the app itself with the page's measurements (core's `CardLayout`, sharecard.js's
  arithmetic) and its look (Manrope; the cover softened behind a glass pane; the cover, the release, the title and the
  artist stepped down in size to fit four lines; the review under a hairline with whose words they are; Pitchfork's
  score and Best New Music on the cover; the duck tile in the corner), from the server's cache first and drawn again if
  the full answer says more; Share… (the phone's share sheet) and Download (to Pictures/Mandarin, also by holding the
  card); the places to hear or read about the record, as equal chips, a service held as the default (ticked, and the
  page's default too), Qobuz's chip given the album's own address where it is the default; If you like this, each act
  queued from the library in the room or found on the default service; the hint. Before, the page's card opened over
  the native screen. The page's card is keyed for the screens contract (`share-card`; Copy image is the page's alone).
- `74-native-album-editor`: the album editor and the matcher natively in the Android app (plan B5), from an album's ⋯,
  Edit album, as a sheet from the foot over the album's native page, as the page's: its grip, Edit album and ✕; the cover
  with what is said of it, Find cover (an album with no cover of its own is searched for at once, and a sure match
  chosen), the covers found to choose from (the sure one marked Match) or an image's address pasted and shown before it
  is used, Remove found cover and Keep current cover; the names from MusicBrainz with the album's folder (and its box
  set), Find match, the releases offered with how alike each is (Match or Likely on the first), applied with a tap, or a
  barcode or a release's link; the title, the artist and the year, each with what the files say and Put back; Save,
  Cancel and Undo all edits, and the note. Once it changes the album, its page is read again and the page's walls are
  told. Before, the page's own editor opened over the native page. The page's editor is keyed for the screens contract
  (`album-edit`), its page test opens it on Album One with its title changed.
- `73-native-service-browsers`: the Qobuz and Tidal browsers natively in the Android app (plan B2), from the side menu,
  the search's service artists and Pitchfork's Find on Qobuz. As the page's: over the whole screen, the title and ✕, the
  search field (450 ms after the last key, or Enter) and the tabs (New Releases, then Qobuz's lists, or the ones Tidal
  says) pinned at the head; the line saying what is shown; the albums as tiles with the service's favourite (+ or ✓) on
  each cover, a tap on it adding or taking away the favourite; a search's artists as a strip of round pictures; an
  artist's ‹ Back, picture, name and biography with Show more, and their albums with Load more. A tile opens the album's
  native page (the server makes its library rows first), and its favourite is read again when the browser comes back.
  Two contract screens (`service-browser`, `service-artist`), the page keyed and measured against a stand-in Qobuz.
- `72-snappy-screen-changes`: one native screen now gives way to the next at once in the Android app. Navigation's own
  cross-fade (0.7 s) ran between every two screens, so the screen being left showed as a ghost over the one coming (Home
  over Now playing, tapping the mini player); there is no fade now, in either direction, as on the page.
- `71-native-labels`: the record labels natively in the Android app (plan B1), from the side menu, Home's Label of the
  week, an album's label and the search's label chips. The list as the page's: the heading and Back, the order (# to Z,
  Z to #) at the top right, the row's Search finding a label, every label as a tile (its logo, or its name in words) with
  its name, how many albums and how many merged into it; while the scan runs its bar and what it says (read again every
  few seconds); with none, Rescan now and the scan log (shared or copied). A long press picks labels to merge into the
  first, with the merge bar along the foot; "N merged" opens the labels merged into one, each with its ✕. A label's albums
  are a native wall (its order and fewest albums from Settings → Record labels), with its logo button opening Discogs's
  logos or an address pasted, Save and ✕. Three contract screens (`labels`, `label-logo`, `label-unmerge`) and the wall's
  logo, the page keyed and measured.
- `70-native-pitchfork`: Pitchfork natively in the Android app (plan B3), from the side menu and the search's reviews:
  the magazine over the whole screen with its title, ✕ and the tabs Latest Reviews and Best New Music pinned at its head,
  the reviews as the page's woven mosaic three across (every third large, left then right) with their scores (gold for
  Best New Music), BNM and the album and artist over each cover; a review's page with ‹ Back, the cover, album, artist
  and score, the note that the review is read on pitchfork.com, Read on Pitchfork (the phone's browser), Open in your
  library (the album's native page, when the library has it) and Find on Qobuz (the page's Qobuz browser, its search
  seeded). Two contract screens (`pitchfork`, `pitchfork-review`), the page keyed and measured against a stand-in
  Pitchfork.
- `69-native-notices`: the page's notices at the head of the native Home in the Android app (plan R3, in part). Since the
  native Home came in front from launch (item 64) the page's notices were hidden behind it: the update offer (the
  server's and the app's, with its notes, Update or Later, its progress and a failure) and the server's notice (an empty
  library, no rooms, a music folder gone with its Forget, the data not kept). The page now tells the app of them as they
  change, and the native Home draws them as the page does, at the UI Settings' menu size; their buttons are the page's
  own, tapped. The home contract screen gains them, the page keyed.
- `68-native-room-sheets`: Play on's Group zones and Device power natively in the Android app (plan R1), from Now playing
  and the mini player: the sheets up from the foot as the page's, Group zones with a row for each speaker the room's first
  may play with (ticked in brass, the first kept and said to keep playing, another room's said, the ones Sonos won't sync
  left out and said), Cancel and Apply (split, then group, the first speaker's queue kept; the app and the page then follow
  the new room Roon makes); Device power with each device's controls, Power and Select input, or what it says with none.
  And the question when a room is chosen while the one left is playing, "Move what's playing in Kitchen to Study?", asked
  by the app over its own screen: the page asked it unseen behind the native screen, and no longer does for a room the app
  chose. Two contract screens (`group`, `device-power`), the page's sheets keyed and measured.
- `67-native-menu`: the side menu natively in the Android app (plan R2), opened by the row's Menu on every native screen:
  the drawer from the left over the screen dimmed, sliding in as the page's, Mandarin's mark and name with the red power
  button (Restart, and Shut down where the server can, else how to in Docker), the Offline switch with its line, then
  Pitchfork, Labels, Qobuz, Tidal and Shelf as the server says, Listen later, Dynamic Playlists, Playlists, Rescan library
  with how old the library is (the rescan's toasts, a scan still going waited for and its end said) and Settings, at the
  UI Settings' menu size. Playlists, Dynamic Playlists and Listen later open natively over Home; the rest are the page's
  own items, tapped. The Offline switch holds the screen while the page loads again, the page's menu open on it as before.
  A tap beside the drawer closes it, Back too. A contract screen (`menu`), the page keyed and measured.
- `66-native-dynamic-playlists`: the Dynamic Playlists natively in the Android app (plan P3), opened wherever the page
  opened its own (the side menu, Home's tiles, a playlist saved from its Focus). The screen: the heading with the bar's
  Back, New Dynamic Playlist as the first tile (the dashed brass sleeve with ＋), then each saved one with its covers'
  mosaic, its name and its view in a line. A Dynamic Playlist's page: the bar's Back to Home, ← Dynamic Playlists, its name
  over what it is made of, its order and its view, Play now and Queue (its albums, as many as one go takes, with how many
  of how many said), ⋯ with Share (every album read first, then the page's sheet with the file), Edit (the page's Focus
  with the playlist as what it saves) and Delete (asked first); then its albums as tiles, or its tracks numbered with
  their covers read a few albums at a time with Load more, and the line saying how many. Two contract screens
  (`smart-playlists`, `smart-playlist`), the page keyed and measured; a playlist's tile on the page is called by its name.
- `65-native-playlists`: your playlists natively in the Android app (plan P1, and P2's page), opened wherever the page
  opened its own (the side menu's Playlists, Home's Playlists heading and its tiles). The Playlists screen: the heading with
  the bar's Back, Import in the top-right corner, each playlist as a tile of the wall with its covers' mosaic, its name and
  how many tracks, the last changed first, and the banner while there are none. A playlist's page: the bar's Back to Home,
  ← Playlists, its name over its hairline and how many tracks, Play now and Queue (each track in turn, the first as asked),
  ⋯ with Share (the page's sheet with the file) and Delete (asked first), then its tracks numbered, each with its album's
  cover, a tap playing it. Import is the page's sheet over the screen, and the list is read again when it closes. Two
  contract screens (`playlists`, `playlist`), the page keyed and measured; a playlist's tile on the page is called by its
  name. Offline the page's own stay. Dynamic Playlists follow (P3).
- `64-native-always-on`: the Android app's native Library (its walls and an artist's page with it), Home (with Smart Picks and
  Random Album's pick) and search are permanently on, as Now playing and the album page have been since item 47: the three
  preview switches in UI Settings are gone and the page's own versions are no longer reached in the app. The native Home is
  in front from the app's first frame, drawn to the UI Settings and in the room it was last given, so the page's Home never
  shows first; it steps aside for the app's own error screen, and for a page that never says where Home stands (a sign-in
  page). Offline, the page's Home and search stay, as their rows come from the phone, until the native offline mode (plan O1).
- `61-native-search`: the search natively in the Android app (plan S1 and S2), in a new preview, Native Search in UI
  Settings, beside Native Library and Native Home. The row's Search, the glass, and a search started elsewhere open it in
  place of the page's field: the field across the top bar in brass with its ✕ and the count beside it ("3 artists, 3
  albums", or how far the index is built); under Home's greeting, the library's artists and labels as chips and its albums
  as tiles, each under its small heading, asked a moment after the last letter; then Qobuz's and Tidal's artists (a strip
  of portraits) and albums (each with its + or ✓, a tap opening the album's page) and Pitchfork's reviews with their
  scores, each part landing as it answers, the last words' kept dim until the new ones replace them; the banner where
  nothing matches anywhere; the mini player and the row out of the keyboard's way while the field has it. An album's page
  opens over the results and Back comes back to them. A service's artist and a review open the page's own browser and
  magazine, as they are not native yet. A contract screen (`search`), the page keyed and measured to match, its services'
  and reviews' sections held in a browser against fakes. Offline the page's own search stays.
- `63-native-home-review`: the native Home (item 57, a preview) read against the page's, and set right where it differed.
  A downloaded album the library still has opens its page as any album does (it was played from the phone with "Not in the
  library right now"), and a download's badge is worn in Downloaded albums and its wall alone, not on the same album in
  every row. Random albums is new on every visit to Home and Not played kept five minutes only once it has answered, so a
  failure is asked again next time, as the page's. The Library row asks in the Library's order alone (its Focus and name
  filter narrow the wall, never the row), the view coming with Home from the page or from the native Library's Sort. The
  room reaches Home whenever it changes, not only when Home comes in front (it could start with none), and a room chosen on
  a screen over Home is Home's too. The row's Home goes back to Home from any depth (an artist from an album from a wall),
  and through one of the page's own screens in front of it. The page's own questions over Home (moving the music to another
  room, a name asked for) bring the page in front; offline, the page's Home stays in front, its rows the phone's. Home's
  rows are asked again when one of the page's screens over it closes (Settings → Home Screen, say).
- `62-home-opener-aotd`: the page test of the screens contract failed on dev on the 20th: its Home check waited for today's
  album, which leaves Home once it has been played that day, and on the 20th the album the day chose was the one an earlier
  screen's check plays. The check takes Home without it on such a day; and Home, Smart Picks and the random pick are checked
  first, before any check plays an album, so today's album and its badge are checked as well.
- `57-native-home`: the Home group natively in the Android app (plan H1 to H5), in a new preview, Native Home in UI
  Settings, beside Native Library: Home itself (the greeting with the date over it; the strip under it with Random
  Album's turning disc and today's album wearing ★ Today; the rows in your order and visibility, each heading a tap to
  its wall; the Playlists row's mosaics; the Smart Picks cards; the label of the week with its name large; Browse by
  genre's cards two to a row, each opening a wall of that genre's albums with the reshuffle; and the app's own two rows,
  Downloaded albums with each download's badge and Music on device, from the phone), Smart Picks as a screen of its own
  (each pick's cover, reason, Open or ＋ Add, and Not for me) and the album Random Album chose, offered as the page offers
  it (Play now, Play next, Queue); the walls of a genre, of the downloads and of the phone's music, the last with Focus
  and Sort over the phone's own facets and sorts. Three screens of the contract (`home`, `picks`, `random-pick`), the
  page keyed to match and measured in the browser; the page keeps its own Home underneath and tells the app when its
  Home should be in front (held by a browser test), so the side menu, the search, Settings and the page's own screens
  come up as ever. The page's Music on device Focus says "Clear all", as the Library's does. The native album page's
  Play Now says nothing on success (item 58, merged first).
- `60-composers-only-classical`: an album whose files carry COMPOSER tags (a rock album names its songwriters there) had
  its page headed as a classical album's: the writers where the band's name goes, the band under them as performers. The
  composers' head is a classical album's only now (one set out as works, or whose genre says so); every other album's page
  names its artist alone, on the page and in the app alike (the server decides, in one place).
- `59-booklet-route`: an album with a booklet (a PDF in its folder) crashed the app when the book on its cover was tapped:
  the booklet's screen (item 42) was never declared in the app's navigation graph, so the route built for it found no
  destination. Declared now; and a JVM test holds every route of the shell's to a screen in the graph, so a route without
  one fails the build rather than the phone.
- `58-no-playing-toast`: the native album page's Play Now put up a toast saying "Playing" over the mini player, which was
  already showing what plays. Nothing is said now unless the play failed; Queue, Play next and a track's own actions still
  say what they did, as the mini player doesn't show that.
- `56-mini-bar-buttons`: the native mini player's Play on and volume buttons stood 10dp apart where the page's touch, the
  row's spacing between them; and the 10 came off the title, which was cut short ("Boat Graveya…") where the page's
  wasn't. Side by side now, as the page's, the title the page's 128 wide.
- `55-share-card-flash`: the Share card (and the other sheets) opened from a native screen flashed something on the way in
  and out: the page was put in front before it had painted itself clear, so a frame of Home's covers showed, and on
  closing the page painted Home again before the screen was back in front. Each way is a handshake now: the page comes
  in front once it has painted clear (two frames on), and paints its own screens again only once the app has the screen
  in front. The browser test of the sheets over a native screen holds both.
- `54-native-exact-look`: every native screen held to the page's own numbers, read from the page itself in a browser
  (each contract item's size, type and spacing at a phone's width) rather than from a reading of its stylesheet. The type:
  Material put half a pixel between every two glyphs, so a tile's title stood a twentieth wider than the page's (none now,
  as the page has none unless it says so); a line set tighter than the font's own height (a wall's heading at 1.2, a tile's
  title at 1.25, the track on Now playing at 1.15, an album's title) stood taller than the page's line box, which put the
  heading 5dp low and the tiles' rows apart (laid out as the browser lays them: Type.kt); the wall's figures tabular, as
  the page's are. The buttons: the same button is the same size on every screen, as the page's are, and a ring or a disc
  drawn by a plain button's background or border modifier (the wall's Back, the album's heart and ⋯, the volume's − and +,
  shuffle and repeat, the random wall's reshuffle, the Offline sign) was drawn 48 wide, the button's touch target, not its
  40 or 44: each is now a filled or outlined button, drawn at its own size. The tiles: the hifi palette's sleeve (corners of
  12, the faint ring, no shadow), 11 under the cover, the title at 600; the heading and the first row where the page has
  them; the mini player's pill the page's 96 with its meter where the page's is; the row's words at their own line; the
  album page's action row 42 tall with the ⋯ menu at the page's sizes, its head's lines at the page's; Now playing's tabs,
  track, artist, album and badge lines, Play on as the page's popover, the volume sheet 14 over the mini player; the Queue's
  summary, tools and rows as the page's; the booklet's head; the yes-or-no sheet as the page's own, not Material's. And the
  Share card (with Add to playlist, Edit album, Group zones, Device power and a Dynamic Playlist's name), asked for from
  Now playing or an album's native page, opened over Home with the native screen gone: it opens over the screen now, as it
  opens over the page's own screens, and the screen is there again when it closes. And the page's own Back now closes
  a lib sheet (Focus, Sort, Group zones, Device power, Add to playlist), the album editor and the name prompt: on Home
  with one of them open it answered "nothing to close", and the app left the screen.
- `53-native-wall-look`: the native Library wall, the walls and an artist's page drawn as the page draws them where
  they strayed (the owner's screenshots): the heading in the page's serif (Young Serif, as the hifi palette sets its
  titles), the bar's Back a brass disc with the glyph in the charcoal, Focus and Sort as brass pills, and the room
  between the heading and the first row the page's. The mini player stood 8dp taller than the page's on every native
  screen: its three lines of text took Material's 24sp body line each, three of which stand taller than the cover;
  each line is now at the font's own height, as the page's. The sheets', chips', pills' and rows' texts likewise.
- `52-native-library-group`: the rest of the Library natively in the Android app (plan L2 to L5), in the same
  preview as the wall (Native Library in UI Settings): Focus (the listening and each facet as a section that opens to
  its chips, a chip tapped once included, again excluded, once more cleared; Clear all, Save as… through the page's
  Dynamic Playlist prompt, Show albums) and Sort (a row each way, the one on reversed by a second tap, Random
  reshuffled) as sheets up from the foot of the screen; the name filter across the top, opened by the row's Search;
  albums selected by a long press, the bar's hint, the ⋯ with the count and its Play now, Play next, Add to end of
  queue, Add to playlist… (the page's sheet), Listen later and Clear; the walls Home links to (Listen later,
  Favourites, Recently played, Not played in 6 months, Random albums with its reshuffle) and an artist's page (the
  count and the name, the biography with Show more, their albums and those they appear on), each a native screen
  with the mini player and the row. A change of view on the native wall goes back to the page, so its own wall and
  Home's Library row follow. Three screens of the contract (`library` whole, `wall`, `artist`), keyed on the page and
  in the app, each tile carrying all three; the page's check closes a sheet by its own close. `core` holds the view as
  the page writes it (`LibraryView`, with its JVM test) and reads the facets, the walls and a biography.
- `51-native-library-wall`: the Android app's Library wall natively, a preview (Settings → Setup → UI Settings →
  Native Library): a tap on Library opens the app's own wall in the page's view of the library (the sort and the
  focus as the page's wall asks for them) and at this phone's UI Settings (the columns or the list, the tile and
  text sizes); the heading with the count, the bar's Back over the albums, the tiles as the page's (the cover with
  its corners, "♪" without one, the rate in brass when better than CD, a service's mark, two discs), paged sixty at a
  time as the end comes near, the banner where the library can't be read yet or nothing matches; the mini player
  and the row along the foot; a tile opens the native album page over it, with the wall as its list for previous
  and next, and Back comes back to the wall where it was. The wall is the screens contract's (`library`), keyed on
  the page (the bar's Back and title, the banner, Focus, Sort, the filter, each tile and its parts), with Focus, Sort
  and the name filter its gaps for L2. The page's check takes the mini player and the row under a wall's root as
  their own screens' (`shared`). Covers are kept once fetched (`Covers.kt`); the page's UI Settings are read by
  `core` (`WallPrefs`, with its JVM test).
- `50-native-track-disc-place`: the brass disc on the track playing, on the Android app's native album page, sat
  against the first letter of the track's name; it is now in the middle of the room between the track's number
  and its name, as the page's (nowdisc.js): the number's figures measured as drawn, the disc half the room past
  them, so a one-figure number and a two-figure one place it alike.
- `49-classical-works-page-app`: a classical album's page, on the page and in the Android app alike, set out
  as works and movements as Roon has them (from the server's works, item 48): the composers' line in the
  artists' place, each a tap to their page, and under it who performs the album, the conductor named as such;
  WORKS over the list; a work's row with a brass ring that plays it, its name, who it is by where the album
  has several composers and who performs it, and its length; its movements under it as track rows, indented,
  with their numbers; a one-track work its own row; a set's discs heading the list; a tap on a work's row
  opening Play now, Play next and Queue for the whole work. The items are the screens contract's
  (`composer`, `performers`, `disc-head`, `work`, `work-play`, `work-composer`, `work-performers`,
  `work-length`, the work's three buttons), keyed on the page (`album-works.js`) and in the app
  (`AlbumWorks.kt`, `ComposerLines`), so neither can drift; `classical-works.test.js` opens such an album
  on the page and holds it to the contract. An album with no works is drawn as it always was.
- `48-classical-works-server`: the server sets a classical album out as works and movements (the page and
  the app draw them next, item 49). The scanner keeps what the tags say of a track's composer, conductor,
  work, movement and its number, and performers (`Tags/Classical.cs`; a library from before has every file read
  once more for them at its next scan), and the album's page answers with `works` (each a work with its movements, or a plain
  track, in the album's order) and the album's `composers`, `conductor` and `performers`. Works come from
  the WORK and MOVEMENT tags where the files carry them, or from the titles ("Symphony No. 5: I. Allegro",
  consecutive and numbered, or by a composer) where they don't; a compilation's "Artist - Title" is left
  alone (`Works.cs`, held by `WorksTests`).
- `47-native-screens-always`: the Android app's Now playing (with its Queue) and album page are the app's own
  always: the two preview switches in Settings → Setup → UI Settings are gone, a tap on the mini player or an
  album opens the native screen, and the page's Now playing and album page are not reached in the app. The
  three screens leave preview in the contract. An older app still says it has no native screen, and the page
  opens its own, as before.
- `46-native-plan-remaining`: a plan, nothing built: what is left for the Android app to be wholly native,
  every screen and function of the page's, set out as about forty items in stages (the frame, the Library,
  Home, Search, playlists, rooms and the menu, labels, the services, the share card and the editor, Settings
  pane by pane, offline natively, the WebView's end), in `old/plan-android-native.md`.
- `45-native-volume-sheet`: the Android app's native Now playing and mini player open the page's volume sheet,
  not Material's menu: a glass pill the width of the screen (at the foot of Now playing; just above the mini
  bar), the speaker and the level in brass, the slider over the speaker's own scale with its ends written
  under it (brass to the thumb, the thumb brass), and − and + in brass rings. The level follows a drag at once
  and is sent as it ends, as the page's does; a room with no volume says it is fixed. The sheet's glass and edge
  join the palette held to `style.css` (`--bg-veil`, `--glass-edge`).
- `44-native-album-download-service`: the Android app's native album page's ⋯ has the last two of the page's
  items: Download to this phone (Remove from this phone, or Downloading… n/m while it goes, following the app's
  own downloads through the same dialogs the page's bridge uses), and a streamed album's favourite on its
  service (Add to / Remove from Qobuz or Tidal favourites; removed, the page closes and the walls drop it,
  `library-changed` in `public/app/native-handoff.js`). The gaps list is empty: the native album page lacks
  nothing of the page's and is out of preview in the contract, so it can't fall behind the page again.
- `43-native-album-select`: the Android app's native album page (preview) selects tracks as the page's does: a
  long press on a track starts it, each row's circle (or the row) picks or unpicks, a picked row washed in
  brass, and the ⋯ with the count, top right in place of previous and next, opens what to do with them: play
  now, play next or add to the end of the queue (in the album's order, one at a time as the page sends them,
  Play next last to first), add to a playlist (the page's own sheet, `album-playlist-tracks` in
  `public/app/native-handoff.js`), Listen later (the album), or clear. 9 items off the gaps list.
- `42-native-album-booklet`: the Android app's native album page (preview) has the album's booklet: the book
  on the cover when its folder has a PDF (one opens at once, several are chosen from a list), and the booklet's
  pages one under another over everything, each drawn by the server as wide as the screen, with Close and the
  page count as the page's viewer has them (`BookletScreen.kt`). The viewer is a screen of the contract
  (`docs/specs/screens.json`, `booklet`): the page's viewer carries its keys, and `test/parity.test.js` gives
  Album One a booklet and opens it.
- `41-native-album-nav-notes`: the Android app's native album page (preview) has previous and next beside
  Share, the album before and after it in the row or wall it was opened from (the page hands the list over as
  it opens the album, `MusicdApp.openAlbumIn`; the app holds it and each page stepped to keeps its place), the
  notes under the head (named from its folders; why a streamed album is here, as the page words it; a disc of
  a box set, with the other discs a tap away, stepping through the box), and the service's mark on a Qobuz or
  Tidal album's cover. 7 items off the gaps list.
- `40-native-np-tabs-weights`: the Android app's native Now playing has its Queue tab back, and the brass line
  under the tab on is as wide as its word (it filled the row, pushing Queue off the screen). Every native screen
  is in the page's weights now: the variable Manrope's default instance is ExtraLight, and the app drew every
  weight with it; `res/font` carries a static instance a weight (Regular to ExtraBold), so a title is bold as
  the page's.
- `39-native-album-about`: the Android app's native album page (preview) has what the page's has under the
  tracks: About this album (the write-up, Show more, whose words they are, the link to its page), then More by
  the artist and the albums they appear on (the library's own, `/api/artist-albums`), then Last.fm's similar
  artists (with its Last.fm link, and the note when the key is wrong) and similar albums, three of each and More
  for the rest. An album of the library's opens its own native page over this one, an artist of the library's
  their page, and what only Last.fm knows its Last.fm page, marked "Last.fm ↗" as on the page. `core` reads the
  review from the extras and Last.fm's two answers (`Lastfm.kt`), each tested. 16 items off the gaps list.
- `38-native-touch-nav`: the Android app's native album page (preview) has the touch layout's row along the
  foot of the screen, as the page's: Menu, Home, Library and Search under the mini player, the one the page is
  on in brass (the page says which as it opens the album), and the Offline sign between Home and Library when
  the app is offline. Each tap goes back to the page and taps its own button (`nav` in
  `public/app/native-handoff.js`), so there is one way to do each thing. The row is a screen of the contract
  (`docs/specs/screens.json`, `nav`): the page's row carries its keys, and the app has every item.
- `37-native-album-look`: the Android app's native album page (preview) is drawn as the page's sleeve: the
  brass corner discs, the cover's glow fading out behind the top, the 160px sleeve with its ring and shadow,
  the head in the page's type and white (the artists in brass), the heart as the page's (hollow, red once
  tapped), Play Now and Queue as brass pills and ⋯ outlined, "TRACKS" tracked out over its hairlines, the rows
  at the page's sizes with the brass disc turning on the track playing in the room (`album.track-playing`,
  off the gaps list), the open row's wash and its pills. The date line no longer says "null" for an album
  with no label: Android's org.json reads a JSON null as the word "null" where the JVM's (the tests') gives
  the default, so each field of the extras that can be null is asked first (`AlbumExtras.kt`).
- `36-native-np-look`: the Android app's native Now playing (preview) is drawn as the page's, not in Material's
  own look: the page's type (Manrope, the hifi palette's `--font-sans`, as `res/font/manrope.ttf`, for every
  native screen), the brass corner discs and the tracked-out tabs with the brass line under the one on, the
  cover whole in a rounded frame in the room the controls leave, the title and the artists in the page's white,
  the format badge, the seek bar as the page's level meter with its white thumb (the waveform, when there is
  one, at the page's 64px), the transport in brass with shuffle and repeat small and dim until on (the "1" inside
  repeat's arrows), and Play on and the volume under it, each at the page's size and spacing.
- `35-native-mini-player`: the Android app's native album page (preview) has the mini player at its foot, as
  the page's bar: what the room plays (its cover and track, the room and the format above them; a tap opens
  Now playing, the native one when this phone has it on, else the page's), play/pause, Play on and the volume
  (Now playing's own menus, so each of their items carries both screens' keys), and the track's progress as the
  brass level meter along the bottom. A room chosen on its Play on is the page's room too. The mini player is
  a screen of the contract (`docs/specs/screens.json`, `mini-player`): the page's bar carries its keys
  (`test/parity.test.js` opens it), and the app has every item from the start, so it isn't in preview.
- `34-background-stop-away` (first part): the Android app says, at its next start, why playback stopped in the
  background: why Android ended the app (when it was a fault, or came while it was playing), the Tailscale
  engine ending by itself (its exit code and last lines), or the player giving up away from home (and whether
  the engine was still running), with Share details as for a crash.
- `33-native-regex-crash`: the Android app no longer crashes opening native Now playing. Its labels were filled
  by a regular expression the JVM takes and Android refuses (an unescaped `}`); escaped, and every regex in the
  app's Kotlin is now checked against Android's rule (`test/android-regex.test.js`), which the JVM tests can't see.
- `32-native-album`: the Android app's native album page (stage N3, a preview, switched on in Settings → Setup →
  UI Settings, "Native album page"). An album tapped opens the app's own page of it, in the room chosen: the
  sleeve and its glow, the head (title, artist, date, label and score, rate and length), the heart, Play Now,
  Queue and ⋯ (Play Next, Shuffle, Radio, Listen later, Add to playlist, Edit album), and the tracks (a tap:
  Play now, Play next, Queue). Share card, Add to playlist, Edit album, an artist or a label open on the page.
  What it lacks yet of the page's (previous/next, booklet, review and the rows under it, selection, Download)
  is on the gaps list, which only shrinks.
- `30-album-contract`: the album page in the screens contract, ahead of its native screen (stage N3): its items
  keyed on the page (`data-parity`) and held by `test/parity.test.js`; the gate holds every key of the contract
  written in the page's source, so one shown only for some albums (a booklet, a review, Last.fm's rows, the
  app's Download) can't be lost unseen. Nothing changes on screen.
- `29-native-queue`: the Android app's native Now playing (preview) has its Queue tab: the queue (play on from a
  track; a long press picks tracks to play now, next or remove; Clear all) and what played earlier (put one back
  next, or several next or at the end), each asked first in a native copy of the page's yes-or-no sheet. The
  screens contract holds the Queue and the sheet too (one element can carry two screens' keys), and none of the
  three native screens lacks anything of the page's.
- `28-album-head-lines`: the album page's head is a line each beside the sleeve: the title, the artist, the
  release date (its label and score after it), then the rate (16/44.1, hi-res in brass) and the album's
  length. The rate leaves the cover, the length the Tracks line; the date no longer wraps with the artist.
- `27-native-np-links`: the Android app's native Now playing (preview) has Share card, the artists (each with
  a page of their own a tap away) and the album, handed back to the page's own (`share`, `artist`, `album` in
  `public/app/native-handoff.js`), and the track's waveform under the seek bar, folded as the page folds it
  (`Waveform.kt`). The gaps list is down to 2: the Now playing and Queue tabs.
- `26-native-np-controls`: the Android app's native Now playing (preview) has shuffle and repeat, the format
  badge, the volume menu (its scale, a step down and up, or "Volume control is fixed") and Play on (each room,
  Group zones and Device power, which open the page's own sheets through `public/app/native-handoff.js`, and
  pause and mute every room), in the page's own icons. The gaps list is down from 23 to 6.
- `25-native-parity`: the screens contract (`docs/specs/screens.json`, `docs/specs/native-parity.md`): each
  screen the Android app draws natively, its controls and readouts by key and its labels. The page is held
  to it in a browser (`test/parity.test.js`), the app by `npm run parity` in the gates (every control and
  readout of a native screen keyed, its labels from the contract's `Contract.kt`), so neither side can gain
  or lose an item alone. Native Now playing, in preview, lacks 23 of the page's items, listed in
  `tools/quality/parity-gaps.json`, which only shrinks; its room name, which the page doesn't show, is gone.
- `23-android-native-nowplaying`: native Now playing in the Android app, a preview behind a switch in
  Settings → Setup → UI Settings: the room's track, cover, seek and transport; the mini player hands over to it.
- `24-album-page-sleeve`: the album page leads with a 160px sleeve, the title and the artist line
  beside it, and the buttons straight under them, on a phone, a tablet and a desktop alike; the
  cover's colours glow behind the top again; previous and next sit beside Share; the ⋯ menu opens
  downwards over the tracks; from 720px up About this album is a column beside the tracks.
- `22-android-native-n1`: the Android app's typed client for the library (`LibraryClient`, `Library.kt`):
  albums, an album's page, artists, search and Home's rows. The server's answers on the test library
  are kept in `test/golden/android-api.json` (AndroidApiTests), and the app's tests read its client's
  from there (LibraryTest): a change to either side fails until the other is told.
- `21-android-native-n0`: the Android app's native shell (stage N0 of
  `old/plan-android-native.md`): Compose, its navigation and Mandarin's graphite and brass
  (held to the page's palette by a test), laid over the page's WebView. Nothing on screen changes;
  the native screens go in it from N2.
- `20-dev-branch`: `migration` is `dev` now: its pushes publish `ghcr.io/meltface-80/musicd-server:dev`
  and the Android app's `test-android` pre-release; work is merged there, the version moved when
  the owner says (CLAUDE.md section 4).
- `19-apk-publish-on-latest-main`: the Android app is put in dist/ on main as it is now, not on
  the commit it was built from (`.github/publish-apk.sh`): two merges close together left the
  second's pull request in conflict (1.0.17's, published by hand), and an older version's run
  ending last no longer puts its app over a newer one.

## v1.0.17
- `18-test-races`: a scan isn't said to have ended (/api/status) until the library has been read
  again: for a moment it was, and albums asked for then were the ones from before it, or "still
  being scanned". The offline sign's test waits for the page's own look at the server, and the
  renderer's transport test holds a long track, not a three-second one, and the services' stream
  test waits until nothing is being converted, as the server counts it.

## v1.0.16
- `16-17-plans-ios-pwa-android-native`: plans, nothing built: playback on the iPhone's home-screen
  app (`docs/specs/plan-ios-pwa-playback.md`) and a native Android app
  (`old/plan-android-native.md`).

## v1.0.15
- `15-spaces-in-search-fields`: a space typed in the Library's filter stays, so two words can be
  looked for.

## v1.0.14
- `14-recently-played-grid`: Home's Recently played opens to a grid screen of its own.

## v1.0.13
- `13-search-one-tap`: Search from Home is one tap, the Android app's keyboard with it.

## v1.0.12
- `11-service-grids-follow-settings`: Qobuz's and Tidal's grids take List as every grid does, and
  each grid screen's title takes the Grid screen title size on a touch screen too.

## v1.0.11
- `10-share-card-no-label`: the share card carries no record label (a long one ran off the card).

## v1.0.10
- `09-offline-toggle-silent`: the side menu's Offline switch moves and nothing else is seen to:
  the app holds a picture of the screen while the page loads again under it (`PageCurtain.kt`),
  and the menu is back open without sliding in.

## v1.0.9
- `08-hide-greeting-random-button`: Settings → Setup → Home Screen switches the greeting and
  Random Album off, on this device; what was under them moves up.

## v1.0.8
- `07-home-position-after-genre`: Back from a genre, or a row's wall, comes to Home where it was
  scrolled to; Home tapped on Home still goes to its top.

## v1.0.7
**Fixes from the bug list** (`bug-list.md`), one branch each, merged in order.

- `v1.0.6-tests-csharp-5-suites`: CI red on every run since T1e. `TagsFrontTests` held the C# tag
  reader to music-metadata's readings of files made on the spot by whichever ffmpeg the machine had;
  the readings were kept from ffmpeg 6.1.1's files, and CI's static ffmpeg makes others. The 31 files
  ffmpeg made are kept as made (`test/golden/tags-front.files.tar.gz`); the test needs no ffmpeg.
- `02-android-unresponsive`: the page waited, script stopped, while the app read every downloaded
  album's `album.json` again after each track a download finished; and every return to the app
  redrew Home's downloaded and on-the-phone rows. The list is read on the app's own thread before
  the page is told (`DownloadAlbums.kt`), and a row that hasn't changed stays as drawn.
- `03-audio-device-detection`: renderers that announce themselves (`NOTIFY ssdp:alive`,
  `Renderers/SsdpListen.cs`) and sound devices plugged in (`/dev/snd` watched) are found at once,
  not at the next minute's search; the network searched every 20 s while Audio Devices is open;
  Look again reads this computer's devices alongside the network's.
- `04-grid-position-after-focus`: Focus closed with nothing changed (Show albums, nothing chosen;
  Clear all, nothing to clear) leaves the Library wall where it was, not back at its first album.
- `05-top-button-touch-area`: a tap just off a top button on a grid screen with no strip round it
  (Focus and Sort 32px tall, ‹ 40px) is the button's, not the album's under it.
- `06-no-overscroll-bounce`: no stretch when Home or a list is pulled past its end in the app:
  Android drew its own round the WebView whatever the page said (`PageFrame.kt`).

## v1.0.6
**The tests in C#** (`docs/specs/tests-csharp.md`): the Node suite moves to C# file by file, and Node
and npm leave the project after it. Nothing the server or the page does changes.

- Stage T0 (`v1.0.6-tests-csharp-0-groundwork`): `test/Mandarin.Tests`, an xUnit v3 project, with
  the Node suite's helpers in C# (`Harness/`): the server started and stopped, its options, ports of
  its own, the fixture library, signing in by SRP, the HTTP rules (nothing off this machine, no
  request waits for ever), Chromium over the DevTools WebSocket, and `mandarin-server score`.
- Ported, their JavaScript files deleted: `srp` (the page's `srp.js` now run in Chromium, the
  tests' own SRP client and the server's half, all held to the fixed vector), `version`,
  `favourites`, `mounts`. Shown failing: the tests' SRP with its separator changed, favourites with
  the server's newest-first order turned round.
- CI and the release run both suites; the C# classes are dealt out to the same three parts, and a
  failure runs once more on its own (`.github/csharp-tests.sh`).
- `tools/quality/policy.json`: the C# tests are under the file-length gate (`test/**/*.cs`).
- Stage T1a (`v1.0.6-tests-csharp-1-core`): 17 more files ported and deleted: `cpu`, `db`,
  `http-body`, `listen-later`, `music-folders`, `power`, `queue-moves`, `soap-retry`, `topology`,
  `version-compare`, `watch`, `waveform`, `home-rows`, `relay`, `case`, `identify-verdicts`,
  `page-script` (each part and the join compiled by Chromium, as the page loads them). Shown
  failing: release candidates with their numbers compared as text; two parts declaring one name.
- Stage T1b (`v1.0.6-tests-csharp-2-core`): 10 more: `config-csharp`, `identify-pack`,
  `phone-resume`, `library-kept`, `pages-csharp`, `downloads`, `folder-names`, `playlists`,
  `nothing-behind`, `album-folders`. The harness gains `ServerCommand` (one of the program's own
  commands run to its end), `Bytes` (an answer as bytes) and a client that asks as a browser does
  (compressed answers accepted), and reads numbers a test wrote itself. Shown failing: the
  configuration's mass-removal default changed.
- Stage T1c (`v1.0.6-tests-csharp-3-core`): 11 more: `engine`, `power-csharp`, `cpu-alone`,
  `stream`, `security`, `backup-sealed`, `local-output`, `dsp` (the page's `biquad.js` run in
  Chromium), `scans-csharp`, `update-alone`, `tailscale-builtin`. The Tailscale engine the tests
  stood in for with a Node script is `test/StandIns`, a small C# program the tests start as the
  server would start the real one; the tests' own web servers can serve HTTPS. Shown failing: the
  page's frame guard loosened.
- Stage T1d (`v1.0.6-tests-csharp-4-golden`): six of the suites held to the Node server's recorded
  answers (`test/golden`): `db-csharp`, `share-csharp`, `backup-csharp`, `artfind-csharp`,
  `extras-csharp`, `conversions-csharp`. The harness reads the recordings as JavaScript did and
  writes JSON byte for byte as JSON.stringify wrote it (`JsJson`: a lone surrogate kept, nesting
  unbounded, an object's number-like keys first, a number as Number's toString writes it), so the
  recorded sums still match; the suites' seeded cases are made the same way (`JsGen`: their
  generator, JavaScript's undefined), and a list of cases too long to copy by hand is kept as data
  (`test/golden/artfind-csharp.cases.json`, written once from the JavaScript). Shown failing: a
  backup's refusal reworded.
- Stage T1e (`v1.0.6-tests-csharp-5-suites`): four more: `scan-csharp`, `tags-front`,
  `writeups-csharp`, `identify-csharp`. The jobs the write-up and identify suites sent the program
  are kept as they were sent (`test/golden/*.jobs.json.gz`, a year ahead as `<NEXT YY>`), so their
  generators need no port. The tag files are made by `Harness/TagFixtures.cs` byte for byte as
  `test/tagfixtures.js` made them, and music-metadata's readings of them are kept
  (`test/golden/tags-front.json`): `test/tag-oracle.js` and `test/tagfixtures.js` go. Shown failing:
  a tag file's title changed by a letter; a track's length named under another rule.
- Version 1.0.6 (Android versionCode 314).

## v1.0.5
**The page's script in parts** (`docs/specs/page-modules.md`): `public/app.js`, 19,579 lines, is
carved into files under `public/app/`, served joined as one script.

- Stage 0 (`v1.0.5-stage-0-groundwork`): the server makes `/app.js` from the parts
  `public/app/parts.txt` lists, in order, kept and sent with an ETag
  (`server/Mandarin.Server/Pages.Script.cs`); without the list, `app.js` is sent as it is. The
  Android app's offline copy is joined the same way when the app is built. For now the list
  names one part, `app.js` itself: nothing the page does changes.
- Stage 1a (`v1.0.5-stage-1a-small-blocks`): ten small blocks before and after the rest of
  `app.js` (the sign-out guard, request limits, the library mark, after-start, UI settings; UI
  Settings, Away from home, the toast lift, power, backup and restore) are parts of their
  own, moved unchanged and in their order: the join's tokens are the old file's.
  `test/page-script.test.js` also compiles each part alone and the join as one script; shown failing
  with one `const` declared in two parts.
- Stage 1b (`v1.0.5-stage-1b-big-blocks`): everything after the core is parts, in its order, none
  over 400 lines; `app.js` is the core alone (10,367 lines).
  - The mini transport (5 parts), the share card (3), the Settings sheet (4), Audio Devices (3)
    and the Library Scanner (2) lose their wrappers: their names move to the page's top. The few
    that would clash there are renamed by scope: `open`, `close`, `when`, `USB` and `status`
    (a browser's own names), `overlay` (both the share card's and Settings'), and the Library
    Scanner's ten names that Audio Devices has too (`pane` → `scanPane` …). The guards that left
    Settings, Audio Devices and the Library Scanner when their elements were missing go: the
    elements are in `index.html`.
  - The streaming-service browser, made once per service, keeps its closure: its album rows and
    its views are functions it calls with `sb`, what its pieces share.
  - The 17 small blocks among them are parts as they were.
  - `npm run names` (`tools/quality/page-names.js`, new, in `npm run gates`): over the parts
    joined and the page's other scripts, no name declared twice at the top, none a browser's own,
    each read somewhere, nothing read that nothing declares. ESLint is told every part's top
    names. Shown failing with a part declaring `close`, a second `scanLoad`, a name read nowhere
    and one declared nowhere; `test/page-names.test.js` (new) holds its verdict.
- Stage 2 (`v1.0.5-stage-2-core`): the core is 33 parts, in its order, none over 400 lines;
  `app.js` keeps only the startup that closed it (`bootstrap()`, 68 lines), and leaves the
  file-length allowance and its exemption.
  - The core loses its wrapper, and so do two big blocks inside it, the search and the labels
    browser; their names join the page's top with no clash (stage 1b renamed the add-ons' that
    would have), but the search's `row` and `openBtn`, which the Library Scanner and Settings
    have: `searchRow` and `searchOpenBtn`. Their guards for missing elements go, as 1b's did.
  - 933 names at the top of 81 parts, none clashing, each read (`npm run names`).
- `test/page-script.test.js` (new): the list and the folder agree, the three joins (server,
  Android, test) agree, and `/app.js` is the join. Shown failing with a script in `public/app/`
  the list doesn't name.
- `test/page-tour.test.js` (new): every screen of the page opened in a browser, at a desktop and
  at a phone, with nothing thrown. Shown failing with a name missing from Music folders.
- `test/backup-page.test.js`: the sealed-backup test waits for the first scan before it opens the
  page, as the test beside it does. A page drawn on an empty library reloads itself once the albums
  come, which broke the test two runs in three.

## v1.0.4
**Downloads in Setup** (`v1.0.4-downloads-in-setup`): the Android app's Downloads page is in
Settings → Setup, before Away from home.

- It was placed before Wall Display in the Settings list; when v1.0.2 moved Wall Display into
  Setup, it fell to the foot of the list, under Updates. Now it is Setup's, and Back from it goes
  to Setup, as its other pages' do (`public/app.js`).
- The app's own pointer (Downloaded albums: "Download settings: Settings → Setup → Downloads."),
  README and the Pages site say where it is now.
- `test/downloads-tile.test.js` (new): with the app's bridge stood in, Downloads is in Setup before
  Away from home and not in the Settings list, opens its page, and Back goes to Setup; a browser
  has none. Shown failing on v1.0.3's page (Downloads after Updates).

## v1.0.3
**Mac support dropped** (`v1.0.3-pull-Mac-support`): Mandarin runs on Linux, in Docker. A Mac
can't be tested here, and a Mac's DAC playback (through Mandarin DAC Bridge) stopped on a user's
Mac in ways that couldn't be reproduced; the Mac's CI jobs also held builds and releases up.

- **Gone**: the Mac install line (`tools/mac/install.sh`), the Mac's builds in each release
  (`mandarin-server-osx-arm64.gz`, `-osx-x64.gz`) and the release job that made them, the Mac
  test jobs in CI, and Mandarin DAC Bridge (no longer offered, built or tested:
  `.github/dac-bridge.sh`, `test/dac-bridge.test.js`).
- **CI runs on a push** (and by hand) only: the pull request runs into main and the weekly run
  existed for the Mac's tests.
- **The server** keeps only Linux's ways: no Core Audio device list (`Local/LocalDevices.cs`), no
  launchd login item for Shut down (`PowerRoutes.cs`; `start_again` is `docker` or `manual`), no
  libSystem or macOS file system calls (`Program.cs`, `Scan/PosixFs.cs`), no BSD `nice`
  (`Cpu.cs`), no Mac build or signing in an update (`Admin/Updater.cs`), Linux only in
  `server/build.sh`. Audio Devices drops its Mac and DAC Bridge notes.
- **A Mac install on v1.0.2** keeps working as it is. Its update from Settings finds no build for
  it and changes nothing. To move: back up (Settings → Backup & restore), install on a Linux
  machine with Docker, restore.
- README and the Pages site: the Install on a Mac sections and the DAC Bridge notes removed; a
  v1.0.3 note says the above.
- The Mac's tests went with it (Core Audio parsing, launchd's Shut down, the engine off Linux,
  Tailscale's engine off Linux); `test/power.test.js` now holds that a Mac's old login item gets
  nothing of its own.

## v1.0.2
**Optional features** (`v1.0.2-optional-features`): the wall display and Shelf each switch off
whole, from Settings → Setup.

- **Settings → Setup → Wall Display**: the wall display's page moved from the Settings list into
  Setup (Back goes to Setup). On by default, as before.
- **Settings → Setup → Shelf** (new): Shelf's switch (`/api/settings/shelf`, `shelfEnabled`,
  carried in a backup's settings). **Off on a new install**: written off when the database is
  first made (`Features.NewInstall`). An install from before v1.0.2 has no setting and keeps Shelf
  on, as it was.
- **Off is off** (`server/Mandarin.Server/Features.cs`, new). Neither part had work of its own in
  the background; what they cost is what their screens ask for. Switched off:
  - `/display` and `/shelf` are a page saying so (`public/display-off.html`,
    `public/shelf-off.html`) with no script, so a screen left open on it asks for nothing more.
    Before, a wall display switched off kept asking for its setting every minute;
  - what only they ask for is refused: the wall display's content (as before) and Shelf's list,
    never made, and one kept for the library let go when Shelf is switched off;
  - a page open as it is switched off goes to that page at its next look, within 30 s;
  - the side menu has no Shelf (`public/features.js`, new), and the wall display no Shelf button.
  Switched on again, each is as it was.
- `test/optional-features.test.js` (new). Shown failing with the code broken: a kept list sent
  while off, `/shelf` always Shelf's own page, the side menu's Shelf left, a new install's Shelf
  left on. The tests that use Shelf switch it on first, as a new install must. `test/settings-desktop.test.js`
  now has Wall Display and Shelf among Setup's pages, Back from each to Setup.
- `public/display.js` is 10 lines shorter (644; its allowance follows).
- The Android app bundles `features.js` for offline, and `test/offline-bundle.test.js` (new) holds
  every script `index.html` loads to both of the app's lists (`build.gradle.kts`, `OfflineSite.kt`):
  each new script had been added to them by hand. Shown failing with `features.js` left out of
  either.

## v1.0.1
**UI tweaks 1** (`v1.0.1-ui-tweaks-1`): the album page's playing track, and the Shelf's order and looks.

- **The playing track has a disc** (`public/nowdisc.js`, new). On an album page, the track the
  selected zone is playing has a small disc between its number and its name, centred in the room
  between them and on the name's line, inside the row's lines; the names don't move for it. It
  turns while the zone plays and stops when it pauses (and stands still with reduced motion). It
  follows the zone: Play now, the next track, a pause. Each row now carries its track's id
  (`data-track-id`, on the line that makes the row, so `public/app.js` stays at 19,582 lines). The
  Android app bundles the new file for offline.
- **The Shelf's order switches** (`public/shelforder.js`, new). The order's name above the shelf is
  a button: **A → Z by artist** (the server's order, as before) or **A → Z by album**, by title as
  the Library wall's Album order reads them (a leading "The", "A" or "An" aside, accents and case
  folded). Both put titles of signs alone first, then those starting with a number, then the
  letters. The album in front stays in front; each device keeps its choice; under Random order it
  says so and doesn't switch. By album, the spines' tabs are the titles' letters. The help (shown again
  after an update) says how: a seventh line, which `test/shelf.test.js` now expects.
- **The Shelf's carousel look is gone**: covers and spines. A device that had the carousel opens on
  the covers. `public/shelf.js` is 15 lines shorter (2,047; its allowance follows).
- `tools/lint/node_modules`, a link to a folder on the machine v0.9.4 was made on, committed by
  mistake, is gone (the folder is git-ignored; `npm run tools` makes it).
- `test/now-disc.test.js` and `test/shelf-order.test.js` (new). Each was shown failing with the
  code broken: the disc not centred; "The" not set aside; the carousel kept.

## v1.0.0
**The release review** (`v1.0.0-release-review`): everything since the audit (v0.9.1 to v0.9.7)
read again before the owner's merge to main. Two faults found and fixed, and a test that raced;
the README and the Pages site say what is new since v0.9.0.

- **Lists that follow the play history went stale after a play** (`LibraryRoutes.Kept.cs`, from
  v0.9.3's kept lists). A kept list was keyed on the copy of the library and the hearts, and a play
  changes neither, so the wall sorted by Most played or Last played, the Played filter, and the
  facets' Played counts came back as they were before the play (a 304 to a page whose copy was
  current), until a scan, an edit or a heart. Now the wall is made afresh whenever its sort or
  filter reads the plays, and the facets are kept apart for "no plays yet" and "some plays".
  `test/library-kept.test.js` plays a track and asks again: it failed on the old code and
  passes now.
- **A renderer's tick came before its rate was kept** (`Renderers/Players.Commands.cs`). When a
  WiiM (or a sound device on Linux) confirmed the rate it was sent, Now playing showed ✓ first and
  the rate was marked verified on Audio Devices after; a page that opened the device's page on
  seeing the tick could still find the rate "profile". The rate is now kept first, then the tick
  shown. Found when `test/renderer-playback.test.js` failed on a busy machine; with a 1.5 s pause
  put before the write it failed every time on the old order, and passes on the new.
- `test/backup.test.js` waits for a restore's restart (half a second after its answer) before
  asking anything more. On a busy machine the next request reached the server as it started again
  ("fetch failed"); with an 800 ms pause put in after the restore it failed every time, and passes
  now.
- **README and Pages**: a "New in v1.0.0" note (the phone and tablet layout, the Android app
  installed over itself, the APK's name, the audit), and why a Mac's install line offers Mandarin
  DAC Bridge: Mandarin's audio engine plays through ALSA, which macOS doesn't have, so the bridge
  plays a USB DAC on a Mac instead; playing it from Mandarin itself is for a later build. The
  phone and tablet layout is a feature of its own (`tools/docs/features.py`), and the Library,
  Search, Labels and Offline notes say where their controls are on a phone or a tablet.
- `tools/docs/features.py`, which writes both feature lists, had fallen behind the README in four
  notes (matches applied from 85%, a Mac's DAC through the bridge, what a backup holds, how an
  update starts again): run, it would have put the old words back. It now holds the README's, and
  joins a note's two paragraphs into one on the site's card.
- Version 1.0.0 (Android `versionCode` 308).
- **The release's own test run set up as CI's** (`.github/workflows/release.yml`). It had no
  poppler and no Mandarin DAC Bridge, which `test/dac-bridge.test.js` plays an album through on CI
  (since v0.9.0, after the last release), so v1.0.0's first release run failed its tests. It now
  installs and builds both as `ci.yml` does. Shown here: with `CI=1` and no bridge the test fails
  as the release did; with the bridge built by `.github/dac-bridge.sh` it passes.
- **The APK reaches main through a pull request** (`.github/workflows/android.yml`). main takes
  changes only through a pull request (the "Protect main and migration" ruleset, since v0.8.44),
  so the workflow's push of `dist/mandarin-android.apk` and `dist/latest.json` was refused, and
  the app wasn't published. It now pushes them to `publish-apk/<version>` and opens and merges a
  pull request into main (no approval is required). That needs Settings → Actions → General →
  "Allow GitHub Actions to create and approve pull requests".

## v0.9.7
**The Android app's file is named Mandarin-Android-0.9.7.apk, and test builds don't wait for a
Mac** (`v0.9.7-apk-name`).

- The versioned APK the build makes, on the test-android pre-release and as the build's artifact,
  is `Mandarin-Android-<version>.apk` (`…-shared-key.apk` when signed with the committed key), in
  place of `musicd-server-android-<version>.apk`. The fixed names the links use stay:
  `mandarin-android-test.apk` (test-android) and `dist/mandarin-android.apk` (main), and the app's
  update check (`dist/latest.json`) is unchanged.
- **The Mac's tests are off the test builds' path** (a trial). GitHub has few Mac runners, and a
  test build waited up to an hour for one, twice: before its merge into migration and again before
  its image. They now run on main, on a pull request into main (before anything reaches a
  release), weekly and by hand ("Run workflow" on any branch); everywhere else the Mac jobs are
  skipped, and a skipped job holds up neither a merge nor the image. CI also runs once per commit
  instead of twice (a pull request shows its branch's run), but for a pull request into main.
- **The Library's filter covers Focus and Sort** (phones and tablets): opened, its field goes over
  them where they float, in ‹'s line; they no longer drop back into a row of their own under it,
  pushing the albums down. On a tablet they sit at the bar's own edge (its 22px), so the field
  covers them whole.
- `test/renderer-playback.test.js` holds the renderer on its first track before reading its queue:
  the fixture's tracks are three seconds long, and on a busy machine the track ran out and the next
  began first (the queue read 2 tracks, not 3). Shown with a 3.5 s pause put in: it failed every
  time before, and passes now.

## v0.9.6
**The touch layout** (`v0.9.6-touch-layout`): on a phone or a tablet, either way round. A desktop
(a mouse) is as it was.

- **A row along the foot of the screen:** Menu on the left, then Home, Library, and Search on the
  right. Home and Library light up on their own screens; a second tap goes back to the top. From an
  album's page, Home or Library closes it first. The row shows on every screen but Now playing.
- **The mini player sits above the row.** Everything that kept room for it (the page's foot, the
  volume sheet, an album's page) keeps room for both.
- **Home has no top bar:** the date and the greeting are at the top of the screen. The menu and the
  glass moved to the row; other screens keep their top bar (Back, Filter, Select, Shuffle).
- **The grid screens** (Library, Random albums, a genre, Listen later, Playlists, Smart Picks, a
  label, an artist) have no top bar's strip: the albums scroll up to the screen's edge, and the
  bar's buttons float where they were (‹ on the left; Shuffle, a label's logo on the right). The
  screen's title is the page's heading, at the top of the grid.
- **The Library:** Focus and Sort move up into ‹'s line, on the right, and say just "Focus" and
  "Sort ⌄" (the order chosen is in the sheet Sort opens); its glass gives way to
  Search in the row, which opens the Library's filter ("starts with") as the glass did, with the
  strip back under the field while it is open. **The Labels list** likewise: #–Z alone on the
  right in ‹'s line, and Search finds a label.
- **Search** opens the top bar again with the field across the whole screen, and the page moves
  down under it, so no result is behind it. While a field has the keyboard up, the keyboard goes
  over the row and the mini player (in the Android app, whose page shrinks above the keyboard,
  they step aside).
- **Offline** is a small sign between Home and Library; a tap says what the matter is, as before.
  **The library scan's progress** is a thin brass line along the top edge of the screen.
- `public/touchnav.js` works the page's own controls (the menu, Home, the Library wall, the search),
  so each does what it did; the app bundles it for offline. `test/touch-nav.test.js` holds the
  layout at phone and tablet sizes, both ways round, and a desktop's. The Offline, Settings and UI
  Settings tests check the phone's and tablet's places for what moved (the Offline sign in the row;
  the top bar's disc measured on ‹; the Library's Focus and Sort in ‹'s line, no glass), and still
  the desktop's.

## v0.9.5
**The Android app installed over itself plays what it was playing** (`v0.9.5-rc1-phone-queue-after-reinstall`).

- After the app was installed over itself, it showed an album from earlier in the day, and played
  it with only that album queued. The app's player starts empty and asks the server for the list it
  had; the server handed back its own queue, the last album played through the server, even when the
  phone had since played a list of its own (a download, the phone's own music).
- Now the server hands back the list the phone last played, at the same track and place, paused.
  A list of its own comes back when the server knows every track in it (a download), and nothing
  comes back when it doesn't (the phone's own music), never the older album. The server keeps the
  same list across its own restart.
- The app tells the server the track ids of downloaded tracks it plays, so a downloaded album comes
  back. `test/phone-resume.test.js` holds all three cases.
- An album opened just after the page loaded could be put back to "Loading…" and drawn again: the
  page, as it started, reopened the album left open before a reload, which by then was the one
  just opened. It now does so only when no album has been opened yet. `test/play-next.test.js`,
  which failed on this about one run in seven (and on `migration` at v0.9.4), passes every time.

## v0.9.4
**The audit's documentation** (`old/audit-b4-main.md` module 5). Nothing changes in use.

- **Every route listed** (D2, `docs/specs/api.md`): 202 routes, each with its method, address, who
  may ask (open, signed in, a signed address, the server's own key) and the file that answers it.
  `tools/api-map.js` writes it from the C# sources, and `npm run gates` fails while it is out of
  date. `test/api-map.test.js` holds every GET it lists to a route the server answers.
- **Comments say what the server does now** (D1). Some 70 still described a Node server standing
  behind this one (work "handed over", a Node server "told" of changes, covers "left to" it); each
  now says what happens. The Node server's own behaviour, where it is kept byte for byte, is in the
  past tense. `server/README.md` says how to read one of its files as it last was.
- **The page's empty catch blocks each say why they do nothing** (D4): storage being optional, an
  abort already settled, an app older than the page. The page scripts now carry no lint
  suppressions, so a new empty one fails the lint. `public/app.js` stays at 19,582 lines.

## v0.9.3
**The audit's performance** (`old/audit-b4-main.md` module 4). The same answers, made
less often.

- **The library's lists are kept once made** (P1, `LibraryRoutes.Kept.cs`):
  - which lists: the wall and its facets, the Shelf, the artists and an artist's albums, genres
    and decades, hearts and Listen later;
  - each was made, written out and hashed for its ETag every time it was asked for, even when the
    page's copy was current; the Shelf is every album in the library, each time it opens;
  - now each is kept for the copy of the library it was made from and the hearts it shows, and
    sent as kept (a 304 while the page's copy is current), marked `X-Mandarin-Kept`;
  - a scan, an edit or a heart makes it afresh, and while the library is being built every list
    is made as before.
- **The Android app's page and stylesheet are kept once made** (P2, `Pages.Kept.cs`), while the
  files they come from are as they were; an update's new files are made once.
- `test/library-kept.test.js` (new).

## v0.9.2
**The audit's code quality** (`old/audit-b4-main.md` module 1). Nearly nothing changes in
use: the server reads and answers requests one way everywhere, and its code is split, renamed
and checked by its build.

- **One way in and one way out for every route** (Q1, `Http.cs`). Each route file ported from
  the Node server had its own JSON body reader (four) and JSON writer (eight), and they had
  drifted. Now:
  - a body is turned down alike wherever it is sent: not JSON, or not an object or an array, a
    400 "Bad JSON"; a charset that isn't a UTF one a 415; past 2 MB a 413. Before, sign-in's and
    playback's routes took a bare string as `{}` and read any charset as UTF-8;
  - every JSON answer carries its weak ETag, is "not modified" for a copy still current and has
    no body for a HEAD. Before, sign-in's, playback's, a download's and the not-found answers had
    no tag;
  - the two sign-in GET routes and `/server-info` answer a HEAD, as Express's `app.get` did.
- **Names from the Node era** (Q7): `Front` is `Server`, `Scan/NodeFs.cs` is `Scan/PosixFs.cs`.
- **The build checks the analyzer rules the code now keeps** (Q3, Q5, Q6, S7;
  `server/Mandarin.Server/.editorconfig`). Breaking any of them fails the build:
  - dead code: unused `using`s (50 removed), private members, parameters;
  - a number parsed or written without a culture (18 fixed, the Sonos metadata's included);
  - an ignored result, a bare `Exception`, a compare by lower-casing (each fixed);
  - SHA-1 and MD5 outside `Fingerprint.cs`, which says what each of the nine uses is for (ETags,
    cover fingerprints, cache names, Qobuz's request signature) and why none protects anything.
- **The three largest server files split along their seams** (Q2): `LibraryRoutes.cs`,
  `Identify/Identifier.cs` and `Admin/Backup.cs`, each now a few files under 400 lines.
- `test/http-body.test.js` (new) sends each refused body to every kind of reader and checks each
  writer's answer.

## v0.9.1
**The audit's tests** (`old/audit-b4-main.md` module 2), the first of the audit's stages
to take a version of its own: one patch version a stage from here (the owner's choice). Nothing
changes in use; the tests reach what they didn't, and wait for what they read.

- The routes no test called, now tested: identification's accept and reject
  (`test/identify-verdicts.test.js`), several albums at once, tracks played before put next or
  at the end, the shortcut's Random Album, the outputs a Sonos room hasn't and the playlist
  routes gone since v0.6 (`test/play-routes.test.js`), Tailscale's sign-out, the update's status.
- A test waits for the state it reads, not a fixed time; a sleep stays only where a test proves
  something doesn't happen in a window, and says so.
- `test/helpers.js`: `until`, a signed-in `/api` client and a server started on the fixture
  library, shared from now on.
- The two tests that asserted one thing on Linux and another on a Mac are a test each.

## v0.9.0
**No Node.js.** Stage 7 part 6 of the move to C# (`old/csharp-migration.md`): the Node
server's code leaves the repository and Node.js the image. Mandarin's server is one program
(`server/`, C#), as it has been behind the scenes since v0.8.50; this release takes away what
stood behind it. Everything the page, the apps and the speakers see is as in v0.8.50.

- **The image** (`Dockerfile`): Debian with ffmpeg, poppler, the Tailscale engine, the audio
  engine, the server and the page (`public/`) — no Node.js, no `node_modules`, no npm stage.
  CI's image check now also fails if Node.js is in it.
- **The repository**: `index.js`, `launcher.js`, `reset-password.js` and `lib/` deleted.
  `package.json` keeps the tests' packages only, as development dependencies (`better-sqlite3`,
  `fast-xml-parser`, `music-metadata`, and `sharp` for `tools/icons`); the tests stay JavaScript
  (`node:test`) and run against the program. `server/build.sh` and `engine/build.sh` read the
  version without Node.
- **The server's paths for a Node server behind it, gone**: starting and waiting for one,
  passing requests on to it (the reverse proxy and its package with it), the version match, the
  work handed over and claimed back, the library's state asked of it, its words to and from
  this server (`/internal/library`, `/internal/cpu/*`, `/internal/tags`,
  `/internal/transcode/prefetch`, `/internal/tailscale`, `/internal/services/played`,
  `/internal/jobs/import`, `/internal/devices/changed`, `/internal/playback/*`), and the
  updater's launcher path and npm run. The server always runs as it ran alone in v0.8.50; the
  `/internal/` addresses the tests use (a scan ended, the taste work, the prune, the services'
  watch, a change made by hand, the hub's revision, MusicBrainz's one timer) stay.
  `mandarin-server config` no longer carries the hand-over's `via_launcher`, `cpu_dsp` and
  `scan_program`.
- **The tests**: the parity suites lose their recording halves (`RECORD_<SUITE>=1`, which asked
  `lib/` live) and are held to what they kept in `test/golden/` alone; `test/golden.js` only
  reads. The last tests that asked `lib/` (the engine, sound devices, identification, label
  logos, Last.fm, loudness, the MusicBrainz pack, the radio's memory, Shelf, similar artists,
  streams, Tailscale) ask the program (`mandarin-server score`, new answers) or the server
  running. The in-app update's end-to-end test (`test/update.test.js`: the page's one Update for
  the server and the Android app, the library and an edit kept across the restart) runs on the
  C# server, which builds its next version to update to (or takes `MANDARIN_SERVER_BIN_NEXT`).
  `test/setup.js`'s Node block (`MANDARIN_FRONT`) is gone, and CI with it.
- **Found and fixed on the way**: Last.fm's similar artists failed on a list of one (its answer
  isn't an array then), and its quarter-second spacing between calls could fall short on a busy
  machine (it is measured on a monotonic clock now). The engine's seek test was tightened after a
  deliberate break slipped past it.
- **Forgot the password?** `docker exec musicd-server /app/server/bin/mandarin-server
  reset-password` (the sign-in page, Settings → Account, the Android app and the site say so).
- **The Mac installer** (`tools/mac/install.sh`) installs ffmpeg and poppler only, and starts the
  server alone; run on a Mac installed before v0.9.0, it brings the files up to date and puts the
  server in Node's place. `tools/tag-report.js` and `tools/tag-from-folders.js` run from a
  checkout now (the image has no Node.js).
- **Docs**: the README and the GitHub Pages site (v0.9.0 on top, the Mac's install by hand, the
  password reset, how it works, development), `server/README.md` (how it runs, alone), the spec.
- **What the server used to hand to the Node server, answered here** (stage 7 part 7): with
  nothing behind it, such a request fell through to "No such endpoint". The album editor's cover
  from an address follows redirects here (https to http too, as fetch did; twenty at most), reads
  an address as a browser does (a space in it), and refuses a picture ffmpeg can't read (422,
  "Couldn't read that image") or one past 64 MB (502, too large). A JSON body sent without a
  length is read to the 2 MB limit (413 past it). A route that fails says why (500 and the error,
  as the Node server's routes did: a stream, a download, a library write with the database held,
  a service's Clean up, status or settings); a cover that can't be drawn is absent (404), as
  before. A merged label let go by a key of any shape: "Not a merged label". Tested in
  `test/nothing-behind.test.js`.
- **A USB DAC on a Mac** plays through [Mandarin DAC Bridge](https://github.com/meltface-80/Mandarin-DAC-Bridge)
  (stage 7 part 7): the Mac's install line offers to add it (`MANDARIN_DAC_BRIDGE=yes` or `no`
  answers without asking; installed already, it is left as it is), and each DAC is a renderer,
  "<DAC> (Bridge)", which the bridge holds, switches to each track's rate and plays bit-perfect,
  sharing it with Audirvana. Mandarin's audio engine plays through ALSA, so a Mac's own sound
  devices, listed but not played since v0.8.49, are no longer offered; Audio Devices points to
  the bridge instead. CI plays a queue through the bridge's fake DAC, end to end
  (`test/dac-bridge.test.js`).
- **The loudness order test** read the order files were measured in from the order their ffmpeg
  stand-ins wrote a line, so files started together could be noted out of order on a busy
  machine; it reads the processes' order now.
- **Security, before main** (the audit, `old/audit-b4-main.md` module 3; tested in
  `test/security.test.js`, `test/backup-sealed.test.js` and `test/backup-page.test.js`):
  - **A backup sealed with a passphrase** (Settings → Backup & restore, 8 characters or more).
    The API keys, the Qobuz and Tidal sign-ins and the server's Tailscale identity go into one
    sealed part (AES-256-GCM, its key from the passphrase by PBKDF2-SHA256, 600 000 rounds). A
    whole database's copy leaves them out too, with what a restore never takes from it (the
    account, the signed-in devices, the signing secret), deleted so they leave no trace in the
    file. Restoring the keys or the whole database asks for the passphrase: without it, or
    with another, nothing changes. Everything else in a sealed backup restores without it, and
    a backup without a passphrase is as before. The list marks a sealed backup; the app sends
    the passphrase with a file (`X-Mandarin-Passphrase`). The page says what a backup holds.
  - Every page that acts (the page, sign-in, Shelf) may be framed only by Mandarin itself
    (`frame-ancestors 'self'`, `X-Frame-Options`), so another site can't steer clicks on
    Settings or Restart. The wall display may still be framed. Every file is taken as the type
    it is named (`nosniff`), and no address is sent to another site (`Referrer-Policy`).
  - A cover from an address in the album editor is never fetched from the server itself or its
    link (loopback, link-local such as a cloud's `169.254.169.254`, `0.0.0.0`). Every redirect
    hop is checked, by the address's name and by what DNS answers for it, and again where the
    connection is made. Addresses on your network are fetched as before.
  - A WiiM's own (self-signed) certificate is taken from a private network's address only
    (RFC 1918, link-local, IPv6 unique local).
  - NuGet's vulnerability audit is on: a package with a known advisory fails the build.
  - The restore routes moved to `AdminRestoreRoutes.cs` (`AdminRoutes.cs` was at its length cap).
  - `sharp` (used by `tools/icons` only, not in the image) is 0.35.5, out of libvips' advisories.

## v0.8.50
Stage 7 of the move to C# (`old/csharp-migration.md`): **Node removed** — the C# server
stands on its own, the last routes move, the launcher and in-app updates are the C# server's, the
tests drive the binary over HTTP, and the image and the repository lose Node. The last v0.8.x; the
owner's merge to `main` is v0.9.0. The parts as they are built:

- **Plan**: the five parts in the spec, each committed on its own, in small steps; a sixth since
  part 5 (the image and the repository without Node, on a branch of its own).
- **The configuration from the environment** (part 1, step a): `Config.cs` reads what
  `index.js` read (`MUSIC_DIR`, `SERVER_IP`, `SONOS_HOSTS`, `UPNP_*`, `INCLUDE_ZONES`,
  `EXCLUDE_ZONES`, `SCAN_INTERVAL_HOURS`, `MUSICDNET_BIN`, the `*_URL` stand-ins, `IDENTIFY*`,
  `LOUDNESS_TICK_MS`, `LASTFM_*`, `LOCAL_AUDIO`, `UPDATE_*`…), with the same defaults, into the
  shape the hand-over carried, so everything the hand-over set up takes it unchanged once no Node
  server is there to hand it over. The tests' stand-ins, which `index.js` took as `createServer`'s
  overrides, come as `QOBUZ_URL`, `TIDAL_URL`, `TIDAL_AUTH_URL`, `TIDAL_IMAGES_URL` and
  `MANDARIN_CONFIG` (a JSON object laid over the whole). `mandarin-server config` prints it;
  `test/config-csharp.test.js` holds it to `index.js`'s names and defaults, name by name.
- **The C# server on its own** (part 1, step b): with `MANDARIN_NODE=0`, or no `index.js` in
  the app's folder, no Node server is started or waited for. Every job is this server's from
  the first request (`Jobs.StartAlone`: the hub, the scans, the services, the update, the
  processor split, set up from `Config.cs` as the hand-over set them up; the speakers found
  last time asked first, as `index.js` asked them), and the library's state is this server's
  own (`Library.State.cs`: the version and the marks moved where the Node server was told of a
  change, so the copy is read again on the next request; the scan's state, the label rules,
  the day and the week on this clock, the address). A database put back from a backup goes in
  at the start (`Admin/Restore.cs`, as `lib/backup.js` did), Restart and Shut down from
  Settings are the program's own, and a restore's restart starts the program again in its own
  process. What no route answers is 404, as Express said it. `test/server.js` (new) starts the
  program alone for a test, as the image will start it; `test/csharp-alone.test.js` (new) holds
  the account, the scan, the library, the pages, the rooms, a heart and `/api/health` to it with
  no Node server anywhere. Behind a Node server nothing changes.
- **The health check** (part 1, step c): on its own, `/api/health` has no `csharp` field (no
  version to match). `mandarin-server --health` asks `/api/health` on `PORT` once, prints the
  answer and leaves with 0 when it was 200, else 1; the image's `HEALTHCHECK` runs it in place
  of `node -e`, and the image's smoke test runs it both ways. `test/csharp-alone.test.js` holds
  both.
- **Playback alone** (part 1, step d): `test/csharp-alone.test.js` now also starts the program
  with a fake Sonos household at `SONOS_HOSTS` and a fake renderer at `UPNP_HOSTS`, and holds the
  rooms (in `/api/zones`, `/api/status` and `/api/health`), the phone's hello, the renderer in the
  device list and as a zone once switched on, and a play on a room: the speaker fetches the track
  from this server's own address. That last found a gap: the install's secret (the `authSecret`
  setting, under which the addresses handed to speakers are signed and checked) was the Node
  server's to make as it started, so alone nothing it signed was vouched for. `Auth.Secret.cs`
  makes it at the start when none is there, as `lib/server/auth.js` did. Part 1 is complete.
- **The last routes** (part 2). On its own, what no route answers is not there as Express said it:
  an `/api/` address as JSON (`{ error: "No such endpoint: GET /x" }`), anything else
  finalhandler's page. The tag readers' check (`/api/tagcheck`, `/api/tagcheck/report`, v0.8.13)
  goes with the Node reader: the C# reader is the reader, so the Library Scanner page's "New tag
  reader check" panel and its Copy report button are gone (the Node side stays until part 5).
  `mandarin-server reset-password` does what `reset-password.js` did (the account removed, every
  device signed out, while the server runs; `docker exec musicd-server
  /app/server/bin/mandarin-server reset-password`); the Node script and the hint on the sign-in
  page stay until part 5. Settings → Updates' `mac_node_only` is gone (never true with the C#
  server in front). Alone, `POST /internal/library/changed` from this machine with the front key
  makes the server read its copy again, for a test that changed the database by hand (part 4), and
  the tests' `/internal/playback/revision` holds. A renderer's event (`NOTIFY /upnp/event/…`)
  says it was answered by the C# server, as it has been since v0.8.49. Covers in CMYK or with a
  profile of their own, and placeholders where ffmpeg can't draw text (a static ffmpeg, some
  Homebrew builds), were the Node server's to draw: alone they are drawn as ffmpeg reads them,
  without the profile, and the placeholder without its words, until the owner decides (the spec's
  section 6). `test/csharp-alone.test.js` holds each.
- **The update, with no launcher** (part 3). On its own, an update from Settings is the C#
  server's whole: GitHub asked, the release's bundle downloaded and checked (its `package.json`
  names it; no `index.js` is looked for), its own program of the new version fetched, checked and
  put in place of the file it runs from, the bundle's files laid over the install (never the
  data; no `npm install`), and the server started again from the new file in its own process, as
  Restart from Settings starts it — no `launcher.js`, no `.update/READY`, no code 75. Behind a
  Node server the launcher's way stays until part 5. The image's `CMD` already runs the server
  under tini and the Mac's launchd item already runs the binary; both lose their Node pieces in
  part 5. `test/update-alone.test.js` (new) runs it for real from a copy of the program in an
  install of its own, the new program a stand-in that writes down how it was started.
- **The tests drive the binary** (part 4). The tests that started the Node server
  start the program alone through `test/server.js` (its `createServer` takes `index.js`'s options
  as the environment; what a test reached into the Node server for, it has from the database file
  or over HTTP; the program's log is kept for a test that reads it). Moving them found three things
  the program alone answered differently: a deep link (`/library`, an album's address, a folder's
  redirect) was the not-found page, because the not-found route claimed every address without a
  file extension before the page could (it stands where the Node server's catch-all stood now);
  a stream with a rate, depth or gain the server won't make, or of a track or file that isn't
  there, fell through to the not-found page where the Node server said 400 or 404 (`Streams.cs`
  says them alone, and reads a gain written as a list of one, `?g[]=-3`, as that gain, as
  Express read it); and a cover that can't be had was the same, where the Node server answered an
  empty 404 (`Images.cs`). `test/pages-csharp.test.js`, `test/loudness.test.js` and
  `test/covers-csharp.test.js` hold each, on the program alone. And Rescan library answered
  with no services after it, where the Node server named the ones signed in with their import on
  (Qobuz, Tidal) as it set them going; it names them now (`test/qobuz.test.js`).
  The suites that compared the two servers side by side hold the C# server to a recording of the
  Node server's answers (`test/golden/`, made again with `RECORD_…=1` while `index.js` is still
  here). That found one more, from stage 6: a renderer or sound device hidden, or switched off,
  while it played was let go but never sent Stop — the route writes the switch first, and the
  hub's player refuses one switched off, so the Stop never went; the Node server stopped it before
  writing. It is stopped now, as there (`Renderers/Players.cs` `LetGo`,
  `test/devices-csharp.test.js`). And a JSON body that can't be read, sent where no route takes
  it, is refused as Node's `express.json()` refused it ahead of every route (400 `Bad JSON`; 415
  for a charset it can't read; 413 past 2 MB sent in chunks), not "No such endpoint"
  (`Pages.NotThere.cs`, `test/csharp-alone.test.js`).
  The recordings (`test/golden.js`): the library's screens, files, covers, conversions and
  downloads; Audio Devices' writes; playback; the services' rows, import, sign-in and streams. What
  follows from the machine is kept by rule rather than as it was recorded — a file's length (another
  ffmpeg makes the fixtures a few bytes apart), ETag and Last-Modified from the file, the Node
  server's ffmpeg arguments run again here with or without soxr, a cover's hash from its address,
  SQLite's ids as keys, times as days from now — so each holds on Linux, a Mac and CI's static
  ffmpeg alike. The processor split (`test/cpu-alone.test.js`, new), Restart and Shut down
  (`test/power-csharp.test.js`), the update's refusals (`test/update-alone.test.js`) and which
  server answers what (`test/front.test.js`) are held on the program alone; what only the Node
  server did (its hand-over, its launcher) is run while it is there and goes with it. Two test
  helpers were made sturdier on the way: a restart waits for the program's first scan
  (`test/server.js`), a test that times out leaves no server holding its port, and a browser call
  that is never answered fails by its name. CI's Node-alone job is gone.
- **The tests on the program alone, and what they found** (part 5). The suites that still asked
  `lib/`'s modules no longer need them: the parity suites (Sonos, renderers, extras, identify,
  share, backup, write-ups, art search, streams, scan, database, conversions, AutoEQ) hold the C#
  program to a recording of the Node server's answers (`test/golden.js` `answers()`: in full where
  small, a short sum of each 32 cases otherwise), the tag reader to `music-metadata` itself
  (`test/tag-oracle.js`), and the waveform to the Node server's rule kept in the tests
  (`test/waveform-rule.js`); some forty unit tests ask the C# server's own rules through
  `mandarin-server score` (new answers in `RulesCommand.cs`: mounts, versions, a SOAP call sent,
  label names, what a phone plays, the processor split and where each kind of process starts, home
  and away addresses, what an install can do, a device register script, the SSDP Sonos check, a
  backup's server part with a phone's id remapped) or through the server running (the library's
  safety, its folders, dates and names, the watch, the household read past a player that hangs, a
  renderer seen lately; Shut down on a Mac with a stand-in `launchctl`; Restart and Shut down
  refused over Tailscale). Tests of what only the Node server did go with it (its hand-over and
  updater, the tag check, its own processes). Found on the way and fixed:
  - the library's one-time upgrades (album keys with their folder, names from folders for untagged
    tracks, disc folders' numbers) were made by the Node scanner each time it started, and never by
    the C# program alone; `Scan/Scanner.Migrate.cs` makes them before a scan, marked done as before;
  - an album edit made or dropped rewrote `album-edits.json` only through the Node server, so
    without it a database that had to start over lost the edits made since; the C# server writes it;
  - a scan read as ended on `/api/status` before the library had been read again after it, so a page
    polling Rescan could fetch the albums from before; a scan is under way until that read is done;
  - `/api/cpu` said DSP was no longer in use while its split was still in place (from the hold's
    end until its timer re-decided, longer on a busy machine); it reports the DSP the split was
    decided with (`Cpu.cs`; the placement rule moved to `Cpu.Place.cs`).
  The Node server's scanner as a fallback (`Scans.cs`) goes, and `tools/identify-report.js`,
  `identify-probe.js` and `artist-report.js`, which ran `lib/` with the image's Node.

## v0.8.49
Stage 6 of the move to C# (`old/csharp-migration.md`): **playback moves to the C# server,
whole** — the rooms, the queue, grouping, the radio, the phone as a zone, Sonos, UPnP renderers
and sound devices on this computer — each part held to the Node server's own answers and command
order. After it the Node server does nothing (stage 7 removes it). The parts as they are built:

**Fixed after the merge (#209): no sound anywhere without `SERVER_IP`.** With no `SERVER_IP`
set, as in the Docker install, the C# hub handed every speaker and phone `http://127.0.0.1:3500/…`
for the music: Sonos rooms took the queue and played nothing, and the phone showed the album with no
sound. The Node server's `lanAddresses()` reads this machine's network interfaces when it is given
none (`os.networkInterfaces()`, its default); the C# copy read none, so its answer was always
loopback. It reads them now (`Playback/Topology.cs`), which also brings back the search for speakers
from every LAN interface, a renderer's event address and the phone's away-from-home address over
Tailscale. Every test pinned `SERVER_IP` to 127.0.0.1, so none saw it; `test/stream-address.test.js`
holds both servers to the rule with none set (the queue and the phone's track on this machine's LAN
address, and the audio fetched from there), and `test/sonos-csharp.test.js` compares the two
readings of this machine's own interfaces.

- **The hub, the queue store, the phone as a zone, history, the radio and the play routes**
  (part 1): the zone hub (`lib/sonos/zones.js`: one state per zone, the revision the long polls
  wait on, the three hooks — a track started, one played long enough to count, the queue near its
  end — the kept queues put back after a restart), the phone (`phones.js`: hello, the commands long
  poll, the report with the phone's own list, its USB DAC and its volume steps, every command), the
  queue store (`queue-store.js`: the same `queue:<id>` rows, the same debounce and position writes,
  so a queue one server kept is put back by the other across an update), the items (`playback.js`:
  signed addresses, DIDL, each track's gain, the prefetch), history and the radio (`features.js`'s
  playback half: a play into `plays` with its album's id, Listen later's album coming off the
  list, Random Album Radio with its six-month memory and 60-day preference), and every playback
  and phone route (`api-playback.js`, `api-phone.js`: the gate, the name overlay, now playing and
  its badge, Random Album, the history-to-queue routes, `/api/radio`) — in C#, answered from this
  server's first request wherever it holds the new job `playback`. Playing a Qobuz or Tidal album
  from its browser plays through the hub here too, the Node server no longer asked
  (`/internal/playback/play` stays for an older C# server). `server/Mandarin.Server/Playback/`
  (`Hub.cs`, `Hub.Commands.cs`, `Phones.cs`, `Phones.Report.cs`, `Phones.Commands.cs`,
  `QueueStore.cs`, `Items.cs`, `Item.cs`, `Tracks.cs`, `History.cs`, `NowPlaying.cs`,
  `Register.cs`, `ZoneState.cs`), `PlaybackRoutes.cs`, `PlaybackRoutes.Commands.cs`,
  `PlaybackRoutes.Play.cs`, `PhoneRoutes.cs`, `ServiceRoutes.Play.cs`. The Node server's part is
  the hand-over only (`lib/server/playback-handover.js`, new): its hub never starts where the C#
  server names the job, and starts after all at a hand-over that leaves it out or when none comes;
  the hand-over's `config` carries what the hub was set up with (the Sonos hosts, the server's
  address, the include and exclude lists, the renderer hosts, multicast, the offline wait, local
  audio). Sonos rooms (part 2) and renderers (part 3) are stubbed meanwhile: a Sonos id is refused
  as an unavailable room. Tests: `test/playback-csharp.test.js` (new): the same requests to this
  suite's server (behind C#) and to a Node server alone in a child process, for a phone zone, every
  answer and refusal compared as JSON — hello, the lists, playing and controlling, the report and
  now playing, the badge's every word, transport, queue and volume commands in order, the phone's
  volume steps, the radio switch and its memory, away from home, the phone's own list, the queue
  handed back with a hello and the kept row in the database, and the queue kept across a restart
  of the C# server. `test/radio-memory.test.js` and `test/queue-moves.test.js` pass through C#;
  the suites that drive the fake household (`test/phone.test.js` among them) wait for part 2.
  Split for the length gate: `Jobs.Internal.cs` (the internal routes) out of `Jobs.cs`,
  `ServiceRoutes.Play.cs` out of `ServiceRoutes.cs`.
- **Sonos** (part 2): the player (`lib/sonos/device.js` and the sending half of `soap.js`: a
  keep-alive pool of four, the SOAPACTION header, the ten-second timeout, one retry on a
  connection the player closed, every failure one UPnPError), discovery and the household
  (`topology.js`: M-SEARCH from every LAN address, the seeds and the players that answered last
  time asked first, the household from any one player — the first known alone, then the rest at
  once — the models fetched, the signature, `sonosKnownHosts` kept as the Node server kept it),
  and the Sonos half of the hub (`zones.js`: the three loops — discovery every minute, the
  household every thirty seconds, the poll every second with the watched, playing and
  every-fifth rule — the group read into the zone's state, the volumes, the queue read from the
  speaker and kept until its UpdateID moves, enqueue in the Node server's exact order, sixteen
  tracks a round trip and one at a time on older firmware, each command read back promptly,
  `playFromHere` read back before answering, every queue edit, the play modes, volume and mute,
  pause-all, grouping and ungrouping, moving music between any two kinds, a room's queue planned
  again for its levelling) — in C#. With them the rooms' part of `/api/status`, `/api/health`'s
  rooms and a speaker's own address for a cover (`Images.cs`) are the hub's, and Sonos rooms and
  phones go into the device register from the hub (`devices.js` `syncKnown`, every ten seconds
  and at a phone's hello), so a phone's page in Audio Devices is there; a device write's effects
  (a phone told its DSP or levelling, a room's queue planned again) are the hub's too
  (`DeviceRoutes.cs`). `Playback/SonosDevice.cs`, `SonosTopology.cs`, `Hub.Sonos.cs`,
  `Hub.SonosCommands.cs`, `Hub.Register.cs` (new); `POST /internal/playback/revision` for the
  tests (the hub's change counter set). Tests: `test/playback-csharp.test.js` extended — a fake
  household for each server, and after each scenario (played to, every transport command, the
  queue added to, moved, played from, cut and cleared, the play modes, volume and mute, a
  stopped room, pause-all, grouping and ungrouping, music moved from the phone to a room and back)
  the commands each speaker was sent compared action for action, as well as every answer;
  `test/e2e.test.js`, `test/queue-screen.test.js`, `test/play-next.test.js`,
  `test/sonos-restart.test.js`, `test/now-playing-restart.test.js` (its counter set through the
  internal route where C# holds playback), `test/phone.test.js` whole, `test/dsp.test.js`,
  `test/stream.test.js` and `test/playlists.test.js` pass through C#. The suites that bring a
  renderer (`queue-stopped`, `audio-devices`, `devices-csharp`, `renderers-csharp`,
  `local-output`) wait for parts 3 and 4.
- **The renderers** (part 3): the UPnP players (`lib/renderers/players.js`: the queue kept here,
  `jump`, the next track armed once its file is complete — the conversion's state, a prefetch
  when it has none — the device that ignores SetNextAVTransportURI noticed and started by hand,
  three stops before a track ever plays reported rather than looped, shuffle's played set and
  loop, the poll with the track found by its URI, the LinkPlay check of what a WiiM is really
  playing, GENA subscriptions renewed in time and `NOTIFY /upnp/event/:id` answered before the
  gate, the target a stream is planned to — the profile's effective chips, ffmpeg's 32-bit, the
  DSD mimes, the zone's DSP — `replan`, `restore`, `drop`, every command and the fixed-volume
  rule), discovery (`discovery.js`, `ssdp.js`, `linkplay.js`: M-SEARCH for MediaRenderer from
  every LAN address, Sonos answers left aside, the location cache and its ten-minute re-check,
  a known renderer that missed a round checked directly, the Sink read, LinkPlay's probe —
  https then http, the certificate unverified — and the seeds), the device list's model
  (`devices.js`: the scan every minute, `json`, `list`, `get`, `online`, `enabled`, `forget`) and
  with it `GET /api/audio-devices`, a device's page, Look again and Forget, the switch
  (`enabled`) and the radio on a PATCH, and the away-from-home rule — in C#, the hub's. A device
  write's every effect is the hub's now (a renderer switched off or hidden while playing stopped
  and let go, its queue planned again for its DSP or levelling), so the Node server is no longer
  told of one. `Renderers/Players.cs`, `Players.Poll.cs`, `Players.Commands.cs`, `Renderer.cs`,
  `Discovery.cs`, `Ssdp.cs`, `GenaClient.cs`, `LinkPlay.cs`, `Devices.cs`, `Playback/SoapHttp.cs`
  (the sending half of `soap.js`, shared with Sonos), `Playback/Hub.Upnp.cs`,
  `UpnpEventRoutes.cs`, `DeviceRoutes.Read.cs` (new). Tests: `test/renderer-playback.test.js`
  (bit-perfect and gapless, SetNext ignored, the next file waited for, transport, the queue,
  volume, shuffle and loop, upsampling, DSP, events, fixed volume, DSD, a restart) and
  `test/audio-devices.test.js`'s renderer half pass through C#, with `test/devices-hide.test.js`,
  `test/queue-stopped.test.js` and `test/renderers-csharp.test.js`; `test/devices-csharp.test.js`
  holds the switch and the radio to the Node server's own answers and rows too, and a renderer
  hidden while playing to a Stop on the fake device. `test/local-output.test.js`'s end-to-end
  half waits for part 4.
- **Sound devices on this computer** (part 4): the engine's driver (`lib/local/engine.js`:
  Mandarin's audio engine found in the same order — `AUDIO_ENGINE_BIN`, the image's, the one
  downloaded into the data folder, each asked for `protocol 1` — fetched once in the background
  where the image lacks it and that is allowed, checked against its SHA256SUMS, and driven over
  its stdin and stdout as before: the commands, the events — `pos`, `format`, `ended`, `xrun`,
  `error` — what it was given mapped back to the track the player knows, the gain on the audio
  taper, the engine on playback's own core at a raised priority where the system allows, `halt`),
  the device list (`lib/local/devices.js`: ALSA's cards from `/proc/asound` and `/dev/snd` with a
  USB DAC's own rates and depths, a Mac's outputs from `system_profiler`, the id from the name,
  `hw_params` for the verified tick) and the scan every half minute into the register
  (`devices.js` `scanLocal`, with the list's `local` counts) — in C#, the hub's. A sound device's
  volume is kept in the register (`local_volume`) and its queue put back after a restart, stopped,
  as before. `Local/AudioEngine.cs` (grown out of `HealthRoutes.cs`), `Local/EngineOutput.cs`,
  `Local/LocalDevices.cs`, `Cpu.Engine.cs` (new). Not ported, as planned: `lib/local/output.js`,
  the ffmpeg sink a device was played through before the engine — a Mac's sound devices are
  listed and not played from this server (the Node server plays them until stage 7 decides). The
  hand-over carries a test's own device list (`local_devices`), so `test/local-output.test.js`'s
  end-to-end half passes through C# with a `file:` device played by the engine; the Node-alone
  run is unchanged.
- **What was left, and the Node hub idle** (part 5): the wall display's content takes the zone's
  track from the hub here (`/api/display/content`; `POST /internal/playback/now` is no longer
  asked — it stays, with `/internal/devices/changed` and `/internal/playback/play`, for an older
  C# server). With it nothing of playback is the Node server's where this server holds the job:
  its hub never starts, its device scans never run, and it answers nothing a page or a speaker
  asks of playback. A speaker asking for a stream or a cover by its own address, unsigned (a
  queue made before an update), is vouched for by the hub here (`Streams.cs`, `Images.cs`): the
  Node server no longer knows the speakers and would turn it away. The hub never holds a thread
  waiting on the library's copy (now playing, a play recorded, a queue rebuilt for another player,
  the kept queues put back): each is asynchronous, so a busy machine with few cores can't be
  starved into a hang — CI's runners were. The device list and its routes came with part 3, the rooms' part of
  `/api/status` and `/api/health` with part 2. `test/housekeeping-csharp.test.js` holds
  `/api/status` to the Node server's own answer with the rooms' part set aside (the Node hub
  being idle, it counts none) and the display's content to the hub's track.
- **The suite, steady and quicker.** A phone's report that brings a USB DAC (or takes it away) is
  answered once its queue has been planned again, so the app's next poll has the new queue (the
  replanning had been left running after the answer, and a poll straight after found nothing).
  The parity test for the Sonos rooms compares a room's state until both hubs have read it, never
  once (each reads its room on a timer of its own), and reads the room paused before moving its
  music back to the phone (the fixture's tracks are three seconds long). A test's request to a
  server fails after a minute and a half naming its address (`test/setup.js`), so a server that
  never answers is a failure with a name rather than a file held to its five-minute timeout. CI
  deals the test files out to three Linux jobs and two Mac jobs (`npm run test:shard`, node's
  `--test-shard`) and keeps the .NET packages between runs: the whole run takes the time of a
  part. Two more races found by the first sharded run: the server takes its port with a few
  tries over five seconds (`lib/server/listen.js`, new) rather than failing on the moment the one
  before is still letting go of it (a restore's restart; the in-app update's restart has the same
  shape at home); and a scan made by the C# program is given once the program has gone, never
  while it still holds the database (a database replaced underneath it read "disk I/O error" on
  a Mac). And a test file that fails in CI is run once more on its own (`.github/retry-failed.sh`):
  a pass then is a warning on the run naming the file, a race on a busy runner to fix in its turn;
  a failure again is red. The re-run's first catch was no race: a page's `Last-Modified` from the
  C# server (`Pages.cs`, a backup's download too) is now the file's time rounded to the
  millisecond first, as Node's `fs.Stats` gives it and `sendFile` sends it, so a file written at
  .9995 s is the next second from either server.

## v0.8.48
Stage 5 of the move to C# (`old/csharp-migration.md`): **everything the Node server still did
but play moves to the C# server**, part by part, each held to the Node server's own answers and
writes. After it the Node server is playback and nothing else (stage 6 moves that; stage 7 removes
Node). The parts as they are built:

- **The database** (part 8): made and brought up to date by the C# server, as the Node server made
  it, statement for statement: its tables and indexes, the columns added since a table first
  shipped, a database made by something else moved aside (`musicd.old-<ms>.db`) and what is worth
  keeping carried over, the album edits read back from `album-edits.json` or written there, and
  Smart Picks' and the radio's tables. The C# server does it before it starts the Node server, and
  the Node server asks it again as it opens the database (`mandarin-server db`), so a backup put back
  is brought up to date by C# too. `server/Mandarin.Server/Schema.cs` (new), `Program.cs`, `Front.cs`.
  The Node server's part is the hand-over only: `lib/library/db.js` asks the program when the C#
  server that started it has it (`MANDARIN_SERVER_DB=1`), checks the tables have what it needs, and
  only then leaves out its own; `lib/server/features.js` makes none of its tables then; a Mac on
  Node alone, an older C# server or a program that fails, its own code as before. Tests:
  `test/db-csharp.test.js` (new): a new database, one from before the added columns, one made by
  something else, one from a newer version, and `album-edits.json` both ways, each made by the C#
  program and by `lib/library/db.js` from the same start and compared file for file; through the
  server, the Node server's database is the program's, and with a program that fails its own.
- **The pages** (part 7): the sign-in page (`/login`), the wall display's page (`/display`), and the
  page for any other address it opens (a deep link, the Android app's form of it too), sent by the C#
  server as the Node server sent them (the same file, tag and caching); a folder of the page's files
  asked for without its slash is sent there (301), as before. `/api/health` (Docker's health check)
  by the C# server too, field for field: the rooms found and how bringing the C# server to the Node
  server's version went, as the Node server says them with its state; the library's count, ffmpeg,
  the conversions under way and the audio engine there. `server/Mandarin.Server/HealthRoutes.cs`
  (new), `Pages.cs` (a page's tag now gives its time to the nearest millisecond, as Node's does:
  Shelf's page's tag changes once), `Program.cs`, `Library.cs`, `Transcoder.cs`. The Node server's
  part: two fields more in `/internal/library` (`rooms`, `csharp_update`). Tests:
  `test/pages-csharp.test.js` (new), each page, deep link, redirect and `/api/health` held to the
  Node server's own answer; `test/front.test.js`'s pins moved on to C#.
- **The phone's download lists, what was left** (part 3): a streamed album's download list (its
  tracks planned as FLAC, as before; the phone is then refused each one, as before), a track whose file
  is gone from the disk (404), and the phone's albums or offline plays sent as something that can't be
  read as a list (Express's own 500 page, as in the image), all answered by the C# server now. A
  download refused for a streamed track says "can't" with its apostrophe, as the Node server wrote it
  (`\u0027` before). `DownloadListRoutes.cs`, `Downloads.cs`. Tests: `test/library-front.test.js`'s
  download checks, each of these held to the Node server's own answer.
- **Last.fm, what was left** (part 6): its routes moved in v0.8.26 and its pictures in v0.8.34, but
  they waited for the Node server's hand-over, which brought Last.fm's address and the environment's
  key. The C# server now has both from its own environment (`LASTFM_URL`, `LASTFM_KEY`, the same
  container) from its start, the Node server's word taking over when it comes (the tests' stand-in),
  so a Node server starting again no longer takes Last.fm with it for a moment. `Jobs.cs`,
  `LastfmRoutes.cs`. Tests: `test/lastfm.test.js`, a C# server in front of a stand-in that hands
  nothing over, answering Last.fm from its own environment, the stand-in never asked.
- **The in-app update and the processor split** (part 4). Settings → Updates is the C# server's once
  the Node server hands it over (the job `update`): the status, Check now, Install and the check every
  twelve hours, as the Node server made them, with the same words for each refusal (GitHub turning the
  check down, no update, a download that fails, a bundle that isn't Mandarin's). An install fetches
  and checks the C# server of the new version first and stops with nothing changed if it can't be
  had, as before; then the bundle is staged for the launcher and the Node server asked to start again,
  on which the launcher lays the new files in and the new Node server asks this program to start again
  from its new file, as before. `server/Mandarin.Server/Admin/Updater.cs` (new, `lib/updater.js` and
  `csharp-update.js`'s `prepare` rule for rule), `UpdateRoutes.cs` (new), `Jobs.cs`. The processor
  split (which cores playback keeps, the rest for everything else; two for playback while DSP
  converts and ten minutes after) is decided by the C# server now (the job `cpu`), from the same rule
  as `lib/cpu.js` and counting both servers' DSP conversions, and sent to the Node server, which
  follows it for playback's own processes (the audio engine, its decoder) and tells the C# server of a
  DSP conversion it makes itself; `/api/cpu` (Settings → Library Scanner) answers from that decision.
  `Cpu.cs`, `PowerRoutes.cs`, `Transcoder.cs`. The Node server's part is the hand-over: `update` and
  `cpu` in `FRONT_JOBS`, its own update checks not started once handed over, where GitHub is asked
  and whether it runs under the launcher said in the hand-over's settings (`index.js`,
  `lib/server/api-playlists.js`), and `lib/cpu.js` following a split given to it (`follow`,
  `unfollow`, `tellDspTo`). Tests: `test/update-csharp.test.js` (new): a stand-in GitHub, the server
  through the C# server on a copy of the app and of the program, every refusal word for word, then an
  install staged under the launcher with the program of the new version in place first and the Node
  server asked to start again with 75; without a launcher, the files laid in. `test/cpu.test.js`: the
  C# server's decision held to `lib/cpu.js`'s for the same cores, followed by the Node server, both
  moving when DSP takes and gives back its second core.
- **Audio Devices, the writes** (part 1). What you change on a device's page in Settings → Audio
  Devices is written by the C# server now: its name, hidden, sharing (a phone's), output (mode, bits,
  volume), DSP, Volume Levelling and the rates, depths and DSD you tick, each checked and written as
  the Node server wrote it, in the same order and with the same words for a refusal (a write made
  before a refusal stays, as before). The Node server is then told, so what each write did there
  still happens (the name everywhere, a renderer's or sound device's queue planned again with its
  new DSP or levelling, a phone told its own, a Sonos room's queue planned again, a device hidden
  while on switched off and let go), and answers the device as its page shows it, which the C#
  server sends on. Switching a player on or off and the radio stay the Node server's until playback
  moves (stage 6), as do the list, a device's page, Look again and Forget. Away from home, only the
  phone the app is on, by the Node server as before. `server/Mandarin.Server/DeviceRoutes.cs` (new),
  `LibraryRoutes.cs`; the Node server's part is the hand-over (`lib/renderers/devices.js` `changed`,
  `registry.js` `refreshName`, `index.js` `/internal/devices/changed`). Tests:
  `test/devices-csharp.test.js` (new): every write and refusal made from the same row through the
  C# server and by the Node server itself, the rows and answers compared; the Node server's effects
  seen.
- **Library housekeeping** (part 2). The library scans are the C# server's to start whatever reads
  the tags: where it is trusted with them (the tag check passed, or `TAG_READER=csharp`) its own
  program scans, as since v0.8.34; where not (`TAG_READER=node`, or the check still to pass) each
  scan it starts (its timer, the music folders' watcher, Rescan, Reindex, a folder added) is made by
  the Node server's own scanner at its ask, which says how it is going line by line, as the program
  does. Before, the scans stayed with the Node server then, with Rescan, Reindex and the music
  folders' routes. `/api/status` (what the setup screen and the pages poll) is the C# server's: the
  library's part from it (the scan's state, the music folders, the count, whether the data folder is
  a Docker volume), the rooms' part as the Node server says it with its state. Clean up (Settings →
  Library Scanner): what could go counted by the C# server — the albums whose folder has gone from
  the disk, and each service's — and the music folders' kind made there (the albums removed with
  their edits, hearts and Listen later, the Node server's copy read again; a service's kind the C#
  server's since v0.8.44); each refusal in the same words. The wall display's content: the zone's
  track asked of the Node server, the artist's photos (MusicBrainz for the act, FanArt.tv for the
  pictures, kept a week), the album's write-up, the artists' stories and more by the artist from the
  C# server. `server/Mandarin.Server/HousekeepingRoutes.cs` (new), `Scans.cs`, `ScanRoutes.cs`,
  `LibraryChanges.cs`, `Services/Rows.cs`, `WriteUpRoutes.cs`, `Jobs.cs`. The Node server's part is
  the hand-over: the scans handed over whatever the tag reader, whether the program is trusted said
  with it, its scanner at the C# server's ask (`index.js` `/internal/scan`), a zone's track
  (`/internal/playback/now`), the rooms' part with its state, and Clean up's word
  (`lib/server/api-library.js`). Tests: `test/housekeeping-csharp.test.js` (new): `/api/status`, the
  counts, Clean up and the display's content held to the Node server's own answers; a folder gone
  from the disk counted and cleaned; with `TAG_READER=node`, the scans started by the C# server and
  made by the Node server's scanner, the library the same as its own scan makes; `test/front.test.js`
  and `test/scans-csharp.test.js` brought up to date.
- **A speaker's cover** (part 5, in part). A Sonos speaker fetches a cover by its own address, with
  no sign-in and no signature; the Node server's gate knows its speakers and lets them through. The
  C# server now does the same: the speakers' addresses come with the Node server's state, and a
  cover one asks for is sent by the C# server like any other. `server/Mandarin.Server/Images.cs`;
  `index.js` (`speakers` with the state). Tests: `test/covers-csharp.test.js`, a cover asked for
  from a speaker's address and from a stranger's, each answered as the Node server answers it. The
  pictures in another colour space than sRGB (CMYK, or carrying a profile of their own) still go to
  the Node server to draw, as before: drawing them the same needs the colour maths libvips does, and
  how to have that in the C# server is put to the owner (`old/csharp-migration.md`, part 5).
- The Android app for this version is 0.8.48 (version code 248). Nothing in it changed.

## v0.8.47
Stage 4.4 and 4.5 of the move to C# (`old/csharp-migration.md`): **Qobuz and Tidal are the
C# server's, whole**, handed over as the job "services". Signing in and out, Tidal's token, playing an
album from their browser and their streams join the catalogue, the rows and the import moved before.
With the C# server in front and the services handed over, the Node server doesn't ask Qobuz or Tidal
for anything, refresh a token or make a service's stream: for a service album it plays the library's
tracks, as for an album of your own. (Before the hand-over, in its first seconds, it makes them as it
always did, so nothing a speaker asks for meanwhile goes unanswered.) Each is held to the Node server's own answer, write and bytes.

- **Signing in** (Settings → Services): Qobuz with your username and password, asked of Qobuz once,
  the token kept and never the password; Tidal with a link and a code, Tidal asked every few seconds
  until you have signed in on tidal.com, the code expires or you let it go, then your account, name
  and subscription kept. Turned down in the services' own words, as before. Signed in with the
  import switched on, your favourites are brought in at once, by the C# server.
- **Signing out** and Disconnect: a Qobuz play under way reported over first, the account let go.
- **Settings → Services signed out** (`GET` and `POST /api/settings/<s>`), a Tidal sign-in under way
  among it.
- **Tidal's token** is refreshed by the C# server alone: when it is due within the minute, before the
  request; when Tidal turns it down, then the request asked once more; one refresh at a time, the
  others waiting for it; the refresh token kept when Tidal sends none. A refresh Tidal refuses is
  said as before. An import or a favourites' watch is now made whole by the C# server however the
  token stands (v0.8.45 left a step to the Node server for it).
- **Playing an album from the browser** (`POST /api/qobuz/play`, `/api/tidal/play`): its rows
  written by the C# server (asked of the service each time, as before), then its tracks played by the
  Node server's playback, the album or one track of it, now, next or at the end.
- **Their streams**: a Qobuz or Tidal track a speaker, a streamer or the phone fetches is fetched,
  copied or converted by the C# server, into the same transcode folder, under the same name, with the
  same ffmpeg arguments: as it comes where the service already sends what was planned (or less, for
  Sonos: never upsampled), converted like a file otherwise (with a ReplayGain, a zone's DSP, 32 bits
  where taken). Qobuz: one signed ask per track for the format the device takes and the account
  allows, and every play reported (Start as a device starts fetching, End when the next starts, it
  has played through, or you sign out). Tidal: its playbackinfo, CD from one address, hi-res from
  MPEG-DASH, its pieces fetched one after another and fed straight to ffmpeg (no address of the
  server's in between); an account Tidal answers a hi-res ask with CD for is asked for CD from then
  on, until a setting is written; and the rows corrected to what Tidal really streams. The next
  tracks made ready behind the one playing are made by the C# server too. Signed out, nothing of a
  service streams, made already or not.
- **The search from Home**: Qobuz's and Tidal's albums and artists beside the library's
  (`GET /api/search/external`), asked by the C# server.
- `server/Mandarin.Server/Services/Accounts.cs` and `ServiceStreams.cs` (new), `TidalApi.cs`,
  `QobuzApi.cs`, `Catalogue.cs`, `Import.cs`, `Rows.cs`, `ServiceHttp.cs`, `ServiceRoutes.cs`,
  `Streams.cs`, `Transcoder.cs`, `WriteUpRoutes.cs`, `LibraryRoutes.cs`, `LibraryChanges.cs`, `Jobs.cs`,
  `Auth.cs`. Gone: the hand-backs that existed only because the Node server owned Tidal's token
  (`ToNode`, `TidalApi.GoodFor`, `Import`'s step left to the Node server). The Node server's part is
  the hand-over only:
  - `index.js`: "services" added to the work it hands over; once it is, a service's track handed to
    the C# server to make like any conversion, a speaker fetching one from the Node server itself
    told to it (`/internal/services/played`) rather than reported to Qobuz, and Tidal's token refused
    a refresh there; at the hand-over a Tidal sign-in under way let go, a refresh under way finished
    first and a Qobuz play reported over; where Tidal's sign-in is asked handed over with the rest;
    `POST /internal/services/step` removed; and `POST /internal/playback/play`, a service album the
    C# server wrote played here, as `api-service.js`'s play does once the album is in the library.
  - `lib/server/api-service.js`: that part of its play route made one function (`play`), so both
    run the same lines.
- **Tests:** `test/services-signin-csharp.test.js` (new), through the C# server, each held to the
  Node server's own answer, write or file for the same request from the same start: Settings →
  Services signed out and its switches word for word; Qobuz's sign-in, refused (each way) and made
  (the answer, the account kept, never the password); Tidal's sign-in begun, asked again, approved
  (the account, its user and subscription), let go, and expired by the clock and by Tidal's word;
  signing out and Disconnect; Tidal's token due for a request, an import and a watch, three asking at
  once and one refresh, and one Tidal refuses (a request, a favourite, Update library now) in the
  same words; playing an album, a track of it now and at the end, and refused, with the same rows,
  the same answer and the same queue on a stand-in Sonos room; the streams, each file the very one
  the Node server makes and the answers' headers the same (Qobuz's CD as it comes, 24/96 to Sonos at
  24/48, to a streamer as it comes and promised 192 kHz, with a ReplayGain; Tidal's CD, its hi-res from
  DASH, the Node server's loopback address never asked; the CD an account without hi-res gets, the
  rows learnt the same); Qobuz's play reports, the same events; a speaker asking the Node server
  itself; and, through it all, the Node server asking Qobuz and Tidal for nothing and refreshing
  nothing. Adjusted, as this version changes what they pinned: the token cases in
  `test/services-csharp.test.js`, `test/services-rows-csharp.test.js` and
  `test/services-import-csharp.test.js` (refreshed by the C# server, the Node server never asked; its
  step's route gone; Settings → Services signed out and signing in now the C# server's), and
  `test/conversions-csharp.test.js` (a service's track handed over too). `test/fake-tidal.js` can
  make a sign-in's code short-lived and hold a refresh back. `test/front.test.js` pins which server
  answers what (its v0.8.47 test and header line; the v0.8.21, v0.8.39 and v0.8.45 tests moved on to
  C# where this version moved them; "services" in the v0.8.19 test's job list).
- Last.fm: the quarter of a second between two asks is counted from the answer, not the ask, so a
  first ask that opens its connection slowly can't reach Last.fm closer than that to the next (a test
  measuring it at Last.fm's end saw 235 ms on a busy machine).
- The Android app for this version is 0.8.47 (version code 247). Nothing in it changed.

## v0.8.46
**Now playing follows the room again after the server has started again.** Reported on the Android
app: left for another app, back, a track further down the queue played; it played, but Now playing
kept the track from before (paused, it paused), and only closing the app and opening it again put the
screen right.

- Why: every answer the page polls for carries the server's change counter, and the page drops one
  older than the last it painted (a slow one-off answer landing after a newer one). The counter starts
  again at 1 whenever the server does (an update, a restore, the C# server starting it again), so a
  page kept open across that took every answer after it for an old one. The screen stayed as it was,
  and the page asked about four times a second, the server answering at once each time.
- Now a counter below the one the page asked to wait on is taken for what it is: the server's counter
  now (or the app's own copy's, when it answered while the server couldn't be reached). The page shows
  the room as it is and goes back to waiting on it (`public/app.js`). Nothing on the server changed.
- **Tests:** `test/now-playing-restart.test.js`, in a browser with a stand-in Sonos room: Now playing
  shows track 1; the server's counter starts again; Play from here on track 3: Now playing shows it,
  and the page waits on the server again rather than asking over and over. Without the fix it stays on
  track 1.
- The Android app for this version is 0.8.46 (version code 246). Nothing in it changed.
- **The app for the migration branch** (CLAUDE.md section 4): each push to `migration` that changes
  the app or the page puts its APK on the rolling "test-android" pre-release, at one fixed address
  (`releases/download/test-android/mandarin-android-test.apk`), as test branches' apps already were.
  The file there is replaced; no tag or release is made, and the app's own update check still reads
  main's, so it's offered to nobody who didn't fetch it.

## v0.8.45
Stage 4.3 of the move to C# (`old/csharp-migration.md`): **Qobuz's and Tidal's import, the
favourites' watch and the service playlists are the C# server's**, handed over as the job "import".
Each writes what the Node server wrote, row for row and mark for mark, and answers in its words; the
Node server is told and reads its library again, as before.

- **The import**: your favourites (and on Qobuz your purchases) brought into the library, every
  album, only what is new or a week old asked of the service again; one no longer wanted let go, by
  the ids asked for then; then the playlists. Made 20 seconds after the C# server takes the work over
  (as the Node server made it after its start), every six hours, after a Rescan and after signing in
  with the import on (the Node server asks the C# server for these two), and by **Update library
  now** (`POST /api/settings/<s>/import`). What it made is kept as before (Settings → Services'
  "updated" line).
- **The favourites' watch**: every two minutes, and when the page comes back to Home or the Library
  wall (`POST /api/services/watch`, not more than once in 15 seconds), an album favourited in the
  service's own app is brought in and one taken away there let go.
- **The service playlists**: each Qobuz or Tidal playlist, and your favourite tracks, as a playlist
  here, the albums their tracks are from held; one gone from the service goes from here. Your own
  playlists, and the other service's, are kept as they were.
- **Settings → Services, signed in**: its state (`GET /api/settings/<s>`, an import running among
  it), the stream quality and the import's switch (`POST /api/settings/<s>`): switched on, the albums
  are back at once and the import starts; off, they are out at once. A setting written there tells
  the Node server, so an account Tidal gave CD for hi-res is asked for hi-res again, as before.
  Signed out, Settings → Services stays the Node server's (a Tidal sign-in under way is its), as do
  signing in and out (stage 4.4) and playing.
- **Tidal's token** is still refreshed by the Node server alone. An import or a watch is made by the
  C# server only with a token good for five more minutes; otherwise, or when Tidal refuses it
  partway, it is left to the Node server from there, which makes it with its own import or watch and
  refreshes the token (`POST /internal/services/step`). What was brought in before stays, each album
  written whole and kept once its rows are; the counts are then those of the Node server's run.
- **Where the two servers meet:**
  - a step left to the Node server that fails (Tidal refuses it a new token too): what the C# server
    brought in before is told to it all the same, so it is on the walls;
  - the imports on the timers (the first after the hand-over, then every six hours) are made one
    service after the other, not side by side, so a step left to the Node server never writes the
    playlists while the other service's import here writes them;
  - a backup put back stops an import or a watch under way at its next album (waited for up to 20
    seconds) before the Node server starts again, rather than writing on into the database put back.
- The C# server's copy of the library is now read again as soon as it tells the Node server of a
  service's change, as the Node server's own is, rather than at the next request: an import running
  meanwhile is never seen half made.
- `server/Mandarin.Server/Services/Import.cs` (new), `Rows.cs`, `Catalogue.cs`, `QobuzApi.cs`,
  `TidalApi.cs`, `ServiceRoutes.cs`, `LibraryRoutes.cs`, `LibraryChanges.cs`, `Library.cs`,
  `Jobs.cs`. The Node server's part is the hand-over only:
  - `index.js`: "import" added to the work it hands over; its import and watch timers left idle once
    it is (and the first import made after all if the C# server never takes the work over); an
    import or watch of its own running at the hand-over finished first; when the first import comes
    and how often the watch looks handed over with the rest; and `POST /internal/services/step`, a
    step the C# server leaves to it, made by the service's own import or watch.
  - `lib/server/api-service.js`: the import it would start after signing in asked of the C# server
    instead.
  - `lib/server/api-library.js`: the imports after a Rescan asked of the C# server instead (the
    answer still names them); and the C# server's word that a service's settings were written
    (`settings` in `libraryChanged`): Tidal's hi-res asked for again, as its own setSettings did.
- **Tests:** `test/services-import-csharp.test.js`, through the C# server, each held to the Node
  server's own import, watch and answer for the same request from the same start: Settings →
  Services' state word for word, the quality (and one not offered, refused in the same words) and the
  switch (on: importing, the import made; off: out of the library); Update library now from nothing,
  again with everything here (nothing fetched), with a favourite taken away on the service and with a
  playlist gone there (every column of every album and track and the type SQLite keeps it as, the
  kept marks with the service's own dates, Tidal's "+0000" among them, the held marks, the playlists
  as text, yours and the other service's kept as they were, what it made, the answer); the watch;
  the page's quick look and its 15 seconds; Tidal's token due (the import and the watch made once,
  by the Node server, which refreshed it), refused partway (the same library in the end) and
  refused with no new token to be had (what was brought in before on the walls); the
  import after a Rescan and after signing in made by the C# server; and its timers, the Node
  server's own idle. `test/qobuz.test.js` now caches Qobuz's listing with an import through the
  front door rather than inside the Node server. `test/fake-qobuz.js` can date a favourite and a
  purchase. `test/front.test.js` pins which server answers what (its v0.8.45 test and header line;
  "import" in the v0.8.19 test's job list).
- The Android app for this version is 0.8.45 (version code 245). Nothing in it changed.

## v0.8.44
Stage 4.2 of the move to C# (`old/csharp-migration.md`): **Qobuz's and Tidal's albums as
rows in the library are the C# server's**: opening one, adding it to your favourites and taking it
away, its page, Clean up and the month's prune. Each writes what the Node server wrote, column for
column, and answers in its words; the Node server is told and reads its library again, as before.

- **Opening an album** from a service's browser or search (`POST /api/qobuz/open`, `/api/tidal/open`):
  its rows written (the album, its tracks), its cover kept beside the database as before, and the
  album's page opens. One already in the library is answered as it is, the service not asked.
  An album Tidal's lists gave is again asked of Tidal for its tracks only (v0.8.39 had made that
  one ask slower).
- **Add to / Remove from favourites** (`/favorite`, `/unfavorite`): made on Qobuz or Tidal, the
  album kept in the library (its rows written or brought up to date) or let go, as before.
- **A streamed album's page** (`GET /api/album`): whether it is a favourite on the service, the
  library brought into line with that as the page opens (a favourite removed in the service's own
  app is let go, one added there kept, a purchase kept whatever), and why it is here (kept as a
  favourite or a purchase and since when, held by a playlist, last played, a release day still to
  come), in the same order of fields.
- **Clean up** of Qobuz's or Tidal's albums (Settings → Library Scanner), where the library scans are
  the C# server's: the albums no longer wanted go, with their edits, hearts and Listen later; signed
  out, every one, with the kept marks and the service's playlists. The counts, and the music folders'
  own Clean up, stay the Node server's.
- **The month's prune** of albums only ever played from the browser (unplayed a month, neither kept
  nor held): made by the C# server once a day, the first ten minutes after it takes the work over,
  handed over as the job "prune"; the Node server's own daily timer then does nothing.
- **Tidal's token** is still refreshed by the Node server alone: a request it would have to be
  refreshed for is passed to the Node server whole. A favourite is passed on unless the token is good
  for five more minutes, so a token is never found due after the favourite was made; one Tidal
  refuses changed nothing there, so the Node server's is the one made. Either way it is made once.
- Signing in, the settings, the import, the favourites' watch, the service playlists and playing stay
  the Node server's (stages 4.3, 4.4 and 6).
- `server/Mandarin.Server/Services/Rows.cs` (new), `Catalogue.cs`, `QobuzApi.cs`, `TidalApi.cs`,
  `ServiceHttp.cs`, `ServiceRoutes.cs`, `LibraryRoutes.cs`, `Jobs.cs`. The Node server's part is the
  hand-over only: "prune" added to the work it hands over and its timer left idle (`index.js`), and
  the C# server's word that the services' rows changed taken (`services` in
  `lib/server/api-library.js`): the library read again and the covers drawn ahead, as each service's
  own change did (an album opened: read again only, as opening did), and after a favourite the
  service's answers it kept forgotten, as its own favourite forgot them.
- **Tests:** `test/services-rows-csharp.test.js`, through the C# server, each held to the Node
  server's own write and answer for the same request: an album opened (every column of its album and
  tracks rows and the type SQLite keeps each as, its cover and the address beside it, the answer word
  for word), favourited and taken away (the rows, the kept mark, the favourite on the service, the
  Node server's own kept answer forgotten, an album opened before brought up to date), the page's
  service fields in order (kept, let go, kept as the page opens, a purchase, a row from before
  v0.7.3, a release still to come), Tidal's token about to expire or refused (answered by the Node
  server, the favourite made once), Clean up signed in and out, and the prune.
  `test/services-csharp.test.js` now opens and favourites on the Node server itself (its change seen
  at once). `test/qobuz.test.js` and `test/tidal.test.js` pass with C# answering. `test/front.test.js`
  pins which server answers what (its v0.8.44 test and header line; "prune" in the v0.8.19 test's job
  list).
- The Android app for this version is 0.8.44 (version code 244). Nothing in it changed.

## v0.8.43
Albums added to the library show up on their own, in the Android app and the browser alike: Home's
Library row and the Library wall take them as the scan finds them, with nothing tapped. Before, with
the Library sorted by Recently added, new albums stayed off the row until the sort was changed and
changed back.

- **Why they didn't:** Home's Library row was read once and then kept until the sort changed, and
  at each start it was painted from the copy kept last time and counted as read. Nothing told the
  page that a scan had added albums: the server never said, and the page never asked again.
- **The server says now** (the C# server): every answer to a signed-in device carries which albums
  the library holds (`X-Mandarin-Library`: their count and a mix of their ids, moved when one comes
  or goes, not when one is edited), and `GET /api/library/mark` answers it. Not to anyone who
  hasn't signed in.
- **The page listens:** when the mark moves, the Library row is read again on Home at once, and
  the Library wall is read again when it's at its top with no album open over it (further down,
  or under an album, it stays put until it's next opened). Nothing else is reshuffled. A page with nothing else asking (no room playing, say) asks
  for the mark itself every half-minute or so.
- **At each start** the Library row painted from last time is read again, not kept.
- **Tests:** `test/library-live.test.js`, in a browser through the C# server, with the Library
  sorted by Recently added: the mark on a signed-in device's answers only (on the Node server's,
  passed through, too) and moved by an album added; Home's row and the Library wall each taking a
  new album first by themselves; the wall left as it is while an album is open over it; and the
  row read again on opening after albums came while it was shut. On the page before, all three
  page checks fail.
- The Android app for this version is 0.8.43 (version code 243). Nothing in it changed.

## v0.8.42
The Android app no longer needs swiping away and opening again when its screen goes stale and stops
answering taps: it watches the page, as it already watched its own screen thread, and puts it right
itself.

- **The page watched.** While the app is on screen it asks the page every 10 seconds how it is
  (`window.__musicdPageCheck`, new in the page):
  - **no answer twice in a row** (the page's script has stopped), or the WebView saying the page
    hasn't handled a tap for over 10 seconds: the page's renderer is ended and the page put up
    again in a new WebView, which is what swiping the app away and opening it again did;
  - **asking the server for 45 seconds with no answer at all, and still asking**, while the app
    reaches the server itself: the page's connections are stuck. They're dropped (the page's next
    asks open new ones), and if it still has no answer 10 seconds on, the page is loaded again.
  - At most one reload or new WebView every two minutes. What was done is kept, as a freeze is,
    and the next start offers it to share ("Mandarin's page stopped last time").
  - The rules are `PageWatch` in the app's core (`android/core`), with its tests.
- **The page's renderer gone** (crashed, or ended by Android for memory while the app was behind
  others): the page is put up again in a new WebView, loaded when the app is next on screen.
  Before, the WebView took the whole app with it, the music playing on the phone too.
- **Back after half a minute or more away**, the relay's connections from before are dropped before
  the page asks afresh: kept over a sleep, they could hang rather than fail.
- **The relay** (`PageRelay`): a connection it can't take (no thread or file handle to spare just
  then) is closed rather than ending the relay; if the relay does stop, it closes its port, and the
  app starts it again when it's next on screen. Before, a relay that had stopped kept the port
  open, and every request the page made was taken and never answered.
- **Smart Picks' Make again, asked while the picks are being made, is no longer dropped** (the C#
  server's, `Extras/Taste.cs`): they're made once more when that build ends, from the plays as they
  are then. It's what turned main's Mac run red after v0.8.41: the Smart Picks test's Make again
  landed on the build that follows the library scan, which had read the plays from before.
  `test/smart-picks.test.js` now holds a build on a slow Deezer (`test/fake-deezer.js`'s `hold`)
  and asks again meanwhile.
- **Tests:** `test/stale-page.test.js`, in a browser: the page says how long it has been asking
  with no answer, an answer from the server ends it, the next ask starts it again, and coming back
  starts afresh. `PageWatchTest` (JVM): a page that answers is left alone; a silent one is put up
  again on the second miss; stuck connections are dropped, then the page reloaded; nothing when
  the server can't be reached either (that's an outage, which the app's own copy of the page
  covers), when the page has stopped asking, or when it's hidden; the two-minute spacing.
- The Android app for this version is 0.8.42 (version code 242).

## v0.8.41
Albums found by the identification scan at **85 % alike or better are now applied** (it was 95 %),
as the owner asked: going through about 190 proposals, most of the 85–94 % ones were right, held
back by an edition note, track names written differently or the lengths of another pressing.

- **Applied from 85 %**, as the page shows it, from MusicBrainz and iTunes alike, with Undo as
  before. Nothing is proposed any more: anything below 85 % is left for you to match by hand,
  as it always was.
- **The proposals already waiting are applied** the first time the scan runs after the update,
  as if each had been accepted (the same catch-up v0.6.3 had for its own change).
- The few that will now be applied wrongly can be put right as before: Undo on the album, or Find
  match.
- Both copies of the scan's rule move together (`lib/identify/score.js` and the C# server's
  `Identify/Score.cs`, which makes the scan), so the Node server's answers and the C# server's
  stay the same; Settings → Library Scanner, the README and the site say 85 %.
- **Tests:** `test/identify.test.js` holds the new line (85 % applied, 94 % applied, 84 % left
  unidentified, nothing proposed), the proposals waiting at 85 % or more applied once, and the scan
  end to end with its near misses applied (a track missing, a length 26 s off, from MusicBrainz and
  from iTunes); `test/identify-csharp.test.js` holds the two servers to the same verdicts.
- The Android app for this version is 0.8.41 (version code 241). Nothing in it changed.

## v0.8.40
Stage 3 of the move to C#: the conversions the Node server still made, with a ReplayGain, a zone's
DSP or 32-bit output, are made by the C# server, the files the very ones the Node server made.
After this only Qobuz's and Tidal's tracks are converted by the Node server.

- **A ReplayGain (`?g=`)**, on a Sonos room's stream and on a streamer's, **a zone's DSP (`?o=`)**,
  read from the device's settings as it fetches (a Sonos room's left to Trueplay, as before), and
  **32-bit output** where ffmpeg writes 32-bit FLAC: planned as `index.js` plans them, with stage
  2b's ports, and made with the same ffmpeg arguments under the same names in the conversions
  folder. A gain or a zone written in a form Express would read as a list (`g[]=`, `g` twice) is
  still the Node server's to answer, as is a gain out of range (its 400).
- **Made ahead too:** the Node server's "make these next" hands these to the C# server as it already
  handed the rest (`owns` in `index.js`, the hand-over switch).
- **Playback's second core while DSP runs**, as before: the C# server tells the Node server when a
  DSP conversion starts and when the last ends (`POST /internal/cpu/dsp`), and keeps to the split
  it answers with. The split stays the Node server's decision (`lib/cpu.js`).
- `Streams.cs` plans every stream with `Playback/StreamPlans.cs` (held to `lib/stream.js` by
  `test/streams-csharp.test.js`) instead of its own copy of the Sonos rule.
- **Tests:** `test/conversions-csharp.test.js` (through the C# server): a gain on Sonos's rule, on
  the 24/48 rule and on a streamer's rate; a zone's DSP alone and with a gain; a Sonos room's and an
  unknown zone's left out; 32-bit where ffmpeg writes it (refused as before where it doesn't), and
  end to end behind an ffmpeg that says it writes it (none of this machine's or CI's do); what is
  still the Node server's; and its "make these next" for a gain and a DSP made by the C# server.
  Each file is compared with the one ffmpeg makes from the Node server's own plan, byte for byte,
  under the Node server's own name. `test/library-front.test.js` now expects these from C#.
- The Android app for this version is 0.8.40 (version code 240). Nothing in it changed.

## v0.8.39
Stage 4.1 of the move to C# (`old/csharp-migration.md`): **Qobuz's and Tidal's catalogue
is the C# server's**. Built by Claude B, in parallel with stage 2 (v0.8.37 and v0.8.38), as the owner
arranged. Nothing in the Android app changed (it is 0.8.39 so the version moves together).

- **Browsing Qobuz and Tidal** — new releases, the featured lists (Tidal's tabs), search, an
  artist's albums, an album and its tracks, and whether an album is in your favourites on the
  service — is answered by the C# server, in the same shapes and words (`GET /api/qobuz/…` and
  `/api/tidal/…`: `lists`, `new-releases`, `featured`, `search`, `artist-albums`, `album`, `state`).
  Each album is marked as before: a favourite on the service, kept in the library, in the library.
  - The account, the albums kept and the library are read from the database the Node server writes;
    the C# server writes nothing. Signing in, the settings, the import, favouriting, opening and
    playing a service album stay the Node server's (stages 4.2 to 4.4, and 6).
  - **Tidal's token** is still refreshed by the Node server alone, so the two servers never hold
    different ones: a request made when it is about to expire, or that Tidal refuses, is passed to
    the Node server, which refreshes it and answers; the next is the C# server's again.
  - A favourite added or taken away (still the Node server's) is seen at once by the lists and the
    album's heart: the C# server keeps the favourites a minute, as before, but never past a change
    to the library.
  - One thing slower: Tidal's lists no longer hand the Node server the albums they list, so opening
    an album from Tidal's browser asks Tidal for it once more, until opening moves too (4.2).
  - `server/Mandarin.Server/Services/` (`ServiceHttp.cs`, `QobuzApi.cs`, `TidalApi.cs`,
    `Catalogue.cs`), `ServiceRoutes.cs`. The Node server's part is the hand-over only: the services'
    addresses added to what it hands over (`index.js`), as Last.fm's were in v0.8.26.
  - **Tests:** `test/services-csharp.test.js`, through the C# server: every catalogue route,
    signed out and signed in, held to the Node server's own answer to the same request, its
    refusals word for word; a favourite changed on the Node server seen at once; Tidal's token
    refreshed by the Node server alone, for a refused token and for one about to expire.
    `test/qobuz.test.js` and `test/tidal.test.js` pass with C# answering. `test/front.test.js` pins
    which server answers what (its v0.8.39 test and header line).

## v0.8.38
Stage 2b of the move to C#: the stream plans, ReplayGain, the DSP filters, the addresses signed for
speakers and the radio's memory, written in C# and held to the Node server's answers. Holding the C#
server already running to the same answers found a few places it differed; they're put right.

- **In C#** (`server/Mandarin.Server/Playback/`), used only by the tests until stages 3 and 6:
  - the stream plans (`lib/stream.js`): what a speaker, a streamer or the phone gets, the file as it
    is or a conversion, its type, the levelling and DSP added to it, ffmpeg's arguments, and the
    cache's names for it;
  - ReplayGain: the levelling setting, an album's loudness from its tracks', each track's gain;
  - the DSP filters (`public/biquad.js`, `lib/dsp.js`): their curves, headroom, the stored form, the
    fingerprint in a conversion's name, and ffmpeg's filter graph;
  - the radio's six-month memory;
  - V8's own `sin`, `cos`, `log`, `log10` and `pow` (`JsMath.cs`): .NET's differ from them in the
    last bit for a few in a hundred numbers, which would change a cache name or a headroom figure.
    They're x64 Node's to the bit, on every machine. Node built for Apple silicon rounds a few of its
    own in the last bit differently, so on a Mac a conversion with DSP or levelling that Node made
    may, now and then, be made again under C#'s name for it once C# makes them (stage 3).
- **Put right in the C# server already running:**
  - **a signed address** (a stream or a cover handed to a speaker) is checked as the Node server checks
    it: the path as the request wrote it, and `s` as Express reads the query. Before, the decoded path
    (a cover whose name needs escaping went to the Node server) and `?S=` as well as `?s=`. Where it
    can't be sure what the Node server would say (`s[]=`, an unusual address), the Node server decides,
    as it did;
  - a measured peak and an album's loudness are worked out with V8's `pow` and `log10`, so they're
    stored as the Node server would store them, to the last bit;
  - AutoEq's bands are rounded as JavaScript rounds (one value just under a half came out one higher);
  - Sonos's conversion: a codec name with a letter outside ASCII is read as JavaScript reads it.
- **Tests:** `test/streams-csharp.test.js` asks both about 207,000 cases and needs the same answers,
  NaN and -0 included: the repo's own cases (streams, DSP, levelling, the radio, signing), every rate
  from 8 kHz to 768 kHz and DSD64 to DSD512 at every depth, every renderer profile, every filter at
  its extremes, and seeded generated ones. Signing is checked against the Node server's own gate.
  The answers built on `Math` are held to Node's where its `Math` is V8's fdlibm (x64: CI's Linux
  jobs); on Apple silicon the test checks that Node's own `Math` is within the last bits of
  `JsMath.cs` and leaves those answers out.
- The Android app for this version is 0.8.38 (version code 238). Nothing in it changed.

## v0.8.37
Stage 2a of the move to C#: the logic Sonos and other players are driven by, written in C# and held
to the Node server's answers. Nothing that runs changes: the C# copies are used only by the tests
until playback moves (stage 6).

- **The Sonos logic in C#** (`server/Mandarin.Server/Playback/`): XML read as the Node server reads
  it (`lib/xml.js`, broken documents included), DIDL-Lite built byte for byte and read back, the
  queue's move plans, the household read from a ZoneGroupState (rooms, groups, pairs, home theatre
  satellites), the SSDP answer's headers and this machine's LAN addresses, and the SOAP envelope
  sent and the answer or fault read.
  - **Tests:** `test/sonos-csharp.test.js` asks both servers about 11,700 cases and needs the same
    answers, key order included: what the repo's fake speakers and real players send, awkward cases
    by hand, and seeded generated and damaged ones.
- **The renderers' logic in C#** (`server/Mandarin.Server/Renderers/`): a device's description (its
  services' addresses resolved as Node's URL resolves them), the formats it says it takes, the events
  it sends, and its capability profile (the rates, bits and DSD it gets, the user's own rates over
  them).
  - **Tests:** `test/renderers-csharp.test.js` asks both servers about 16,000 cases the same way:
    the repo's fake renderers, real devices' documents (WiiM, Sonos, Denon, Linn, gmrender,
    Samsung), Sonos's event shapes, and seeded generated and broken ones.
- **The Docker image's build** copies the C# server's folder whole, so a new folder of it can't be
  left out (the image failed to build on this branch's first push, which added `Playback/`).
- **Who does what:** the owner's split is in the migration spec. Stage 2 is this account's (2a here,
  2b next); stage 4's parts 1 to 4 (Qobuz and Tidal, not their streams) are Claude B's.
- The Android app for this version is 0.8.37 (version code 237). Nothing in it changed.

## v0.8.36
The app and the browser page no longer go stale and stop answering taps after the phone has slept,
and the library scans go to the C# server only once the tag check has passed, as the owner decided.

- **A screen that went stale and stopped answering** (the Android app and the PWA alike, until
  closed and opened again). A phone that sleeps, or moves from Wi-Fi to mobile data, can leave
  requests on connections that never answer, and a browser keeps only six to the server: once six
  were waiting, everything after them waited too. Several things made that likely: the room list
  asked for every 15 seconds even in the background, with nothing to stop a new ask joining one
  still waiting; the offline check (v0.8.23) starting another look at the server at every failed
  request while one hung, and never looking again after; and almost nothing the page asks for had
  a time limit. Now:
  - every request the page makes of the server is given up after 30 s (a read) or 90 s (anything
    else); the long jobs (Reindex, backups, an update, an import, the MusicBrainz pack) aren't;
  - coming back to the page (shown again, or woken: its clock jumped) lets go at once of every
    read still waiting from before, before the page asks afresh (not a write: its answer may be
    in already, and it has its own limit);
  - the room list and the update check aren't asked for while the page is hidden, nor the room
    list again while one ask is waiting; it's asked for at once on coming back;
  - the offline check looks once at a time, and an answer that takes over 8 s counts as none.
  - **Tests:** `test/stale-page.test.js`, in a browser, with the requests a dead connection would
    hold held for ever: one is given up; coming back lets go of a read that was waiting, not a
    write; failed requests don't each start another look; hidden, the room list isn't asked for,
    and shown, it is at once. On the page before, the first of them never ends.
- **The library scans go to the C# server only once the tag check has passed** (the owner's
  decision): where the Node server's own scans would already be made by the C# program —
  `TAG_READER=csharp`, or the check passed for the two readers. Otherwise they stay the Node
  server's, as before v0.8.34 (which handed them over whatever the check said). Decided when the
  C# server takes the work over. `test/scans-csharp.test.js` holds both ways.
  - Removing a music folder or forgetting a missing one is checked against a scan and done under
    one lock, so the timer's or the watcher's scan can't start in between.
- The Android app for this version is 0.8.36 (version code 236). Nothing in it changed.

## v0.8.35
The Queue screen, quick: tapping a track further down plays from it with "Now playing" moved at
once, and a Sonos room's queue is kept by the server instead of read whole from the speaker each
time.

- **Tapping a track to play from it** (after the "Play from …?" question) moves "Now playing" to
  it straight away, the tracks above it into the played ones, before the speaker has answered.
  The room's own queue is then asked for as soon as it has moved, not after a fixed wait, and if
  the room isn't there yet the screen keeps what you tapped and asks again.
- **The list is never emptied to wait.** Opening the Queue tab again, or any change made on it
  (Remove, Play next, Clear), leaves the rows on screen until the fresh queue replaces them.
  "Loading queue…" shows only for a room whose queue hasn't been shown yet.
- **A Sonos room's queue is kept by the server.** Opened again, the speaker is asked for its first
  track alone, whose answer says whether the queue has changed (Sonos's UpdateID); the whole queue,
  up to a thousand tracks, is read again only when it has. A change made in the Sonos app is seen
  the same way. When the queue grows (an album added here or there), the server reads it again in
  the background, so the screen opens on it at once.
- **Play from here** answers once the room has moved to the track (its state read back first).
- A Node change, as the owner allowed: playback is the Node server's until stage 6. Renderers'
  and the phone's queues were already the server's own, in memory.
- **Tests:** `test/queue-screen.test.js`: the queue opened again costs one track's answer; a change
  from the Sonos app is read; an album added is read in the background; Play from here answers
  with the room moved; and in a browser, with the speaker holding its answers, "Now playing" moves
  at once and the list is never empty. All but the Sonos-app case fail on the code before.
  `test/fake-sonos.js` now answers a Browse as a speaker does: the part asked for, and an UpdateID
  that moves with the queue.
- The Android app for this version is 0.8.35 (version code 235). Nothing in it changed.

## v0.8.34
Stages 1e and 1f of the move to C# (`old/csharp-migration.md`): **the library scans are the
C# server's**, and so are the covers the Node server still drew with `sharp`, but for a few. Also a
fix for Queue writing over a queue that wasn't playing, a calmer Shelf, and Add to playlist on the
album page. From the `v0.8.32` branch, numbered 0.8.34 as v0.8.33 went out first.

- **The library scans** (stage 1e) are a job the Node server hands over, as identification and
  the rest are: the C# server reads the library half a second after taking over, every
  `SCAN_INTERVAL_HOURS` (six), and when the music folders change on disk (watched with the file
  system's own notifications; read once the changes have been quiet for 20 seconds, at most once a
  minute, as before). The Node server's own timer and watcher don't start.
  - Rescan library, Reindex, Settings → Music folders (the list, adding and removing a folder, the
    folder picker and its hints about mounts), Forget folder, `/api/music-mount` and
    `/api/search-status` are answered by the C# server, in the same shapes and words.
  - The Node server keeps its copy of the library for playback: it is told how each scan goes
    (about once a second, so `/api/status` and the page's progress are as before), reads the
    albums found so far as they land, and once a scan ends does what followed one (the covers drawn
    ahead, the tag check, release days and Smart Picks), and after a Rescan brings Qobuz and Tidal
    up to date, as before.
  - The scan now reads tags with the C# reader whatever the tag check says (Settings → Library
    Scanner still runs it and lists any difference). `TAG_READER=node` keeps the scans, and the
    music-metadata reader, the Node server's. *(v0.8.36 puts the check back: the scans are handed
    over only once it has passed.)*
  - Clean up stays the Node server's while Qobuz's and Tidal's albums are (stage 4).
  - `server/Mandarin.Server/Scans.cs`, `ScanRoutes.cs`, `Mounts.cs`. The Node server's part is a
    hand-over switch only (`index.js`, `lib/server/api-library.js`), as the owner allowed.
  - **Tests:** `test/scans-csharp.test.js`: every read route held to the Node server's own answer
    to the same request, every refusal word for word, a folder added and removed, Rescan
    ("fresh", then "rebuilt"), Reindex, a missing folder kept then forgotten, and a new album found
    by the watcher, by the timer, and not for a hidden folder.
- **Covers** (stage 1f), drawn by the C# server with ffmpeg, as the owner chose:
  - an album with no cover of its own: its placeholder, the same colour, gradient, note, title
    and artist as `sharp` drew (`test/covers-csharp.test.js` holds the two drawings together);
  - a picture from elsewhere (a radio station's, a track queued from the Sonos app, Last.fm's):
    fetched as before (http(s), three redirects, 15 MB at most) and drawn as a cover is.
  - Still the Node server's: a picture only `sharp` reads well (CMYK, a colour profile other than
    sRGB, a file cut short), a speaker asking for a cover by its own address, and the placeholder
    where ffmpeg can't draw text (no `drawtext`: Homebrew's on a Mac, CI's static build), as the
    C# server's log says once.
  - CI's image check makes sure the image's ffmpeg draws text with a system font.
- **Queue and Play next no longer write over a queue that isn't playing.** With music in the queue
  and nothing playing, queueing an album replaced the queue and started it (on Sonos; a renderer or
  the phone jumped to it and played). Now what's added joins the queue and nothing starts; an empty
  queue is started as before, and while music plays nothing changed. A Node change, as the owner
  allowed for this bug (`test/queue-stopped.test.js`).
- **Shelf moves less under a finger:** a finger goes 40% further for one album, the shelf carries
  on less after a swipe, and a flick has to be firmer to spin it. The wheel and a trackpad are as
  before.
- **The album page's ⋯ menu has Add to playlist**, under Listen later: the whole album into one of
  your playlists or a new one.
- **The Android app waits for CI too** (#181, `claude-b-app-waits`), as the release and the image
  have since v0.8.31 (#179): it goes out only once every CI run on the same commit has passed.
- The Android app for this version is 0.8.34 (version code 234). Nothing in it changed.
## v0.8.33
An album's booklet, in the app: the PDFs that came with an album open on its page, drawn by the
C# server. From the `claude-b-booklets` branch, built on v0.8.31; `v0.8.32` is a separate build.

- **The book button.** An album with a booklet shows a brass book in the bottom right of its
  cover, opposite the bit/sample rate. Albums without one show nothing.
  - **A booklet** is a PDF in the album's folder, in a folder inside it that holds no music
    ("Scans", "Booklet", "Artwork"), or beside the discs' folders ("CD 1", "Disc 2"). A folder with
    music in it is another album's: a single loose in an artist's folder doesn't show the booklets
    of the artist's albums. Twenty at most; an album with several offers them on a sheet.
  - **Tapping it** opens the booklet over the album page, its pages one under another, as wide as
    the screen, with the page you're on at the top. × or the phone's Back closes it (Escape in a
    browser), leaving the album page as it was.
- **The source badge** (Local, Qobuz, Tidal) moves to the bottom left of the cover, above the
  bit/sample rate, or in its place when there's no rate: the bottom right is the book's.
- **Drawn by the C# server, page by page.** The Android app's page can't show a PDF itself, so the
  server draws each page as a picture at the screen's width (`server/Mandarin.Server/Booklets.cs`,
  `BookletRoutes.cs`; `GET /api/album/booklets`, `GET /api/booklet/page`), two at a time, in the
  background's place, kept in the data folder's `booklets/` (half a gigabyte at most, the pages
  least lately shown let go first). A phone fetches only the pages it shows. A booklet is named by its album and an id, never by a path, so nothing outside an album's
  own booklets can be asked for; signed in only. New with the C# server: none of it is the Node
  server's (a Mac kept on Node alone shows no book).
- **poppler** draws them (pdfinfo, pdftoppm), as ffmpeg draws covers:
  - **Docker:** in the image from this version.
  - **A Mac:** run the install line again (it now installs poppler with ffmpeg), or
    `brew install poppler`. Until then a Mac shows no book; once it's there, the server finds it
    within five minutes, without a restart.
- **Tests:** `test/booklets-csharp.test.js`, through the C# server: which albums have one (and a
  single loose in an artist's folder that hasn't the artist's albums' booklets), pages
  drawn in their own colours at a kept width and kept, a changed booklet drawn afresh, nothing
  outside an album's booklets (another album's, a page past the end, an id made up, not signed
  in), and in a browser at a phone's size the book's and the badges' places, the sheet, the pages,
  Escape and Back. CI installs poppler on Linux and the Mac, and the test fails there without it.
- The Android app for this version is 0.8.33 (version code 233). Nothing in it changed.

## v0.8.31
Stage 1d of the move to C# (`old/csharp-migration.md`): Restart and Shut down are the C#
server's, and **Restart now starts both servers again**.

- **Restart** (the side menu's power button) stops the Node server cleanly, then the C# server
  starts itself again in place, on every processor core it started with, as after an update, and
  starts a new Node server. Before, only the Node server started again and the C# server carried
  on as it was.
  - A downloaded update waiting to be put in is no longer put in by Restart; Settings → Update
    does that, as it always has.
- **Shut down** is as before, now from the C# server: both stop. On a Mac the login item is
  unloaded, so it stays stopped until the Mandarin icon or the next login. In Docker it isn't
  offered (`docker stop`).
- **Settings → Library Scanner's processor line** (`/api/cpu`) is answered by the C# server. Which
  core playback keeps is still decided by the Node server until playback moves (stage 6): taking
  it now would mean changing the Node server.
- From home only, both, as before.
- `server/Mandarin.Server/PowerRoutes.cs`; answered there where the C# server started the Node
  server itself, as every install does.
- **Tests:** `test/power-csharp.test.js` runs the real C# server starting the real Node server:
  Restart in the same process with a new Node server and the library and sign-in as they were;
  Shut down leaving with 0; Docker's refusal.
- **Releases, the image and the engines wait for CI** (#179, `claude-b-release-waits`). A merge
  to `main` used to publish the release and the image at once, alongside CI rather than after it:
  v0.8.29 and v0.8.30 both went out while their Mac tests were still running, v0.8.29's to fail.
  Now each waits for CI on the same commit and goes out only if every run of it passed
  (`.github/wait-for-ci.sh`, a first `ci` job in `release.yml` and `docker-publish.yml`). A CI run
  re-run to green: re-run the failed job of the Release or Publish run too.
- The Android app for this version is 0.8.31 (version code 231). Nothing in it changed.

## v0.8.30
A test build, from the `v0.8.31-tests` branch, with `v0.8.31-cpu` and #176 (`claude-b-fix`) merged
in. The tests run several at once, about three and a half times faster; Settings counts every
processor core again after an update; and a label's albums no longer come back over the Labels list.

- **Settings counted one core fewer after each update** (Docker and Mac). A 4-core machine showed
  "3 cores · 1 kept for playback · 2 for scanning" after an update from Settings, then 2 after the
  next. The C# server keeps itself off playback's core, and after an update it starts itself again
  in the same process, which kept it to those cores; it then counted only them. It now goes back
  to every core first (`server/Mandarin.Server/Cpu.cs` `Restore`, `Front.cs`).
  - **Already counting fewer?** Restart the container or the app once. The update into this
    version is still made by the old one, so it doesn't put it right by itself.
- **A label's albums could come back over the Labels list** (#176). Tapping ‹ while a label's
  albums were still on their way showed the label again when they came. The Labels list and a
  label's albums now drop an answer for a screen that is no longer showing.
- **The tests run several files at once** (`npm test`: four; CI's Mac job: two, as it has three
  cores). On a 4-core machine: Node alone from 585 s to about 165 s, through the C# server from
  859 s to about 240 s.
  - `test/ports.js` hands each test file its own ports and loopback addresses (a slot per test
    process, kept in the temp folder), and `test/fake-sonos.js` puts its rooms on them. A new test
    takes `ports.port()` and `ports.host(i)` instead of a number. CI's Mac job adds every address
    to lo0 (`node test/ports.js --addresses`).
  - Tests that waited a fixed time and then acted now wait for the thing itself (Sonos and renderer
    restarts, the share card, the shelf, Settings, the folder watch, the processor split). The
    stand-in Sonos rooms and renderer can hold their answers or their clock for that.
- **Tests on a Mac** (CI): Homebrew's ffmpeg has no SoX resampler, so both resamplers' commands are
  now checked on every machine; a browser run without a mouse has none on a Mac either; built-in
  Tailscale's download is checked as not offered off Linux; the processor plan is checked as Linux's
  anywhere; and the folder watch is heard to be live before changes are counted (a Mac's starts a
  moment after it's asked for, and misses what changes before).
- `test/csharp-update.test.js`: the C# server started again after an update tells the Node server
  the same cores as before.
- The Android app for this version is 0.8.30 (version code 230). Nothing in it changed.

## v0.8.29
A test build, from the `mac-csharp` branch, built on v0.8.28 (`shelf-cs`), so that one goes in first.
Mandarin's C# server now runs on Macs too, updates bring both servers together, and from here on
new server work is done in C# only (`old/csharp-migration.md`, 2.1, 2.2 and 2.4).

- **The C# server on a Mac.** As in the Docker image, it's what starts when you log in, and it
  starts the Node server behind it.
  - **Installing on a Mac now sets it up**, for Apple silicon and Intel.
  - **A Mac installed before v0.8.29:** paste the install line again, at the Mac. When macOS asks
    to let **mandarin-server** find devices on your network or open your files, choose **Allow**:
    Mandarin needs both to reach your speakers and read your music. Until you do, the Mac carries
    on as it was, and Settings shows a note under the version.
  - The C# server comes from the release of the version you have. If you haven't updated in a
    while, update in Settings first, then paste the line.
  - `MANDARIN_NODE_ONLY=1` in front of the line keeps the Node server alone, as before.
  - **What it changes on a Mac:** the library scan, identification, loudness, backups and the rest
    already moved now run in C# there too, as in Docker. Playback and the Mac's own sound devices
    stay the Node server's for now, and built-in Tailscale stays Linux only.
- **An update brings both servers together** (Docker and Mac). Settings → Update now fetches and
  checks the C# server of the new version *before* it installs anything ("Fetching the C#
  server…"), and the two start together.
  - **If it can't be had** (GitHub not answering, say), the update stops and says why. Nothing
    changes, and you can try again.
  - Until now the C# server was fetched only after the update had installed the Node server's
    files. If that fetch failed, the two ran mismatched, with the C# server passing everything on,
    for up to three hours or for good.
- **All server work is now done in C#.** The Node server's copies of parts already moved stay as
  they are, for a Mac kept on Node alone, and aren't changed any more. A part the Node server still
  runs itself (playback, the updater, Qobuz and Tidal) moves to C# before it's changed; this
  build's change to the updater is the last made in Node.
- **Each build now has its own branch, named for its version** (`v0.8.30` next).
- **For the C# server on a Mac** (`server/`):
  - the scan's file system calls take macOS's forms (`Scan/NodeFs.cs`);
  - the C library is macOS's (`Program.cs`);
  - background work runs at a lower priority with `nice`, as the Node server does on a Mac
    (`Cpu.cs`);
  - `server/build.sh` builds for the Mac it runs on.
- **Releases** carry `mandarin-server-osx-arm64.gz` and `mandarin-server-osx-x64.gz`, built and
  signed on GitHub's Mac runners, beside the Linux builds and in the same sums file.
- **Tests:**
  - CI runs the whole suite through the C# server on a Mac. The scan is held to the Node server's
    there, file for file.
  - `test/csharp-update.test.js`: the Mac's build chosen and signed; the new version's C# server put
    in place before an update, and an update that can't have it stopped with nothing changed.
  - `test/update-prepare.test.js`: the updater asks for it before staging anything.
  - **Not tried on a real Mac** (there isn't one to try it on): the installer, macOS's permission
    prompts, Sonos on a Mac's network, and whether macOS asks again after an update. Tell me what
    happens on yours.
- The Android app for this version is 0.8.29 (version code 229). Nothing in it changed.
## v0.8.28
A test build, from the `shelf-cs` branch. Shelf's screen is rearranged for a tablet on a stand,
and its page moves to the C# server, so Shelf now asks the Node server for nothing but playback.

- **Shelf's screen, rearranged:**
  - **The album's Play now and Queue are in the bar at the foot**, after what's playing and just
    before the zone button. **Play next is gone** from the album's buttons; it's still offered for
    tracks you choose on the back of the case.
  - **The album's name sits just above the bar.**
  - **Bigger buttons:** previous and next are twice the size, play/pause is bigger, and there's
    more room between them. The zone and volume buttons are twice the size too.
  - **A bigger volume control:** a thicker slider with a bigger knob, and bigger − and + buttons.
  - **Bigger covers**, in the room the album's buttons left.
  - **The track list on the back of the case is as big as the back holds.** Its size is worked out
    for each album:
    - in one column or two, whichever lets the names be bigger;
    - growing never cuts short a name that fitted at the smallest size;
    - a list too long even at the smallest still goes on into the booklet below the case.
    The barcode is smaller to give the names more room.
  - **On a phone** the bar takes two rows: the album's Play now and Queue above, the rest below.
  - While you choose tracks on the back, the album's own Play now and Queue step aside, as its
    name does.

- **Shelf's page (`/shelf`) is answered by the C# server**, as the main page has been since v0.8.3.
  With Shelf's list already there (v0.8.23), every request Shelf makes outside playback is now the
  C# server's.
- **Playback stays the Node server's** for now: the rooms, the queue, play/pause, previous and
  next, volume and Play now. It moves with the rest of playback in stage 6 of the move to C#
  (`old/csharp-migration.md`).
- **Shelf's list also gives Mandarin's version.** The help popup uses it to know when it's due
  again after an update, instead of asking the updater. It shows once the library has arrived.
- **Tests:**
  - `test/front.test.js` pins `/shelf` to the C# server: the page, "not modified" for a copy
    still current, and the sign-in page for a visitor signed out.
  - `test/shelf.test.js` now records, in a real browser through the C# server, which server
    answered each request the page made: nothing but playback may come from the Node server.
  - `test/shelf.test.js` also checks the rearranged screen:
    - Play now and Queue are in the bar, by the zone button, with no Play next, and Queue adds to
      the queue;
    - the buttons are the new sizes, and the covers take the room;
    - a short track list fills the back with nothing cut short;
    - the volume slider fills to the level.
  - The full suite passes both ways.
- The Android app for this version is 0.8.28 (version code 228). Nothing in it changed.

## v0.8.27
A test build, from the `shelf-rouen-1.9.7` branch. It is built on v0.8.26 (`stage1-small-parts`), so
that one goes in first. Shelf gets Rouen's Shelf work since v1.9.3 (Rouen v1.9.4 to v1.9.7), plus
decades and previous/next buttons, which are Mandarin's own.

- **Choosing tracks on the back of the case** (Rouen v1.9.4).
  - Turn the front cover over, then hold a track to choose it; its number becomes a tick. Tap more
    to add them, or tap a chosen one to take it away. With a mouse, Ctrl/⌘-click chooses one and
    Shift-click a run.
  - **Play now**, **Play next** and **Queue** sit under the cover while tracks are chosen. Play now
    plays the first chosen track and queues the rest behind it; Play next and Queue keep album
    order, whatever order you chose them in.
  - Turning the case back, or moving the shelf, ends the choosing.
- **A set's discs each have their own heading**, numbered from 1 (Rouen v1.9.4).
- **A list too long for the back of the case unfolds into a booklet** below it, with pages for a box
  set: ‹ › or Page Up / Page Down (Rouen v1.9.4).
- **The queue** (Rouen v1.9.5).
  - A pane on the right shows what the zone in the bar will play, from the track playing on. Tap a
    track for **Play from here**.
  - It folds away to the right edge by its own tab. The choices on the left fold away the same
    way, by a tab on the left edge. Each device remembers both.
  - Rouen v1.9.6's fix is included: the left tab can be reached on an iPad and a TV.
- **Bigger covers with the panes folded away** (Rouen v1.9.7). The spinning disc and the popup's ×
  are centred properly.
- **Decades.** A **Years** tab sits beside Genres, Artists and Random.
  - It lists the decades your albums are from, newest first, then **Undated** for albums with no
    year.
  - Decades combine with each other ("the 1960s or the 1990s"), and narrow genres and letters as
    those narrow them. Each tile counts what your other choices leave.
  - Random shuffles what you've chosen, decades included.
- **Previous and next** on the bar at the shelf's foot, either side of play/pause.
  - Each is off when the zone can't do it; for example, next at the end of the queue.
  - Each does exactly what the remote's own previous and next buttons do. On a Sonos room or a
    renderer, previous goes back to the start of the track first when it's more than five seconds
    in.
  - The bar shows the new track when the zone moves to it. If the zone refuses, it says why.
- **The help popup** also explains choosing tracks and the edge tabs. It shows once after this
  update, unless you ticked "Don't show again".
- **What the servers send**, the same from both (checked in `test/library-front.test.js`):
  - `/api/shelf/albums` gives each album's year.
  - `/api/album` gives each track's disc number on an album with more than one disc.
  - The zone's state says how many tracks are left in its queue.
  - `/api/play-track` takes `only: true`, which Shelf's chosen tracks use: Play now plays that
    track alone. A track tapped on the album page still plays the rest of the album after it.
- **Tests** (`test/shelf.test.js`, in Chromium, both ways):
  - decades;
  - choosing and playing tracks, against a fake Sonos room;
  - previous and next, against the same room;
  - the queue pane, the disc headings and the lane's fold.
- The Android app for this version is 0.8.27 (version code 227). Nothing in it changed.

## v0.8.26
A test build, from the `stage1-small-parts` branch: stage 1 (parts a to c) of the move to C#
(`old/csharp-migration.md`). Three more parts of the server are now answered by the C#
server. Nothing looks or works differently.

- **Last.fm moves to the C# server.** The key in Settings → Setup → API Keys (or `LASTFM_KEY`),
  its check, and the album view's similar artists and similar albums.
  - One call at a time, a quarter of a second apart, as Last.fm asks.
  - Answers are kept for a week.
  - Whether each suggestion is in your library is decided as before.
  - Last.fm's pictures are still drawn by the Node server.
- **Headphone profiles move too.** Settings → Audio Devices → a device → DSP: searching AutoEq,
  fetching a profile (kept for good), and reading one you paste. AutoEq's files are read exactly
  as before; the C# server is checked against the Node server's reading of them, on awkward
  files as well. Saving a profile to a device is still the Node server's.
- **The phone's download lists move too.**
  - An album's download list, with each track's size and ReplayGain numbers.
  - Automatic downloads: Smart Picks, the Album of the day and the newest albums.
  - The phone's downloaded albums refreshed with their current titles and covers.
  - Plays made on the phone with no server, written to your history.
  - The downloads themselves were already made by the C# server.
- **Checked against the Node server's answers:** every album's download list at each quality, the
  automatic downloads, the album lists and the plays (`test/library-front.test.js`). Which server
  answers is pinned in `test/front.test.js`.
- **The Docker image's base images come through Google's mirror of Docker Hub**
  (`mirror.gcr.io/library/golang`, `…/node`). They're the same images; the change avoids Docker
  Hub's limit on anonymous downloads, which failed the image build on GitHub's runners ("429 Too
  Many Requests"). Microsoft's .NET images still come from Microsoft.
- The Android app for this version is 0.8.26 (version code 226). Nothing in it changed.

## v0.8.25
A test build, from the `stage0-csharp-updates` branch: stage 0 of the plan for the rest of the move
to C# (`old/csharp-migration.md`, on the `migration-plan` branch). In-app updates now bring
Mandarin's C# server too.

- **Updating from Settings now updates the C# server as well.** Until now an update from the app
  brought the Node server's files only; the C# server came only with a new Docker image, so it
  could be left several versions behind. That's why v0.8.24's ReplayGain fix needed `docker pull`.
  - Each release now carries the C# server for x64 and ARM64, with their SHA-256 sums.
  - Once an update is running, the server sees that the C# server in front of it is another
    version. It fetches the right one for your machine, checks its sum and that it runs and says
    the right version, puts it in place, and restarts once more with it.
  - From this version on, the C# server restarts itself in place. The first time, the C# server
    in your image (older than this) can't, so it stops and Docker's restart policy starts the
    container again: `--restart unless-stopped` in the README's `docker run`, or
    `restart: unless-stopped` in `docker-compose.yml`. Without one, start it again yourself
    (`docker start musicd-server`).
  - It's tried twice at most for a version, so a C# server that won't start can't keep the server
    restarting. If GitHub can't be reached, it's tried again every half hour, six times at most.
    Settings shows the C# server's version beside Mandarin's while it isn't the same.
- **Never answered the old way.** While the two servers are different versions, the C# server
  answers nothing but its own `/server-info` and passes everything to the Node server, which has
  every part. The background work it would take over (identification, loudness, labels, Smart
  Picks and the rest) stays with the Node server until the matching C# server is running.
  Built-in Tailscale is the exception: if the C# server already runs its engine, it is left
  running, and the Node server doesn't start a second one on the same folder.
- `mandarin-server --version` says its version. `/api/health` and the update status say which C#
  server is in front, and whether it matches.
- On a Mac nothing changes: the Mac runs the Node server alone, and in-app updates are all it needs.
- Turn it off with `MANDARIN_SERVER_UPDATE=0`.
- New test: `test/csharp-update.test.js`. GitHub and the C# server in front are stood in for; the
  C# server's own part, starting itself again in the same process, is run for real.
- The Android app for this version is 0.8.25 (version code 225). Nothing in it changed.

## v0.8.24
A test build, from the `replaygain-fix` branch: Measure ReplayGain fixed, and run by the schedule,
after identification.

- **Fixed: Measure ReplayGain measured nothing.** Every file came back "couldn't be read", because
  the server asked ffmpeg for an option (`framelog=quiet`) that ffmpeg 5.1, the one in Mandarin's
  Docker image, doesn't have; newer ffmpegs do, which is why the tests didn't notice. It now asks in
  a way every ffmpeg since 4 understands. It wasn't the move to the C# server: the C# server
  measured as the Node server did, and both asked the same thing.
- **Files that couldn't be read are measured again, once**, as they failed because of the option,
  not themselves. A file that fails now stays failed, as before.
- **In Docker, pull the new image for this fix.** There the measuring is done by the C# server,
  which comes with the image: `docker pull`, then re-create the container. Settings → Updates
  alone brings the Node server's half only, and the image's C# server goes on measuring the old
  way. On a Mac, which runs the Node server alone, Settings → Updates is enough.
- **Measure ReplayGain keeps to the schedule.** With Scheduling on, it measures only between the
  start and end times (01:00–06:00 unless you changed them) and not at all outside them; with
  Scheduling off, whenever, until every file is done. Either way it waits while the library is
  being scanned.
- **One album at a time, after identification.** Within the hours the library scan comes first,
  then identification, then ReplayGain: albums are measured one at a time, newest additions first,
  each once identification has looked at it, so the two run side by side, measuring a little
  behind. When identification can't go on (switched off, finished, or MusicBrainz not answering),
  measuring carries on with any album.
- **Qobuz and Tidal tracks are no longer counted as "to measure".** They have no file on the server
  and were never measured; the page now says how many there are instead.
- **Settings → Library Scanner, regrouped.** The schedule comes first, with a line saying what is
  happening now (identifying which album, measuring which, or what it's waiting for), then
  Identify albums with the MusicBrainz pack and its progress, then Measure ReplayGain with its
  counts and what it's doing. The rest of the page is as before.
- The CI's Docker check now measures a file inside the image, so an ffmpeg that refuses the options
  is caught before a release.
- New tests in `test/loudness.test.js`: the hours, the order, measuring again once, the counts, and
  the same ffmpeg options on both servers.
- The Android app for this version is 0.8.24 (version code 224). Nothing in it changed.

## v0.8.23
A test build, from the `desktop-offline` branch, which carries the `shelf` and `offline-mode`
branches: Shelf, the album view's More by and Last.fm suggestions, Random Album's choice and the
radio's six-month rule (from Rouen, MusicD Remote v1.9.2–v1.9.3), and offline shown by a symbol in
the top bar rather than a notice.

- **New: Shelf.** Flick through your collection as through a record shop's shelf, on a tablet on a
  stand or a TV: **☰ → Shelf**, `/shelf`, or **Shelf ›** on the wall display.
  - On the left, choose genres and artists' letters (A–Z, #, 1–9). Each tile counts what choosing it
    would leave. **Random** shuffles the shelf; **Spin** lands somewhere three seconds later.
  - On the right, the shelf in three looks: covers, spines (with letter tabs) or a carousel. Swipe
    for one album, swipe and hold to keep turning, flick to spin. Tap the front cover to turn the
    case over and read its track list.
  - **Play now**, **Play next** and **Add to queue** for the album in front. Along the foot, the
    remote's mini player, fixed and flat: play/pause, the zone, the volume, and a tap on the record
    brings it to the front of the shelf.
  - It does not zoom, and how it moves is said once, in a popup the first time you open it (and
    after each update, until you tick "Don't show again").
  - The whole library is sent once, by the C# server; the page filters it itself.
- **New: under an album's review**, more by its artist, the albums they appear on, and — with a
  Last.fm key in **Settings → Setup → API Keys** (or `LASTFM_KEY`) — similar artists and similar
  albums from Last.fm. Ones in your library open here; the others say "Last.fm ↗" and open there.
  Read-only: nothing is scrobbled, and only the artist's name is sent.
- **Random Album now chooses, then asks.** The disc turns, an album is chosen, and a popup offers
  **Play now**, **Play next** or **Queue**. Nothing plays until you choose. Apple Shortcuts still
  play at once.
- **Random Album Radio doesn't repeat itself within six months.** An album the radio played isn't
  played by the radio again for six months (albums you play yourself don't count). With
  everything played, the one it played longest ago comes round first. The memory is kept in the
  database, so it survives a restart and travels with a backup.
- A backup now carries the Last.fm key with the other keys, on both servers.
- Not needed here: Rouen's v1.9.2 fix (an album opened at a position in the wrong list) can't happen
  in Mandarin, whose albums keep their own ids. Smart Picks already never adds anything by itself.
- **Offline in the Android app: a symbol, not a notice.** The line across the top of the screen
  saying the server can't be reached (or that Offline mode is on) is gone. In its place, an offline
  symbol in the top bar, between the menu and the magnifying glass. Tap it to see what the matter
  is: Mandarin can't be reached (and what to check), or Offline mode is on — with a button to
  switch it off. Only the page changes: the app shows it as soon as it has fetched the page from
  the server once.
- **A browser that can't reach the server: the same symbol, not a notice.** "Can't reach
  Mandarin — check the container is running" across the top of the page is gone. The top bar's
  offline symbol shows instead, and a tap on it says what the matter is and what to check.
  It goes away by itself as soon as the server answers.
- **It comes sooner.** The page used to look for the server once a minute while all was well, so
  the notice could take over a minute to appear. Now any of the page's own requests that finds no
  server starts the looking at once: the symbol shows within about 25 seconds (never for a
  moment's blip), and it still waits while an update restarts the server.
- New tests: `test/shelf.test.js`, `test/lastfm.test.js`, `test/radio-memory.test.js`,
  `test/random-pick.test.js` and `test/offline-indicator.test.js`, and Shelf's list asked of both
  servers in `test/library-front.test.js`.
- The Android app for this version is 0.8.23 (version code 223). Its offline symbol needs no new
  app: the app shows it once it has fetched the page from the server.

## v0.8.22
A test build, from the `claude/v0.8.22` branch: backups, built-in Tailscale, the album editor and
drawing covers move to Mandarin's C# server.

- **Backup & restore is now made by the C# server.** Making a backup, keeping one on the server,
  downloading, restoring and deleting all work as before. A backup made by either server restores
  on the other.
- **Built-in Tailscale is run by the C# server.** Signing in and out and switching it on or off
  work as before. It now stays connected while the server restarts after a restore.
- **The album editor is handled by the C# server**: a corrected title, artist or year, a cover from
  a web address, undoing your edits, and the search for a missing cover.
- **Covers are drawn by the C# server** the first time each size is asked for, from the album's own
  picture: a cover you found, the one in its folder, or the one in its tracks. An album with no
  cover still gets its drawn one from the Node server, as does a picture only it reads well (CMYK,
  or with a colour profile other than sRGB).
- **Saving and deleting a Dynamic Playlist**, and the list of tags to filter by, are handled by the
  C# server.
- **Fixed: Greek titles ending in Σ** could be missed by a search typed in lower case. Both
  servers now read them the same.
- Nothing in your library changes, and covers already drawn are kept. New tests compare backup
  files, the cover search and the album editor on both servers.

## v0.8.21
A test build, from the `claude/v0.8.21` branch: album write-ups, artist stories, Pitchfork, the Qobuz app link and playlist sharing move to Mandarin's C# server.

- **An album's write-up is now made by the C# server.** That covers its year and release day,
  Wikipedia's words with Pitchfork's score and link, the artist's story, and the links to hear it
  and read about it. All work as before, and what was already looked up is kept.
- **Pitchfork's lists are read by the C# server**: Latest and Best New Music, a review's record in
  your library, and the Pitchfork part of the search.
- **The link that opens the Qobuz app** on the right record, and the share card's settings, are
  handled by the C# server.
- **Sharing a playlist as text, and importing one someone shared with you, are handled by the C#
  server.** A playlist shared from either server imports into the other.
- **Fixed: no Qobuz app link after one missed answer.** When Qobuz's site didn't answer once, that
  album had no link until the server restarted. Now it asks again next time.
- **Fixed: a write-up holding the text `&constructor;`** showed a line of program code in its
  place. It now shows the text as written.
- **Fixed: importing a shared playlist could fail** when one of its tracks was on an album the
  library hadn't finished adding. That track is now passed over, and the rest import.
- An album's year in its write-up now asks the MusicBrainz set with `MUSICBRAINZ_URL`, as the
  release days do. Before, it always asked musicbrainz.org.
- Nothing in your library changes. New tests ask both servers about write-ups, Pitchfork's pages
  and shared playlists over many made-up cases, and check every answer is the same. Wikipedia,
  Pitchfork and Qobuz's site are fakes in the tests (`WIKIPEDIA_URL`, `PITCHFORK_URL`,
  `QOBUZ_WEB_URL`). The write-up and playlist tests now run against the C# server.
- The wall display's page, which follows what plays, stays with the Node server for now.
- The Android app for this branch is at the same test address (0.8.21, version code 221).

## v0.8.20
A test build, from the `claude/v0.8.20` branch: record labels, release days, Smart Picks and the share card's suggestions move to Mandarin's C# server.

- **Record labels are now handled by the C# server, whole.** The Labels wall and each label's
  albums, the labels looked up for albums whose files carry none (MusicBrainz, then Discogs), and
  the logos (found on Discogs and FanArt.tv, or chosen by hand) all work as before. So do the scan
  log and the Discogs and FanArt.tv keys with their check.
- **Release days are looked up by the C# server** after each library scan, for albums whose tags
  stop at the year. They now ask the MusicBrainz set with `MUSICBRAINZ_URL`, as the README says.
  Before, they always asked musicbrainz.org.
- **Smart Picks and the share card's three suggestions are made by the C# server**, with the map of
  acts near what you play, built once a day.
- **Fixed: no suggestions after one missed answer.** When Deezer didn't answer once, the share card
  showed no suggestions for that artist until the server restarted. Now it asks again next time.
- **Fixed: a record label named only in other scripts** (a Japanese label, say) could be Label of
  the week, or a search result, that opened to nothing. It stays off both now, as it stays off the
  Labels wall.
- Nothing in your library changes. A new test asks both servers about share links, suggestions,
  release days and label names over many made-up cases, and checks every answer is the same. The
  label, release day, Smart Picks and suggestion tests now run against the C# server.
- When the Node server starts again (an update, Restart), the C# server takes this work back
  before anything more is done.
- The Android app for this branch is at the same test address (0.8.20, version code 220).

## v0.8.19
A test build, from the `claude/v0.8.19` branch: album identification moves to Mandarin's C# server, whole, with the MusicBrainz pack, loudness measuring and the waveforms.

- **The identification scan is now made by Mandarin's C# server.** It looks each album up by
  what its files carry, then on MusicBrainz and iTunes. It scores what it finds and applies,
  proposes or leaves the album alone, rule for rule as before. Accept, Decline, Undo, Check again
  and the album editor's Find match work as before.
- **The MusicBrainz pack is kept by the C# server too**: downloaded and checked, moved to another
  folder, and kept up to date once a day.
- **Measuring loudness and the waveforms are made by the C# server.** The gain each device gets is
  still worked out by the Node server, which plays.
- **One MusicBrainz timer.** Every request to MusicBrainz, from either server, waits its turn on the
  same timer. Together they never ask more than once a second.
- **Fixed: track names on an album missing a track.** When a match was applied without asking,
  every track after the gap took its neighbour's name. Now each track gets the name of the track
  it matched. Albums matched before keep their names; Check again on one fixes it.
- **Check again** on an album now lets the MusicBrainz pack look at it straight away, even while
  musicbrainz.org isn't answering.
- Nothing in your library changes: your matches, proposals and what Undo puts back stay as they
  were. A new test asks both servers' scorers about 700 made-up albums and checks that every score
  and verdict is the same. The waveforms match number for number. The identification, pack,
  loudness and waveform tests now run against the C# server, and so do some older tests that had
  been running on the Node server alone.
- When the Node server starts again (an update, Restart), the C# server takes the work back
  before anything more is done, so the two never work on the same album.
- The Android app for this branch is at the same test address (0.8.19, version code 219).

## v0.8.18
A test build, from the `claude/v0.8.18` branch: the whole library scan moves to Mandarin's C# server in one step.

- **The library scan is now made by Mandarin's C# server.** It walks the music folders, reads the tags,
  names untagged albums from their folders, groups the albums and writes the database. It also
  chooses the covers, recognises moved files, and keeps the rules that never remove music in a
  hurry. All of it is done rule for rule, as before.
- It runs as a program of its own, at the lowest priority, on the cores playback doesn't keep. A full
  scan is about two and a half times faster.
- It's used once the tag reader check has passed, as yours has. Until then, or where the C# server
  isn't there, the Node server scans as before. The server log says `[scan] made by the C# server`
  when it's the C# server's scan.
- Nothing in your library changes: the same albums and album numbers, with their hearts, edits and
  plays. A new test scans one music folder both ways through nine kinds of change (files changed,
  renamed, removed, a drive missing, a folder that can't be read, and more) and checks that every
  table comes out the same. Every other scanner test now runs against the C# scan too.
- When to scan (every six hours, a change on disk, Rescan) and letting a folder go stay with the Node
  server for now.
- The Android app for this branch is at the same test address (0.8.18, version code 218).

## v0.8.17
A test build, from the `claude/v0.8.17` branch.

- **Settings → Library Scanner opens at once.** The page's own words and switches are there the
  moment it opens, with the numbers it showed last time, and each part fills in as soon as its own
  answer comes. Nothing waits any more for GitHub (asked about the MusicBrainz pack in the
  background) or for the lists of albums.
- **Only what moves changes.** While the page is open, only the numbers that changed are redrawn;
  the rest of the page stays still, and the lists of albums are fetched again only when their
  counts change.
- On a library of 164,000 tracks, the page's five-second refresh now asks for under 1 KB instead
  of 725 KB, and the server makes the lists in a quarter of the time.
- **Android: on a weak signal, the track that's playing comes first.** Away from home, the app
  saves the next tracks to the phone as you listen. On a poor mobile signal those downloads shared
  the connection with the track playing, so the music stopped every few seconds. Now they wait
  until the playing track has 30 seconds in hand, and pause whenever it drops to 10 seconds or the
  music has to wait. They carry on from where they stopped.
- The Android app for this branch is at the same test address (0.8.17, version code 217).

## v0.8.16
A test build, from the `claude/v0.8.16` branch: the sixteenth step in moving Mandarin's server to C#.

- **Hearts, Listen later and record label changes are now made by Mandarin's C# server**: a
  heart on or off, albums put on or taken off Listen later, labels merged or let go, Record labels
  switched on or off, and the folder depth labels are read from.
  - Each is written as before, and the Node server is told at once, so playback, Smart Picks and
    the label lookups see it straight away.
  - A test makes each change through the C# server and checks every library screen still reads
    the same from both servers.
- Album edits move with the covers, in a later step.
- The Android app for this branch is at the same test address (0.8.16, version code 216).

## v0.8.15
A test build, from the `claude/v0.8.15` branch.

- **The tag reader check keeps what it has found when Mandarin updates.** It starts again only
  when one of the two readers changes. Files already checked by v0.8.13 or v0.8.14 count, so this
  update doesn't send the check back to the start.
- **The check is quicker.** It reads a few files at a time, one on each core playback doesn't
  keep, and no longer rests between batches. While something is playing it still goes gently.
  - When the old reader stops on a file with several in hand, it reads those again one at a time
    to find the file, as before.
- **It shows about how long it has left**, in *Settings → Library Scanner → New tag reader check*.
- The report says which two readers it compared.
- The Android app for this branch is at the same test address (0.8.15, version code 215).

## v0.8.14
A test build, from the `claude/v0.8.14` branch: the fourteenth step in moving Mandarin's server to C#.

- **The scanner now reads tags with Mandarin's C# server.** It reads a folder's new and changed
  files together, several at a time: one file on each core playback doesn't keep (three on a
  four-core machine, two while DSP is in use), each at the lowest priority.
  - The library comes out exactly as before. A new test scans the same music both ways and checks
    every track, album and tag is the same.
  - It switches over by itself only once the tag reader check (v0.8.13) has read every file in
    your library the same both ways. Until then, and after each update until the check has run
    again, the scanner reads tags itself as before.
  - A file read differently later sends the scanner back to its own reader until it's put right.
  - Should the C# server not answer, the scan reads the tags itself and says so once.
  - *Settings → Library Scanner → New tag reader check* says which reader the scanner uses.
    `TAG_READER=node` keeps the old reader; `csharp` uses the new one without waiting.
- The Android app for this branch is at the same test address (0.8.14, version code 214).

## v0.8.13
A test build, from the `claude/v0.8.13` branch: the thirteenth step in moving Mandarin's server to C#.

- **Playback comes first on the processor.** Playback keeps a core of its own, or two while DSP
  is in use. Everything else runs on the other cores. On a four-core machine that is one core for
  playback and three for scanning and the rest; with DSP, two and two.
  - Playback means Mandarin's audio engine for a sound device on the server, and every conversion
    a device is waiting for or will play next, made by either server.
  - Scanning, measuring ReplayGain, the tag reader check below and the phone's downloads run at
    the lowest priority, and their disk reads go last.
  - ReplayGain is now measured on every core playback doesn't keep, a file on each, instead of one
    file at a time.
  - DSP keeps its second core for ten minutes after its last conversion, so the split doesn't
    change at every track.
  - *Settings → Library Scanner → Processor* shows the split.
  - Playback runs at a higher priority too when the container has `--cap-add SYS_NICE` (or
    `--privileged`, which a USB DAC needs anyway). Without it, playback still has its own cores.
  - `PLAYBACK_CORES=1` or `2` fixes how many cores playback keeps; `0` shares every core.
    `PLAYBACK_CORE=<n>` still picks the core.
- **A check of the new tag reader, on your own library.** Mandarin's C# server now has its own tag
  reader, a copy of the one the scanner uses. Before the scanner moves to it, every file is read by
  both, in the background, and the two readings are compared. Nothing in your library changes.
  - *Settings → Library Scanner → New tag reader check* shows how far it has got. **Copy report**
    copies the result; please send it to the developer.
  - It waits while a scan runs, and checks new and changed files after each scan. After an update
    it reads every file again.
  - A file the old reader can't survive (a damaged WAV can stop it) is noted, and the check goes on.
- The Android app for this branch is at the same test address (0.8.13, version code 213).

## v0.8.12
A test build, from the `claude/v0.8.12` branch: the twelfth step in moving Mandarin's server to C#.

- **The phone's downloads and its music away from home are now made and sent by Mandarin's C#
  server:** a download at Original or Opus 256 quality, and the Opus stream the phone plays away
  from home, with the album's next two tracks made ready behind it.
  - The same audio as before: a new test checks each FLAC is the very file the Node server's
    settings make, and each Opus file decodes to the very same sound.
  - Kept in the same place under the same names, so downloads and Opus already made are used as
    they are.
- The album's download list (with its ReplayGain numbers) and automatic downloads still come
  from the Node server; neither makes a file.
- The Android app for this branch is at the same test address (0.8.12, version code 212).

## v0.8.11
A test build, from the `claude/v0.8.11` branch: the eleventh step in moving Mandarin's server to C#.

- **Conversions are now made by Mandarin's C# server.** A file a device can't take as it is
  (24/96 to Sonos, a 24-bit WAV, a streamer's own rate and depth) is converted with ffmpeg by the
  C# server and sent as it is made; the next tracks of what's playing are made ahead there too,
  and the cache kept under its size. The same settings to the letter: a new test checks each kind
  of conversion is the very file the Node server's settings make, byte for byte.
  - The Node server still makes what only it can: a zone's DSP, a ReplayGain level, 32-bit
    output, Opus for the phone away from home, and Qobuz and Tidal. Each file is made by one.
- **Fixed: the phone's volume away from home.** The phone's volume has only a few real steps
  (often 15), so a level set from the page came back slightly different, and the slider jumped
  back and forth while the phone caught up — worst away from home — and + or − could get stuck.
  The app now says how many steps it has; the page moves one step at a time and shows each
  change as the phone will set it.
- **Fixed: signed in to Tailscale again, the app stayed offline** until the network changed. It
  now looks for the server again as soon as the Tailscale screen says connected.
- The Android app for this branch is at the same test address (0.8.11, version code 211).

## v0.8.10
A test build, from the `claude/v0.8.10` branch: the tenth step in moving Mandarin's server to C#.

- **Converted audio, once made, is now sent by Mandarin's C# server.** A file a device can't take
  as it is (24/96 to Sonos, a 24-bit WAV, a streamer's own rate and depth) is converted once by
  the Node server with ffmpeg and kept; the next tracks are made ahead of play. From then on the
  C# server sends the kept file, with seeking, and marks it as used so the cache keeps it.
  - The same bytes and headers, range for range: a new test converts each kind once, then checks
    the C# server's copy against the Node server's.
- Still the Node server's: making a conversion the first time, a conversion with a zone's DSP or
  a ReplayGain level, 32-bit output, Opus for the phone away from home, and Qobuz and Tidal.
- The Android app for this branch is at the same test address (0.8.10, version code 210).

## v0.8.9
A test build, from the `claude/v0.8.9` branch: the ninth step in moving Mandarin's server to C#.

- **Music files are now sent by Mandarin's C# server** whenever a track goes out as it is stored:
  to Sonos when it can play the file (its format, at most 24-bit/48 kHz, stereo, not DSD), and to
  a streamer that was promised the file itself. Straight from the disk, with seeking as before;
  before, the Node server read the file and the C# server passed every byte along.
  - The same bytes, the same headers, the same answer to every kind of range a player asks for:
    a new test checks each track against the Node server's.
  - A speaker's address carries a signature, which the C# server checks.
- Anything converted still goes through the Node server and ffmpeg: a file above what the device
  takes, a ReplayGain level, Opus for the phone away from home, and Qobuz and Tidal tracks.
- **Fixed: the Playlists screen's Import button no longer stays on Home** after going back from
  Playlists. It only went when the way out happened to clear it; it now always goes with the screen.
- The Android app for this branch is at the same test address (0.8.9, version code 209).

## v0.8.8
A test build, from the `claude/v0.8.8` branch: the eighth step in moving Mandarin's server to C#.

- **Your own playlists are now Mandarin's C# server's:** the list, opening one, making, renaming
  and deleting one, and adding tracks or whole albums to one.
  - Kept where they always were, in the same shape, so nothing to move or redo.
  - A Qobuz or Tidal playlist still shows only while you're signed in to the service with its
    import on, and is kept as it is while hidden.
  - Each change is saved in one go, so two changes at the same moment can't undo each other.
  - A new test makes every kind of change once through each server, from the same starting
    point, and checks both the answer and what was saved are the same.
- Sharing a playlist as text (to MusicD Remote and back) still comes from the Node server.
- The Android app for this branch is at the same test address (0.8.8, version code 208).

## v0.8.7
A test build, from the `claude/v0.8.7` branch: the seventh step in moving Mandarin's server to C#.

- **Settings that are only kept and read are now Mandarin's C# server's:** the wall display (on
  or off, and its seconds), Smart Picks (on or off, and its hour) and Home's rows (which, in what
  order). Saved in the same place, so the Node server sees a change at once.
- **Dynamic playlists are now read by the C# server:** the list, a playlist's albums, and its
  tracks as the player asks for them. They are saved Library views, so they come from the same
  Library wall as v0.8.4's.
- Your own playlists, share links and the waveform switch still come from the Node server: each
  depends on something only it knows (whether you are signed in to a service, which sites it
  links to, whether ffmpeg works).
- The Android app for this branch is at the same test address (0.8.7, version code 207).

## v0.8.6
A test build, from the `claude/v0.8.6` branch: the sixth step in moving Mandarin's server to C#.

- **Home's rows are now read by Mandarin's C# server:** Album of the day, Label of the week,
  Recently played and Not played lately.
  - Album of the day is still chosen once a day, at 00:01 on the server's clock, and kept through
    scans and restarts; both servers read and keep the same choice, and it still leaves Home once
    played. The day and the week come from the Node server, so a time zone set for the container
    is followed exactly as before.
  - The same answers as the Node server's, checked by the test that compares the two.
- Smart picks, radio and the server's status still come from the Node server.
- The Android app for this branch is at the same test address (0.8.6, version code 206).

## v0.8.5
A test build, from the `claude/v0.8.5` branch: the fifth step in moving Mandarin's server to C#.

- **Album covers and label logos are now sent by Mandarin's C# server.** Every size of a cover is
  still drawn once by the Node server and kept; from then on the C# server sends it. After a scan
  the tile size of every album is drawn ahead, so nearly every cover on the walls comes from C#.
  - The same rules: an address from before a cover changed gets the album's current cover, and a
    browser can keep a cover for good once it has it.
  - The same pictures, byte for byte, with the same caching headers (a new test checks).
  - A Sonos speaker fetching a cover by its own address is still answered by the Node server,
    which knows the speakers; a cover address handed to a speaker works in C# too.
- The Android app for this branch is at the same test address (0.8.5, version code 205).

## v0.8.4
A test build, from the `claude/v0.8.4` branch: the fourth step in moving Mandarin's server to C#.

- **Reading the library is now Mandarin's C# server's job:** the Library wall with every sort and
  Focus filter, search, the artists list and an artist's albums, an album's page, genres and
  decades, the random wall, Favourites, Listen later and Home's genre row.
  - The same answers as before, field for field and in the same order: a new test asks both
    servers the same questions, then changes the library (a heart, Listen later, an edit, labels
    switched on, a merge, plays) and asks again.
  - The Node server still scans, takes edits, hearts and label changes; the C# server keeps its
    copy of the library in step with the Node server's, so a change shows at once.
  - A streamed album's page (Qobuz, Tidal) still comes from the Node server, which asks the service.
- **Pages and lists are compressed again.** Since v0.8.3 the page's own files went out without
  compression; what the C# server answers is gzipped now, as before.
- The Docker image now includes libicu, so names sort the same way in both servers.
- The Android app for this branch is at the same test address (0.8.4, version code 204).

## v0.8.3
A test build, from the `claude/v0.8.3` branch: the third step in moving Mandarin's server to C#.

- **The page and its files are now served by Mandarin's C# server:** the page itself, its script
  and stylesheets, the icons and the fonts, everything in `public/`. Behind the sign-in as before,
  with the same caching: an hour for icons and fonts, while the page, its script, stylesheets and
  JSON are checked each time, so an update is seen at once. A copy still current is answered "not
  modified", the Android app's offline copy included.
- The Android app still gets its own page (without `viewport-fit=cover`) and its own stylesheet
  (every safe-area allowance at zero, plus the app's rules), as before.
- Every address that isn't a file in `public/` still goes to the Node server: its routes outside
  `/api` (`/login`, `/display`, the streams), and the page it opens for a deep link.
- The Android app for this branch is at the same test address (0.8.3, version code 203).

## v0.8.2
A test build, from the `claude/v0.8.2` branch: the second step in moving Mandarin's server to C#.

- **Signing in, signed-in devices and the gate are now Mandarin's C# server's.** Making the
  account, signing in (SRP), the "Enter your current password" check, changing the password,
  the list of signed-in devices and signing one out are all answered by C#, and so is the gate in
  front of everything else: a request from a device that isn't signed in stops there and never
  reaches the Node server.
  - The same rules, word for word: the account made only from the home network, five wrong
    passwords from one address locking it out for 15 minutes, every failure slowing the next
    attempt, an unknown username answered as if it were real, the cookie for browsers and the
    token for the Android app.
  - Nothing to sign in again: the account and the devices are the same tables in the same
    database, read and written by both servers. A token made by either works with the other.
  - The sign-in maths (SRP) is checked against the same fixed example as the page and the
    Android app, to the byte.
  - Streams and covers are still decided by the Node server (a Sonos speaker can't sign in: its
    addresses carry a signature, or come from a speaker the Node server knows).
- **A library scan no longer fails when something else writes to the database meanwhile.** The
  scan's transactions read first and asked for the write lock at their first write; if another
  connection had written in between (a device signing in, a setting saved), SQLite refused at once
  ("database is locked") and the whole scan stopped. Every transaction now takes the write lock at
  its start and waits its turn. Found because the C# server writes to the same file: a scan running
  while a device signed in failed. Checked: 20 forced scans against 100,000 writes from another
  connection, none failed.
- **Streamers' events still reach the Node server** (a streamer telling Mandarin its state changed
  can't sign in, and goes past the gate as before), and the Node server's loopback-only routes
  (`/internal/`) stop at the front door.
- Every response C# writes itself says so (`X-Mandarin-Answered: C#`), and `test/front.test.js`
  pins which server answers what, so a moved part can't quietly fall back to Node.
- The Android app for this branch is at the same test address (0.8.2, version code 202).

## v0.8.1
A test build, from the `claude/v0.8.1` branch: the first step in moving Mandarin's server from
Node.js to C#.

- **Mandarin's server in C# is the front door.** A new program (`server/`, .NET 10) takes
  Mandarin's port and starts the Node server behind it, on a port on `127.0.0.1` that nothing else
  can reach. It answers the parts already moved to C# and passes everything else on as it came.
  Each part of the server moves to C# in a later build, behind the same tests. When nothing is
  passed on any more, Node leaves the image. `server/README.md` keeps the list of what has moved.
  - Who is asking goes through unchanged. Home and away are told apart as before, the built-in
    Tailscale included, and no device can claim to be at home by sending a forwarded address of
    its own.
  - Streams to a room or a renderer, held requests and backup uploads pass straight through, as
    long as they take.
  - In-app updates work as before: the Node server still runs through `launcher.js`. Restart and
    Shut down stop the C# server with it, so Docker's restart policy acts as before.
  - Every response says which server it came through (`X-Mandarin-Server: C# 0.8.1`).
- **Tested both ways.** The whole suite runs with every test's server behind the C# server
  (`MANDARIN_FRONT=1`, as CI does on Node 22) and directly (as on Node 20). Both must pass.
- The Docker image starts the C# server, which starts the Node server. Nothing to change in
  `docker run`.
- The Android app for this branch is at the same test address as v0.8.0's (0.8.1, version code 201).

## v0.8.0
A test build, from the `claude/v0.8.0-csharp` branch. v0.7.x carries on beside it until this one
has proved itself.

- **Mandarin's audio engine, written in C#.** A sound device on the server's own computer (a USB
  DAC, the speakers, HDMI) is now played by a native program of Mandarin's own (`engine/`, .NET 10,
  built ahead of time: no .NET is needed where it runs). It holds the device open through ALSA.
  ffmpeg decodes each track straight into the engine's own buffer, 64 MB, a few minutes ahead at
  CD rates. One thread of the engine's own, and only that thread, writes to the device, on the
  core kept for playback and at a real-time priority where the system allows it. It allocates
  nothing while it plays. The server's own work (a library scan, an import, its own memory
  clean-up) is no longer anywhere in the path from the decoder to the device.
  - Gapless as before: the next track at the same rate goes into the open device with nothing
    between them. Pause holds the device where it is (or, on one that can't pause, hands it again
    what it was holding). A seek is heard at once.
  - Where the device is in a track is read from ALSA (what the device has still to play), not
    worked out from a clock.
  - Volume as before: untouched at 100% or on Fixed volume, scaled on the same 50 dB curve below.
  - A device that ran dry is put right at once and logged with how much was held ahead.
  - Checked bit for bit: two tracks (16- and 24-bit) played through the engine, into a file and
    through the ALSA library itself, come out sample for sample as each track decodes on its own.
- **Nothing stops playing on the way.** The Docker image carries the engine. An install updated
  from Settings downloads it once from the new "audio-engine" pre-release, checked against its
  checksum. Until it is there, on a Mac for now, or with `AUDIO_ENGINE=0`, devices play exactly as
  in v0.7.x. `/api/health` says which: `"audio_engine": "0.8.0"` or `null`.
- **Docker:** `--cap-add SYS_NICE` (or `--privileged`, as for the USB DAC already) gives the
  playback thread its real-time priority. Without it, it plays at an ordinary priority.
- **The Android app for this branch** is a direct download for testing:
  `https://github.com/meltface-80/Mandarin/releases/download/test-android/mandarin-android-test.apk`.
  It is 0.8.0 (version code 200), so a later v0.7.x app won't install over it: going back to v0.7.x
  before v0.8.0 is released means uninstalling it first.
- Under the hood: `engine/build.sh` builds the engine; CI builds and tests it with the rest
  (`test/engine.test.js`); the image builds it for amd64 ahead of time and for arm64 as one
  self-contained file.

## v0.7.10
- **A service's import switch now decides what is in the library** (Tidal and Qobuz). Off: none of
  its albums are on the walls, in search or on Home, and none of its playlists show, straight away.
  On: all back straight away, then brought up to date. Before, off only stopped further imports, so
  everything already brought in stayed. Update library now could also run an import with the switch
  off, and an import still running when it was switched off finished anyway. Update library now is
  hidden while the switch is off. Nothing is deleted either way, and Clean up leaves hidden albums alone.
- **Both switches start off.** Signing in to Qobuz or Tidal brings nothing into the library until you
  switch it on. A switch you have already set keeps its setting; one never touched is now off.
- Your own playlists saved while signed out of a service, or with its switch off, no longer drop that
  service's hidden playlists.
- **A signed-in Qobuz or Tidal account no longer weighs on the server.** Every import (20 s after
  each start, every six hours, after every rescan) fetched every favourite, purchase and playlist
  album again and rewrote all its tracks, changed or not — after a restart, one request per album,
  one after another, while the app waited on the same server (measured: 300 favourites, 306 calls,
  32 s). Albums already here and read within the week are kept as they are (6 calls, 0.6 s).
  The cover warm-up runs one pass at a time instead of one per library change.
- **The mini player, on touch screens** (the Android app, the iPhone and iPad home-screen app,
  tablets), is 15% taller, with a larger cover, buttons and text. **On a desktop** it is a quarter
  of the screen wide in the bottom-right corner, twice the height: a cover twice the size, the
  title beside it and the controls under the title.
- **On a tablet the album view fills the screen**, as on a phone, instead of a card over the page.
- **About this album grows downwards** under the cover when expanded; it had risen over the
  bottom of the cover.
- **Every album view shows the album's total time**, on the Tracks line, centred under Play Now
  and Queue.
- **The mini player can be moved on a desktop.** Press anywhere on the bar but a button and drag
  it: it goes where it is dropped, kept wholly on screen, and is there again next time (this
  browser remembers it). A click on the cover or the title still opens Now playing; the end of a
  drag doesn't. Double-click the bar to send it back to its corner. The volume sheet opens beside
  it, and near the top of the screen the room list opens under it. Phones and tablets are unchanged.
- Tests: the drag with a real mouse in a browser (a quick flick, the edges, click against drag,
  the sheets, a reload, the double-click, a tablet left as it was).

## v0.7.9
A full review of the server, the page, the Android app and the network engine.

- **Speakers and streamers are found more reliably.** Every search goes out from each of the
  machine's LAN addresses, worked out at the search: a server started before its network was up,
  or whose address changed, used to search from an address it no longer had and find nothing
  until restarted. VPN, Docker and VM interfaces are never used, and the server's own address is
  a private LAN one (it could be a VPN's). A Sonos household whose addresses had all changed is
  read in seconds (the old addresses were tried one by one, ten seconds each). A streamer that
  misses a search round, as multicast often does on Wi-Fi, is checked directly and stays listed.
  A Sonos player's model is retried when it failed to load.
- **Leaks fixed.** The Sonos and streamer loops kept every timer they made (some 98,000 a day);
  the album lookup caches grew without limit (their cap was never applied).
- **In-app updates work from a folder with a space in its path** (a home folder named "John
  Smith"): the download was unpacked through a shell, unquoted.
- **One stray error in background work no longer stops the server**; it is logged.
- **Share card.** The popup ends under its last line on Now playing (a 106px reserve for the
  transport bar was there even where the bar is hidden), and the × sits closer into the corner.
  Suggestions near what you play always come before an act near nothing you play.
- **The Library's Sort sheet keeps keyboard focus** on the row you pressed.
- **Dead code removed**: an unused New Releases picker, a Roon-era queue function, unused helpers,
  a pasted-eight-times block, and a 32 MB build of the network engine committed by mistake.
- **Checked and sound:** sign-in and the media gate, backup ids, the Android app's network
  timeouts, local ports (127.0.0.1 only) and service teardown, and the network engine (go vet and
  its tests clean; the Android core module's 47 tests pass).

## v0.7.8
- **An album's ⋯ menu is all on screen on a tablet.** From 720px up (an iPad either way round,
  a laptop) the menu opens upwards from the button row, and with only the title and the artist
  line above that row it rose past the top of the panel, which cut it off: the first two items
  could be neither seen nor tapped. The title, the buttons and the tracks now start lower, by
  exactly the room the menu needs (measured, for however many items this album's menu has and
  however many lines its title takes), and the menu stays clear of the Share button. Scrolled so
  there is no room above, it opens downwards instead.
- **About this album sits under the cover on a tablet**, in the left-hand column, with the title,
  the buttons and the tracks beside it. On a phone nothing moves: the review follows the tracks.

## v0.7.7
- **Playback on the server keeps clear of the server's other work.** A scheduled library scan
  during playback was found to run a sound device dry (the scan's reads held up the thread that
  feeds the device). Now the scan runs on a thread of its own, at a lower priority, with its own
  database connection; the page follows its progress as before. Conversions prepared ahead run
  below playback. On a Linux machine with four cores or more, the last core is kept for the
  decoder and the device sink and the server runs on the others (`PLAYBACK_CORE=0` turns this
  off, `PLAYBACK_CORE=<n>` picks the core); with `--privileged` the pair also runs at a higher
  priority. Measured: a full scan of 3,000 tracks used to hold the server's thread for seconds;
  now its longest hold is a millisecond.

## v0.7.6
- **A sound device on the server no longer runs dry when the feed pauses.** A bit-for-bit
  capture showed the device playing its whole buffer again — 131,072 frames, three seconds,
  repeated — six times in a two-minute track, and the track then ending early by the time lost.
  That is what an ALSA underrun looks like: the only slack between a pause in the feed and a dry
  device was the device's own buffer. ffmpeg's reader now queues a minute of audio (at 44.1 kHz;
  half that at 96) ahead of the device, filled by the decoder, which runs well ahead. Underruns
  are now logged as they happen, with the feed's longest waits (for the decoder, for the device,
  and for the server itself) so the cause can be read off the log.
- **A WAV or AIFF played to a sound device on the server, or to a renderer that won't take it,
  is now bit-perfect.** It goes as FLAC at its own rate and depth, and the conversion dithered at
  its 32-bit output before the encoder cut the samples to 24 bits — which took one 24-bit LSB off
  an eighth of the samples, always downwards. Found by a bit-for-bit capture of the server's
  output against Roon's. A conversion that changes only the container (same rate, same or deeper
  bits, an integer lossless source) now has no dither, and a test decodes the result and compares
  every sample. Dither stays where it belongs: a resample, a gain, DSP, or a lossy source.
- **The three acts under the share card are chosen for you.** Still from Deezer's related
  acts, but weighted by what you play: a taste graph is built once a day from the related lists
  of your most-played acts, and an act near nothing you play scores next to nothing — so a
  children's act or a wrong-genre act stays off the row without any genre to filter on. Two of
  the three are acts you have not heard of (not in the library, never played); the third is an
  act you know with a record you don't own, never one you play heavily. Each names the act's
  best-known record (from their top tracks) rather than their debut, with a line saying why it is
  there ("Near Steely Dan and Boz Scaggs, which you play"). The draw is weighted random among the
  best and remembers what it showed for a month, so the same record shared twice gives a
  different three. With no listening history yet, Deezer's own order stands.
- **The share card comes up at once, on Now playing and on the album page.** It is drawn from
  what the page already has, and the three acts are asked for only once it is on screen. What
  used to hold it up: it asked for the cover at a size nothing else used (1000 px, rounded up to
  the server's 1200 px step), so every first share of a record meant the server decoding and
  re-encoding the full cover and the phone downloading it — now it asks for the 800 px picture
  Now playing and the album page already show, the browser's own copy; the duck tile was a
  900 KB PNG for a 96 px drawing — now 30 KB; a wordmark the card doesn't carry was still
  requested as "/null", which came back as the whole app page on every draw; and the pictures
  were fetched one after another — now together. Measured in the browser: a cold share went
  from about 1.1 MB over the wire to nothing, and from 335 ms to 130 ms on a fast link (far
  more on a phone away from home).

## v0.7.5
- **The share card's duck is a rounded-square brass tile.** The app icon's shape — the duck in brass
  on a dark ground with a brass outline, corners in the card's own proportion — at the size and
  place the round disc had.

## v0.7.4
- **A Qobuz or Tidal album queued after the phone's own music plays when it is reached.** Playing
  music stored on the phone, the app's player holds the list itself, and a server album queued
  after it goes into that list. Until now a server track reached there was fetched cold, with
  none of the care the server's own queue gets: not fetched ahead, an error never tried again,
  nothing carried on when the server was back — so the page showed it about to play, without its
  cover, and the player stayed silent until Play now. Now the server's tracks in the phone's
  list are fetched ahead while the phone's music plays, tried again on an error, picked up when
  the server answers again, and Now playing has their cover and album by their id or, failing
  that, by the cover address the server gave them.
- **Music on device has Focus and Sort**, as the Library wall does, in the Android app: sort by
  album name, artist, release date or random; focus by artist, decade or quality (Hi-Res,
  lossless, lossy), each chip tapped once to include and again to exclude. Worked out on the
  phone, where that music lives, and remembered per device.
- **An artist's page shows everything of theirs in your library.** Tapping an artist's name used
  to ask the server alone, so an artist whose albums are on the phone came back as "0 albums".
  Now the page lists the server's albums (your files, Qobuz, Tidal) and the phone's own under
  "On this phone", and the phone's part stands even when the server can't be reached.
- **Albums from anywhere can be multi-selected together and played** in the Android app. Playing
  on This phone, a selection of your files, Qobuz, Tidal and the phone's own albums is one queue,
  with Play now, Play next and Queue meaning the same for all. With a room or a device as the
  zone, the server's albums go there and the phone's are left out, with the word "Unable to add
  music on this phone to queue". Before, the phone's albums went to the server with the rest, which knows nothing of them
  and refused the lot ("offsets required").
- **The share card carries the duck.** The duck, as a round black disc, sits inside the card's
  bottom-right corner, on the glass beside the album details, never on the border; with a review
  on the card it shares the foot with the review's source.
- **The Backup page says the API keys part carries the server's Tailscale identity**, so a
  restore onto a fresh install is the same node on your tailnet (it has since v0.7.2).

## v0.7.3
- **Qobuz and Tidal favourites follow both ways, by themselves.** Remove an album from your
  Qobuz or Tidal favourites on its page (⋯ → Remove from … favourites) and it is gone from the
  service, its page closes and its tile is off the wall at once — no rescan, no import. Add one
  and the walls take it in. A favourite added or removed in the Qobuz or Tidal app follows here
  on the next look: the server compares the service's favourites (and Qobuz purchases) with what
  it keeps every two minutes, and the page asks for that check when you come back to Home or the
  Library wall. The six-hourly import still brings the playlists. The page of an album is
  itself a look: opened, what the service says of its favourite is what the library goes by —
  no longer a favourite there, it is off the walls from the next draw, never "not in your
  favourites" on a page the walls still keep. Rescan library and the import let go by the
  service's id lists asked for now, so a listing that lags a removal (or a page of it cached
  within the minute) can no longer keep an album in.
- **One Update, the server first, the app after.** In the Android app the Update button used to
  start both at once; installing the app replaces the page, so the server's update ran unseen — a
  failure never shown, the offer back on the next open. Now the server updates first and, once it
  is back, the app's download and Android's installer follow; a server failure is shown and
  retryable, the app's update waiting on it. With the server on offer the page asks the app
  afresh, not from its hour's cache (the app's build lands minutes after the server's release,
  and the cache was what kept the banner saying "server only"), says "the app's vX follows in a
  few minutes" meanwhile, and asks again after the restart. The banner also sees the server back
  by its version, so a quick restart no longer leaves it on "Restarting…".
- **An album's page says why it is in the library.** A streamed album's page reads "In your
  library as a Qobuz favourite since 3 Oct 2026", "… as a Qobuz purchase", "Here for a Tidal
  playlist or favourite track" or "Played from Qobuz — not in your favourites", and "not out
  until 16 Oct 2026" for one not released yet. An album that appeared unasked — Qobuz lists a
  pre-release in the favourites its own app keeps out of sight, or a favourite another app
  linked to the account added — can be read off its page and removed there.

## v0.7.2
- **Hide / unhide on Audio Devices.** Devices you can't forget (a computer's HDMI outputs, say)
  can be hidden: tap **Hide / unhide**, tick them, tap **OK**. Hidden ones leave the list, and one
  that can be switched off is, so it leaves the zone picker too. Tap Hide / unhide again and the
  hidden ones are listed under Hidden: tick one and OK to bring it back. A note after OK says so.

- **The server's Tailscale identity travels with a backup's keys.** Restored onto a fresh install
  (a rollback, a rebuilt data folder), the server is the same node on your tailnet: the same
  address and name, no signing in again, and the phone's learnt address still right. Before,
  every reinstall was a new node, which is why away from home kept needing Tailscale set up
  afresh. The built-in Tailscale also now reports whether its node is online and any warning
  Tailscale raises, and rebinds, then restarts itself, when it has said Running but not online
  for a minute.
- **Leaving the Wi-Fi, the app follows at once.** The Wi-Fi gone with mobile data still up: the
  page's connections over it would hang rather than fail, and the page with them, until the
  app was closed and opened again. They are dropped at once, the way to the server looked at,
  and the server asked for within seconds; with no way to it, the app's own copy takes over.
  The page's own asks give up on a dead connection after 25 s too.
- **A fresh look at matching.** A copy that is the whole of itself on a bigger pressing (every
  track there, to the name and the second) is the same record: one edition difference, not a
  penalty a track, so a ten-track original on a twenty-track anniversary pressing now applies
  and the page says "the same record; this pressing has 10 more tracks". The pressings of a
  record with your track count or within one of it are fetched (eight, not three) before the
  best is chosen. Spaces are not a difference ("LateNightTales" is "Late Night Tales"). A
  folder that is one disc of a set ("CD2", "Disc 2") is scored against that disc of the
  release alone.

## v0.7.1
- **"UPnP error 501: … is not responding: socket hang up" on a renderer** (Audirvana's UPnP
  renderer on a Mac, among others): the player had closed the kept-alive connection the control
  request went out on. The request is now sent once more on a fresh connection, as Node's own
  guidance has it; a request that fails on a fresh one is still a failure.
- **Settings' × is the brass disc** it was meant to be in v0.7.0 (an older rule outweighed it),
  at the top bar's button size, as every page's ‹ already was.

## v0.7.0
- **Qobuz and Tidal are supported, experimentally.** Used the way their own apps and the Lyrion
  Music Server plugins use them, in line with each service's terms of service; those who use them
  do so at their own risk.
- **A USB DAC on a Mac** may give trouble for some; a fix is being worked on.
- **Various UI and UX improvements** across the app.
- **Tidal** (Settings → Services). Sign in with a Tidal subscription on tidal.com — Mandarin shows
  a link and a code, and notices by itself when the sign-in lands; the token is kept and renewed,
  never a password. Then everything Qobuz has (v0.6.23), the same way: your favourite albums as
  albums in the library (every one, a Tidal mark on the cover), your Tidal playlists and
  favourite tracks as playlists here, the Tidal browser (☰ → Tidal: search, new releases,
  recommended, top, rising, an artist's albums) as the album grid with **+** / **✓** on each
  cover and the album's own page on a tap, **Add to / Remove from Tidal favourites** in the ⋯
  menu, Clean up on the Library Scanner page, signed out it all steps aside. The same API and
  credentials as the Lyrion Music Server's Tidal plugin, used the same way.
  - Streamed through the server's transcode cache like a file, the next track ready behind the
    one playing. CD quality comes as one address; Tidal's hi-res FLAC (up to 24/192) comes as
    MPEG-DASH, which the server joins into one stream for ffmpeg on its own loopback. *Stream
    quality*: CD, or Hi-Res where Tidal has it (CD asked for instead where Tidal answers a hi-res
    ask with anything else). What Tidal streams a track at is learnt on the first play and the
    rows corrected.
  - Under the hood the two services share one library side (lib/services): rows, kept and held
    albums, playlists import, Clean up, pruning, and one set of routes per service. A service's
    playlists carry which service they are from.
- **The side menu, shorter**: Pitchfork, Labels, Qobuz, Tidal, Listen later, Dynamic Playlists,
  Playlists. Home, Random albums and Smart Picks leave it (Home's rows are where they live; ‹
  goes Home), **Import** is a button in the top-right corner of the Playlists screen, and **Discover** is
  gone altogether, its page in Settings → Setup with it.
- **‹ from a record label's albums goes back to the album** you opened the label from, not to
  the list of all labels.
- **The queue, edited.** On Now playing's Queue tab, hold a track to start selecting (it is the
  first pick), tap more in the order you want them; **⋯** beside the remaining time plays the
  selection now (moved to after the track playing, the first of them played) or next (moved), or
  removes it; **Clear all** empties the queue. Sonos rooms, renderers and the phone alike.
- **The Random albums wall is titled**, as every other grid screen is.
- **A long press selects what it is on**, everywhere there is a selection: album grids, an album's
  tracks, the labels grid and the queue all start with that tile or row as the first pick.
- **Settings' ‹ and × are brass discs**, as every ‹ and × in the app, at the top bar's size.
- **The menu button is Home's alone**: on the album grids, Labels, Listen later, the playlists
  and an artist's page, the brass ‹ stands in its place.
- **The search asks Qobuz and Tidal too.** From Home or the Library, signed in, each service's
  artists (chips) and albums (tiles, **+** / **✓** on the cover) follow the library's results —
  an album from either opens and plays whether or not it is in your library, both versions shown
  where both have it; an artist opens their albums in the service's browser. The Library wall's
  filter asks them for the letters typed too. Qobuz, Tidal and Pitchfork are each asked on their own and
  land as they answer, close behind the library's own results (a 200 ms debounce, as the
  services' own apps type ahead; the server keeps each answer an hour); the previous letters'
  sections stay, dimmed, until the new ones land, so nothing blinks out as you type. A tap on a
  result no longer closes the search, so the results are there when the album's page closes.
- **Rescan library goes on to the services**: once the music folder is scanned, Qobuz and then
  Tidal are brought up to date, in that order, each where you are signed in with the import on.
  The toast says so.
- **The Qobuz, Tidal and Pitchfork pages have a top bar** like every other screen: the name at the
  bar's height in the display face, the close disc in brass at the top bar's size, the bar's
  rule beneath, no grip.
- **Settings → Services, uniform**: the Qobuz and Tidal blocks the same — one width for the two
  quality selects, the same words on the signed-in line (Hi-Res or CD quality after the
  subscription), the same spacing.
- **Now playing's album name opens the album the track is from** — a Qobuz or Tidal album you
  started opens as itself, not the copy of the same record on your drive.
- **The Library's Focus and Sort** sit in their own row under the top bar again, as smaller
  pills — Focus on the left, Sort on the right — and stay in view while the grid scrolls. The
  search glass stays in the top bar at its size; the title keeps its place at every width.

## v0.6.23
- **Qobuz** (Settings → Services). Sign in with a Qobuz subscription; your favourites and purchases
  become albums in the library (every one), and the Qobuz browser (☰ → Qobuz) searches the
  catalogue and plays any album — to a Sonos room, a streamer, a USB DAC on the server or the
  phone — streamed through the server one track at a time with Qobuz's signed requests, the next
  track made ready behind the one playing. Every play is reported to Qobuz; nothing is downloaded.
  The same API and credentials as the Lyrion Music Server's Qobuz plugin, used the same way.
  - **Services** is the second item in Settings, as planned, with the Qobuz card: sign in, stream
    quality (CD, Hi-Res 24/96, 24/192), favourites and purchases in the library on or off, Update
    library now, Sign out.
  - The browser shows its albums as the album grid the rest of Mandarin draws, the Qobuz **+**
    in the corner of each cover; tapping an album opens its page here, the same page as any album.
  - Two favourites, kept apart: the **+** on a cover in the browser (a **✓** once added) and
    **Add to / Remove from Qobuz favourites** in the ⋯ menu on an album's page are the Qobuz
    favourite; the heart is Mandarin's, as on any album.
  - Your Qobuz playlists and favourite tracks are playlists here (each by its name, and "Qobuz
    favourite tracks"); the albums their tracks come from are known but off the walls.
  - Signed out, Qobuz albums and playlists leave the walls and the Playlists screen; their rows stay
    for the next sign-in.
  - A Qobuz album's page has no Download, Edit album or waveform; it isn't in offline mode.
- **Clean up** (Settings → Library Scanner): albums whose files are gone from the server, and
  Qobuz albums no longer wanted, each counted, each removed only when you press. Plays stay in
  history; an album's edits, heart and Listen later go with it.
  - An album played from the browser without being favourited is kept for a month (its page, Now
    playing, history) and left off the walls.

## v0.6.22
- **Play next.** A track's buttons are now Play now, **Play next** and Queue; a selection of
  tracks or of albums has **Play next** under Play now; an album's ⋯ menu says **Play Next**
  (it said Next). Play next puts what you chose straight after the track playing, in the order
  you chose it, and the rest of the queue follows on after it.

## v0.6.21
- **Settings, rearranged** (every screen and the app). The list is now Account, Music Folders,
  Audio Devices, Downloads (the app), Wall Display, Library Scanner, **Setup**, Backup & restore,
  Updates. Setup is a page of its own holding Smart Picks, Discover, Record labels, Home Screen,
  UI Settings, Share Card, Away from home and API Keys; Back from any of them returns to Setup.

## v0.6.20
- **The Offline switch no longer closes the side menu** (the Android app). Switching it reloads
  the page onto the phone's music or back onto the server, and the reload took the menu with
  it. The menu is now open again on the page that follows, with the switch in its new position.

## v0.6.19
- **The side menu, as it was, with two fixes.** Choosing an item closes the menu again (v0.6.18
  left it open). The Offline switch no longer closes it. An item is only as wide as its icon and
  its words: a tap elsewhere in the menu does nothing, and only a tap on the page beside the
  menu (or Escape) closes it.

## v0.6.18
- **Backup & restore: one list, wherever the backup is.** Each card now says where it is —
  **On the server** or **On this phone** — with the date, version, size and the device it was
  made from (or the file's name) below, instead of the phone's model as its title. A backup saved
  to a file on the phone appears in the same list, with **Restore…** and **Delete**, and the page
  says "Backing up…" once the place to save it is chosen. "Restore from a file on this phone…"
  stays, for a file this install didn't make.
- **The side menu closes only from outside it.** A tap on the page beside the menu (or Escape)
  closes it; nothing in the menu does — not the Offline switch, not a blank part of it, not an
  item. Before, every item closed it, the Offline switch included.
- **Sound devices on the server** (Settings → Audio Devices). A USB DAC, the speakers or HDMI on
  the computer Mandarin runs on are listed (off until switched on) and play like a renderer:
  queue, the next track, Output (Original, ×2, ×4, Max), Volume levelling and DSP.
  - **Linux:** ALSA cards this program may open, by card name (`plughw:CARD=…`); a USB DAC's own
    rates and depths are read from the card. While a track plays, the rate ALSA has the device
    open at is compared with what was sent. **Docker:** `--device /dev/snd`.
  - **Mac:** Core Audio outputs (system_profiler), played through ffmpeg's audiotoolbox output.
    The Mac plays at the rate set for the device in Audio MIDI Setup.
  - Two ffmpeg: one decodes each track, one holds the device open. A next track at the same rate
    goes into the open device with nothing between them. Pause holds the device where it is.
    Where the device is in a track is reckoned by the clock from its first frame, not from
    ffmpeg's own progress, which differs between ffmpeg versions.
  - Volume: Mandarin's slider scales the samples on a 50 dB curve (100% untouched); **Fixed
    volume** leaves them untouched always. The level is kept across restarts.
  - From Music Assistant's Local Audio Out (studied for this): the volume curve, ids from the
    device's name, and a failing device reported and let go rather than left "playing".

## v0.6.17
- **Backup & restore away from home too.** Backing up, restoring, and deleting a backup kept on
  the server were refused away from home ("Backup and restore only from home"). They now work
  from anywhere the app or page reaches the server, over Tailscale as at home. The whole
  database is a large file over mobile data; its size shows beside it.

## v0.6.16
- **Another VPN into your home network works with the app.** Off Wi-Fi, with a VPN up, the app
  now tries the server's home address too and uses it when it answers. Before, off Wi-Fi it
  only ever tried the Tailscale address, and with the phone's own Tailscale not signed in it
  went Offline even though the VPN reached the server.
- **Offline, the app's own page when it's newer.** The copy of the page saved from the server
  was used even when it came from an older server, bringing back what the app had since fixed
  (the Tailscale button). The saved copy now notes the server's version and is used only when
  it's no older than the app.
- **The app's backup carries the server's away-from-home address** too, so a reinstall restored
  from it knows where to find the server away (the phone's Tailscale still needs one sign-in).

## v0.6.15
- **The Tailscale button for this phone works again** (Settings → Away from home → This phone, in
  the Android app). The tap went to the ⓘ beside "Tailscale on this phone", which is a button too
  and came first, so Tailscale did nothing. It now opens the phone's Tailscale screen, to sign in.

## v0.6.14
- **Backup & restore** (Settings → Backup & restore). Tick what goes in: the settings you
  changed, every player's own settings (Sonos rooms, renderers and phones: names, output, DSP,
  volume levelling), your collection (playlists, Dynamic Playlists, favourites, Listen later,
  album edits), the API keys, the whole database, and this device's screen settings.
  - **From a browser or the home-screen app:** backups are kept on the server (the last 10), each
    with a Download button.
  - **From the Android app:** also **Back up to a file on this phone** (Android's own "save as"),
    which adds the app's settings: downloads, USB DAC, this phone's DSP and volume levelling.
    **Restore from a file** sends the server's part to the server and puts the app's back.
  - **Restoring** puts back the ticked parts as they were, for every device. A backup of how
    things are now is kept first ("Before restore", the last 5), then Mandarin restarts and the
    page reloads. The whole database restored keeps today's account and sign-ins. A reinstalled
    phone's DSP and levelling follow it to its new player. A backup from a newer Mandarin is
    refused. Only from home.
  - Never in a backup: your password data, other devices' sign-ins, the Tailscale identity,
    downloaded music, caches.

## v0.6.13
- **Not played in 6 months stays empty offline.** With the server out of reach, the Android app
  answered that row (and its full screen) itself with a random handful of the albums on the
  phone, an answer written before the six-month rule. It now gives the server's answer for a
  library with under six months of listening: nothing, so the row stays hidden.

## v0.6.12
- **A power button** at the top right of the side menu (☰) drops down **Restart** and **Shut down**. Restart stops Mandarin
  and starts it again. Shut down stops it until you start it again, so it no longer finds or
  controls your speakers and renderers. On a Mac the login item is unloaded (macOS would
  otherwise start it straight back) and a new **Mandarin** icon on the desktop and in
  Applications starts it again; it also starts at the next login. In Docker only Restart is
  offered: the container's restart policy brings any exit back, so `docker stop` is the way.
  Neither works from away (over Tailscale).
- **The Mac installer** adds that icon (re-run the install line once to get it).
- **README and site**: every feature in 30 words or fewer, with how to switch it on and use it
  behind an ⓘ (tools/docs/features.py writes both); claims made exact.

## v0.6.11
- **Install on a Mac in one line** (README and site): `tools/mac/install.sh`, pasted into Terminal,
  installs Homebrew, Node.js 22 and ffmpeg, downloads Mandarin, asks with the Finder's own
  folder chooser where the music is and where to keep the MusicBrainz pack, offers to keep the
  Mac awake while plugged in, starts Mandarin now and at every login, and opens it in the
  browser. The by-hand steps are still there, folded away, with the music folder and the pack
  folder explained. Away from home on a Mac through the Tailscale app.
- **Folder choosers on a Mac** (Music Folders, the pack's Folder): the top level shows Users and
  Volumes, not the Mac's system folders.
- **The app's signing key, as it is now**: from v0.6.10 the published app is signed with the
  project's own key. The README and the site say that coming from an earlier build needs one
  uninstall, and what a self-built app (`…-shared-key.apk`) can and can't update.

## v0.6.10
- **The Android app is a release build.** It was published as a debug build, which Android runs
  slower (and its Opus decoder unoptimised). Still signed with the same shared key, so it
  installs over the app you have; the file is now `…-shared-key.apk`.
- **Now playing waits for changes.** The page asked the server for the room's state every 1.5s;
  it now asks once and the server answers when something changes (or after 10s), the bar's
  clock moving the progress between. Back off on errors; a new room starts again at once.
- **Covers sized to their tiles.** A phone's 3-across tile was given a 500px cover; it now
  asks for what the tile needs (up to 2x the screen's density), and a four-cover mosaic for
  half that.
- **Long walls draw only what's near the screen** (touch screens): tiles off screen keep their
  place without being laid out or painted.
- **Random Album's disc turns twice, then rests**, and turns again while an album is found,
  rather than turning for ever.
- **The app's offline copy refreshes only what changed**: every five minutes it asked for the
  page, its script and every downloaded album's page in full; now the server answers "not
  modified" for what the app already has.
- **Start-up asks for less first**: the update check and the share-link settings wait until
  the first screen is up, and the side menu's three switches are asked for together.

## v0.6.9
- **A new icon: the duck in black on the app's brass**, the old dark badge's colours turned
  round. For the Android app (the adaptive icon's brass background and black duck, and the
  square and round icons for older launchers) and for the home-screen app, the browser tab and
  the site (every size, maskable included). tools/icons/make-icons.js draws them all from the
  duck itself.

## v0.6.8
Released with v0.6.7.

- **Barcoded albums first.** With the MusicBrainz pack, the albums whose barcode it has are
  looked at before the rest, and placed from the pack without a request to musicbrainz.org.
- **On through outages.** While musicbrainz.org isn't answering, the scan carries on with those
  albums from the pack alone (the files' MusicBrainz release id, then the barcode). A fit is
  applied as any match is; an album the pack can't place waits for musicbrainz.org rather than
  being marked unidentified. The Library Scanner page says it is matching from the pack.
- **"matched by barcode (pack)"** in the Applied list for a match the pack made.

## v0.6.7
- **A pack folder that isn't there is said in words.** A folder chosen for the MusicBrainz pack
  that the container was started without (`/packs` with no `-v …:/packs` line) gave
  "ENOENT … mbpack.sqlite.download". The page now says the folder isn't there and how to put it
  right, beside Folder, and Download stops before it starts.
- **The pack's mount, documented.** README → Install says how to keep the pack on another drive:
  a writable `-v …:/packs` line, kept in every `docker run`, and why the read-only `/mnt` mount
  won't do. The site's command builder takes an optional pack folder and adds the line to
  docker run and compose.

## v0.6.6
Also carries what was built as v0.6.4 and v0.6.5, released together here.

- **MusicBrainz pack** (Settings → Library Scanner). Every MusicBrainz release with a barcode,
  2.7 million of them with their tracks, in one file on the server (845 MB to download, 2 GB on
  disk). Barcodes are looked up there first, both forms of the barcode (12-digit UPC, 13-digit
  EAN), with no request to musicbrainz.org and no second's wait; anything the pack lacks is
  asked for as before. Download, update and remove it on the page; the server fetches a newer
  one by itself once a day when one is out. Built weekly on GitHub from MusicBrainz's CC0 data
  dump (tools/mbpack/build.js, .github/workflows/mbpack.yml) and published as the rolling
  "mbpack" pre-release.
- **The pack's folder.** Keep it in the data folder or any folder the server can write to, on
  any drive: chosen with the music-folder browser, its free space shown, a pack already there
  moved across, and a download that wouldn't fit stopped before it starts. `MBPACK_DIR` sets it
  on the server instead. A read-only folder (mounted `:ro`) is named as such, beside the button.
- **tools/identify-probe.js**: does barcode-first identification work on your library? Asks
  MusicBrainz and iTunes about a sample of your barcoded albums and lists which tags the files
  carry. `--pack` answers from the pack; `--same=FILE` asks about an earlier run's albums and
  prints both summaries.
- **Settings → UI Settings**, per device: Album & artist text, Grid screen title and Menu &
  Home Screen text (every other piece of text: the side menu, Home's headings, Settings, the
  album and Now playing views, the player bar; Normal to +50%, and +75% or +100% on a desktop), Grid layout (Auto, 3 columns, 2 columns or List, for album, playlist and label grids)
  and Tile size (−50% to +50%: Home's tiles, and how many fit on an Auto grid). The grid/list
  button leaves the top bar; Refresh takes its corner, and a device set to List stays List.
- **Labels screen**: find a label from the top bar (× clears, then closes the field) and turn
  the order round, # to Z or Z to #, remembered. One label's albums lose the "‹ All labels" bar:
  the top bar's ‹ goes back to all labels, its title is the label, the logo button top right.
- **Library screen**: Focus, Sort and the search glass in the top bar, in brass. The search
  opens over Focus and Sort; × clears, then closes. On a phone the title gives way to them;
  from 480px wide it shows. Leaving the wall closes the field and gives the next screen its
  title back.
- **An artist's page** has its album count and name beside ‹ in the top bar, not above the grid.
- **Settings on a tablet or a desktop** (768px wide and 600px tall or more): the list opens
  beside the page at the side menu's width, and each settings page only as wide as it needs.
  Phones, held either way, keep the full screen.

## v0.6.3
- **Matching weighs what identifies a record most** — tried against a real library's report
  first (tools/identify-report.js: 11,752 albums, 300 looked up again): the track count and
  lengths first, then the track names, then the album's name and artist, the year least. A
  track's name with something in brackets the release hasn't ("Live For (Album Version
  (Explicit))", "Little Rio (Un poco Rio)") is the same track; one the same length in the same
  place is too, whatever it's called; "Part II" is "Part 2", "Vol." is "Volume". On that
  library: of the 47 proposals waiting, 20 now apply by themselves (2 before); 47 of the 56 you
  accepted or matched by hand would have (45); no other record reached 95 % in any of it.
- **Disambiguation.** A release MusicBrainz labels live, remix, demo, acoustic, instrumental…
  costs a little when nothing of yours (the title, the folders, the box set, the tags) says
  so — and when they do say "remix", the release that says so too comes first.
- **95 % alike is always a match.** No exceptions any more: two releases that fit equally,
  or a release MusicBrainz has without track lengths, are applied like any other at 95 % or
  better — Undo (or the album editor) puts right the odd wrong one. Proposals already waiting
  at 95 % or more are applied when the server starts.
- **Spellings of the same name match.** "&", "+" and "and"; "Kickin'", "Kickin" and
  "Kicking"; "Rock 'n' Roll" and "Rock and Roll" — no longer counted against a match.
- **Capitals don't make a different genre.** "Rock", "rock" and "ROCK" are one genre on Home
  and in Library Focus, shown as most of your albums write it. (Names to the match score,
  albums and artists already paid capitals no attention: "If I Fell" is "if i fell".)
- **Box sets filed as albums.** A box whose discs are albums of their own — "Yes - The Steven
  Wilson Remixes (2018)/Disc 4 - Tales From Topographic Oceans (1973)" — keeps each disc as its
  own album, and its page says "From The Steven Wilson Remixes (2018) · disc 4 of 5", with the
  other discs a tap away (previous / next then step through the box). Edit album says so too.
  Plain "Disc 1", "CD2" folders are still one album's discs. An untagged named disc takes its
  name and year from its own folder.
- **tools/identify-report.js**: the identification scan's work on your library as one file —
  each album's tracks, folder and box, what was decided and what you did, and (with `--fetch`)
  every release MusicBrainz offers for it — for testing changes to the scoring against real
  albums. Read-only.
- **Edit album shows the album's folder**, above Find match — from your music folder down, so
  a box set or a remix ("Yes - The Steven Wilson Remixes (2018)/Disc 4 - …") can be told from
  the original when matching by hand.
- **A proposal says why it isn't 100 %**: track lengths differ, track names differ, the title
  or the artist's spelling, the year (with yours), or MusicBrainz having no track lengths.

## v0.6.2
- **95 % alike is a match.** The identification scan applies a match at 95 % alike or better
  (it was 96 %), whether MusicBrainz or iTunes found it — iTunes matches no longer have to fit
  exactly. Proposals already waiting at 95 % or more are applied when the server starts. Two
  different records fitting equally well are still left for you.
- **ⓘ notes checked against what the app does.** Corrected: the zone picker lists renderers
  and phones too; the waveform isn't prepared ahead for the next track; the label folder depth
  applies at once (no rescan); Discover's notes; Opus 256 is about a quarter of a CD-quality
  FLAC's size, not a tenth; the wall display's address follows the server's port.
- **Browser tests.** Home, the album view and Now playing are checked in a real browser at a
  desktop, phone and tablet size on every push, with no extra packages.

## v0.6.1
- **Random Album and Album of the day sit under the greeting**, with no heading, ahead of
  every row. "Not played in 6 months" holds only albums you haven't played, and stays hidden
  until it has some (its first six months), unless switched off.
- **Now playing goes back.** Opened from the mini player over an album, its corner button
  returns to that album (with its previous/next) instead of going Home. On a desktop it's an
  ×; on phones and tablets a ‹.
- **Album view on larger screens closes with an ×**, and its cover starts below the corner
  buttons, with previous/next still on its centre line. Phones keep the ‹.
- **Now playing, reduced.** On large screens a button beside Back shrinks Now playing to the
  album view's size and back; the card can be dragged by its top strip. Remembered per device.
- **The Random Album disc speeds up smoothly** from where it is when tapped, instead of jumping.
- **API keys say whether they work.** The Discogs and FanArt.tv boxes show a brass ✓
  "Checked and working" or a red ✕ when the service refuses the key.
- Smaller fixes: the waveform redraws when its bar changes size; the share card no longer
  waits for ever on a font; ⓘ notes stay up long enough to read and are named for screen
  readers; the share card's × is a brass disc; leaving an artist's page through the side menu
  no longer brings it back on Back; a label logo not found with one key is looked for again
  once another key is given, and a logo search asked for while one runs is no longer dropped.

## v0.6.0
The release: everything in the release candidates since v0.5.50, settled.
- **Multi-disc albums show it.** An album of more than one disc — disc folders ("Disc 1",
  "CD2", "DISC 1"…) or disc numbers in the tags — has a two-disc symbol on its cover in every
  grid, bottom right, opposite the quality. Tracks in disc folders whose tags carry no disc
  number take the folder's.
- **The phone's symbol moved.** On an album's page, the sign that it's on this phone sits at
  the bottom right of the cover, no longer under the share button.
- **Random Album.** Home's "Play something unheard" tile is now Random Album: a brass disc in
  the middle of the tile, turning on its own centre, faster while an album is found.
- **Messages above the transport bar.** Toasts showed over the mini transport bar; they now
  sit just above it while it's on screen.

## v0.6.0-RC11
- **Back from an artist goes back to the album.** Tapping the artist on an album's page opens
  the artist's page; Back from there went to Home. Now it reopens the album you came from — the
  brass Back beside the menu and the phone's back gesture alike — and closing the album returns
  to where you started.
- **The artist page's Back is the brass < beside the menu**, as on every other screen, in place
  of its own "← Back" button.

## v0.6.0-RC10
- **Untagged albums named from their folders.** A file with no artist tag showed under "Unknown
  Artist", its album titled with the whole folder name. Now its names come from where it's filed:
  the artist from the folder above the album's (`808 State/10x10 (1993)`), or an
  "Artist - Album" folder; the album and year from the album's folder (10x10, 1993); the title,
  track and disc from the file name (`1-01 - Pacific State`). Only what the tags leave empty is
  taken; folders such as Music or 4tb are never an artist. Nothing is written to the files.
- **Then identified.** Those albums are looked up on MusicBrainz again under their new names, so
  a match can put back what folder names can't hold ("ex_el" → "ex:el"). The album page says when
  an album's names come from its folders.
- **Beatles are The Beatles.** Albums tagged "Beatles" and "The Beatles" were two artists: half
  the albums sat under "Also appears on", and each track carried the other name. Where the library
  has "The …", the albums tagged without it are shown under that name, so the artist page, search
  and links are one; it's filed under B either way. An artist you set yourself in Edit album stays
  as you set it.
- **Read once, only what's needed.** On the first start only the tracks without an artist or
  album tag are read again. Each album keeps its id, favourite, Listen later and play history.

## v0.6.0-RC9
- **Volume Levelling heard at once on Sonos.** Changing a Sonos room's Volume Levelling did
  nothing to what it was playing: a Sonos queue keeps the addresses it was loaded with, and only
  renderers were planned again on a change. Now the room's queue is planned again with the new
  gain and carries on from the same track and second (paused, it stays paused), as a renderer's
  does.

## v0.6.0-RC8
- **Album of the day stays put.** The server now chooses the day's album once, at the first ask
  after 00:01, and keeps it in its database. Before, it was worked out afresh on every ask from
  the date and the list of albums, so a scan that added or removed an album, or a restart or
  update while the library was being read, put a different album there mid-day — and one you had
  played came back as a "new" one. Now it is the same album on every device all day, through
  scans, updates and restarts; once played, from anywhere, it's gone until the next 00:01.
- **One album per folder.** Two copies of a record in two folders — "Random Access Memories
  (2013)" and "(2023)" — were shown as one album holding both sets of tracks, because an album
  was told apart only by its artist and title. Its folder now counts too: separate folders are
  separate albums, always. Disc folders inside an album's folder ("Disc 1", "CD2", "DISC 1",
  "cd 2"…) are still one album, shown disc by disc. The first start after the update puts merged
  albums right (one scan, no tags read again); favourites, Listen later, edits and identification
  stay with the album, and a renamed album folder stays the same album.
- **Mandarin's own words throughout.** Every tip, note, message and label carried over from the
  software Mandarin grew out of is reworded or gone; an unused streaming account, its browser
  and its menu entries are removed, along with its share card link.
- **README and site:** a list of everything new since the last beta (v0.5.50).

## v0.6.0-RC7
- **Volume Levelling, per device.** ReplayGain is now set on each device's own page (Settings →
  Audio Devices → the device, above DSP) rather than once for everything: Off, Track, Album or
  Auto. With it on, a **Target volume level** from −14 LUFS (the default) to −25 LUFS replaces
  the pre-amp, and **Volume adjustment when loudness is unknown** (0 to −12 dB, −5 by default)
  sets the level of a track with no ReplayGain tags. A phone's setting goes to the app, for its
  downloads too. Every device starts Off; the old Settings → Loudness page is gone.
- **Library Scanner.** Identify albums is renamed Library Scanner and sits under Music Folders.
  It holds **Measure ReplayGain** (what was Measure loudness), under Ask iTunes.
- **Help behind ⓘ.** Longer explanations on the settings pages — Library Scanner, Audio Devices,
  Downloads, Away from home — now open from an ⓘ after the setting's name, as Smart Picks' do,
  with a short line left under each. The ⓘ is the size of the name it follows.

## v0.6.0-RC6
- **Moving the music to another zone works.** Choosing another zone while something plays asks
  whether to move it there; Yes did nothing, because the page and the server named the two
  zones differently and the server refused the request without the page saying so. Yes now
  carries the queue over and plays on from the same track and second in the new zone (the old
  one stops), and a toast says it moved, or why it couldn't.

## v0.6.0-RC5
- **Every tag is kept.** The scanner reads all of each file's tags into the database — not only
  the names it shows — including identifiers (MusicBrainz IDs, barcode, catalogue number, ISRC,
  country) and ReplayGain. The library is read once more after the update to collect them.
- **Albums are identified by what their files carry, first.** A MusicBrainz release ID in the
  tags is taken as it is; then a barcode, then a catalogue number with its label, then the
  tracks' ISRCs — each before any search by name. iTunes is asked by barcode too. The Applied
  list says what matched ("matched by barcode").
- **ReplayGain.** Settings → Loudness: Off (the default), Track, Album or Auto, and a pre-amp.
  Auto takes the album's gain while a record plays in order and the track's when records mix.
  Peaks cap every gain, so nothing clips. On Sonos and renderers the gain goes into the stream
  (converted to FLAC); the Android app applies it itself, downloads included.
- **Loudness measured for files without tags.** A switch on the same page measures them on the
  server (EBU R128 loudness and true peak), one at a time in the background, with progress shown;
  an album's gain is worked out once all its tracks are known.

## v0.6.0-RC4
- **The app and the browser show the same Home row.** "Not played in 6 months" was fetched only
  while the row was empty: once it held tiles — including the Home saved for an instant open — it
  was never fetched again, so the app could show yesterday's Album of the day, or a one-album list
  left from an offline session, while the browser showed today's. It is now fetched afresh every
  few minutes and when you come back to the app or the tab.
- **Album of the day, in step everywhere.** A new one at 00:01 (in the server's time zone, `TZ`),
  the same on every device; once played — from any device — it's gone from all of them until the
  next 00:01. Each page asks the server every minute while Home is open, and on coming back.
- **Not played in 6 months waits for six months of listening.** Until Mandarin has been played
  for six months, every album would count as "not played", so the row offers only Play something
  unheard and the Album of the day; its full page says from which date albums will show.
- **The share card's Download saves the card in the app.** The button (there since the card was
  first made, for browsers) did nothing in the Android app, whose WebView ignores download links;
  it now saves the card to the phone's Pictures/Mandarin and says so.

## v0.6.0-RC3
- **DSD to UPnP/DLNA renderers, as it is.** A DSD64 album on a Chord Poly arrived as 176.4 kHz
  PCM: every renderer was sent DSD as PCM. Now a device that says it takes DSD files (in its
  GetProtocolInfo, as the Poly does) is sent the DSF or DFF file itself, named as the device
  names it — at the DSD rates its page has on: those known for its model (DSD64–256 for a Poly),
  or DSD64 for a device without a profile. Tap a DSD rate off on its page and that rate goes as
  PCM again. Now playing shows "DSD64".

## v0.6.0-RC2
- **"Play something unheard" plays again.** The tile on Home (and the compass) said
  "zone_or_output_id required": the page named the zone one way and the server read it another.
  Both now agree (and the server takes either), and the message says which album started.

## v0.6.0-RC1
The first release candidate for 0.6.0: everything up to v0.5.58, settled.
- **Release candidates update in order.** The app, its update check and the server's updater now
  read "-RC1" as a release candidate: 0.6.0-RC1 is newer than 0.5.58, RC2 newer than RC1 (and
  RC10 than RC2), and 0.6.0 newer than any of them. Before, the app ignored the "-RC1" and
  wouldn't have offered 0.6.0 over it.

## v0.5.58
- **Offline shows only what's on the phone.** With no connection, Home showed the server's albums
  (Random albums, Library and the rest), which then wouldn't open: the page painted the last Home
  it had saved while online. Offline it now shows only the phone's music folder and downloads;
  the saved Home is kept for the server, untouched.
- **Offline mode.** A switch at the top of the menu, and in Settings → Downloads: the app as if
  there were no connection — only the music on the phone, and nothing asked of the server (no
  Sonos rooms, downloads wait, no Tailscale), even when it could be reached. Off again, the server's
  library is back.
- **No server playlists offline**, and an album left open isn't reopened offline unless it's on
  the phone.

## v0.5.57
A review of the whole Android app, and everything it found put right.
- **Unplugging the USB DAC mid-song no longer crashes the app.** The stream was freed while the
  audio was still being written to it. Unplugging anything else (a USB stick) no longer stops
  the DAC either.
- **Removing downloads doesn't freeze the app.** Albums are deleted in the background, however
  many gigabytes.
- **Offline, the page stays where you left it.** After the network went with the app open, every
  return to the app reloaded the page to Home. Now it stays put, and goes back to the server only
  once the server answers.
- **Update doesn't freeze the screen** when a downloaded update is checked before installing.
- **Android's backup leaves out this phone's sign-in and Tailscale identity** (restored to a new
  phone, two phones would have shared them) and the caches, which it rebuilds.
- **A download cut short is never taken as finished.** Each track must arrive at the length the
  server gave; Opus downloads start a track afresh rather than joining two halves.
- **Downloads run with a notification**, so Android lets a big album finish in one go rather than
  stopping it every ten minutes.
- **Lighter on the phone:** the downloads list is read from storage once, not on every request;
  the space downloads use is counted in the background; the player never reads storage on the
  screen thread; and a big music folder is re-read less often while the app is open (in step with
  how long a read takes), still every half minute for most.
- **Reports to the server don't pile up** when it's slow: only the newest is sent.
- **An offline play the page was told had failed doesn't start a few seconds later anyway.**
- **Moving downloads doesn't cut off the track playing**: its old copy goes when the track is done.
- **No "Can't reach Mandarin" notification with no network**, and the widget no longer tries to
  start something Android refuses from the background.
- **Android Auto's Random and Smart Picks lists open faster** (covers fetched four at a time).
- **Phone-music covers and tags stay current**: a replaced cover is picked up, and Rescan tries
  again the files whose tags couldn't be read.
- **No offline play is lost** when one is made while earlier ones are being sent.

## v0.5.56
- **No freeze when the network goes with the app open.** The freeze report from v0.5.55 showed
  the cause: the lock-screen, notification and widget controls for a Sonos room were redrawn on
  the app's screen thread every time the server couldn't be reached, and each redraw copied the
  album cover to Android. They're now drawn on their own thread, only when something shown has
  changed, with the cover kept small and shared rather than copied. With no network they wait
  quietly instead of trying again and again.
- **Offline at once.** The app now follows the phone's network itself: when the last network
  goes, it switches to its own copy of Mandarin within a second (it could take up to ~45 s), and
  drops connections to the server that would only hang. When a network comes back, it looks for
  the server straight away.
- **No Tailscale with no network.** With no Wi-Fi or mobile data the app no longer starts and
  restarts its Tailscale connection for minutes; that also held up its other checks.
- **Connections that go silent are dropped** after a minute instead of hanging the page.
- **Back always does something.** If the page doesn't answer, Back leaves the app.
- **Missing covers come back.** A downloaded album whose cover didn't arrive with it gets it the
  next time the server is reached, so it isn't a blank tile offline.

## v0.5.55
- **The app opens with no signal at all.** With Wi-Fi and mobile data off (or no SIM), the app
  could sit on its start-up logo until force-stopped. With no network it now opens straight onto
  its own copy of Mandarin — Home, the phone's music folder, downloads and the player — without
  first setting up the way to the server, which needed a network. A VPN app left on with nothing
  under it no longer counts as a network.
- **Never held at the start.** If the WebView doesn't confirm its link to the server within a few
  seconds, the page opens anyway rather than waiting for it.
- **Back online by itself.** When Wi-Fi or mobile data returns, the app finds the server again
  and moves the page back to it; no force stop needed.
- **This phone in Audio Devices with no network.** Offline, Settings → Audio Devices said "the
  network is being searched" and listed nothing. It now lists this phone, with its page: the USB
  DAC on its port (and the switch to play through it), and its DSP, which can be changed offline,
  plays at once, and is handed to the server when it's back.
- **This phone is already chosen.** When the phone is the only player (no network, or away from
  home), the zone picker picks it, not "Choose a zone…".
- **The DSP curve offline.** The script that draws it is now part of the app's own copy.
- **A freeze leaves a note.** If the app's screen ever stops answering for ten seconds, what it
  was stuck on is kept, and the next start offers it to share — like a crash report.

## v0.5.54
- **One Settings list.** Setup's pages — Away from home, API Keys, Smart Picks, Record labels,
  Discover, Identify albums and Updates — are back on the Settings list, in the same order, where
  Setup was; the Setup page is gone. All fourteen fit on one screen, and Back from any of them
  returns to the list.

## v0.5.53
- **Settings closes from the left.** The × on the Settings list is now to the left of the title,
  where every page's Back is.
- **The side menu covers the mini transport bar.** The bar showed over the open menu; the menu
  now sits above it.

## v0.5.52
- **An album moved off the phone leaves Home at once.** Taking the last album out of the phone's
  music folder (moving it to the server, say) left its tile on Home until the app was closed:
  the app had noticed, but the Home row's "nothing here" step stopped with an error before it
  could redraw. Fixed, and the empty row hides as it should.
- **No change to the folder is missed.** A change noticed while the folder was being read was
  dropped; it is now read once more when the read ends, so an album moved out file by file is
  always caught. While the app is on screen the folder is read every half minute (every three
  minutes behind it), and coming back to the app shows the list as it stands straight away.
- **A tile that's out of date tidies itself.** Opening an album that has left the phone says so,
  takes its tile off Home and the Music on device wall, and goes back to where you were.

## v0.5.51
- **Play to another phone.** A phone running the Mandarin app is now a player for your other
  devices at home too: your phone lists the FiiO R7 (and the R7 your phone) under its own name,
  and can play, queue, pause, change the volume and move music to it, as with any room. To
  itself it is still "This phone". It shows while the app is running on it and the phone is at
  home; away from home it plays for itself only. Audio Devices → the phone → **Other devices can
  play here** switches it off. Before, a phone was only ever a player for itself.

## v0.5.50
- **Adding to the queue while the phone plays a download.** When the phone was playing a list of
  its own — a downloaded album played while the server couldn't be reached, or the phone's own
  music — an album added with Add to queue or Play next went to the server's queue, which the
  phone wasn't playing, and the phone dropped it without a word. Now it goes into the list the
  phone is playing: at the end, or straight after the current track. Downloaded tracks play from
  the phone, the rest stream, and the queue shows them with their covers. Play Now also leaves
  the phone's own list at once, so an album queued straight after goes where it should.

## v0.5.49
- **iTunes as a second opinion for identification.** An album MusicBrainz can't place is now
  looked up in Apple's iTunes catalogue too — no account or key, one request every 3.2
  seconds, a quarter-hour pause if Apple asks us to slow down. What iTunes finds is applied only
  when it fits exactly: every track there, every length within a few seconds, every name the
  same. Anything less is proposed. Apple's release date is often a reissue's, so the album keeps
  the year its files carry. Albums already unidentified are asked of iTunes once, by
  themselves, after the new albums; MusicBrainz isn't asked about them again. Find match in the
  album editor lists iTunes's albums too when MusicBrainz has nothing near, marked "iTunes".
  Settings → Setup → Identify albums → **Ask iTunes too** switches it off; `ITUNES_COUNTRY`
  picks Apple's store (US by default).

## v0.5.48
- **Away from home over the app's own Tailscale stays connected.** On Android, Tailscale
  re-reads the phone's network only every ten minutes unless its host app says the network
  changed and which connection carries the traffic — the Tailscale app does, Mandarin's engine
  didn't. So after Wi-Fi to mobile data, a new mobile address, or another VPN coming on or
  off, the tunnel kept using the old network for up to ten minutes and the app went offline
  while the server was fine. Now the app hands the engine the phone's default route with its
  interfaces, a change makes Tailscale look again at once, and when the server doesn't answer
  the app has Tailscale rebind its sockets before giving up.
- **No more "On this phone" screen at a cold start away from home.** Opening the app on
  mobile data could land on the app's own downloads screen, with "Try the server again"
  working at once: the app looked for the server once for three seconds while its Tailscale
  engine was still coming up, switched to its offline copy of the page, then took the first
  page load's late failure for the copy failing. Now it looks three times over about ten
  seconds before going offline, and a failure while the offline copy is up is left alone —
  that screen is only for an app with no copy of the page at all.

## v0.5.47
- **Many more albums identified.** Another pressing of the same record is no longer a rival:
  an edition with a bonus track, or a remaster, used to leave a 100 % match "proposed" because
  "two releases fit"; now the record is applied and the pressing is a detail. The search asks
  MusicBrainz for forty results rather than ten, a loose search by the title's words runs when
  the phrase finds nothing near, and when the best fit hasn't the copy's track count the
  record's other editions are fetched too — the deluxe the search didn't list. A release
  MusicBrainz has without track lengths is judged by its names and applied on an exact fit
  rather than left unidentified. Settings → Setup → Identify albums → "Check the proposed and
  unidentified again" runs the leftovers under the new rules.
- **Music folders from anywhere.** Settings → Music Folders works away from home too, over
  Tailscale — it used to answer "Change music folders from home".
- **No stray scrollbar in Settings.** While Settings is open the page behind it stays put,
  so a Settings page with nothing to scroll shows no scrollbar.

## v0.5.46
- **The repository is now `meltface-80/Mandarin`.** Every address the server, the page, the
  Android app and the docs carry now names the new repository: the update check, the APK
  download, the Tailscale engine download and the user-agent strings. GitHub redirects the
  old name, so installs on earlier versions still find this update. The Docker image, the
  container and the data volume keep the `musicd-server` name, so nothing changes for a
  running install.

## v0.5.45
- **Lighter previous and next discs.** The two brass discs on the album art are now much
  more translucent, so the cover shows through them; the brass rim and the dark chevron
  keep them easy to find. Pressing one still firms it up a little.

## v0.5.44
- **Previous and next on the album page.** An album opened from a list — a Home row, an
  artist's albums, a label's, the Library wall, search results — knows the albums beside it.
  Two discs at the top of the page step to them, a swipe left or right does the same on the
  phone, and the arrow keys do on a keyboard; each opens exactly as its own tile would. At the
  first or last album the disc for that direction is dimmed. Back still returns to the list.

## v0.5.43
- **Now playing shows the whole cover.** A framed square at a steady size, not bled to the
  screen's edges and no longer faded into the ground at the bottom; the tabs and the corner
  buttons sit above it, never over it.

## v0.5.42
- **Graphite and brass.** The theme is flat now: a warm charcoal ground in place of the green,
  no felt grain or mottle on the ground, Now playing or the panels, no glow under the covers.
  The brass is the one accent — the headings, the top bar's discs, play, the lit segments of
  the progress meters (which stay, on the mini player and Now playing), the volume controls
  and the glyphs — and the plum is gone. The app's window matches before the page loads.
- **The icon to match.** The app's launcher icon and the home-screen icon of the web app are the
  duck in brass on the same charcoal.

## v0.5.41
- **The download folder is its own setting.** Settings → Downloads → Download folder: a folder
  of your own on the phone or an SD card, chosen on its own — nothing to do with the music on
  the phone. Before, downloads could only go into the music folder's Mandarin sub-folder, and
  forgetting that folder hid the downloads with it. A phone set up the old way carries on with
  the same place, now remembered separately.
- **Music on this phone watches its folder.** The folder is read again by itself when Android
  reports a change in it, when the app comes back to the front, and every few minutes while
  the app is open; a read of an unchanged folder is a listing, the tags kept from last time.
  Music moved away goes from the Home row, which hides when there is nothing in it; music
  added shows up. The setting has moved to Settings → Music Folders, with the server's.
- **The server's music folders are watched too.** A folder added, files copied in, an album
  deleted or renamed are noticed through the file system's own notifications and read within a
  minute, gathered into one scan; the timed rescan stays for what the file system doesn't
  report (a change made on a network share from another machine).

## v0.5.40
- **Native DSD over USB (Stage 9, part 3).** A DSF or DFF file goes to the DAC as DSD: natively
  on the DAC's DSD alternate setting (the Audiolab 8300CD: DSD64, 128 and 256), or as DoP on a
  DAC that takes 24-bit PCM at a sixteenth of the DSD rate. The app reads both containers
  itself (Media3 knows neither), and the DSD setting on this phone's page chooses Native,
  Native with the words reversed (for a DAC that plays noise the usual way), DoP, or PCM from
  the server as before. A DSD track the DAC can't be given is sent again as PCM.
- **Hi-res as it is, with USB direct.** The phone tells the server what its DAC takes — rates,
  depths, DSD — and the server plans the queue for it like a renderer's: a 24/96 or 24/192
  file as it is where the DAC takes the rate (the Sonos 24/48 rule no longer applies), FLAC at
  the best rate the DAC takes otherwise. The queue is planned again the moment the DAC comes,
  goes or changes, from where it was. The badge reads "USB DSD64 ✓" or "USB DoP DSD64 ✓".

## v0.5.39
- **USB direct: silence on the next track, fixed for real.** The diagnostics showed it: the
  stream opened for a new track was never started. ExoPlayer says play once, when playback
  starts, not again when the sink is configured for the next track — Android's own sink
  restarts its track itself, and the USB sink now does the same, so a skip, a new album or a
  format change plays on. (v0.5.38's engine change stands: the packets run continuously.)
- **Discogs token back on the API Keys page.** Its block was hidden from before record labels
  existed, so the token could never be entered — and without a Discogs token or a FanArt.tv
  key the logo pass had nothing to look with. Saving either now starts the pass at once.

## v0.5.38
- **USB direct: the DAC's volume starts low.** A DAC with a USB volume control came up at
  its own level — the DragonFly at full. The driver now sets the volume before the stream
  starts: at 10% whenever USB direct is switched on or a DAC is plugged in, and where the
  slider was set since on the tracks that follow. The slider follows a
  loudness curve (50% is -18 dB, 20% is -42 dB) rather than a straight line across the DAC's
  stated range. The Audio Devices page shows the level and the DAC's range while streaming.
- **Fixed volume, a volume limit, and the phone's buttons.** Under USB direct: a Fixed
  volume switch — on, the DAC is driven at full and the amplifier sets the level (the
  default for a DAC with no USB volume control); off, the slider and the phone's volume
  buttons drive the DAC's own control, or scale the samples in software for a DAC without
  one (the default for a DAC with its own control, like the DragonFly). A volume limit
  (default 80%) that the slider can't pass, so a DAC on headphones is never driven to full.
  The phone's volume buttons, the lock screen and Bluetooth controls move the USB level
  while the app plays through the DAC (the media session reports a remote device).
- **USB direct: silence after a skip or a new album, fixed.** The stream was stopped and
  restarted on every pause and seek, and the DAC could go quiet after that until its
  interface was selected afresh; the track then ran on with no sound and moved on. The
  engine now runs the packets continuously while the stream is open — PCM while playing,
  silence when paused, between tracks or on an underrun — so a skip only empties the
  buffer. The position counts only PCM the DAC has taken, and a stream that stops
  completing packets for a second is reopened from where it is. The diagnostics carry
  the engine's last events.

## v0.5.37
- **Bit-perfect USB (Stage 9, part 2).** With USB direct on (this phone's page in Audio
  Devices), the app plays through its own USB audio driver: the DAC is fed the track at its own
  rate and at the DAC's depth, Android's mixer out of the way — bit-perfect with the DSP off,
  the DSP's output at the DAC's rate with it on. Asynchronous DACs are paced by their feedback;
  adaptive and synchronous ones by the clock. The DAC's own USB volume control, where it has
  one, is what the volume slider drives (the DragonFly); otherwise the volume is fixed at full.
  A rate the DAC doesn't take, or the DAC unplugged mid-track, falls back to Android's track.
  The badge reads e.g. "Lossless · USB 24/44.1 ✓"; the page shows the stream's feedback and
  underrun counts. DSD comes in part 3. (Merged into v0.5.36 first; this version exists so
  the app's updater offers the build.)

## v0.5.36
- **The USB DAC, found and read (Stage 9, part 1).** In the Android app, a DAC on the USB
  port shows on this phone's page in Audio Devices: Android's permission for it (asked once),
  then what its descriptors say — USB Audio Class 1 or 2, sample rates (a UAC2 DAC's clock is
  asked for its range), bit depths, native DSD, a USB volume control, the bus speed — with a
  Copy button for the full diagnostics. Plugging a DAC in offers Mandarin. Nothing plays
  through it yet: that is part 2, and the USB direct switch waits for it.
- **The duck, bolder and in orange.** A Mandarin duck's orange on the plum, the line art
  thickened, centred on the duck itself and larger, and the level meter gone: the duck alone
  is the icon, on the launcher and the web app alike.

## v0.5.35
- **The icon in plum.** The duck is white now, on the plum of the transport controls, with the
  gold level meter kept: the Android launcher (square, round and adaptive), the web app's
  icons, the Apple touch icon, the favicon and the site's.

## v0.5.34
- **A Playlists row on Home.** Your playlists and the Dynamic Playlists on one shelf (the
  side menu keeps their two screens): yours first, newest change first, then the Dynamic ones
  marked "Dynamic · N albums", each a mosaic of its albums' covers. Tap a tile to open it, the
  title for the Playlists screen. In the Home Screen settings like the other rows; hidden
  until there is a playlist to show.

## v0.5.33
- **Tracks added to a playlist are completed from the library.** An entry that arrives
  without everything the stored record needs (the album's id, its title, the track's title)
  is filled in from the library — the album by its id, else by its names; the track by its
  place on the album when the title agrees, else by its title — instead of being skipped. When
  one still can't be stored, the toast says why ("album not in the library", "track not on
  that album"). Fixes a playlist saved with 0 of its tracks.

## v0.5.32
- **Playlists can be named in the Android app.** "＋ New playlist…" (from chosen tracks or
  albums), Focus → "Save as…" (a Dynamic Playlist) and "Save as a playlist" after an import
  used the browser's own name box, which the app's WebView has no dialog for: it answered
  "cancel" every time, so the sheet closed and nothing was made. The page now asks with a
  dialog of its own, in the app and the browser alike.
- **Sharing is MusicD Remote's format.** A playlist shared from here (Share → the MDRP1
  text) imports into MusicD Remote, and one shared from there imports here, with the same
  found / substituted / missing report. Covered by tests now.

## v0.5.31
- **Labels for albums whose files carry none.** With Record labels on, each album without a
  LABEL tag is looked up in the background — MusicBrainz first (a release by that title and
  artist, its label), then Discogs with your token — and kept by the album's identity, so a
  library rebuild keeps it; a miss is asked again after a month, or at once with Force rescan.
  The files' own tag always wins. The Settings page counts tagged, looked-up and untagged
  albums; the scan log says what each lookup found. (Stage 8, part 3 — the last.)

## v0.5.30
- **Merged labels and logos.** On the Labels screen, hold a tile to select labels and merge
  them into the first (the tile shows "N merged"; tap that to undo one at a time). Logos are
  found in the background for every label without one — Discogs first (your Discogs token in
  Setup → API Keys), then FanArt.tv by the label's MusicBrainz id (your FanArt.tv key) — and
  kept in the data folder, served like album art. On a label's page the picture button offers
  Discogs' candidates or takes a pasted address. The Settings page counts the logos; Force
  rescan looks again for the ones not found. (Stage 8, part 2.)

## v0.5.29
- **Record labels, from the tags.** Settings → Record labels (off by default) turns on a Labels
  screen in the side menu, the label on the album page and share card, labels in search, a
  Record label facet in Library Focus and a Label of the week row on Home. Each album's label
  is its files' LABEL tag, read with the library; spellings of one label fold together
  ("Blue Note Records (UK)" is *Blue Note*), and a name that isn't a label's (a management
  company, "Unknown") is left out. A library filed by label can take the label from the
  folder at a set depth instead. The Settings page counts the albums with and without a label
  tag. Merges, logos and lookups for untagged albums follow. (Stage 8, part 1.)

## v0.5.28
- **Listen later.** Put an album aside to play another time: on its page, ⋯ → Listen later, or
  select several albums on a wall and choose Listen later. They are a Home row and a wall of
  their own (also in the side menu), newest first, kept on the server by the album's identity
  so they survive a rescan. An album comes off the list by itself once every one of its tracks
  has been played since it was put aside — on any zone — or by hand. (Stage 7, the last of the
  roadmap.)

## v0.5.27
- **Downloads that outlive the app.** Settings → Downloads → Save to now offers the music
  folder's own “Mandarin” folder (the folder chosen for Music on this phone, on the phone or an
  SD card) beside the app's private storage. Albums saved there survive an uninstall: a fresh
  install pointed at the same folder finds them again, each album's own index file being the
  record. Writing plain files there needs Android's all-files access, granted once in the
  system settings (the page has an Allow button). “Move all here” carries existing downloads
  over, album by album, with progress; albums on a card that is out show as away rather than
  vanishing. The private store stays the default. (Stage 6.)
- **The Home row for music on the device shows.** It is called *Music on device*; the server's
  saved Home row order didn't know the row, so the page never showed it.

## v0.5.26
- **Music on this phone.** In the Mandarin app, Settings → Downloads → Music on this phone
  takes a folder chosen with Android's folder picker — purchases waiting to be moved to the
  server. The app reads its tags and covers (the folder's own “Mandarin” sub-folder is for the
  server's downloads), keeps a small index on the phone, and shows the albums on Home as
  “On this phone”, with a wall and an album page of their own. They play on the phone, through
  its DSP, whatever zone is picked; the page shows what's playing and the queue as for any
  zone. The server never sees these files. (Stage 5.)

## v0.5.25
- **Headphone profiles from AutoEq.** On a device's DSP page — the phone's, or a renderer
  feeding a headphone amp — choose a headphone by name: AutoEq's index of measured headphones
  and earphones is fetched once a day and kept in the database, the chosen profile fetched once
  and kept for good, and its bands (up to ten, with the profile's own preamp) run before the
  PEQ's. A profile can also be pasted from a ParametricEQ.txt. Headroom stays automatic: the
  profile's preamp when it covers the bands' combined peak, else half a dB under that peak.
  (Stage 3, complete.)

## v0.5.24
- **DSP on the phone.** The Mandarin app has its own engine: the phone's setting (Audio
  Devices → this phone, at home or away) runs on everything the phone plays — the server's
  stream, Opus away from home, downloads — in 64-bit float, the headroom first, then the
  bands, out to Bluetooth, USB or the speaker as float. The setting comes with the app's
  hello and whenever it is saved, and is kept on the phone so it applies offline. The badge
  reads "· DSP" while the engine is at work. (Stage 3, second part; AutoEQ profiles next.)

## v0.5.23
- **DSP for UPnP/DLNA renderers: a parametric EQ per zone.** On a device's page in Audio
  Devices, a DSP switch and up to ten bands — peak, low shelf, high shelf, low-pass,
  high-pass — with the response drawn as they are edited, and Save. With DSP on, every track
  is decoded to 64-bit float, the headroom taken, upsampled if the Output settings say so,
  the bands run (double precision), then dithered once to 24 bits (32 where the device takes
  it); off, the device gets the file as stored, as before. Headroom is automatic — half a dB
  under the bands' combined peak, not the largest band — or set by hand. A change is heard
  from the next track. Sonos rooms have Trueplay and no DSP. The phone's own engine and
  AutoEQ headphone profiles follow in the next two versions. (Stage 3, first part.)

## v0.5.22
- **Opus 256 is 24/48 end to end.** Opus is a 48 kHz codec; a 44.1 kHz file now reaches the
  encoder through the same 64-bit float SoX resample as the FLAC conversions (it was ffmpeg's
  default resampler), and the encoder is fed float. On the phone the app carries Media3's own
  Opus decoder over libopus, built into the app, which decodes to float where Android's decoder
  gave 16-bit; the audio path to Android's mixer is float. The Now playing badge reads
  "256 · 24/48" when that decoder is at work. New Opus files are made afresh on the server;
  Opus downloads already on the phone stay as they were. (Stage 2 of the roadmap.)

## v0.5.21
- **Away from home, Audio Devices shows this phone.** The page was empty on mobile data, since
  it is a home-only page and the app over Tailscale counts as away — yet the phone is the one
  player there is away, and its own settings live on that page. The app now sees the phone it
  is on there, and nothing else; Sonos rooms and streamers, and the network search, stay at
  home. A browser away still sees no devices. (Stage 1 of the roadmap.)

## v0.5.20
- **More of the plum.** The top bar's menu and search and the album view's back, home and
  share are now a plum disc with the glyph in the pale plum; the side menu's icons are the
  plum; the open search box is a plum pill with a plum glass; and the volume controls, on Now
  playing and above the mini player, are plum through — speaker, number, 0 and 100, − and +,
  and a slightly smaller thumb.

## v0.5.19
- **The duck's purple.** Mandarin's buttons take a plum: the top bar's menu, search and
  settings and the album view's back, home and share sit on a pale plum disc with a plum
  ring and a plum glyph; the glyphs on their own — the mini player's zone and volume, Now
  playing's device, volume, previous and next, and the icons down the Settings list — are the
  same plum; play/pause, on Now playing and on the mini player, is a plum disc.
- **One look.** Mandarin Light and the Settings → Appearance page are gone; the theme is
  Mandarin, the dark one. The sample rate badge on artwork is always on, so its switch went
  with the page.
- **The PWA and the Android app are the same page.** Settings fills the screen and lists its
  pages as the side menu does, with a close button, in the browser and on the phone alike;
  the app's own stylesheet keeps only what the WebView needs.

## v0.5.18
- **Now playing's seek bar is the same level meter as the mini player's** in the Mandarin
  themes: gold segments over faint ones, the thumb riding along them. A track with a waveform
  keeps its waveform, as before.

## v0.5.17
- **An update no longer loses what was playing.** A Sonos room keeps its queue on the speaker,
  but a phone's and a UPnP renderer's lived only in the server's memory, and an update ends in a
  restart — so the queue was gone and the page said nothing was playing. Those queues are now
  kept in the database as they change (the place in the track every ten seconds while it
  plays) and put back when the server starts. A renderer still playing the track it was given
  is recognised at once and carries on to the next; the phone zone shows its track, paused,
  until the app reports in, and the app is handed the queue back if it was restarted too. The
  app also starts playing again by itself once the server answers, where playback had given
  up during the outage. Browser, PWA and app alike, since the page only shows what the
  server holds.

## v0.5.16
- **Opening the search no longer makes the top bar taller.** The search box was 48px against
  the 40px buttons beside it, so the bar grew by 8px and the whole page shifted down each
  time it opened, and back when it closed. The box is now the buttons' height.

## v0.5.15
- **CI no longer hangs on ffmpeg.** The test and release jobs installed ffmpeg with apt, and
  a GitHub runner whose apt mirror stalled sat in that step for the whole hour. They now take
  a static ffmpeg build from a cache (no apt), and the jobs are capped at fifteen minutes.

## v0.5.14
- **The search bar's × closes it too.** With text in the field the × clears it, as before;
  tapped again with nothing to clear, it closes the bar (what tapping away does). Browser,
  PWA and the app alike.
- **Android app: the mini transport bar keeps out of the keyboard.** The app's WebView
  shrinks the page to fit above the keys, so the bar rode up and sat on them while you typed.
  While a text field has the focus the app hides it; it is back the moment typing is done.
  The PWA on an iPhone never had this, and is unchanged.

## v0.5.13
- **Smart Picks, tidied.** The Home carousel no longer shows the "Because you have been
  playing…" line under each tile (it is on the Smart Picks page). On that page every card
  lays out the same: a long reason used to push the text under the cover on that one card.
  The button that opens a pick's album page now says **Open**, which is what it does.

## v0.5.12
- **A paused track survives the phone's sleep.** Android stops the app's idle player after a
  while; when it came back, its hello to the server started the phone zone afresh and what was
  paused was gone ("nothing playing"). The server now keeps the phone's queue across a hello
  and hands it back; the app puts it on its player at the same place, paused, without fetching
  a byte until you press Play. The zone shows the paused track throughout.
- **The way to the server is repaired without airplane mode.** Away, once the page had fallen
  back to the app's own copy, it only asked the server whether it was back — it never had the
  route looked at again, and the Tailscale engine's tunnel can go stale while the phone sleeps.
  Only a change of network (airplane mode on and off) mended it. Now the offline watch checks
  and repairs the route each time it looks, the phone player does the same after three
  failures in a row, and an engine that still can't reach the server after its connections are
  dropped is started afresh (its sign-in is on disk, so that takes seconds).
- **The album page opens smoothly in the app.** On the WebView, three things cost frames while
  the panel slid in: a blur over the whole page behind it (hidden by the panel anyway), the
  panel's full-screen shadow, and a blurred ambient layer under a moving panel. The app's
  stylesheet drops all three (the ambient wash stays, unblurred — a tiny cover scaled up is
  soft enough), and the cover is decoded off the main thread.

## v0.5.11
- **Find match in the album editor.** Album page → ⋯ → Edit album now has, under the cover, a
  **Find match** button like Find cover: the releases MusicBrainz has for the album, scored
  and listed best first with the year, the pressing, the country and the track count, and a
  *Match* or *Likely* mark on the top one. Tap one and it is applied at once — artist, title,
  year and every track title — with the editor and the album page following; Undo is on the
  Identify albums page. Under the list, a box for the **barcode** or a MusicBrainz link, for
  an exact match.

## v0.5.10
- **A ripper's "null" is not part of a name.** Tags like `null: Line Up (null)`, `Line Up -
  undefined` or `(Unknown)` are tidied before anything is compared, searched for or paired,
  so such an album scores as its titles deserve and every track takes its release name when
  the album is matched. (Albums already applied with those tracks left unpaired: Undo, then
  Check again.)
- **Match by barcode or link.** Every proposed, unidentified or declined row on the Identify
  albums page has a **Barcode…** button: type the digits under the bars on the sleeve, or paste
  the address of the release (or the album's release group) on musicbrainz.org, and that
  release is written to the album whatever the scan thought — the surest match there is, since
  a barcode names one pressing. The row then says *matched by barcode* (or *link*), with Undo
  as for any applied match.
- **A copy missing a track is still the record.** The search no longer asks MusicBrainz for
  exactly the copy's track count (an eleven-track release never came back for a ten-track
  copy: "nothing with this title"), and tracks are paired by likeness of title and length,
  not by number, so with track 3 gone tracks 4 to 11 still find their own. Each release track
  missing from the copy costs a little (beets' 0.9), each track the release hasn't a little
  less (0.6), instead of a flat penalty for the count; a ten-of-eleven copy with everything
  else right is applied. A paired track takes its release track's name; one paired with
  nothing keeps its tag. The page says "1 track of the release missing here".

## v0.5.9
- **Identify albums names the album, not the pressing** — Roon's model, in MusicBrainz's terms.
  The record you have is one *release* of a *release group*; the group is the album. The scan
  now searches with the edition set aside ("Kid A", not "Kid A (2015 Remaster)"), scores a
  tag title against both the group's and the release's, and treats a tag year as right when it
  is the original's or the pressing's or the one the title names. What it writes is the
  **group's title and its first release year** (1988, not 2015) and track titles with any
  remaster tail removed ("Tune 1", not "Tune 1 - 2015 Remaster"); "(Live)", "(Deluxe
  Edition)" and a featured artist are part of a name and stay. The page shows the pressing's
  own facts beside the album — *2015 remaster · released 2015*.
- **Check the proposed and unidentified again** on the Identify albums page: forgets those
  verdicts (not declined, not applied) so the scan revisits them with the new scoring.

## v0.5.8
- **Identify albums** (Settings → Setup → Identify albums). A scan that finds each album's
  right names on MusicBrainz — no key, one request a second, the app named in its User-Agent —
  from what the files already say: the title, the track count, the artist where the tag can be
  trusted (never "Various Artists", "Unknown", blank or the album's own title), and above all
  each track's title and length. The likeliest releases are scored beets-style (distance 0 to
  1: album 3, artist 3, year 1, track count 3, per track title 3 and length 2, lengths free
  within 15 s). At most 0.04 apart — 96 % alike, the 95 % asked for — the match is **applied**:
  artist, title, year and the track titles are written to the database, the album edit overlay
  and a new `track_edits` overlay, and the files are never touched. Up to 0.15 it is
  **proposed** on the page with Accept and Reject; beyond that, or when two different releases
  fit equally, the album is **unidentified** for you to name by hand (tap the row, then ⋯ → Edit
  album). Applied names have **Undo**; every verdict is kept (`album_matches`), so an album is
  looked at once, an unidentified one again after a month, and none you edited by hand at all.
  Verdicts and overlays survive rescans and a rebuilt database.
- **Scheduling** on the same page, on by default: the scan runs between a start and an end time
  each night (01:00–06:00 to begin with, the server's clock; a window over midnight works). Off,
  it runs whenever the library isn't being scanned — about twelve albums a minute — until every
  album has been looked at. Progress and what it is doing right now are shown on the page.
- The ⋯ menu on an album's page opens **above** its button, so every item is on screen
  without scrolling.
- `MUSICBRAINZ_URL` and `IDENTIFY=0` for tests and odd setups (a mirror, or no scan at all).

## v0.5.7
- **Favourites.** Every album's page has a heart, first in its row of buttons (the size of the
  ⋯ button at the other end): hollow, red once tapped, kept on the server by the album's
  identity so it survives a rescan. A **Favourites** carousel on Home shows them the moment one
  is hearted, newest first; tapping its title opens the full wall. It is in Home Screen's list
  of rows like the others.
- A written plan for finding an album's right names from its tracks —
  `old/album-identification.md` — for review before anything is built.

## v0.5.6
- **Renderers send their changes (UPnP events).** Mandarin subscribes to each renderer's
  AVTransport events (GENA) with a callback on its own port, renews in time, and reads the
  device the moment it says something changed — a pause from the device's own app, a track
  ending — instead of asking every second. Position isn't evented, so a playing device is
  still read every few seconds for it, and every second while its page is open. A device that
  refuses subscriptions is polled as before. The device's page says which: *Updates: sent by
  the device (events)* or *read every few seconds*. Docker users need host networking for the
  callback, as they do for streams.
- **Fixed volume is a switch** on a renderer's page (never a Sonos room, never a TV): on, the
  device's own knob or fixed line out is the volume and Mandarin shows no slider; off,
  Mandarin's slider and mute drive it. The Chord Poly's profile starts it on.
- **OpenHome is recognised.** A renderer that also offers OpenHome's services (Linn,
  upmpdcli, some Naim/Auralic) says *UPnP AV + OpenHome* on its page; it is still driven
  through AVTransport.
- Not planned any more: WiiM multiroom grouping. DSD comes when the owner says.

## v0.5.5
- **The mini transport bar is always there** — on Home, on every album wall, whether or not
  anything is playing — so a zone can be picked from it (the speaker button) without a trip to
  Audio Devices. With no zone chosen it reads **No Zone Selected**; with a silent zone, the
  zone's name and *Nothing playing*. Nothing is picked for you any more: the zone picker in
  Audio Devices starts on *Choose a zone…* until you choose, and the zone you chose is
  remembered. The volume button with no zone opens the zone picker instead.

## v0.5.4
- **Android: Settings looks like the side menu.** The Settings list and Setup's are rows the
  way the menu draws them — the icon in the menu's grey, then the title, flat on the sheet —
  instead of boxed tiles stretched to fill the screen. Same icons, same order. The browser and
  the iPhone app keep their two-column tiles.

## v0.5.3
- **Upsampling.** A renderer's page has an Output section: **Original**, **Upsample ×2**,
  **×4** or **Max**. Upsampling stays in the file's family (44.1 → 88.2 → 176.4; 48 → 96 → 192),
  capped at the highest rate the device takes; a file already at the top plays as it is. The
  conversion runs in 64-bit float — SoX at 33-bit precision, libswresample carrying doubles —
  with triangular dither to **24 bits**, or **32** where the device takes it, the setting allows
  (Auto / 24 / 32) and the server's ffmpeg writes 32-bit FLAC (6.1 stops at 24; the page says
  so). A CD rip at ×4 converts at about fifty times real time on a small desktop CPU.
- **Verified.** On a WiiM, a few seconds into each track its own API is asked what the decoder
  is running; when it matches what was sent, the rate and depth get their ✓ on the device's
  page and the Now playing badge reads, say, *FLAC 24/176.4 ↑×4 ✓*. A mismatch is shown as
  the device's last trouble.
- **Random album radio is per device.** The one switch at the top of Audio Devices — which
  applied to whichever zone the picker showed — is gone; each device's page has its own,
  under its on/off switch. It is the same per-zone setting the server always kept, now shown
  where it belongs, and a Sonos room in a group shows its group's.

## v0.5.2
- **A switch on every device.** A renderer found on the network is **off until you turn it
  on**: it is listed in Audio Devices with its details, but not offered as a zone. A Sonos room
  is on until you turn it off, which takes it out of the zone picker and the room list (a group
  stays while any of its rooms is on). The switch is on the device's row and at the top of its
  page; its state is kept in the register, so it survives restarts. Switching a playing renderer
  off stops it and lets its queue go. Phones have no switch — a phone is always its own player.
- Upsample ×2, ×4 and Max move to v0.5.3.

## v0.5.1
- **UPnP/DLNA renderers play.** A WiiM, a Chord Poly, any renderer with AVTransport that
  takes FLAC is a zone: pick it in the zone picker and the queue, play next, the transport,
  seek, volume and mute, history, Random album radio and moving what is playing all work on
  it as on a Sonos room. The server keeps the renderer's queue (it has none of its own) and
  hands each following track over with `SetNextAVTransportURI` once its file is complete, so
  tracks join gaplessly on a device that honours it; a device that does not is started on the
  next track by hand. A device whose volume is fixed (a Poly feeding a Mojo) has no slider.
- **Original mode.** A file goes to a renderer as stored wherever the device takes its rate,
  depth and format — the chips on its page decide — and above that as FLAC at the highest
  rate the device takes in the file's family. Renderer stream URLs say what they carry
  (`…orig.flac`, `…48000-24.flac`); Sonos URLs and the 24/48 rule are untouched. The Now
  playing badge on a renderer says exactly what was sent: *FLAC 24/96*.
- **Between players:** a queue moved to or from a renderer is rebuilt from the library for
  the player it goes to, so each gets its own best stream.
- The spec's non-goals are now firm: no Roon Ready (RAAT), Bluetooth or AirPlay, ever.
- Tests: the fake renderer gained a transport that fetches what it is given, plays in real
  time and moves to the next URI by itself (or stops, when told to fault on it); the new
  end-to-end run covers bit-perfect and converted playback, gapless, the fallback, transport,
  volume, modes and transfers, beside the Sonos run, which is unchanged.

## v0.5.0
- **Audio Devices sees every player.** Settings → Audio Devices lists the Sonos rooms, the
  phones running the app and — new — the UPnP/DLNA renderers on the network (a WiiM, a Chord
  Poly, any streamer, receiver or TV that offers AVTransport), found by SSDP every minute or
  by **Look again**, or named in `UPNP_HOSTS`. Each is read: its description, what it
  advertises it can play (ConnectionManager), and — for LinkPlay/WiiM firmware — its own
  HTTP API, for the name the WiiM app uses and the firmware.
- **A device's page:** a name of your own (stored on the server, shown in the zone picker,
  Now playing and everywhere else; the Sonos app keeps its own), what it is, and its
  capabilities as chips — sample rates, bit depths, DSD (later), formats — each marked with
  where it came from: known for the model (WiiM range, Chord Poly), advertised, ticked by
  you, or confirmed by the device. On a renderer, tapping a chip changes what Mandarin may
  send it; Sonos rooms and phones are read-only. A device that has gone can be forgotten.
- **The register** (`audio_devices`) survives a library rebuild, like your edits and history.
- Playing to the renderers — Original, Upsample ×2, ×4, Max — follows in the next versions,
  per the spec. Nothing about Sonos playback changed.

## v0.4.3
- **A written plan for UPnP/DLNA renderers** — `old/audio-devices-upnp.md`: discovery
  of WiiM, Chord Poly and other renderers, a device register with editable names, the
  capability layers (advertised, known model, you set, verified), the Audio Devices page,
  Original / ×2 / ×4 / Max upsampling in 64-bit float out to 24 or 32 bits, gapless via
  `SetNextAVTransportURI`, verification through the WiiM's own API, the phased builds
  (v0.5.0–v0.5.3) and the tests. Nothing is built yet; Sonos stays as it is throughout.

## v0.4.2
- **The album view:** each track's length sits on the right of its row, as far from the right
  edge as the track number is from the left; the album's text is white rather than cream,
  which read as washed out; **Queue** is gold like **Play now**.
- **Two themes: Mandarin Dark and Mandarin Light.** The four originals (Dark, Light, Copper dark,
  Brass light) are gone. Mandarin Light is the same look on warm cream paper — felt-green ink
  and fills, an old gold for the small capitals, the covers still glowing in their own colour.
  Anyone on an old light theme moves to Mandarin Light, everyone else to Mandarin Dark.
- **The side menu, sign-in page and home-screen icons show Mandarin's badge everywhere.** A
  phone could keep showing the old black duck from its cache; the icons now have new
  addresses, so every device fetches the badge.
- **The README and the website are in Mandarin's look:** the "Mandarin by MusicD" logo (a dark
  and a light version, following the reader's setting), green felt and gold (cream in light
  mode), and the app's own typefaces.

## v0.4.1
- **Android: the phone's Back button steps back one level**, the way the page's own buttons do:
  a dialog, the zone or volume pop-up, the menu, the share sheet, the album or Now playing,
  then from any album wall to Home. Only on Home does it leave the app. Before, Back from an
  album or a wall either left the app or went back a whole page load (a reload), which is much
  of why the app felt less smooth than the PWA. The app also draws a little beyond the screen
  now, so carousels and walls have their tiles ready as you move.
- **Random albums turns over every time you come back to Home** — in the app and the PWA alike
  (it used to keep the same albums for five minutes).
- **The share card is near-instant.** It's drawn at once from what the server already knows
  about the album (no online lookups first), with the cover the page already has; if a
  fuller lookup then finds more (a review for the first time), the card is redrawn with it.
  The suggested albums follow a moment later, as before. The card's font is now the bundled
  one — the page no longer waits on Google Fonts, which could stall in the app and away.

## v0.4.0
Mandarin, in its new look (Late-Night Hi-Fi, v0.3.25; the name, v0.3.26), with its own icon and
one last fix:
- **Mandarin's icon: the MusicD duck as a receiver badge.** The duck in cream on the felt,
  inside a gold hairline, over a gold level meter — the Android app's launcher icon (adaptive,
  round and square), the home-screen and browser icons of the web app, the sign-in page and
  the side menu. The MusicD logo itself is unchanged, and still heads the README and the site.
- **No blue box on tap.** Tapping an album or a button in the Android app (and mobile browsers)
  flashed a translucent blue rectangle over it — square even on pill buttons. It's gone.
  Buttons now show they're pressed in their own shape and colour: a lighter shade on the
  dark themes, a touch darker on the light ones. Albums show nothing: a tap just opens the
  album. The raised "hover" look on album tiles is kept for a mouse only, so it no longer
  sticks to the last album tapped.

## v0.3.26
- **MusicD Server is now Mandarin.** The name everywhere you see it: the page, the menu, Settings,
  sign-in, the home-screen icon's name, messages, the Android app's name, its notifications,
  widget and Android Auto, the README and the website. Nothing to do: the Docker image
  (`ghcr.io/meltface-80/musicd-server`), the container and volume names, the app's package and
  the GitHub repository keep their names, so updates, installs and your data carry on as they are.

## v0.3.25
- **A new look: Late-Night Hi-Fi**, now the default (the others stay in Settings → Setup →
  Appearance). Deep green felt with a fine texture, warm cream text and muted gold; titles in
  Young Serif, the rest in Manrope (both bundled, so the look is the same offline).
  - Home opens with **Good morning / Good afternoon / Good evening** and the date.
  - Section titles in small gold capitals; **every cover glows softly in its own colour**, on
    Home and in every album grid.
  - *Not played in 6 months* starts with a dashed gold "something unheard" tile; *Smart Picks*
    shows the reason under each pick; *Label of the week* shows the label's name large.
  - *Browse by genre*: felt cards in six earthy tones.
  - The mini player is a small receiver: the room and the format above the track
    ("This phone · Opus 256"), and the progress as a gold level meter.
  - Anyone on the old default moves to it once; a theme picked afterwards is kept.
- **Settings → Setup:** Updates moved to the bottom of the list.

## v0.3.24
- **Settings, reordered.** Account, Music Folders, Audio Devices (was Playback), Home Screen,
  Share Card, Wall Display, Downloads (in the Android app), and **Setup** — a list of its own
  for the settings set once: Away from home, Updates (was System), API Keys (was Artwork &
  metadata), Smart Picks, Discover, Appearance. Back from one of those returns to Setup.
  New icons for Audio Devices, Updates and API Keys.
- **Music Folders finds DietPi's drives and shares.** The folder picker lists every drive and
  share mounted into the server, one tap to open, and says when one can't be seen: a network
  share the machine mounts only when opened (DietPi-Drive_Manager, `x-systemd.automount`)
  never reaches a container mounted with a plain `-v /mnt:/mnt:ro`. The fix, in the README and
  docker-compose.yml: `-v /mnt:/mnt:ro,rslave`.

## v0.3.23
- **A music folder can't vanish from the library any more.** A scan used to remove every track
  it couldn't find — so a network share that dropped for a moment, or a disk slow to answer,
  could take thousands of albums with it. Now a track is removed only when the folder it was in
  was read in full and it wasn't there. A folder that couldn't be read, or most of a folder gone
  at once (over a quarter of it, and over 500 tracks), is kept as it was, and the page says so,
  with a button to remove the missing ones if you did delete them.
- **An album that comes back gets its old id back**, so play history, playlists and the phone's
  downloads find it again.
- **Settings → Music folders**, as in Roon: add any number of folders from the app — browse to
  one, tap Add — and remove them (with a Yes/No first). In Docker, mount your drives once
  (e.g. `-v /mnt:/mnt:ro`) and choose the folders inside in the app. `/music` stays the first
  folder until you change the list.
- **Android: downloaded albums play in the full MusicD page.** With the server in reach, playing
  a downloaded album (from the Downloads screen, the Home row or Android Auto) goes through the
  server to this phone like any other album — Now playing, the bar at the bottom, the queue and
  history all follow it — and the tracks still come from the phone's own files. With no server,
  it plays from the phone as before.
- **Android: the Downloaded albums row shows every download**, including one whose album the
  server doesn't have right now (it plays from the phone), and its header opens them all as a
  wall in the page rather than a separate screen.

## v0.3.22
- **Android: no more "MusicD stopped" when switching between Wi-Fi and mobile data.** On a change
  of network the app drops the page's connections on the old route; if that landed just as a new
  connection was opening, the relay tripped over the closed connection and the app stopped. It now
  just drops that connection, and the page's next request goes the new way.

## v0.3.21
- **Built-in Tailscale without pulling a new image.** Updating from *Settings → Check for updates*
  brings the server's files but not a new Docker image, so an install updated that way had no
  Tailscale engine ("Tailscale isn't in this install"). Now the server fetches the engine by itself
  when its image doesn't carry one — from the "engine" pre-release on GitHub, built for x64 and
  ARM64 on every change to main, checked against its SHA256SUMS — into the data volume, and again
  after each server update. One download (the image, once) and in-app updates are all it takes.
  The engine release is a pre-release, never "latest", so the server's updater doesn't mistake it
  for a MusicD release.
- **Downloads as a folder** (Android app). *Settings → Downloads* listed every downloaded album
  above the settings, so with ten or more the settings were out of view. The albums are now behind
  one **Downloads** folder row (how many, and the space they take). Inside: each album plays or is
  removed on its own; **Select** ticks the ones to remove (Select all / none) and removes them
  together; **Clear all** removes everything. Each asks first, Yes or No. The phone's Back steps
  out of selecting, then back to the settings.
- **A yes/no that works in the app.** The Android app answered the browser's own confirm box
  with "no" without showing it, so *Forget* on a missing music folder (v0.3.20) did nothing
  there. It, and the new Downloads questions, now use MusicD's own Yes/No dialog.
- **One place for Tailscale** (Android app): the phone's own Tailscale moves from *System* to
  *Settings → Away from home*, under *This phone*, beside the server's.
- **The app update no longer looks a version behind just after an update.** The app looks for its
  update in a file GitHub serves from a copy kept for up to five minutes — and it's asked most just
  after the server's update, when the app has only just been built. It now asks GitHub's API
  (which answers from the repository) first, and when the server is still ahead of the newest app,
  *Check for updates* says the app update is on its way rather than "Up to date".

## v0.3.20
- **Home Screen order: drag a row as far as you like, and it stays.** Holding a row's grip and
  dragging moved it one place and then stopped, and the move wasn't saved — so a row seen moved
  (Downloaded albums, say) was back where it was the next time. The row being dragged was itself
  moved about the page, and the browser gives up the drag when that happens, so the drop that
  saves never came. Now the rows around it move instead: one drag passes as many rows as you like,
  and the order is saved however the drag ends.
- **A music folder left off a new container is kept, not removed.** Re-creating the container
  without one of its `-v` lines made that folder simply not there, and the server took its albums
  out of the library (they'd come back as new albums, without their play history). A folder that's
  missing is now treated like a drive that isn't mounted: its albums stay, and Home says which
  folder is missing and how to put it back — or *Forget* it, if it's gone for good.
- *Away from home* says how to get the built-in Tailscale when the image is older than the server
  (it comes with the Docker image: `docker pull`, then re-create the container).

## v0.3.19
- **Tailscale built into the server.** One download: the Docker image now carries MusicD's own
  Tailscale engine (the same one as the Android app's). Sign in once from the new
  *Settings → Away from home* — "Sign in to Tailscale" opens Tailscale's page — and the server
  joins your tailnet by itself as **musicd**: no Tailscale on the machine it runs on, no VPN, no
  ports opened. For a headless server, `TS_AUTHKEY` signs it in instead. The pane shows its state,
  its tailnet name and address, and signs it out or switches it off.
- It serves the server's own port on the tailnet and hands each request to MusicD with the
  caller's tailnet address, so everything reached this way is *away from home* as before (only
  the phone asking plays; Opus 256; no Sonos). Phones are given this address (it comes before a
  Tailscale on the host), learned the next time the app is used at home.
- Its identity lives in the data volume (a new container is the same machine). `TAILSCALE=off`
  leaves it out; `TS_HOSTNAME` renames it. Tailscale on the host still works. The engine comes with
  the image, so it's updated with the image (Settings → Check for updates updates the server's
  files, not the engine).
- Tested with the real engine and the real server on a private tailnet: signed in, joined, and a
  second machine reached MusicD through it and was treated as away from home.

## v0.3.18
- **Cached ahead, like Plexamp** (Android app, playing on the phone). The next tracks in the queue
  — in play order, shuffle and repeat included — are kept on the phone ahead of time, so they play
  without the network: through a dead spot, or on mobile data without using any.
  *Settings → Downloads → Cached ahead*: how many on **Wi-Fi** (5 to 45, 20 unless chosen) and on
  **mobile data** (5, 10 or 15; 10 unless chosen), and the **cache size** (2, 4, 6, 8 or 10 GB;
  2 GB unless chosen). Moving from Wi-Fi to mobile data keeps what's there and fetches no further
  than the mobile number. Tracks stay until the space is needed (the ones played longest ago go
  first), so one played again is already on the phone. A line there says how many of the next
  tracks are on the phone and how much space the cache uses, with *Clear cache*.
- A track on the phone plays from there wherever you are, in the format it was kept in — one kept
  as the original at home plays as the original (Lossless on Now playing) on mobile data, using
  none. A change of queue, a skip, a new network or a new setting starts the fetching again from
  the next track.
- The player itself now holds 5 minutes / 48 MB ahead in memory (the rest is in the cache), and the
  app no longer asks Android for extra memory.

## v0.3.17
- **Settings, one column** (Android app). The first Settings screen is now a single column of
  full-width buttons — the icon first, then the name — sharing the screen's height, with no
  scrolling. Every name is the same size: the longest one decides it, as large as fits on one
  line (up to 20px), so it adjusts to the phone. Browsers and the iPhone home-screen app keep
  their two-column cards.
- "Downloads on this phone" is now just **Downloads**.

## v0.3.16
**Wi-Fi to mobile data and back, without a gap** (Android app) — what Roon Arc does, and a little more.
- **Held ahead.** The phone fetches the whole of the playing track as fast as the network allows,
  then carries on into the next one (up to 15 minutes or 96 MB), so the few seconds with no
  connection as you leave the house are played from what's already on the phone. Skipping to
  the next track is instant too.
- **Tailscale kept ready.** MusicD's own Tailscale connection now stays joined at home (idle —
  it's not used there), so when the Wi-Fi goes the way to the server is already open instead of
  starting from nothing. It ends with the app.
- **The page never moves.** MusicD's page stays on the server's home address at home and away:
  the app passes its traffic to wherever the server can be reached right now (home, its own
  Tailscale connection, or the Tailscale app). No reload when you leave or come home — nothing you
  were looking at goes, and the page keeps its settings. (The server accepts requests relayed this
  way; the WebView needs to be recent enough, otherwise the page moves as before.)
- **Quick to notice, quiet to recover.** The app reacts as soon as Android says the Wi-Fi has
  gone; a connection that has gone silent is given up on after 8 seconds instead of 20, and a
  failed fetch is tried again at once — for a minute and a half — from where it stopped, while the
  music plays on from what's held, instead of stopping and starting over.
- **Changes at the next track.** A track finishes in the format it started in: leaving the house
  mid-song keeps the original to its end (the rest fetched over Tailscale if it isn't held yet),
  and coming home mid-song keeps Opus to its end; the next track follows the new place.

**Rescan library no longer says it failed when it didn't.** The page reads MusicD Remote's words
for how a rescan went ("rebuilt", "fresh", "scanning"); this server answered in its scanner's own
("updated", "unchanged", "running"), and every one the page didn't know was shown as "Rescan
failed". The server now answers in the page's words, and the page knows both. A rescan that
finds nothing new says "Library already up to date"; one that takes longer than a few seconds
says it's scanning, then — when it's done — how many albums there are and how many new tracks.

## v0.3.15
- **One Update button for the server and the app** (Android app). The update banner and
  *Settings → System → Check for updates* now look for both — the server's update and a newer
  app — and offer them together ("v0.3.16 available for the server and this app"); one tap on
  Update starts both. The server updates and restarts by itself while the app downloads its new
  version; then Android's installer asks you to confirm, as it always must for an app that doesn't
  come from a store. Either one alone is offered the same way. The separate "Check for app update"
  button is gone; the app's version still shows in *System*.
- Browsers and the iPhone home-screen app are unchanged (server updates only). An older server
  page doesn't know about the app's updates, so the app still offers its own there.

## v0.3.14
- **What's playing, and how, on Now playing.** A badge under the album name:
  - **Lossless** for a lossless file — in the browser and the iPhone home-screen app as well as the
    Android app, and on Sonos too (hi-res goes to Sonos as 24-bit/48 kHz, still lossless).
  - **The Opus logo and 256kbps** when the Android app is playing the server's Opus 256 (away from
    home with *Stream as: Opus 256*, or an album downloaded as Opus). The phone tells the server
    which it's playing, so the badge follows a switch between home and away.
  - A lossy file names its codec ("MP3", "AAC").
  The logo is the official Opus logo (Xiph.Org's, from the Opus source tree), drawn in the badge's
  colour: the original's dark grey would disappear on this screen. Also offline, from downloads.

## v0.3.13
Two fixes from MusicD Remote (v1.8.60–v1.8.62), in the browser, the iPhone home-screen app and the
Android app alike.
- **Release date sort by the day, not the year.** The Library's date sort (now labelled *Release
  date*) ordered albums by year alone, so an album out yesterday sat among this year's by title.
  The scan now keeps each album's date as precisely as its tags state it (`DATE`/`ORIGINALDATE`:
  "2024-03-15", "2024-03" or "2024"), beside the year, which is unchanged for everything else.
  A 2011 remaster's day never lands on a 1977 original: only a tag of the album's own year refines
  it. Albums whose tags stop at the year are looked up on MusicBrainz in the background after each
  scan, newest first, twenty albums a request (MusicBrainz allows one request a second); a day is
  used only when title, artist and year all match. Within a year, an album known only to the year
  sorts after the dated ones newest-first and before them oldest-first; undated albums stay last.
  Existing libraries: the next scan (within six hours, or *Rescan library*) reads the dates of files
  it had already read, once, without a full rescan.
- **The album view shows the full release date** ("25 September 2026", written the way the device
  writes dates), the same date the sort uses; an album known only to the year is looked up as it
  opens (a second and a half at most, else it's there next time).
- **The ⋯ button is the height of Play now and Queue.** It was a 40px transparent box round a ring
  drawn inside its icon, so the ring looked about half the pills' height. The ring is now the
  button's own border at the row's height, with the pills' outline, fill, hover and press — on the
  album view and all three playlist screens.

## v0.3.12
- **Your whole library away from home** (Android app), over MusicD's own Tailscale connection — no
  Tailscale app, no VPN. Off the home Wi-Fi (5G, someone else's Wi-Fi) the app joins your tailnet
  by itself and the full MusicD page, every album and playlist, comes from the server through it;
  the server streams to the phone as Opus 256 kbps (transcoded there) or the original files — your
  choice under *Download settings → Playing away from home* (Opus 256 by default) — and only this
  phone plays (no Sonos away, as before). Back on the home Wi-Fi it switches back and the connection stops.
  Sign in once on *Settings → System → Tailscale* (formerly "Tailscale test"); a passing
  "Test connection" keeps the server address it used. If the phone isn't signed in, the old way
  (asking the Tailscale app) is still tried, and with no way through at all the offline MusicD
  (your downloads) takes over as before.
- **Downloads over mobile data**: with *Wi-Fi only* off in Download settings, downloads — yours and
  automatic ones — run on mobile data too, through the same connection. Switching it now also
  applies to downloads already waiting (before, they kept waiting for Wi-Fi).
- The connection recovers by itself after the network changes (old connections are dropped), and
  after Android has restarted the app in the background (a download or playback brings it back).

## v0.3.11
- **Always MusicD's own interface** (Android app), online, offline, no data — never a different
  screen. The app now carries a copy of the interface built from this same version, used offline
  until it has saved one from the server (then the server's own version is used), so even the
  first start with no connection is the MusicD interface rather than the old Downloads screen.
- **Losing the server while the page is open** (Wi-Fi off, walking out of range): every 15 s the
  app checks the server is still there; after two checks with no answer the offline MusicD takes
  over by itself, instead of covers going blank and the page failing.

## v0.3.10
- **No more black screen when the server can't be reached** (Android app). Away from home with no
  route to the server (the Tailscale app off, say), the page could wait a long time on a black
  screen before giving up, and a page already open lost its covers and then failed. Every load now
  checks alongside whether the server answers; if it hasn't within 3 seconds, the app's own copy of
  MusicD takes over at once (your downloads, This phone), and the page comes back from the server
  when it answers again.

## v0.3.9
- **Test build: MusicD's own Tailscale connection on the phone** (the first step of built-in
  Tailscale). The app now carries a Tailscale engine (`android/musicdnet`, Go, built into the APK
  as `libmusicdnet.so` and run as its own process, like Syncthing for Android): it joins your
  tailnet as the phone with no VPN and no Tailscale app, and opens a port on the phone that leads
  to the server. *Settings → System → Tailscale test* signs the phone in by link and tests each
  step to the server (joined, answering, seen as away, the start of a track) with timings and a
  log to copy. Nothing else uses it yet: home/away switching is unchanged. Needs the server on
  your tailnet (Tailscale on the server machine, for now). 64-bit phones only in this build.
- The engine is tested on every Android build, driven the way the app drives it, over a private
  tailnet made on the build machine (sign-in by link, forwarding, audio with ranges, held
  requests, the server going away and coming back).

## v0.3.8
- **MusicD's full interface offline** (Android app). With no connection to the server the app no
  longer drops to a minimal screen: it shows MusicD itself — Home, the album pages, the Now
  playing screen, the queue, search, artist pages, Settings — answered by the app from what's on
  the phone. The library is your downloaded albums; the one room is *This phone*; Play, Queue,
  Play next, Shuffle, the transport, seek, volume, shuffle/repeat and *play from here* all work on
  the phone's player. A line at the top says it's offline. When the server can be reached again
  (checked every 10 seconds) the page reloads from it.
- How: whenever the page loads from the server, the app keeps a copy of it (the page, its script
  and stylesheet, icons, the settings it reads) and of each downloaded album's page; offline it
  keeps the page on the server's address and answers its requests itself. So it's always the same
  interface — the same version — as the server's. Needs one visit to the server with v0.3.8 to
  make that copy; until then the app's own offline screen is used, as before.
- Things that need the server say so offline (editing albums, Sonos rooms, Smart Picks and other
  server features).

## v0.3.7
- **Settings → Downloads on this phone is a settings page like the others** (Android app): the
  same header with a back chevron to the Settings tiles, the same rows, drop-downs and switches,
  and your chosen theme. It lists the albums on the phone (cover, progress, play on this phone,
  remove — tap one to open its page), then Downloading (quality, where to save, size limit,
  Wi-Fi only) and Automatic downloads. It follows downloads as they happen. The app supplies the
  data and applies the settings; browsers and the iPhone home-screen app don't get the page.
- The app's own offline screen keeps to playing what's on the phone, with a back chevron at the
  top instead of a button at the bottom; its settings moved to the page above.

## v0.3.6
- **Downloads show up as they happen** (Android app). The Home screen's *Downloaded albums* row
  was only drawn when Home was opened, so a finished download didn't appear until the app was
  closed and opened again. The app now tells the page every time a download is queued, moves on a
  track, finishes or is removed, and the row follows at once: an album appears the moment it's
  queued, with *Queued*, *↓ 3/10*, *Waiting* or *Failed* on its cover until it's done. The row
  switches itself on with the first download, and *Settings → Home Screen* follows too.

## v0.3.5
- **Playback controls on the phone**: the phone player never handed its session to Media3's
  notification manager, so music started in the app (a download, or *This phone* from the page)
  played with no notification, no lock-screen controls — and nothing but a force-close to stop
  it. It does now, and the player also stays properly in the foreground while it plays.
- **The app's own screen offline**: when the server can't be reached the app opens the Downloads
  screen by itself — what's on the phone first, the download settings below, a *Try the server
  again* button — instead of an error page. A player bar at the bottom shows what's playing, with
  a position slider and previous / play-pause / next.
- **Crash details**: if the app stops, the next start says so and offers to share the details
  (the stack trace, the app and Android versions), so a crash can be fixed rather than guessed at.

## v0.3.4
- **The Android app updates itself** (phase 4). The server's in-app updater only ever updated the
  server, so the phone kept running the old app — which is why downloads didn't play until the
  app was reinstalled. The app now looks for a newer APK itself (GitHub's `dist/latest.json`,
  when it opens, at most hourly, and from *Settings → System → Check for app update*), downloads
  it, checks its SHA-256, and hands it to Android's installer, which installs over the top:
  sign-in and downloads stay. Android asks once to allow installs from MusicD.
- **Automatic downloads** (Downloads screen): keep today's Smart Picks, the Album of the day and
  the newest 5–30 albums on the phone, in the chosen quality, under the same Wi-Fi rule and size
  limit. Checked every six hours; albums that drop off the lists are removed again, but never
  one you downloaded yourself. New `GET /api/download/auto`.
- **Android Auto**: MusicD appears as a media app in the car — Downloaded albums (played from the
  phone), and with the server in reach Smart Picks and Random albums (played on *This phone*
  through the server, so queue and history stay the server's). A sideloaded app shows in Android
  Auto only with its developer setting *Unknown sources* on.
- Tailscale inside the app (the plan's other phase-4 item) is left out: the official Tailscale
  app already does the job, and building it in would add 20–30 MB for no gain you'd notice.

## v0.3.3
- **Settings fills the screen in the Android app**: the tiles share the screen's height, so the
  first level never scrolls; a close button replaces the backdrop, and the phone's Back button
  steps out of a pane, then out of Settings. Browsers and the iPhone home-screen app are
  unchanged (the rules are in `public/android.css`, sent to the app only).
- **Downloaded albums** Home row (Android app): the albums on this phone, first on Home; its
  title opens the Downloads screen. It starts switched off and turns itself on the first time an
  album is downloaded; while there are downloads it can't be switched off (Settings → Home Screen
  says why). Other devices don't list it.

## v0.3.2
- **Away from home** (Android, phase 3): off the home Wi-Fi the app switches to the server's
  Tailscale address — asking the Tailscale app to connect — and back again at home. The server
  learns its own Tailscale address (or `TAILSCALE_ADDRESS`) and gives it to the app; it can also
  be typed on the connect screen. A track cut off by the switch resumes where it stopped.
- **Away, only the phone plays.** The server treats any request not from the home network as
  away: it lists and reaches only the asking phone's own zone — no Sonos rooms, no pause-all,
  mute-all, grouping or moving playback to a room, and no other phone. Browsers away have nothing
  to play to. `X-Forwarded-For` is believed only from a proxy on the server itself.
- **Opus over mobile data**: away, the phone streams Opus 256 kbps (`/stream/…?q=opus`, the same
  cached files as Opus downloads), with the album's next tracks prepared ahead.
- Fix: downloaded albums played from the Downloads screen go through a file-capable data source
  (they were given to the HTTP source only).
- No "No Sonos rooms found" warning away from home.

## v0.3.1
- **Downloads** (Android, phase 2): *⋯ → Download to this phone* on an album page, as Original
  (files as they are; DSD, APE, WavPack, ALAC, AIFF and >2-channel files become lossless FLAC at
  their own rate) or Opus 256 kbps (made once with ffmpeg and cached on the server). Phone storage
  or SD card, Wi-Fi only by default, optional size limit; downloads resume after interruptions.
  A native Downloads screen lists them and plays them with no server; the app plays a downloaded
  copy instead of streaming; titles, covers and edits of downloaded albums refresh from the
  server; plays made offline are sent to the history when the server is back. Browsers and the
  iPhone home-screen app are unchanged.

## v0.3.0
- **This phone** (Android): the phone running the app is now one of the zones. Choose *This
  phone* in the room picker and albums play through the phone's speaker or headphones — Play Now,
  Queue, Next, the queue tab, now playing, shuffle/repeat, volume, play history and Random Album
  Radio all work as they do for a Sonos room, with the phone's own notification, lock screen,
  headset buttons and Android Auto (Media3). *Move what's playing* works between the phone and any
  Sonos room. Phone playback is the Android app's own: the phone zone is visible to, and
  controllable from, that phone only — never the iPhone home-screen app or a browser. A phone
  can't be grouped with Sonos rooms. It's listed while the app is open or playing.
- Audio to the phone uses the same addresses Sonos gets (FLAC up to 24/48, higher converted).

## v0.2.2
- **Android layout, second go.** v0.2.1's change (no `viewport-fit=cover` for the app) didn't
  reach the cause. The app's window now uses up the system-bar insets itself instead of passing
  them on to the WebView, and the server sends the app its stylesheet with every safe-area
  allowance at zero — so the status and navigation bars are allowed for once, by the app, however
  the WebView behaves. Browsers and the iPhone home-screen app are unchanged.

## v0.2.1
- **Android updates install over the top.** Every APK is now signed with the same key
  (`android/app/musicd-debug.keystore`); before, each build had its own, so Android refused the
  update ("package conflicts with an existing package"). Going from an older build to v0.2.1
  needs one uninstall; every update after that installs in place.
- **Android layout:** no more gap above the top buttons, the mini player sits at the bottom, and
  Now playing has its full height back so the cover shows whole. Newer Android WebViews report
  the status and navigation bars to the page, and the page left that space on top of the app's
  own — twice. The app now identifies itself and the server sends it the page without
  `viewport-fit=cover`, so the space is left once.

## v0.2.0
- **An account.** MusicD Server now has one account, kept on the server. Until it's created —
  from a device on the home network — the server only shows "Create your account". Existing
  installs ask for it straight after this update. Every device then signs in once and is
  remembered.
- **The password never crosses the network**, even over plain http: sign-in uses SRP, so the
  device proves it knows the password and the server proves it knows the account. The server
  stores only a salt and SRP verifier (the password is stretched with PBKDF2 first).
- **Settings → Account**: every signed-in device with a *Sign out* button, sign out of this
  device, and change password. Five wrong passwords from one address lock it out for 15 minutes.
- **Forgot the password:** `docker exec musicd-server node reset-password.js` removes the
  account and signs every device out; library, edits, playlists and history stay.
- **Android app** signs in (or creates the account) itself — no other device or QR code needed —
  and checks the server's proof before trusting it. If the phone is signed out from Settings, the
  app asks to sign in again.
- **Sonos keeps playing**: the audio and cover addresses speakers are given are signed, and the
  speakers' own addresses are let through, so queues made before the update still play.

## v0.1.6
- No more "No Sonos rooms found yet" while an update (or any restart) is under way. The
  speakers found last time are remembered and asked first, so rooms are back within a
  couple of seconds instead of up to 30; until the server has looked, it says it is still
  searching and the page shows nothing. "Can't reach MusicD Server" no longer flashes up
  while an update restarts the server either — only if it stays away outside an update.

## v0.1.5
- Album edits always show. An album page opened from a tile drawn before the edit (another
  row, an earlier screen, a page restored after an update) kept the old title and year,
  because the page refused the server's title when it differed from the tile's. The page
  now takes the server's current title, artist, year and cover, and asks for the write-up
  and year again under the new names.
- An edited album is found by its new names and by the ones in its files, so play history,
  what a speaker is playing and the write-ups keep finding it (and its edited year).
  A title of punctuation only, like Sigur Rós's `( )`, is found too.
- A found cover shows everywhere straight away. Anything still holding the album's old
  picture address — a tile drawn before the save, a Sonos queue from before it — now gets
  the current cover (uncached) instead of the old placeholder, and the album page swaps
  every stale tile on screen to the new cover. Re-saving to make a cover appear is no
  longer needed.
- No zooming in the browser or home-screen app: pinch and double-tap zoom are off
  (viewport, `touch-action` on every element, and iOS pinch gestures cancelled). The page
  puts itself back to 1:1 if it ever finds itself scaled, so it can't get stuck zoomed.
- Settings → Share Card → **On the card: Review** switches the write-up on the share card
  on or off (on by default).

## v0.1.4
- **Updates never lose your library or edits, and never rescan it.** After a manual or
  in-app update the whole library is there the moment the server is back and plays
  straight away; the start-up check only reads files that are new or changed.
- Album edits are also saved to `album-edits.json` in the data folder and restored from it
  if the database ever has to start over. A database that must be replaced hands over its
  edits, play history and settings first; one from a newer version is never moved aside.
- Music mounted somewhere new (e.g. `/music` → `/music/4tb`) is recognised as the same files:
  albums, ids, play history, playlists and edits stay, and nothing is re-read.
- A drive that isn't mounted (an empty mount point) keeps its albums instead of having them
  removed and re-read when it's back.
- On a first scan, albums appear and play as they're found rather than when it finishes.
- `docker-compose.yml` (and the Pages install builder) name the volume `musicd-server-data`
  explicitly, so Compose and `docker run` use the same one; the server warns, in the log
  and on screen, when `/app/data` isn't a named volume and would be lost with the container.

## v0.1.3
- **In-app updates work.** Settings → Check for updates → Update installs the newest
  release and restarts the server in place (the same updater as MusicD Remote: the
  container runs `launcher.js`, which swaps the new files in while the server is stopped).
  Every version merged to main is now published as a GitHub release for it to find.
- The image is also tagged with its version (`:0.1.3`) as well as `:latest`.

## v0.1.2
- Settings → Artwork & metadata: the saved FanArt.tv key shows as `••••` plus its
  last four characters instead of "Current: undefined"; the stale Discogs wording is gone.

## v0.1.1
- **Edit album** (album page → ⋯ → Edit album): correct the title, artist and release
  year, and find a cover for an album without one — matched on title, artist and track
  names across Apple Music, Deezer and MusicBrainz, with suggestions and a paste-an-address
  box when no match is sure. Edits live in the database and survive rescans.
- Startup no longer crashes when the data volume holds a database from another program
  (the deleted earlier project used the same volume name): it's moved aside and a fresh
  library is built.
- A warning at startup when music is mounted beside `/music` (e.g. `/music1`) instead of inside it.

## v0.1.0
- First release: local library → Sonos, 24/48 ceiling, MusicD Remote interface,
  Docker image, Android app and PWA.
