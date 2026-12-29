#!/usr/bin/env python3
"""
features.py: the one list of Mandarin's features, for the site's Features page (docs/features.html).

Each feature: what it is (30 words at most, shown) and how to switch it on and
use it (behind the ⓘ). Every line here is checked against the code; keep it so.

    python3 tools/docs/features.py          # rewrites docs/features.html between its markers
    python3 tools/docs/features.py --check  # fails while the page isn't what it would write
"""
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# (id, emoji, title, new or changed in v1.4, what it is, how to set it up and use it)
FEATURES = [
    # ---- Home and finding music
    ("home", "🏠", "Home", False,
     "A grid of tiles under a greeting, each showing its first four albums: Library, Artists, Genres, Recently "
     "played, Favourites, Listen later, Smart Picks, Bookmarks, Qobuz, Tidal and more.",
     "Tap **Home** in the bar at the foot. Tap a tile for all of it: Recently played opens your listening history, "
     "Genres the genre families, Qobuz and Tidal their browser on your Favourites. Two tiles to a row on a phone, "
     "three on a tablet upright, five on its side. Under the greeting, Album of the day is a tile's size, with "
     "Random Album and the Audio Time Machine beside it. To order the tiles or hide one, open **Settings → Home "
     "Screen**, hold a row's grip and drag it, or switch it off; they read left to right in that order. To add a "
     "section of Qobuz or Tidal (New Releases, Best Sellers…), hold its pill in that service's browser and tap "
     "**Add to Home**. Sections are kept on the server, for every device and in backups."),
    ("touch", "👆", "Phones and tablets", False,
     "The Android app on a phone or a tablet: a bar at the foot of every screen (Home, Search, Settings), the mini "
     "player docked on it.",
     "Nothing to set up. Tap Home again to go back to the top; Search opens its field across the screen. The mini "
     "player is docked on the bar, edge to edge, its progress along its top. A tablet (a screen whose short side is "
     "600 or more) has its own layout: Settings over the whole screen, the Library's sheets docked at the foot, an "
     "album held sideways in three columns. A phone is held upright; a tablet, and a foldable opened, turns."),
    ("random-album", "🎲", "Random Album", False,
     "The first tile under the greeting chooses an album you haven't played in 12 months (until "
     "Mandarin has 12 months of history, any album) and offers it to play.",
     "Choose where to play with the speaker button, then tap **Random Album**. Its disc turns while "
     "an album is chosen; then tap **Play now**, **Play next** or **Queue**, or close it."),
    ("aotd", "📅", "Album of the day", False,
     "One album you haven't played in a year or more (or never), the same on every device, chosen by the "
     "server at 00:01 and kept all day.",
     "Nothing to set up: it sits under Home's greeting, a tile's size, beside Random Album and the Audio Time "
     "Machine, with its own switch in **Settings → Home Screen**. 00:01 is in the server's time zone."),
    ("timemachine", "🕰️", "Audio Time Machine", False,
     "Five tiles beside Random Album, each going by a date: On This Day offers an album; Turning, Time Drift, "
     "A Year Ago and Spin a Year play album after album.",
     "Choose where to play with the speaker button, then tap a tile. **Spin a Year**, **Time Drift**, **A Year "
     "Ago** and **Turning** play an album at once and go on, the next put on the end of the queue as each comes to "
     "its last seconds, until the room is stopped or something else is played; no album comes twice in one run, "
     "and Random Album Radio waits meanwhile. **Spin a Year** picks a year and plays its albums (tap it again for "
     "another year); **Time Drift** plays the albums in the order they came out, its clock moving on with each; "
     "**Turning** plays those reaching a birthday you mark, the soonest first; **A Year Ago** plays what you "
     "played on this day a year ago, in the order you first played it (nothing until Mandarin's first play is a "
     "year old: a tap says the day it begins). **On This Day** offers one album that came out on today's date in "
     "any year (or the days either side, when today has none), with why it was chosen, to **Play now**, **Play "
     "next** or **Queue**. A tile's corner says how many it has to choose from today. In "
     "**Settings → Audio Time Machine**: the tiles' order and switches, the years and genres every tile "
     "keeps to (the genres a list of tick boxes, saved with **Save**), Time Drift's first year and pace, the "
     "birthdays Turning marks, and how many albums know their release day, with **Look up** to ask now; "
     "each album's day is found from its tags, MusicBrainz, and the same album on Qobuz or Tidal. Six "
     "presets across the top hold every setting there: hold one (or tap an empty one) to keep the "
     "settings in it, under a name if you like; tap it to load them. Kept on the server, for every device."),
    ("unplayed", "⏳", "Not played in 6 months", False,
     "Albums you haven't played in six months. The tile stays hidden until Mandarin has six months of "
     "your listening.",
     "A Home tile; tap it for all of them. Move or hide it in **Settings → Home Screen**."),
    ("library", "📚", "Library", False,
     "Every album, sorted by name, artist, release date, date added, plays, last played or random, "
     "and narrowed by genre, decade, format, sample rate, bit depth or first letter.",
     "Tap the **Library** tile on Home. **Sort** and **Focus** are at the top right; the tile's four covers "
     "follow the sort. Focus also "
     "has *Added in the last* and *Listening* (never played, not in 6 or 12 months). "
     "Home's **Random albums** tile opens a shuffled grid: new only when you "
     "tap its **Refresh**, after 24 hours, or every ten minutes while Android Auto is in use."),
    ("bookmarks", "🔖", "Bookmarks", False,
     "A Library view, its Focus and Sort, saved under a name and opened again in one tap, on every device.",
     "In the Library, set **Focus** and **Sort**, then tap **Bookmarks** beside them and **Bookmark this view**, "
     "and name it. Open one from the same button or Home's **Bookmarks** tile; rename or "
     "delete it on the Bookmarks screen. Up to 50, kept on the server and in backups."),
    ("search", "🔍", "Search", False,
     "Albums and artists as you type, and Qobuz's and Tidal's catalogues beside them: an "
     "album from either opens and plays whether or not it is in your library.",
     "Tap **Search** in the bar at the foot and type. Signed in "
     "to Qobuz or Tidal (Settings → Services), the service's artists and albums follow the library's, "
     "from the Library's filter too; tap a cover for the album's page, an artist for their page."),
    ("genre-families", "🏷️", "Genres", False,
     "Every genre in your library gathered into fifteen families (Rock, Metal, Alt. & Indie, Jazz, Classical and "
     "more), each a tile with its icon and album count.",
     "Tap the **Genres** tile on Home. Only families with albums show, all on one screen; a tile opens random "
     "albums of that family. Nothing to set up: every genre tag is placed in one family by itself."),
    ("album", "💿", "Album pages", False,
     "Tracks and year, write-ups from Wikipedia and Qobuz, Pitchfork's score, and every version of the album "
     "(a remaster, a copy on Qobuz or Tidal) as one album.",
     "Tap any album. Its title and artists are centred; the row under them is the heart, **Play Now**, **Queue** "
     "and **⋯**, which has Play Next, Shuffle, Radio, "
     "Listen later, Share card, Make this the main version, Edit album and Download. "
     "The date under the cover is the original release, whichever version is shown; a later version has its own "
     "year in brackets after its title. The facts end with the album's main genre. A Qobuz or Tidal album has the service's "
     "mark at the top right of its cover, as every cover of theirs has, on Now playing and the mini player too. "
     "On a phone, **Tracks**, **Credits**, **About**, **Versions** (and **Discs** and **Extra** where it has them) are tabs, held at the top as the page "
     "scrolls; Versions lists each version with its edition, rate and year, and where it is from (*Your files*, "
     "*Qobuz* or *Tidal*) when it is in more than one place, a tap showing it in place. It lists the same "
     "album on Qobuz and Tidal too, even when only your files' copy is in the library: **⊕** adds one to that "
     "service's favourites, **⊖** takes a Qobuz or Tidal version off. Versions "
     "are told by MusicBrainz's release group, else one act and title with its version words off; an album you "
     "have in several places is one album, its copies its versions. A grid shows the main one: the one you chose "
     "(**Make this the main version**), else your default service's, else the best. "
     "A Qobuz or Tidal track not streamed in your country is listed greyed, *Unavailable*. The track playing has a small disc turning beside "
     "its number. A classical album is set out as its works and movements, its composers and "
     "performers in its head. On a tablet held sideways the page fills the screen in "
     "three columns: the cover, its credits and more "
     "by the artist on the left; About this album and about its artist in the middle, with **Read more**; "
     "the tracks on the right."),
    ("boxsets", "📦", "Box sets", False,
     "An album of two discs or more opens as a box set: a Discs tab lists each disc, and each disc has its own "
     "page, tracks, scans and review.",
     "Nothing to set up: disc folders (CD1, Disc 2, Side A) make a box. **Discs** shows each disc's cover, name, "
     "tracks and length; on **Tracks** each disc's tracks sit under its own line with a play button. Tap a disc "
     "for its page (*From the box · disc 1 of 13*): Play, Shuffle and Queue act on that disc, and Back returns to "
     "the box. A disc's name is its DISCSUBTITLE tag, else what its folder says beside the disc. A classical box "
     "is set out by work and movement, as every classical album is."),
    ("extra", "🗂️", "Extra", False,
     "Every picture and PDF in an album's folders (scans, artwork, booklets), on an Extra tab, opened full screen "
     "to swipe through and zoom.",
     "Nothing to set up: any picture or PDF in the album's folder or the folders inside it shows, whatever its "
     "format. On a phone, and a tablet held upright, **Extra** is the album's last tab; on a tablet held sideways "
     "it is a button at the top right. Tap a tile to view it: swipe, pinch or double tap to zoom; a booklet opens "
     "page by page. A box set's discs each have their own."),
    ("more", "🧭", "More by, and similar", False,
     "Under an album's review: the artist's other albums, the albums they appear on, and similar artists "
     "and similar albums from your own library.",
     "Open any album: nothing to set up. Similar artists and albums are the acts Deezer lists as related, "
     "with no key; a similar album is never one the artist is on. Only albums you have are shown, each "
     "opening here."),
    ("artists", "🎤", "Artists", False,
     "Every act as a round picture with their name and album count, sorted A to Z, by most albums or "
     "at random. Two acts of one name are two artists.",
     "Tap the **Artists** tile on Home. **Sort** is at the "
     "top right; **Search** finds an artist by part of the name. Tap one for their page. Two "
     "acts of the same name (Airbag from Norway, Airbag from Argentina) are told apart by the MusicBrainz "
     "artist ID in their files' tags (as Picard writes it), else by Mandarin's own MusicBrainz matches "
     "(**Settings → Library Scanner**), each with its own page, picture and a word to tell them apart."),
    ("artist", "🧑‍🎤", "Artist pages", False,
     "In tabs, as an album's page: Overview (their albums, similar artists and albums), Discography (your "
     "default service's too) and About (biography, members, bands). One artist however a sleeve credits them.",
     "Tap an artist's name on an album's page, on Artists or in Search. Their picture, genres, "
     "**Play** and **Shuffle** are on top; **See all** on Overview opens Discography. With a **Default service** "
     "(**Settings → Services**), Discography goes on under **More on Qobuz** (or Tidal) with that service's albums "
     "of theirs you don't have, an edition you have left out; a tap opens one in its browser. Who they are is the act "
     "your albums are by: its MusicBrainz ID from your files or matches, else the act MusicBrainz lists "
     "for your album titles, never just the first of the name. Facts come from "
     "MusicBrainz, Wikidata and Wikipedia, pictures from FanArt.tv, Wikidata or Deezer, "
     "similar artists and albums from Deezer. "
     "A member's page shows their bands' albums from their years in them; a tap on a member, a band or a "
     "similar artist opens theirs. Tap a genre for its albums."),
    ("credits", "👥", "Album credits", False,
     "Under an album's tracks: who played, sang, wrote and made it, each with their parts and the "
     "tracks they are on, from the files' tags and MusicBrainz.",
     "Nothing to set up: the server looks albums up in the background, a second at a time. Eight show "
     "at first; **More** for the rest. Tap a name for their artist page."),
    ("genres", "🎸", "Genres on pages", False,
     "An album's genres as chips under its cover, its main genre after its length; an artist's, the most "
     "used across their albums. A tap opens that genre's albums.",
     "Nothing to set up: they come from your files' genre tags, in English everywhere. The share card shows "
     "them too, unless switched off (**Settings → UI Settings → Genres on the share card**). A genre written two ways (*Indie Rock*, "
     "*indie rock*) is one, spelled as most of your albums spell it; a Qobuz album's French genre "
     "(*Électronique*) shows in English (*Electronic*). Your files are not changed."),
    ("edit", "✏️", "Edit album", False,
     "Correct an album's title, artist, year and version (name, label, catalogue number, barcode, "
     "country, pressing year, format), choose its cover and split two merged releases apart. Your files "
     "never change.",
     "On an album, tap **⋯ → Edit album**. **Find match** searches MusicBrainz and the other catalogues, and **Match "
     "by sound** looks the album up by its tracks' fingerprints on AcoustID. **Version** shows the matched "
     "pressing's details, each yours to change, with **Put back**. **Folders and copies** splits an album whose copies "
     "were merged (**Split by folder**, **Split…**, **Join back**). What you change is kept in Mandarin's database, "
     "through rescans and in backups."),
    ("merge", "🧩", "Merge albums", False,
     "Albums that are one set (Volume One and Two, Disc 1 and Disc 2) made one album of several discs, "
     "the first disc first. Unmerge parts them again.",
     "Hold an album in a grid to select it, tap the others, then **⋯ → Merge albums**: two or more of your own "
     "files' albums. The first volume or disc comes first, whichever "
     "you picked first, and the album is called by what the titles share. A merged album selected alone offers "
     "**⋯ → Unmerge**. Kept in Mandarin's database, through rescans and in backups; your files are not changed."),
    ("auto-covers", "🖼️", "Covers found automatically", False,
     "An album with no cover of its own is given one from Apple Music, Deezer or MusicBrainz by itself, "
     "only when its title, artist and tracks all agree.",
     "Nothing to set up: it is part of the **Album Scanner** (**Settings → Library Scanner**), on by default. It looks "
     "after a scan that added albums and each night, an album every few seconds, while nothing plays. "
     "A cover in an album's folder or tracks, or one you chose or took away in **Edit album**, is never "
     "touched, nor are your files. Anything less than sure is left for you to choose in **Edit album**, "
     "and looked up again after 60 days. Switching the Album Scanner off stops it, with identification and ReplayGain."),
    # ---- The library behind it
    ("folders", "🗂️", "Music folders", False,
     "Any folders the server can see, added and removed in the app. Changes show by themselves: an album "
     "as it is copied in, a network share's within half a minute.",
     "Open **Settings → Music Folders** and add a folder from the list of drives and folders the "
     "server can see. Changes are read about five seconds after they stop, and at least every 30 seconds "
     "while a copy goes on; a network share, a FUSE folder (mergerfs, rclone) or one past the system's limit "
     "is looked at every 30 seconds instead. A drive mounted inside a music folder after the server starts (a "
     "slow USB disk at boot) is read as it appears; one not mounted keeps its tracks and covers until it is back. "
     "A full scan runs every 6 hours (`SCAN_INTERVAL_HOURS`); "
     "**Settings → Rescan library** runs one now, then brings Qobuz and Tidal up to date, in that order, "
     "where you are signed in with the import on."),
    ("folder-albums", "💽", "One album per folder", False,
     "Each folder is one album. Disc folders inside it, such as Disc 1 or CD2, make one album shown "
     "disc by disc, with a two-disc symbol on its cover.",
     "Nothing to set up."),
    ("untagged", "📝", "Untagged files named from folders", False,
     "A file with no tags takes its artist, album, year, title and track number from its folder and "
     "file names. Nothing is written to your files.",
     "Nothing to set up. Those albums are then looked up by the Library Scanner like any other."),
    ("tags", "🏷️", "Every tag kept", False,
     "All of each file's tags are read into the server's database, including MusicBrainz IDs, "
     "barcode, catalogue number, ISRC and ReplayGain, and used to identify albums.",
     "Nothing to set up: tags are read with every scan."),
    ("scanner", "🔎", "Library Scanner", False,
     "One switch, Album Scanner, names albums from their files' identifiers, MusicBrainz, their sound (AcoustID) and "
     "Apple's iTunes catalogue, measures ReplayGain and finds missing covers, while nothing plays.",
     "Open **Settings → Library Scanner** and switch **Album Scanner** on; off, none of it is done. **Progress** counts the "
     "albums with every step done and says what it is doing now. Matches of 85% or better are applied; the rest wait in "
     "**Unidentified** (and **To confirm**) for you to place by hand; a copy that is every track of a bigger pressing is "
     "taken as that record. **To confirm** says how sure it is and why, with **Apply**, **Not this** (never proposed again) "
     "and the other releases it found; **Find…** opens Edit album's search. An album no search by name can place is "
     "matched by how it sounds: each track's fingerprint is made on the server and looked up on AcoustID, with "
     "Mandarin's own key (nothing to enter). **Match by sound** in Edit album does it for one album at once, "
     "whatever the hour; the Album Scanner's page says how many albums are matched by sound and how many are still to look at. "
     "Your files are not changed. **Schedule** keeps it to the hours you set; off, it runs any time, "
     "day and night. **Library clean-up** removes albums whose files are gone, after showing counts."),
    ("mbpack", "📦", "MusicBrainz pack", False,
     "An optional download of every MusicBrainz release and its artists, about 5 GB on disk. Albums are "
     "matched from it by barcode or by title and artist, without asking musicbrainz.org.",
     "Open **Settings → Library Scanner → MusicBrainz pack** and tap **Download**. **Folder** "
     "chooses where it's kept: any folder the server can write to. A new pack is published each week and "
     "fetched by itself."),
    # ---- Playing
    ("nowplaying", "▶️", "Now playing", False,
     "Cover, track, transport, volume, the queue and history, and a badge saying what the device is "
     "being sent, and a level meter along the seek bar.",
     "Tap the mini player at the foot of the screen. The cover is one size from track to track: the title takes "
     "two lines at most, ending in …, with room kept for them. On the Queue tab, hold a track to select it and more; **⋯** plays the selection "
     "now or next, or removes it; **Clear all** empties the queue."),
    ("move", "↪️", "Move to another device", False,
     "Pick another room, renderer or phone while music plays and it moves there: the queue goes "
     "with it, from the same track and second.",
     "Tap the speaker button (on the bar or Now playing) and choose the device to move to. At the picker's "
     "top, **All zones**' Pause, Mute and Unmute; under the rooms, **Group zones** and **Device power**."),
    ("transfer", "🔁", "The queue goes with the phone", False,
     "Leaving home, the Android app takes the queue of the zone that played last; home again, it hands its "
     "queue to your Default Home Zone, waiting for Play.",
     "**Settings → Audio Devices**, under the devices: **Transfer Queue (last playing zone)** takes it as you "
     "leave, and **Stop Transfer Zone Playing** then stops that zone (off at first); **Away from Home Transfer "
     "Queue** gives it back as you come home, to the **Default Home Zone**, or the zone that played last. A "
     "zone already playing goes on, and the queue stays on This phone. The server keeps them, the same for "
     "every phone, and in backups."),
    ("radio", "📻", "Random Album Radio", False,
     "When a device's queue is running out, a random album goes on the end: never one the radio "
     "played in the last six months. Switched on per device.",
     "Open **Settings → Audio Devices**, tap the device and switch on **Random album radio**. "
     "**⋯ → Radio** on an album plays it and switches radio on for that device. While an Audio Time Machine "
     "tile plays on in that room, the radio waits."),
    ("sonos", "🔈", "Sonos", False,
     "Play, queue, play next, shuffle, repeat and volume for each Sonos room, and grouping and "
     "ungrouping rooms. Sonos plays up to 24-bit / 48 kHz; Mandarin converts anything above.",
     "Sonos rooms are found on the network by themselves (`SONOS_HOSTS` if not). Pick one with the "
     "speaker button; **Group zones…** in the same list groups them."),
    ("upnp", "📡", "UPnP/DLNA renderers", False,
     "WiiM, Chord Poly, streamers, AV receivers and TVs on your network, played like a Sonos room, gapless; "
     "one with MPD beside it can be handed the whole queue.",
     "A renderer found on the network is off until you switch it on in **Settings → Audio Devices**. "
     "Then pick it with the speaker button. **Look again** searches the network now. Where MPD is found "
     "beside it (a Chord Poly), **Output → Player → Its own player** hands MPD the queue, and "
     "**Output → Gapless → Albums as one stream** sends an album as one stream however the device joins files."),
    ("slim", "🎶", "Squeezelite players", False,
     "Squeezelite players and Squeezebox-compatible hardware play from Mandarin over SlimProto, one track on "
     "into the next from their own buffer, with Output's upsampling and seeking.",
     "Start Squeezelite on the network: it finds Mandarin by itself on port 3483, or point it at it "
     "(`squeezelite -s <server-ip>`). It shows in **Settings → Audio Devices** under its own name; switch it "
     "on. To pause at a change of rate, start it with a rate list and a delay (`-r 44100-768000:500`)."),
    ("localout", "🖥️", "Sound devices on the server", False,
     "A USB DAC, or a receiver or TV on HDMI, plugged into the server, played like a Sonos room by Mandarin Bridge "
     "for Linux beside it.",
     "Install [Mandarin Bridge](#mandarin-bridge) for Linux beside the server (Mandarin OS offers it as it installs): "
     "it plays the DAC or the HDMI output as a room of its own. On Mandarin OS with a screen on HDMI, the Bridge's "
     "**Now Playing** shows on it (**Ctrl+Alt+F1** for the box's own screen, **Ctrl+Alt+F7** back). Details under "
     "[Sound devices on the server](#sound-devices-on-the-server)."),
    ("multichannel", "🔊", "Multichannel", False,
     "5.1 and 7.1 albums played with every channel kept, in the right speaker order, to a player that plays them; "
     "stereo to every other.",
     "Nothing to set up: a Mandarin Bridge on HDMI says how many channels its receiver or TV plays, and a "
     "multichannel Squeezelite says it in its hello (`mch=8`). A track of up to that many goes as it is; DSP and "
     "upsampling, made for two channels, are left off it. Its signal path says what it was sent."),
    ("devices", "🎚️", "Audio Devices", False,
     "Every room, renderer and phone with the rates, depths and formats it takes, your own name "
     "for it, and a switch. Renderers play Original or upsampled ×2, ×4 or Max.",
     "Open **Settings → Audio Devices** and tap a device. The name you give it is what the speaker "
     "list and Now playing show. **Output** is on a renderer's page. **Hide / unhide** takes devices "
     "you don't use off the list; tap it again and tick one under Hidden to bring it back."),
    ("volume-limit", "🔉", "Volume limit", True,
     "A highest volume for each audio device: Mandarin never sets it louder, whoever asks.",
     "**Settings → Audio Devices →** the device **→ Volume limit**. The slider still reads 0 to 100 and stops at a "
     "mark at the limit; the steps, the phone's keys and a restart's kept volume stop there too. Turned up past it "
     "with its own remote or app, a UPnP renderer, a Sonos room or the phone is set back to it."),
    ("dsd", "💎", "DSD", True,
     "DSD to a device natively or as DoP, its bits untouched: the file itself, or in a Mandarin Bridge's continuous "
     "stream, gapless. PCM can be made DSD64–256 with three modulators.",
     "On a device's page in **Settings → Audio Devices**, switch the DSD rates it takes on or off; "
     "**Output → PCM as DSD** and **Modulator** make PCM DSD. On Linux, a Mandarin Bridge's own page says "
     "when the computer's kernel holds back a DAC's native DSD, and the line that frees it."),
    ("mqa", "🔷", "MQA", False,
     "Tracks carrying MQA's signalling are found by themselves and marked with their original rate "
     "(MQA · 24/352.8 original, MQA Studio), and passed untouched to a DAC that decodes MQA.",
     "Nothing to set up to see it: after each scan the server reads the first ten seconds of every stereo 16- or "
     "24-bit file at 44.1 to 96 kHz as the open MQA identifiers do, and a changed file again; tags are only a hint. "
     "The mark shows on an album's tracks, on its **Versions** tab and in **Now playing**, and **Focus → Format → "
     "MQA** narrows the Library to those albums. For a DAC that decodes MQA, open it in **Settings → Audio Devices** and "
     "switch on **This DAC decodes MQA**: an MQA track then goes to it as the file itself, with no upsampling, DSD, "
     "DSP, ReplayGain or dither and Mandarin's volume at 100%, and Now playing says *MQA: sent untouched to the "
     "DAC*. Mandarin doesn't decode or unfold MQA itself: a DAC that decodes MQA, fully unfolding it, is needed. Any "
     "other room plays MQA as ordinary PCM."),
    ("levelling", "🔊", "Volume Levelling", False,
     "ReplayGain per device: Off, Track, Album or Auto, a target from −14 to −25 LUFS, and a level "
     "for tracks with no loudness information.",
     "Open **Settings → Audio Devices**, tap the device, and set **Volume levelling** (above DSP). "
     "Auto plays albums at album level and mixed tracks at track level."),
    ("dsp", "🎛️", "DSP", False,
     "A parametric EQ of up to ten bands per renderer or phone, headphone profiles from AutoEq, and room "
     "correction from an impulse response (a WAV from REW or Dirac).",
     "Open **Settings → Audio Devices**, tap a renderer or the phone, and switch on **DSP**. **Room "
     "correction** takes one WAV, one for each rate, or a zip of them. Sonos rooms have no DSP here."),
    ("playfirst", "⚙️", "Playback first", False,
     "Playback keeps a processor core of its own, two while DSP is in use. Scanning, ReplayGain and "
     "downloads run on the other cores, at the lowest priority.",
     "Nothing to set up on Linux. **Settings → Library Scanner → Processor** shows the split. "
     "`PLAYBACK_CORES` sets how many cores playback keeps; 0 shares them all."),
    # ---- Discovering
    ("picks", "⭐", "Smart Picks", False,
     "Albums a day by artists new to you, near the ones you play most, found through ListenBrainz and "
     "played from Qobuz or Tidal; it says why it chose them.",
     "Tap its **Smart Picks** tile on Home. **Why these picks** shows the artists it started from and why; "
     "**Tune** sets how far back, how adventurous, genres and decades, and each pick's own Tune has **More from** "
     "or **Never start from** its artist; **Not for me** leaves an artist out. **Settings → Smart Picks** "
     "switches it on or off, sets the hour each day's picks are made and **Where picks go** (Ask, Library or "
     "Listen later). Qobuz or Tidal signed in is needed for the albums."),
    ("pitchfork", "📰", "Pitchfork", False,
     "Pitchfork's latest album reviews and Best New Music, read in the app, with Play on any album "
     "you own.",
     "Open **Settings → Pitchfork**."),
    # ---- Your collections
    ("favourites", "❤️", "Favourites", False,
     "A heart on every album, one for all its versions. Hearted albums gather behind a Home tile.",
     "Tap the heart, first on the row on an album's page. Tap the **Favourites** tile on Home for all of them. "
     "A Qobuz or Tidal album not in your favourites there has a **+** in its place: add it there first. A heart "
     "on any version of an album shows on all of them, and Favourites lists the album once."),
    ("later", "🕒", "Listen later", False,
     "Albums put aside to play another time, behind a Home tile. Each comes off "
     "by itself once every track has been played.",
     "On an album, **⋯ → Listen later**, or select several in a grid. Open the list from "
     "Home's **Listen later** tile."),
    ("history", "📜", "History", False,
     "Every track you've heard to the end, or nearly, newest first; an album heard through is one entry.",
     "Tap **Recently played** on Home; its tile shows the four albums played last. Search it, sort it by when, artist or title, "
     "tap an entry to play it again (the album, or the track alone), and **✕** takes one off. How much of a "
     "track counts as heard is set there, 50% to 100% (90% at first)."),
    ("stats", "📊", "Stats", True,
     "Minutes listened, albums played and played end to end, genres, and your ten most played albums, for this "
     "year or all time.",
     "Tap the **Stats** tile at the foot of Home (it shows the last four albums played) and choose **This year** or "
     "**All time**. Read from your listening history: an album counts as a play when heard end to end in one "
     "sitting, Qobuz, Tidal and Spotify albums in the library too."),
    ("year-report", "🎁", "Your year in music", True,
     "Your year as seven animated cards over a scene of the season: minutes, your most played album, your top 10, "
     "genres, your months, and a summary to share.",
     "Open it at any time with **Report** on the Stats page, or from 24 December to 6 January with Home's Stats "
     "tile; it covers the year so far. Tap to go from card to card. **Save** at the top keeps it, listed on Stats; "
     "the bin beside a saved one deletes it. The summary card has **Share card**, **Save picture**, **Export video** "
     "(the whole report filmed into Movies) and **Export PDF** (a page a card, in Download). Its look follows the "
     "season, with Halloween from 15 to 31 October."),
    ("sharecard", "🖼️", "Share card", False,
     "The album as a picture: its cover, title and artist, its review and whose words they are, "
     "Pitchfork's score, its genres, and the duck in its corner.",
     "Tap the share button on an album's page or Now playing. In **Settings → UI Settings**, **Genres on the "
     "share card** adds up to four of the album's genres under the artist (a Qobuz or Tidal album's too), and "
     "**Review on the share card** (on at first) carries the review. A Qobuz or Tidal album has the service's "
     "mark at the top right, and Pitchfork's score at the top left. **Copy image** puts the card on the "
     "clipboard, to paste into a forum or a message, and **Download** saves it to Pictures/Mandarin."),
    # ---- The Android app
    ("android", "📱", "The Android app", False,
     "How Mandarin is used: drawn natively on a phone or tablet, it finds the server by itself, home or away; "
     "lock-screen controls, volume keys, a widget, Android Auto.",
     "Download it from [Downloads](#downloads) and install it (Android 8.0 or newer), then open it on your home "
     "Wi-Fi: it finds Mandarin by itself, with nothing to type, and finds it again if its address changes. In **Android Auto**, Random albums, Smart Picks and Downloaded albums are "
     "there as soon as the car connects, at home or away: the phone keeps the last of each and reads them again "
     "every ten minutes. An app update installs only when the checksum published beside it matches."),
    ("phone", "🎧", "This phone", False,
     "The phone is a player of its own: speaker, headphones or Bluetooth, with queue, history and "
     "radio. At home, your other devices can play to it while the app runs.",
     "In the Android app, pick **This phone** with the speaker button."),
    ("usbdac", "🔌", "USB DAC on the phone", False,
     "The app's own USB Audio driver plays to a DAC on the phone's port at the file's rate and depth, "
     "without Android's mixer; DSD natively or as DoP.",
     "Plug the DAC in. It shows on **This phone**'s page in **Settings → Audio Devices**; switch on "
     "**USB direct** there. Pull it out while playing and the phone pauses, as when headphones come out. "
     "Opus's +3 dB is given back by the DAC's volume, not on the samples, so no peak is clipped."),
    ("bridge", "🌉", "Mandarin Bridge", True,
     "A USB DAC on an Android device, a Linux computer or a Raspberry Pi 4 or 5, or a receiver or TV on HDMI, as a "
     "room.",
     "Install it from [Downloads](#downloads): the Android app, the Linux install line, or Mandarin Bridge OS, the "
     "Raspberry Pi's card image to flash. It finds Mandarin by itself; plug the DAC in, then switch the Bridge on in "
     "**Settings → Audio Devices**. On Android it opens on **Now Playing** (the cover, the track, the format the DAC "
     "is fed and the DAC), its settings behind the cog. With no USB DAC plugged in, a music player (a FiiO R7, say) "
     "is played through its own DAC at each track's own rate; **DSD as DoP** is a switch to try in its Settings (leave "
     "it off on a FiiO R7). On Linux or Android (an Android TV box, a player with HDMI), a receiver or TV on HDMI is listed by its own name "
     "with the channels it plays: choose it under **Play to** on the Bridge's page (and **Channels** where a TV says "
     "stereo with a soundbar behind it). Mandarin Bridge OS has no screen output and no login: plug in the DAC and an "
     "Ethernet cable and power it on. Mandarin sends it one continuous stream, as Roon does, the volume made in it and "
     "DSD natively; it holds 10 seconds. A **Start-up volume**, a **Volume limit** and **Fixed volume** (the samples "
     "untouched) are on its page. Details under [Mandarin Bridge](#mandarin-bridge)."),
    ("output", "📈", "Upsampling and output", False,
     "For each streamer or DAC: Bit-perfect or upsampled recipes, filters in either phase, shaped dither, PCM "
     "made DSD, Headroom against clipping, and a safety net when the server falls behind.",
     "Open **Settings → Audio Devices**, tap a streamer or DAC, and choose a recipe under **Sound**, or open "
     "**Advanced** for each row: Mode, a filter for CD-rate and one for hi-res sources, Phase, Highest rate, "
     "Bit depth, the DAC's real bits and Dither, DSD as PCM, PCM as DSD and its Modulator, **Headroom when "
     "upsampling** (Auto), Gapless. All made as each track plays; an Output the server can't make in time, or "
     "the device can't play, is put back to the last that played well, and the device's page says so. "
     "Qobuz tracks are made as your own files are. Details under [Upsampling and output](#upsampling-and-output)."),
    ("signalpath", "🛤️", "Signal path", False,
     "Under the album on Now playing, one short line of what goes out (Gaussian steep ×16 · 7th-order · "
     "DSD256). A tap shows each step to the DAC.",
     "Play to a room and look under the album on **Now playing**; tap it for every step: Source (a Qobuz or "
     "Tidal track as the service sent it), Converted where the samples are brought to what the player takes, Bit depth "
     "conversion, Volume levelling where it is on, Headroom, Output with how fast it is made (*Keeping up at "
     "4.2× real time*), and the device's own word; the line turns red where samples were clipped. The ✓ shows only "
     "when the device itself says the samples reach the DAC untouched. On **This phone** the path goes on to the "
     "phone, and the ✓ shows only where the phone holds the very bytes the server sent. Details under "
     "[Signal path](#signal-path)."),
    ("downloads", "⬇️", "Downloads", False,
     "Albums kept on the phone as the original files or Opus 256, played without the server. "
     "Smart Picks, the Album of the day and new albums can download by themselves.",
     "On an album, **⋯ → Download to this phone**. Quality, the download folder, Wi-Fi only and automatic "
     "downloads are in **Settings → Downloads**."),
    ("onphone", "📂", "Music on this phone", False,
     "A folder of music already on the phone, watched for changes, on Home with Focus and Sort "
     "and on artists' pages, played like the library. The server never sees it.",
     "**Settings → Music Folders → On this phone** and choose the folder. Selected with "
     "other albums and played on **This phone**, they go into the one queue."),
    ("offline", "✈️", "Offline mode", False,
     "One switch: only the music on the phone shows, and the server isn't used. With no connection "
     "the app does the same by itself, and reconnects when it can.",
     "The **Offline mode** switch at the top of **Settings**. Three minutes after the server was lost, with the app on "
     "screen, it switches Offline mode on by itself. While offline, a small *Offline* pill sits at the top of "
     "the screen: tap it to see why (Offline mode, or the server can't be reached); Qobuz, Tidal, Pitchfork, "
     "Rescan library and Export library say *Offline* for a moment."),
    ("away", "🌍", "Away from home", False,
     "On mobile data the app reaches the server through its own Tailscale, by itself, with no ports opened. "
     "Away, only the phone plays: Opus 256 or original files.",
     "**Settings → Away from home**: **Sign in to Tailscale** for the server, then switch on **This phone**. "
     "Open the app once at home. With Opus (the default), the tracks ahead follow where "
     "the phone is: leave home and any not yet wholly on the phone comes as Opus, not the original file; back home, "
     "the file itself again. Details under "
     "[Away from home](#away-from-home-tailscale)."),
    # ---- Setup
    ("mandarin-os", "📀", "Mandarin OS", False,
     "How Mandarin is installed: a lightweight operating system made only for it, on a PC of its own, "
     "with its own system page to watch over everything.",
     "Write its image to a USB stick, start the PC from it and install; details under [Mandarin OS](#mandarin-os). "
     "The Android app then finds Mandarin by itself, and the system page is at `http://<box address>/`: storage and USB drives, "
     "the network, Mandarin Bridge, the logs, restart and shut down. It updates itself in place, and goes back by "
     "itself to the version that worked if a new one doesn't start. It answers your home network only; away from home, Mandarin is reached through its built-in Tailscale."),
    ("cd-ripping", "💿", "CD ripping", True,
     "On Mandarin OS, a CD put in a USB or built-in drive is ripped to FLAC, checked with AccurateRip, tagged "
     "from MusicBrainz, filed and ejected.",
     "Plug a CD drive into the Mandarin OS box and put a CD in: nothing is asked. Each track is read by cdparanoia's "
     "secure read, corrected for the drive's offset, checked against AccurateRip and saved as FLAC, then the album "
     "is tagged in full, its cover kept, and filed as `Artist/Album (Year)` with a `rip.log`. Where rips go is "
     "**Settings → Music folders → CD rips go to** (the storage drive's `CD Rips` by default). A disc MusicBrainz "
     "doesn't know, or one with several releases, waits under **Held CDs** there to be chosen, searched for, or "
     "filed by its own CD-Text."),
    ("ui", "🎨", "UI Settings", False,
     "Text sizes (up to +50%), grid layout (Auto, 3 or 2 columns, or List) and tile size, saved on each "
     "device.",
     "Open **Settings → UI Settings** and pick from each list; it applies at once."),
    ("settings", "⚙️", "Settings", False,
     "Everything on one screen of tiles, three to a row: Account, Music Folders, Services, Audio Devices, Home "
     "Screen and the rest, with Offline mode and Rescan library above.",
     "Tap **Settings** in the bar at the foot. The red power button at the top right restarts or shuts down "
     "Mandarin. To put the tiles in your own order, press and hold any tile: they all wobble. Drag one over "
     "another's place and let go, then tap **OK** at the top to keep the order; Back leaves it as it was."),
    ("account", "👤", "An account, or none", False,
     "One username and password kept on the server, or none at home. The password itself is never sent.",
     "The first time the app finds Mandarin, create the account or choose **Use without an account**. "
     "**Settings → Account → Ask for a sign-in** switches it on or off: off, the home network and your Tailscale "
     "network come straight in, anywhere else still signs in. Switching it off asks for the password; devices let in without it while it was off are signed out once it is switched on again. "
     "Details under [Your account](#your-account)."),
    ("power", "⏻", "Restart and shut down", False,
     "Restart Mandarin, or shut it down so it stops finding and controlling your speakers until you "
     "start it again.",
     "Open **Settings** and tap the red **power button** at its top right, then **Restart** or **Shut down**. "
     "On Mandarin OS the computer shuts down too; its power button starts it all again."),
    ("backup", "💾", "Backup and restore", False,
     "One backup of everything: settings, players, collection, the Qobuz and Tidal sign-ins and the whole "
     "database, kept on the server, every day if you switch it on.",
     "Open **Settings → Backup & restore**. **Back up every day** makes one at the time you set, in the folder "
     "you choose, and keeps the last 7; **Back up now** makes one at once. Choose a folder on another drive so "
     "the backups outlast a reinstall; after one, choose the same folder again and they are listed. To restore, "
     "pick a backup and tap **Restore**: everything it holds comes back, Qobuz and Tidal libraries included. "
     "Mandarin keeps a backup of how things were first (*Before restore*), then restarts. "
     "**Download** saves a backup to the phone.\n\n"
     "**What a backup holds.** The Qobuz and Tidal sign-ins (tokens, never a password) and the server's Tailscale "
     "identity, as they are, so keep the folder as you would keep them; a backup sealed with a passphrase "
     "before v1.3.10 still asks for it. A backup never holds your password or other devices' sign-ins.\n\n"
     "**Restoring on another computer.** When none of a backup's music folders is on this computer, this "
     "computer's are kept, and the next scan finds the albums' files here (the same files: the same size, "
     "date and name), with their edits, favourites and plays. The copies of the database kept before a "
     "restore or a switch of builds are listed with the backups and restored the same way. **Download** asks for the password first. A backup that fails leaves nothing behind; a daily one that fails is tried again an hour later."),
    ("qobuz", "🎼", "Qobuz", False,
     "Sign in with your Qobuz subscription: your favourites and purchases become albums here, and "
     "the Qobuz browser plays anything in the catalogue, streamed through the server.",
     "**Settings → Services → Qobuz**: sign in. Then Home's **Qobuz** tile (switched on in **Settings → Home Screen**) opens the Qobuz browser on your Favourites, to search and play; **+** on a cover "
     "adds an album to your Qobuz favourites (a **✓** once added) and so to the library, as does "
     "the **+** before **Play Now** on its page, or **⋯ → Add to Qobuz favourites**; once added, the heart takes the +'s place. A Qobuz track is upsampled, or made DSD, as your own files are, "
     "by each device's **Sound** settings. A hi-res track goes at hi-res to a player that takes it as it is; any "
     "other (a Sonos room, a 16/44.1 DAC) gets Qobuz's CD stream untouched. Your favourites are kept on the server, "
     "across restarts, so the browser's lists, search, new releases and an artist's albums open without waiting on "
     "Qobuz; they are asked again behind the scenes once a few minutes old, and change at once when you add or "
     "remove one here. Details under [Qobuz](#qobuz)."),
    ("tidal", "🎵", "Tidal", False,
     "Sign in on tidal.com: your favourite albums become albums here, and the Tidal browser plays anything "
     "in the catalogue, in hi-res up to 24/192, streamed through the server.",
     "**Settings → Services → Tidal → Sign in on tidal.com**: sign in on Tidal's page, then copy the address of "
     "the page Tidal shows next (it can't be found: that's expected), paste it into Mandarin and tap **Done**. "
     "A sign-in made before v1.3.10 gets CD at most: sign out and in again. A hi-res track goes at hi-res to a "
     "player that takes it as it is; any other gets Tidal's CD stream untouched. "
     "Then Home's **Tidal** tile opens the Tidal browser on your Favourites, to search and play; **+** on a cover adds an album to your Tidal favourites "
     "(a **✓** once added) and so to the library, as does **⋯ → Add to Tidal favourites** on its page. "
     "Your favourites are kept, as Qobuz's are, so the browser's lists open without waiting on Tidal. "
     "Details under [Tidal](#tidal)."),
    ("spotify", "🟢", "Spotify (work in progress)", True,
     "Work in progress, 99.5% working: your saved Spotify albums in the library, played bit for bit in any room "
     "and on the phone. Spotify Premium.",
     "**Settings → Services → Spotify → Sign in on Spotify**, and approve Mandarin on Spotify's page: your saved "
     "albums join the library. Under **Spotify Connect**, paste your **Soloist API key**, let Soloist download, "
     "choose a room, then choose Mandarin once in the Spotify app's devices. Spotify albums then play and queue "
     "track by track like any other, in Lossless where your account has it, and the signal path shows a ✓ once a "
     "track's samples are proved bit for bit. Spotify plays in one room at a time: started in a second, the app "
     "asks to move it. Spotify can be a Home tile (**Settings → Home Screen**). Details under [Spotify](#spotify)."),
    ("default-service", "🎯", "Default service", False,
     "Qobuz or Tidal as your default service: an artist's page lists its albums of theirs you don't have, and "
     "its copy of an album is the main version.",
     "**Settings → Services → Default service**, under the services: **None**, **Qobuz** or **Tidal** (signed in). "
     "An artist's **Discography** then goes on under **More on Qobuz** (or Tidal), an edition you have left out; a "
     "tap opens the album in that service's browser. Read from the service when you first open an artist, then "
     "kept for a day. Changing it makes the albums' versions again. Details under [Default service](#default-service)."),
    ("export", "📤", "Export library", False,
     "Your library as a CSV file, an album and its tracks a row each, for Mandarin Migration to add to a Qobuz account.",
     "Open **Settings → Export library** and save the file."),
    ("logging", "📝", "Logging", False,
     "Always on: one log of everything (the server, Mandarin OS, every Mandarin Bridge, the app), "
     "a line each in time order, without personal data.",
     "Nothing to switch on. On Mandarin OS, the shared folder's **Logs** (`smb://<box address>/Data/Logs`): "
     "`Mandarin_log.txt`, the newest. Look through it before you "
     "send it. Details under [Logs](#logs)."),
    ("updates", "🔄", "Updates", False,
     "The server updates itself from GitHub and checks every 12 hours. The Android app and every Mandarin "
     "Bridge have their own Check for update beside the server's.",
     "**Settings → Updates → Check for update** beside the server, the Android app (in the app) or a "
     "Bridge; once it says **Update available**, tap it again. The server starts again in a few seconds, "
     "the app's update goes to Android's installer, a Linux or Raspberry Pi Bridge updates itself, and an "
     "Android Bridge shows a notification whose tap downloads the update. The server and the "
     "Bridges install only an update signed with Mandarin's release key."),
]

MAX_WORDS = 30


def words(s):
    return len(re.findall(r"\S+", s))


def md_inline_to_html(s):
    out = html.escape(s, quote=False)
    out = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: '<a href="%s">%s</a>' % (
        m.group(2) if not m.group(2).startswith("#") else m.group(2), m.group(1)), out)
    out = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", out)
    out = re.sub(r"\*(.+?)\*", r"<i>\1</i>", out)
    out = re.sub(r"`([^`]+)`", r"<code>\1</code>", out)
    return out


# Where a feature's "how" points: a page of the site, by the anchor written in FEATURES.
PAGES = {"downloads": "downloads.html", "logs": "logs.html", "mandarin-os": "mandarin-os.html",
         "away-from-home-tailscale": "away.html", "mandarin-bridge": "bridges.html",
         "upsampling-and-output": "upsampling.html", "signal-path": "signal-path.html", "your-account": "account.html",
         "qobuz": "services.html#qobuz", "tidal": "services.html#tidal", "spotify": "services.html#spotify",
         "default-service": "services.html#default-service",
         "sound-devices-on-the-server": "how-it-works.html#sound-devices"}


def site_how(how):
    def page(m):
        if m.group(1) not in PAGES:
            sys.exit("A link to #%s, which no page of the site is named for: add it to PAGES" % m.group(1))
        return "](%s)" % PAGES[m.group(1)]
    how = re.sub(r"\]\(#([^)]+)\)", page, how)
    how = how.replace("\n\n", " ")  # one paragraph on a card
    return md_inline_to_html(how)


def site_block():
    # Each text carries its data-i18n key (docs/i18n.js; tools/docs/i18n.js takes the English into docs/i18n/en.json):
    # features.<id>.title, .what, .how and .info (the ⓘ's label), and the two shared by every card.
    out = []
    for fid, em, title, new, what, how in FEATURES:
        t = html.escape(title)
        out.append(
            '      <div class="card%s"><h3><span class="em">%s</span><span data-i18n="features.%s.title">%s</span>%s'
            '<button class="info" type="button" aria-expanded="false" aria-controls="how-%s" '
            'aria-label="How to set up and use %s" data-i18n-attr="aria-label:features.%s.info">i</button></h3>\n'
            '        <p data-i18n="features.%s.what">%s</p>\n'
            '        <div class="how" id="how-%s" hidden><b data-i18n="features.how">How to set it up and use it.</b> '
            '<span data-i18n="features.%s.how">%s</span></div></div>'
            % (" is-new" if new else "", em, fid, t,
               '<span class="new" data-i18n="features.new">New</span>' if new else "",
               fid, t, fid, fid, md_inline_to_html(what), fid, fid, site_how(how)))
    return "\n".join(out) + "\n"


def replaced_between(s, start, end, body):
    a = s.index(start) + len(start)
    b = s.index(end, a)
    return s[:a] + "\n" + body + s[b:]


def main():
    bad = [(t, words(w)) for _, _, t, _, w, _ in FEATURES if words(w) > MAX_WORDS]
    if bad:
        sys.exit("Over %d words: %s" % (MAX_WORDS, bad))
    ids = [f[0] for f in FEATURES]
    assert len(ids) == len(set(ids)), "duplicate ids"
    page = ROOT / "docs/features.html"
    s = page.read_text()
    want = replaced_between(s, "<!-- features:start -->", "      <!-- features:end -->", site_block())
    if "--check" in sys.argv[1:]:
        if want != s:
            sys.exit("docs/features.html is not what tools/docs/features.py writes: run python3 tools/docs/features.py")
        return
    page.write_text(want)
    print("%d features; longest %d words" % (len(FEATURES), max(words(f[4]) for f in FEATURES)))


if __name__ == "__main__":
    main()
