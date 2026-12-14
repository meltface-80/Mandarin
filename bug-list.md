# Bug list

Each item is worked on its own branch from `dev`, named for it, and merged into `dev` by a pull request once green, with no version change. An item is marked **Fixed** only once the owner has tested it and said so.

Status: **Open** · **In progress** · **Ready to test** (green, waiting on the owner) · **Fixed**

| # | Item | Branch | Status |
|---|------|--------|--------|
| 627 | Away from home with Opus chosen, the tracks ahead kept the form they were given at home (the file itself), so those not yet wholly fetched came as the original over mobile data | `627-away-ahead-form` | In progress |
| 626 | The README and the Pages site take the newest Mandarin (server and app), Mandarin OS and Mandarin Bridge versions from the releases, so no release edits them | `626-versions-from-releases` | In progress |
| 625 | The "Mandarin OS's version raised" check failed on a pull request that changed only os-image.yml (Dependabot's action bumps), and again on the next dev-to-main pull request: it now asks for a new os/VERSION only when something under os/ changed | `625-os-version-check-os-only` | In progress |
| 623 | Streaming services' favourites kept, so album views open without waiting on Qobuz or Tidal: asked once, kept on disk, changed here at once, asked again behind the answer | `623-favourites-kept` | In progress |
| 622 | Shelf's switch on the Wall Display settings page, named Wall Display and Shelf; no Shelf page of its own (page and app) | `622-wall-display-and-shelf` | In progress |
| 624 | One shade of charcoal on every screen, page and app: Settings, Pitchfork, the service browsers, sign-in, the wall display and the switched-off pages on the palette's ground | `624-one-charcoal` | In progress |
| 621 | The Audio Time Machine's tiles play on: one tap of Spin a Year (a random year, its albums; tapped again, another year), Time Drift, A Year Ago (that day's albums a year back; nothing until a year of use) or Turning plays albums by its rule until stopped or something else is played | `621-time-machine-plays-on` | In progress |
| 620 | A browser test of the page's errors in the log failed now and then: it read the log before the last of the three errors was written | `620-page-logs-wait` | Fixed |
| 619 | Shelf on a tablet as the app's, a phone's: the choices full screen and away at the start, the queue a drawer, the bar a hand's sizes, the tiles a phone's size | `619-shelf-as-app` | In progress |
| 618 | The page on a phone as the app's phone screens: the mini player docked as the app's, not a pill | `618-phone-as-app` | In progress |
| 617 | The page on a tablet as the app's tablet screens: Home, genres, the album (three columns sideways), Now playing, Settings, the Focus sheet and the docked mini player | `617-tablet-as-app` | In progress |
| 616 | No desktop layouts: a computer's browser shows the Wall Display alone (or the page saying to turn it on); the page on phones and tablets as the Android app's. First part: the desktop sent to the Wall Display, its own features gone | `616-web-matches-app` | In progress |
| 614 | Audio Time Machine presets: six boxes across the top of its Settings page in Home's tiles' style, 1 to 6 or named; a tap loads one, a long press (or a tap on an empty one) saves the page's settings in it under a name; the one in use lit; every setting but where Time Drift has got to; on the page and in the Android app | `614-time-machine-presets` | In progress |
| 615 | Now Playing in the Android app: the cover one size whatever the track, room always kept for a two-line title (longer ends in "…") and two format lines; "Android’s audio" off the format line, still the signal path's last step | `615-now-playing-fixed` | In progress |
| 613 | Every album's exact release day in the database for the Audio Time Machine: from the tags (TDAT, RELEASEDATE, short dates), Identify's match, the same album on Qobuz or Tidal, MusicBrainz by the release group's id and by a title search without the edition; Look up retries the missed at once; the count takes in Qobuz and Tidal | `613-release-days-exact` | In progress |
| 612 | Audio Time Machine's genres in Settings: a dropdown of tick boxes, unticked left out, with Save and Cancel at its foot, either closing it; on the page and in the Android app | `612-time-machine-genres-ticked` | In progress |
| 611 | Audio Time Machine on Home and in Settings: Album of the day moved to the right edge of the strip under the greeting, and to its left six smaller tiles in two rows of three (Random Album, On This Day, Turning, Time Drift, A Year Ago, Spin a Year), each choosing an album with one tap; Settings → Audio Time Machine (the tiles and their order, the years, the genres left out, each tile's own choices, how many albums know their release day). In Mandarin's colours, on the page and in the Android app alike | `611-audio-time-machine-home` | In progress |
| 610 | Audio Time Machine, the server: what each tile chooses (On This Day, Turning, Time Drift, A Year Ago, Spin a Year), from the albums' release days (the tags', or MusicBrainz's) and the plays, keeping to the years and genres set; the settings kept, checked and backed up. No era sound (DSP) or chart playback for now | `610-audio-time-machine-server` | In progress |
| 578 | Away, a track picked further down the queue is lost after the phone is put down | `578-away-queue-pick` | Open |
