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

# (id, emoji, title, new in v1.3.17, what it is, how to set it up and use it)
FEATURES = [
    # ---- Home and finding music
    ("home", "🏠", "Home", False,
     "Rows of albums under a greeting: Not played in 6 months, Listen later, Favourites, Recently played, "
     "Smart Picks, Random albums, Library, Browse by genre, Bookmarks, and Qobuz or Tidal sections.",
     "Open **☰ → Home**. Tap a row's title for all of it. To reorder rows or hide one, open "
     "**Settings → Setup → Home Screen**, hold a row's grip and drag it, or switch it off. To add a section of "
     "Qobuz or Tidal (New Releases, Best Sellers…), hold its pill in **☰ → Qobuz** or **☰ → Tidal** and tap "
     "**Add to Home**: it goes to the top of Home as a row under the pill's name, its title opening all its "
     "albums, whose **⋯** plays them all, queues them or selects some. Sections are kept on the server, for "
     "every device and in backups."),
    ("touch", "👆", "Phones and tablets", False,
     "Laid out as the Android app: a bar at the foot of every screen (Menu, Home, Library, Artists, "
     "Shelf, Search), the mini player docked on it.",
     "Nothing to set up: a phone or tablet gets it in the browser, the iPhone home-screen app and the "
     "Android app. A computer's browser shows the Wall Display instead (see Wall display). Shelf is in the "
     "bar while it is switched on (**Settings → Setup → Wall Display and Shelf**). **☰**, the bar's first button, opens the "
     "side menu from any screen. Tap Home or Library again to go back to the top; Search opens its field "
     "across the screen. The mini player is docked on the bar, edge to edge, its progress along its top. A "
     "tablet (a screen whose short side is 600 or more) is laid out as the app's tablet: Home's rows one line "
     "of tiles, Settings over the whole screen, the Library's sheets docked at the foot, an album held "
     "sideways in three columns. In the Android app a phone is held upright; a tablet, and a foldable opened, "
     "turns and is laid out as a tablet."),
    ("random-album", "🎲", "Random Album", False,
     "The first tile under the greeting chooses an album you haven't played in 12 months (until "
     "Mandarin has 12 months of history, any album) and offers it to play.",
     "Choose where to play with the speaker button, then tap **Random Album**. Its disc turns while "
     "an album is chosen; then tap **Play now**, **Play next** or **Queue**, or close it."),
    ("aotd", "📅", "Album of the day", False,
     "One album you haven't played in a year or more (or never), the same on every device, chosen by the "
     "server at 00:01 and kept all day.",
     "Nothing to set up: it sits at the right edge of the strip under Home's greeting, beside the tiles, with "
     "its own switch in **Settings → Setup → Home Screen**. 00:01 is in the server's time zone."),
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
     "presets across the top hold every setting on the page: hold one (or tap an empty one) to keep the "
     "settings in it, under a name if you like; tap it to load them. Kept on the server, for every device."),
    ("unplayed", "⏳", "Not played in 6 months", False,
     "Albums you haven't played in six months. The row stays hidden until Mandarin has six months of "
     "your listening.",
     "A Home row; tap its title for all of them. Move or hide it in **Settings → Setup → Home Screen**."),
    ("library", "📚", "Library", False,
     "Every album, sorted by name, artist, release date, date added, plays, last played or random, "
     "and narrowed by genre, decade, format, sample rate, bit depth or first letter.",
     "Tap the **Library** row's title on Home, or **Library** in a phone's or tablet's row. **Sort** and "
     "**Focus** are in the top bar (at the top right on a phone or tablet); Focus also "
     "has *Added in the last* and *Listening* (never played, not in 6 or 12 months). "
     "**☰ → Random albums** opens a shuffled wall, the same albums as Home's Random albums row: new only when you "
     "tap its **Refresh**, after 24 hours, or every ten minutes while Android Auto is in use."),
    ("bookmarks", "🔖", "Bookmarks", False,
     "A Library view, its Focus and Sort, saved under a name and opened again in one tap, on every device.",
     "In the Library, set **Focus** and **Sort**, then tap **Bookmarks** beside them and **Bookmark this view**, "
     "and name it. Open one from the same button, **☰ → Bookmarks** or Home's **Bookmarks** row; rename or "
     "delete it on the Bookmarks screen. Up to 50, kept on the server and in backups."),
    ("shelf", "🗄️", "Shelf", False,
     "A record shop's shelf: your albums' spines in a 3D row, narrowed by genre, artist, year, "
     "type, format or favourites, put in order, or spun to land anywhere.",
     "Its switch is in **Settings → Setup → Wall Display and Shelf**, under the wall display's (off on a new "
     "install); Shelf has no Settings page of its own. Off, it is off entirely and not offered. Open **☰ → Shelf**, **Shelf** in a phone's or tablet's row, `http://<server-ip>:3500/shelf`, "
     "or **Shelf ›** on the wall display; the Android app draws it itself. Swipe for one album, swipe and "
     "hold to keep turning, flick to spin; tap a spine to bring it to the front, and the one in front to "
     "open the album: the library's own album page, in the Shelf's room, with its track times, the heart, "
     "**Play now**, **Queue** and **⋯**; hold a track to choose tracks and play or queue those. The "
     "choices' seven tabs (Genres, Artists, Years, Types, Formats, Favourites, Order) narrow the "
     "shelf; **#N**, **A → Z** and **Z → A** put the genres in order. "
     "**Order** has A → Z by artist, by catalogue number, by year, and "
     "random; each device keeps the one chosen. The bar at its foot has what's playing, the zone "
     "and the volume, with the count and **Spin** on a slim row above; the queue comes in from the right. "
     "On a phone and a tablet alike, as in the app, Shelf opens on the shelf: the choices come over the whole "
     "screen from their tab, and **Show N albums** takes them away. On a phone or tablet held upright the Shelf is a list "
     "instead: each album's cover, artist and title, genre, quality and year, the album in front marked at the "
     "top; tap one to open it, and **Spin** moves the list. Turned on its side, the 3D shelf."),
    ("search", "🔍", "Search", False,
     "Albums and artists as you type, and Qobuz's and Tidal's catalogues beside them: an "
     "album from either opens and plays whether or not it is in your library.",
     "Tap the magnifying glass in the top bar (in the row at the foot of a phone's or tablet's screen) "
     "and type. Signed in "
     "to Qobuz or Tidal (Settings → Services), the service's artists and albums follow the library's, "
     "from the Library wall's filter too; tap a cover for the album's page, an artist for their page."),
    ("album", "💿", "Album pages", False,
     "Tracks and year, write-ups from Wikipedia and Qobuz, Pitchfork's score, and every version of the album "
     "(a remaster, a copy on Qobuz or Tidal) as one album.",
     "Tap any album. Its title and artists are centred; the row under them is the heart, **Play Now**, **Queue** "
     "and **⋯**, which has Play Next, Shuffle, Radio, "
     "Listen later, Share card, Make this the main version, Edit album and (in the Android app) Download. "
     "The facts under the title end with the album's main genre. A Qobuz or Tidal album has the service's "
     "mark at the top right of its cover, as every cover of theirs has, on Now playing and the mini player too. "
     "On a phone, **Tracks**, **Credits**, **About** and **Versions** are tabs, held at the top as the page "
     "scrolls; Versions lists each version with its edition, rate and year, and where it is from (*Your files*, "
     "*Qobuz* or *Tidal*) when it is in more than one place, a tap showing it in place. It lists the same "
     "album on Qobuz and Tidal too, even when only your files' copy is in the library: **⊕** adds one to that "
     "service's favourites, **⊖** takes a Qobuz or Tidal version off. Versions "
     "are told by MusicBrainz's release group, else one act and title with its version words off; an album you "
     "have in several places is one album, its copies its versions. A list shows the main one with *2 versions* "
     "under it: the one you chose (**Make this the main version**), else your default service's, else the best. "
     "In the browser, swipe sideways across the page for the "
     "previous or next album. The track playing has a small disc turning beside "
     "its number. A classical album is set out as its works and movements, its composers and "
     "performers in its head. On a tablet held sideways the page fills the screen in "
     "three columns, in the browser and in the Android app: the cover, its credits and more "
     "by the artist on the left; About this album and about its artist in the middle, with **Read more**; "
     "the tracks on the right."),
    ("more", "🧭", "More by, and similar", False,
     "Under an album's review: the artist's other albums, the albums they appear on, and similar artists "
     "and similar albums from your own library.",
     "Open any album: nothing to set up. Similar artists and albums are the acts Deezer lists as related, "
     "with no key; a similar album is never one the artist is on. Only albums you have are shown, each "
     "opening here."),
    ("artists", "🎤", "Artists", False,
     "Every act as a round picture with their name and album count, sorted A to Z, by most albums or "
     "at random. Two acts of one name are two artists.",
     "On a phone or tablet, tap **Artists** in the row at the foot of the screen. **Sort** is at the "
     "top right; **Search** in the row finds an artist by part of the name. Tap one for their page. Two "
     "acts of the same name (Airbag from Norway, Airbag from Argentina) are told apart by the MusicBrainz "
     "artist ID in their files' tags (as Picard writes it), else by Mandarin's own MusicBrainz matches "
     "(**Settings → Library Scanner**), each with its own page, picture and a word to tell them apart."),
    ("artist", "🧑‍🎤", "Artist pages", False,
     "In tabs, as an album's page: Overview (their albums, similar artists and albums), Discography (your "
     "default service's too) and About (biography, members, bands). One artist however a sleeve credits them.",
     "Tap an artist's name on an album's page, on the Artists wall or in Search. Their picture, genres, "
     "**Play** and **Shuffle** are on top; **See all** on Overview opens Discography. With a **Default service** "
     "(**Settings → Services**), Discography goes on under **More on Qobuz** (or Tidal) with that service's albums "
     "of theirs you don't have, an edition you have left out; a tap opens one in its browser. Who they are is the act "
     "your albums are by: its MusicBrainz ID from your files or matches, else the act MusicBrainz lists "
     "for your album titles, never just the first of the name. Facts come from "
     "MusicBrainz, Wikidata and Wikipedia, pictures from FanArt.tv, Wikidata or Deezer, "
     "similar artists and albums from Deezer; the page has no links out to the web. "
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
     "them too, unless switched off (**Settings → Setup → UI Settings → Genres on the share card**). A genre written two ways (*Indie Rock*, "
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
     "Hold an album on a wall to select it, tap the others, then **⋯ → Merge albums**: two or more of your own "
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
     "**☰ → Rescan library** runs one now, then brings Qobuz and Tidal up to date, in that order, "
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
     "being sent. An optional waveform seek bar is drawn from the audio.",
     "Tap the bar at the bottom of the screen. The waveform is off until you switch on "
     "**Settings → Audio Devices → Waveform**. The cover is one size from track to track: the title takes "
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
     "zone already playing goes on, and the queue stays on This phone. The server keeps them, the same for the "
     "web page and every phone, and in backups."),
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
    ("dsd", "💎", "DSD", False,
     "A device that takes DSD is sent the DSF or DFF itself, natively or as DoP; PCM can be made DSD64–256 "
     "with a choice of three modulators.",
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
     "other room plays MQA as ordinary PCM. SQ-tool says whether the signalling reached the DAC intact."),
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
     "**☰ → Smart Picks**, or its Home row. **Why these picks** shows the artists it started from and why; "
     "**Tune** sets how far back, how adventurous, genres and decades, and each pick's own Tune has **More from** "
     "or **Never start from** its artist; **Not for me** leaves an artist out. **Settings → Smart Picks** "
     "switches it on or off, sets the hour each day's picks are made and **Where picks go** (Ask, Library or "
     "Listen later). Qobuz or Tidal signed in is needed for the albums."),
    ("pitchfork", "📰", "Pitchfork", False,
     "Pitchfork's latest album reviews and Best New Music, read in the app, with Play on any album "
     "you own.",
     "Open **☰ → Pitchfork**."),
    # ---- Your collections
    ("favourites", "❤️", "Favourites", False,
     "A heart on every album, one for all its versions. Hearted albums gather on a Home row.",
     "Tap the heart, first on the row on an album's page. Tap the **Favourites** row's title for all of them. "
     "A Qobuz or Tidal album not in your favourites there has a **+** in its place: add it there first. A heart "
     "on any version of an album shows on all of them, and Favourites lists the album once."),
    ("later", "🕒", "Listen later", False,
     "Albums put aside to play another time, on a Home row and a screen of their own. Each comes off "
     "by itself once every track has been played.",
     "On an album, **⋯ → Listen later**, or select several on a wall. Open the list from "
     "**☰ → Listen later**."),
    ("history", "📜", "History", False,
     "Every track you've heard to the end, or nearly, newest first; an album heard through is one entry.",
     "Open **☰ → History**, under Listen later (web and app). Search it, sort it by when, artist or title, "
     "tap an entry to play it again (the album, or the track alone), and **✕** takes one off. How much of a "
     "track counts as heard is set there, 50% to 100% (90% at first)."),
    ("sharecard", "🖼️", "Share card", False,
     "The album as a picture: its cover, title and artist, its review and whose words they are, "
     "Pitchfork's score, its genres if you like, and the duck in its corner.",
     "Tap the share button on an album's page or Now playing. **Settings → Setup → UI Settings → Genres on the "
     "share card** (on at first) adds up to four of the album's genres under the artist; a Qobuz or Tidal "
     "album has the service's mark at the top right, and Pitchfork's score at the top left. In the Android "
     "app, **Copy image** puts the card on the clipboard, to paste into a forum or a message, and "
     "**Download** saves it to Pictures/Mandarin; in a browser, **Share…** or **Download**."),
    ("wall", "📺", "Wall display", False,
     "A full-screen now playing page for a TV, a tablet or a computer, whose browser shows only it; "
     "on a big TV, reviews and covers read from across the room.",
     "Open `http://<server-ip>:3500/display` on the screen. On a computer (a mouse) Mandarin's page and "
     "Shelf open it by themselves; with it switched off, a page says to turn it on from a phone, a tablet "
     "or the app. Its switch (on by default) and options are in **Settings → Setup → Wall Display and Shelf**, "
     "Shelf's switch under them; off, it is off entirely. Tap the screen for its controls; on a TV or tablet, **Shelf ›** opens Shelf."),
    # ---- The Android app
    ("android", "📱", "The Android app", True,
     "Mandarin's interface drawn natively by the app, which finds the server home or away and asks again when it's "
     "back; lock-screen controls, volume keys, a widget, Android Auto, its updates.",
     "Download it from [Downloads](#downloads) and install it (Android 8.0 or newer). Enter the port; it "
     "finds the server on your Wi-Fi. In **Android Auto**, Random albums, Smart Picks and Downloaded albums are "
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
     "A USB DAC on an Android device, a Linux computer or a Raspberry Pi, or a receiver or TV on HDMI, as a "
     "room, with Now Playing on the TV.",
     "Install it from [Downloads](#downloads): the Android app, the Linux install line, or the Raspberry Pi "
     "image to flash. It finds Mandarin by itself; plug the DAC in, then switch the Bridge on in "
     "**Settings → Audio Devices**. On Android it opens on **Now Playing** (the cover, the track, the format the DAC "
     "is fed and the DAC), its settings behind the cog. With no USB DAC plugged in, a music player (a FiiO R7, say) "
     "is played through its own DAC at each track's own rate; **DSD as DoP** is a switch to try in its Settings (leave "
     "it off on a FiiO R7). On Linux, a Raspberry Pi 4 or 5 or Android (an Android TV box, a player with HDMI), a receiver or TV on HDMI is listed by its own name "
     "with the channels it plays: choose it under **Play to** on the Bridge's page (and **Channels** where a TV says "
     "stereo with a soundbar behind it). The Pi shows **Now Playing** on that screen by itself; any browser opens it "
     "at the Bridge's address, `/now`. The Raspberry Pi works on an Ethernet cable. "
     "Details under [Mandarin Bridge](#mandarin-bridge)."),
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
    ("sqtool", "📊", "SQ-tool", False,
     "Proves a zone's DAC gets exactly what is in the file, sample by sample, and compares two songs: the same "
     "master, a different master, or different recordings.",
     "Open **Settings → SQ-tool**, choose a song and a zone (a Mandarin Bridge on Android, Linux or a Raspberry Pi), "
     "and press **Record**: Mandarin plays the song, records what the DAC is fed and compares them. **Compare two "
     "songs** takes song A and song B from your music and null-tests them, with a verdict in plain words, where in the "
     "spectrum they differ, spectrograms and the difference to download. Details under [SQ-tool](#sq-tool)."),
    ("downloads", "⬇️", "Downloads", False,
     "Albums kept on the phone as the original files or Opus 256, played without the server. "
     "Smart Picks, the Album of the day and new albums can download by themselves.",
     "On an album, **⋯ → Download to this phone**. Quality, the download folder, Wi-Fi only and automatic "
     "downloads are in **Settings → Setup → Downloads** in the app."),
    ("onphone", "📂", "Music on this phone", False,
     "A folder of music already on the phone, watched for changes, on Home with Focus and Sort "
     "and on artists' pages, played like the library. The server never sees it.",
     "In the app, **Settings → Music Folders → On this phone** and choose the folder. Selected with "
     "other albums and played on **This phone**, they go into the one queue."),
    ("offline", "✈️", "Offline mode", False,
     "One switch: only the music on the phone shows, and the server isn't used. With no connection "
     "the app does the same by itself, and reconnects when it can.",
     "In the Android app, **☰ → Offline mode**. Three minutes after the server was lost, with the app on "
     "screen, it switches Offline mode on by itself. While offline, a small *Offline* pill sits at the top of "
     "the screen: tap it to see why (Offline mode, or the server can't be reached); Qobuz, Tidal, Pitchfork, "
     "History, Rescan library and Export library in the side menu say *Offline* for a moment."),
    ("away", "🌍", "Away from home", False,
     "On mobile data the app reaches the server through its own Tailscale, by itself, with no ports opened. "
     "Away, only the phone plays: Opus 256 or original files.",
     "**Settings → Setup → Away from home** on the server: **Sign in to Tailscale**. Then in the app, the "
     "same page: **This phone**. Open the app once at home. With Opus (the default), the tracks ahead follow where "
     "the phone is: leave home and any not yet wholly on the phone comes as Opus, not the original file; back home, "
     "the file itself again. Details under "
     "[Away from home](#away-from-home-tailscale)."),
    # ---- Setup
    ("mandarin-os", "📀", "Mandarin OS", True,
     "How Mandarin is installed: a lightweight operating system made only for it, on a PC of its own, "
     "with its own system page to watch over everything.",
     "Write its image to a USB stick, start the PC from it and install; details under [Mandarin OS](#mandarin-os). "
     "Mandarin is then at `http://<box address>:3500` and the system page at `http://<box address>/`: storage and USB drives, "
     "the network, Mandarin Bridge, the logs, restart and shut down. It updates itself in place, and goes back by "
     "itself to the version that worked if a new one doesn't start. It answers your home network only; away from home, Mandarin is reached through its built-in Tailscale."),
    ("ui", "🎨", "UI Settings", False,
     "Text sizes (up to +50%), grid layout (Auto, 3 or 2 columns, or List) and tile size, saved on each "
     "device.",
     "Open **Settings → Setup → UI Settings** and pick from each list; it applies at once."),
    ("account", "👤", "An account, or none", True,
     "One username and password kept on the server, or none: a TV showing the shelf or the wall needs "
     "nothing typed. The password itself is never sent.",
     "On first visit from a device at home, create the account or choose **Use without an account**. "
     "**Settings → Account → Ask for a sign-in** switches it on or off: off, the home network and your Tailscale "
     "network come straight in, anywhere else still signs in. Switching it off asks for the password; devices let in without it while it was off are signed out once it is switched on again. "
     "Details under [Your account](#your-account)."),
    ("power", "⏻", "Restart and shut down", False,
     "Restart Mandarin, or shut it down so it stops finding and controlling your speakers until you "
     "start it again.",
     "Open the side menu (☰) and tap the **power button** in its top-right corner, then **Restart** or **Shut down**. "
     "On Mandarin OS the computer shuts down too; its power button starts it all again."),
    ("backup", "💾", "Backup and restore", True,
     "One backup of everything: settings, players, collection, the Qobuz and Tidal sign-ins and the whole "
     "database, kept on the server, every day if you switch it on.",
     "Open **Settings → Backup & restore**. **Back up every day** makes one at the time you set, in the folder "
     "you choose, and keeps the last 7; **Back up now** makes one at once. Choose a folder on another drive so "
     "the backups outlast a reinstall; after one, choose the same folder again and they are listed. To restore, "
     "pick a backup and tap **Restore**: everything it holds comes back, Qobuz and Tidal libraries included. "
     "Mandarin keeps a backup of how things were first (*Before restore*), then restarts. In the app, "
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
     "**Settings → Services → Qobuz**: sign in. Then **☰ → Qobuz** to search and play; **+** on a cover "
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
     "Then **☰ → Tidal** to search and play; **+** on a cover adds an album to your Tidal favourites "
     "(a **✓** once added) and so to the library, as does **⋯ → Add to Tidal favourites** on its page. "
     "Your favourites are kept, as Qobuz's are, so the browser's lists open without waiting on Tidal. "
     "Details under [Tidal](#tidal)."),
    ("default-service", "🎯", "Default service", False,
     "Qobuz or Tidal as your default service: an artist's page lists its albums of theirs you don't have, and "
     "its copy of an album is the main version.",
     "**Settings → Services → Default service**, under the services: **None**, **Qobuz** or **Tidal** (signed in). "
     "An artist's **Discography** then goes on under **More on Qobuz** (or Tidal), an edition you have left out; a "
     "tap opens the album in that service's browser. Read from the service when you first open an artist, then "
     "kept for a day. Changing it makes the albums' versions again. Details under [Default service](#default-service)."),
    ("export", "📤", "Export library", False,
     "Your library as a CSV file, an album and its tracks a row each, for Mandarin Migration to add to a Qobuz account.",
     "Open **☰ → Export library**, above Settings, and save the file."),
    ("logging", "📝", "Logging", False,
     "Always on: one log of everything (the server, Mandarin OS, every Mandarin Bridge, the app, the page), "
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
     "Android Bridge shows a notification whose tap downloads the update in its browser. The server and the "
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
         "away-from-home-tailscale": "away.html", "sq-tool": "sq-tool.html", "mandarin-bridge": "bridges.html",
         "upsampling-and-output": "upsampling.html", "signal-path": "signal-path.html", "your-account": "account.html",
         "qobuz": "services.html#qobuz", "tidal": "services.html#tidal",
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
