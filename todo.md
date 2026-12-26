# To-do list

Planned work that isn't a bug. Each item is worked on its own branch from `dev`, named for it, and merged into `dev` by a pull request once green, as the bug list's items are.

Status: **To do** · **In progress** · **Done** (built, its tests green, merged into `dev`) · **Completed and working** (proven in the owner's final test, and only once the owner says so)

## CD ripping (Mandarin OS only)

An audio CD put in a USB or internal CD drive is ripped to FLAC, bit-perfect and fully tagged, into the folder chosen in Settings → Music folders, then ejected. No question is asked before a rip.

| # | Item | Branch | Status |
|---|------|--------|--------|
| CD-1 | Mandarin OS: drive support. cdparanoia, flac, eject and a disc-ID tool in the image; the `mandarin` user may use the drive; a rule tells the server a disc is in (a disc already in at start-up too). OS patch number raised | `cd-1-os-drive-support` | Completed and working |
| CD-2 | Rip engine: the disc's MusicBrainz disc ID and CD-Text; each track read by cd-paranoia's secure mode (data tracks and hidden audio before track 1 skipped); AccurateRip checked per track, with the drive's read offset found from AccurateRip on the first disc it knows and remembered for that model; FLAC level 8 with `--verify`; failed tracks read once more, then an ERROR in the log with the reason and track and nothing kept; ejected when done or failed for good | `cd-2-rip-engine` | Completed and working |
| CD-3 | Metadata and filing: full tags in every file (album, artist, album artist, title, track and disc numbers with totals, date and original date, genre, label, catalogue number, barcode, ISRC, MusicBrainz IDs, the AccurateRip result); cover embedded and as `cover.jpg`; `Artist/Album (Year)/01 Title.flac`, multi-disc as `1-01 Title.flac` in one folder; written to a temporary folder then moved into place; `rip.log` beside each album; a disc MusicBrainz doesn't know, or matches several releases that aren't the same album, ripped to a holding area outside the music folders until chosen in the app (several releases of the one album: filed under the earliest); one ripped or held already known by its disc ID and only ejected | `cd-3-rip-metadata` | Completed and working |
| CD-4 | Rip destination: "CD rips go to" in Settings → Music folders (server and app): the storage drive's `CD Rips` by default, or any folder chosen (on a USB drive, say), one outside the music folders added to them; no storage drive and none chosen, the chosen folder's drive out, or the folder full or not writable: the CD ejected unripped and the log and Music folders saying why | `cd-4-rip-destination` | Completed and working |
| CD-5 | App: in Settings → Music folders, what the drive is doing, and Held CDs while any are held: each one's why and the releases found by its disc ID (File as this), a MusicBrainz search by artist and album (only releases with a disc of its number of tracks), File with CD-Text names, Delete the rip (asked first); a held CD filed is tagged in full, named and moved where CD rips go, and known as ripped when it goes in again | `cd-5-rip-app` | Completed and working |

### Decided

- **Lossless:** secure read and AccurateRip. A mismatch is a failure. A disc AccurateRip doesn't know passes on the secure read, and the log and `rip.log` say it is unverified.
- **Already ripped** (same disc ID, its files still there): skipped and ejected; the log says so and where.
- **Destination:** the box's own storage drive by default (Storage/Internal, `/data/Storage/Internal/CD Rips`); never the system disk. If the chosen storage isn't there (a USB drive unplugged), the CD is ejected unripped and the log and app say the storage was missing. If the box has no storage drive, or it can't be used, and no USB drive is set, the CD is ejected and the log says why (none, full, not writable).
- **A rip that fails twice** (a track unreadable, or not matching AccurateRip): nothing from the disc is kept; the ERROR in the log names each failed track and why. Put the disc in again to try again.
- **Hidden track before track 1:** always skipped.
- **Pre-emphasis:** kept bit-perfect, with a tag saying the disc has it.
- **Testing:** built and tested against a fake drive (a recorded table of contents, a stand-in for cd-paranoia); the final test is the owner's, with a real drive, on the test-os image.
