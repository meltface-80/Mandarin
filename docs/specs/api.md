# The server's routes

Written by `node tools/api-map.js write` from the C# sources (`server/Mandarin.Server/`), and checked by
`npm run gates`: a route added, moved or gone fails it until this is written again. The method is blank
where the code decides it away from the address (the handler says). "…" ends an address the route takes
the rest of; a pattern is as the code writes it. What each answers is said beside its handler.

229 routes.

| Method | Address | Who may ask | Answered in |
|---|---|---|---|
|  | `/api/(qobuz\|tidal\|spotify)/(lists\|new-releases\|featured\|search\|artist-albums\|album\|state)` | signed in | `ServiceRoutes.cs` |
|  | `/api/(qobuz\|tidal\|spotify)/(open\|favorite\|unfavorite\|play)` | signed in | `ServiceRoutes.cs` |
|  | `/api/(qobuz\|tidal\|spotify)/favourites` | signed in | `ServiceFavouritesRoute.cs` |
| GET | `/api/album` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album-scanner` | signed in | `LibraryRoutes.cs` |
| POST | `/api/album-scanner` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/art-search` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/booklets` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/credits` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/edit` | signed in | `LibraryRoutes.cs` |
| POST | `/api/album/edit` | signed in | `LibraryRoutes.cs` |
| POST | `/api/album/edit/reset` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/extras` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/file` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/file/thumb` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/file/view` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/files` | signed in | `LibraryRoutes.cs` |
| POST | `/api/album/join` | signed in | `LibraryRoutes.cs` |
| POST | `/api/album/look-again` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/now-playing` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/album/split` | signed in | `LibraryRoutes.cs` |
| GET | `/api/album/versions/catalogue` | signed in | `LibraryRoutes.cs` |
| POST | `/api/album/versions/main` | signed in | `LibraryRoutes.cs` |
| POST | `/api/albums/merge` | signed in | `LibraryRoutes.cs` |
| POST | `/api/albums/unmerge` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artist` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artist-albums` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artist-bio` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artist-discography` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artist/similar` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artist/similar-albums` | signed in | `LibraryRoutes.cs` |
| GET | `/api/artists` | signed in | `LibraryRoutes.cs` |
| POST | `/api/auth/challenge` | open | `Auth.cs` |
| GET | `/api/auth/devices` | open | `Auth.cs` |
| POST | `/api/auth/devices/revoke` | open | `Auth.cs` |
| POST | `/api/auth/join` | open | `Auth.Open.cs` |
| POST | `/api/auth/logout` | open | `Auth.cs` |
| POST | `/api/auth/open` | open | `Auth.Open.cs` |
| POST | `/api/auth/password` | open | `Auth.cs` |
| POST | `/api/auth/setup` | open | `Auth.cs` |
| GET | `/api/auth/status` | open | `Auth.Open.cs` |
| POST | `/api/auth/verify` | open | `Auth.cs` |
| GET | `/api/backup` | signed in | `AdminRoutes.cs` |
| GET | `/api/backup/download/…` | signed in | `AdminRoutes.cs` |
| POST | `/api/backup/file` | signed in | `AdminRoutes.cs` |
| POST | `/api/backup/restore` | signed in | `AdminRoutes.cs` |
| POST | `/api/backup/restore/…` | signed in | `AdminRoutes.cs` |
| POST | `/api/backup/save` | signed in | `AdminRoutes.cs` |
| POST | `/api/backup/schedule` | signed in | `AdminRoutes.cs` |
| GET | `/api/bitperfect` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/bitperfect` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/booklet/page` | signed in | `LibraryRoutes.cs` |
| GET | `/api/bookmarks` | signed in | `LibraryRoutes.cs` |
| POST | `/api/bookmarks` | signed in | `LibraryRoutes.cs` |
| POST | `/api/bookmarks/delete` | signed in | `LibraryRoutes.cs` |
| GET | `/api/cd` | signed in | `CdRoutes.cs` |
| POST | `/api/cd/held/delete` | signed in | `CdRoutes.cs` |
| POST | `/api/cd/held/file` | signed in | `CdRoutes.cs` |
| POST | `/api/cd/held/search` | signed in | `CdRoutes.cs` |
| POST | `/api/control` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/covers/auto` | signed in | `LibraryRoutes.cs` |
| POST | `/api/covers/auto` | signed in | `LibraryRoutes.cs` |
| GET | `/api/cpu` | signed in | `PowerRoutes.cs` |
| POST | `/api/cpu` | signed in | `PowerRoutes.cs` |
| GET | `/api/credits/status` | signed in | `LibraryRoutes.cs` |
| POST | `/api/diagnostics/app` | signed in | `DiagnosticsRoutes.cs` |
| POST | `/api/diagnostics/page` | signed in | `DiagnosticsRoutes.cs` |
| GET | `/api/download/album` | signed in | `LibraryRoutes.cs` |
| POST | `/api/download/albums` | signed in | `LibraryRoutes.cs` |
| GET | `/api/download/auto` | signed in | `LibraryRoutes.cs` |
|  | `/api/download/t([0-9]+)` | signed in | `Downloads.cs` |
| GET | `/api/dsp/headphones` | signed in | `LibraryRoutes.cs` |
| POST | `/api/dsp/headphones/parse` | signed in | `LibraryRoutes.cs` |
| GET | `/api/dsp/headphones/profile` | signed in | `LibraryRoutes.cs` |
| GET | `/api/export/library.csv` | signed in | `ExportRoutes.cs` |
| GET | `/api/favourites` | signed in | `LibraryRoutes.cs` |
| POST | `/api/favourites` | signed in | `LibraryRoutes.cs` |
| GET | `/api/filters/decades` | signed in | `LibraryRoutes.cs` |
| GET | `/api/filters/genres` | signed in | `LibraryRoutes.cs` |
| GET | `/api/filters/parents` | signed in | `LibraryRoutes.cs` |
| GET | `/api/filters/tags` | signed in | `LibraryRoutes.cs` |
| POST | `/api/group-outputs` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/health` | open | `LibraryRoutes.cs` |
| GET | `/api/history` | signed in | `LibraryRoutes.cs` |
| POST | `/api/history/remove` | signed in | `LibraryRoutes.cs` |
| GET | `/api/home/album-of-the-day` | signed in | `LibraryRoutes.cs` |
| GET | `/api/home/genre-groups` | signed in | `LibraryRoutes.cs` |
| GET | `/api/home/history` | signed in | `LibraryRoutes.cs` |
| POST | `/api/home/services/add` | signed in | `LibraryRoutes.cs` |
| POST | `/api/home/services/open` | signed in | `LibraryRoutes.cs` |
| GET | `/api/home/unplayed` | signed in | `LibraryRoutes.cs` |
| GET | `/api/identify` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/accept` | signed in | `LibraryRoutes.cs` |
| GET | `/api/identify/candidates` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/match` | signed in | `LibraryRoutes.cs` |
| GET | `/api/identify/pack` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/pack/download` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/pack/folder` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/pack/remove` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/recheck` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/recheck-all` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/reject` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/settings` | signed in | `LibraryRoutes.cs` |
| GET | `/api/identify/sound` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/sound` | signed in | `LibraryRoutes.cs` |
| POST | `/api/identify/undo` | signed in | `LibraryRoutes.cs` |
| GET | `/api/image/…` | signed in, or a signed address | `Images.cs` |
| GET | `/api/library-stats` | signed in | `LibraryRoutes.cs` |
| GET | `/api/library/albums` | signed in | `LibraryRoutes.cs` |
| GET | `/api/library/browse` | signed in | `ScanRoutes.cs` |
| POST | `/api/library/cd-rips` | signed in | `ScanRoutes.cs` |
| GET | `/api/library/cleanup` | signed in | `HousekeepingRoutes.cs` |
| POST | `/api/library/cleanup` | signed in | `HousekeepingRoutes.cs` |
| GET | `/api/library/facets` | signed in | `LibraryRoutes.cs` |
| GET | `/api/library/folders` | signed in | `ScanRoutes.cs` |
| POST | `/api/library/folders` | signed in | `ScanRoutes.cs` |
| POST | `/api/library/forget-folder` | signed in | `ScanRoutes.cs` |
| GET | `/api/library/mark` | signed in | `LibraryRoutes.cs` |
| GET | `/api/library/merged` | signed in | `LibraryRoutes.cs` |
| POST | `/api/library/rescan` | signed in | `ScanRoutes.cs` |
| GET | `/api/listen-later` | signed in | `LibraryRoutes.cs` |
| POST | `/api/listen-later` | signed in | `LibraryRoutes.cs` |
| GET | `/api/loudness` | signed in | `LibraryRoutes.cs` |
| POST | `/api/loudness` | signed in | `LibraryRoutes.cs` |
| GET | `/api/music-mount` | signed in | `ScanRoutes.cs` |
| POST | `/api/mute-all` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/output/convenience-switch` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/output/standby` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/outputs` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/pause-all` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/phone/commands` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/phone/give` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/phone/hello` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/phone/path` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/phone/plays` | signed in | `LibraryRoutes.cs` |
| POST | `/api/phone/state` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/phone/take` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/pick-unheard` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/ping` | open | `PingRoutes.cs` |
| GET | `/api/pitchfork/review` | signed in | `LibraryRoutes.cs` |
| GET | `/api/pitchfork/reviews` | signed in | `LibraryRoutes.cs` |
| POST | `/api/play` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/play-from-here` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/play-multi` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/play-track` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/play-unheard` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/queue` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/queue/clear` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/queue/history-multi` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/queue/move` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/queue/play-history-next` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/queue/remove` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/radio` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/radio` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/random-albums` | signed in | `LibraryRoutes.cs` |
| POST | `/api/reindex` | signed in | `ScanRoutes.cs` |
| GET | `/api/search` | signed in | `LibraryRoutes.cs` |
| GET | `/api/search-status` | signed in | `ScanRoutes.cs` |
| GET | `/api/search/external` | signed in | `LibraryRoutes.cs` |
| POST | `/api/seek` | signed in | `PlaybackRoutes.cs` |
|  | `/api/services/watch` | signed in | `ServiceRoutes.cs` |
|  | `/api/settings/(qobuz\|tidal\|spotify)(/import\|/signin\|/signin/cancel\|/signout\|/disconnect)?` | signed in | `ServiceRoutes.cs` |
| GET | `/api/settings/acoustid-key` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/acoustid-key` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/default-service` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/default-service` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/history` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/history` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/home-rows` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/home-rows` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/share-card` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/share-card` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/smart-picks` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/smart-picks` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/time-machine` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/time-machine` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/time-machine/preset` | signed in | `LibraryRoutes.cs` |
| GET | `/api/settings/transfer` | signed in | `LibraryRoutes.cs` |
| POST | `/api/settings/transfer` | signed in | `LibraryRoutes.cs` |
| GET | `/api/shortcut/play-random` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/shortcut/play-unheard` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/shortcut/zones` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/smart-picks` | signed in | `LibraryRoutes.cs` |
| POST | `/api/smart-picks/block` | signed in | `LibraryRoutes.cs` |
| POST | `/api/smart-picks/rebuild` | signed in | `LibraryRoutes.cs` |
| GET | `/api/smart-picks/tune` | signed in | `LibraryRoutes.cs` |
| POST | `/api/smart-picks/tune` | signed in | `LibraryRoutes.cs` |
| POST | `/api/smart-picks/tune/artist` | signed in | `LibraryRoutes.cs` |
| GET | `/api/smart-picks/why` | signed in | `LibraryRoutes.cs` |
| POST | `/api/spotify/ready` | signed in | `LibraryRoutes.cs` |
| GET | `/api/stats` | signed in | `LibraryRoutes.cs` |
| GET | `/api/stats/report` | signed in | `LibraryRoutes.cs` |
| GET | `/api/stats/reports` | signed in | `LibraryRoutes.cs` |
| POST | `/api/stats/reports` | signed in | `LibraryRoutes.cs` |
| POST | `/api/stats/reports/delete` | signed in | `LibraryRoutes.cs` |
| POST | `/api/stats/reports/keep` | signed in | `LibraryRoutes.cs` |
| GET | `/api/status` | signed in | `HousekeepingRoutes.cs` |
| GET | `/api/system/power` | signed in | `PowerRoutes.cs` |
| POST | `/api/system/restart` | signed in | `PowerRoutes.cs` |
| POST | `/api/system/shutdown` | signed in | `PowerRoutes.cs` |
| GET | `/api/tailscale` | signed in | `AdminRoutes.cs` |
| POST | `/api/tailscale/enable` | signed in | `AdminRoutes.cs` |
| POST | `/api/tailscale/login` | signed in | `AdminRoutes.cs` |
| POST | `/api/tailscale/logout` | signed in | `AdminRoutes.cs` |
| GET | `/api/time-machine` | signed in | `LibraryRoutes.cs` |
| POST | `/api/time-machine/look-up` | signed in | `LibraryRoutes.cs` |
| GET | `/api/time-machine/pick` | signed in | `LibraryRoutes.cs` |
| POST | `/api/time-machine/play` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/transfer-zone` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/ungroup-outputs` | signed in | `PlaybackRoutes.cs` |
|  | `/api/update/…` | signed in | `UpdateRoutes.cs` |
| POST | `/api/update/apply` | signed in | `UpdateRoutes.cs` |
| GET | `/api/update/bridges` | signed in | `UpdateRoutes.cs` |
| POST | `/api/update/bridges/apply` | signed in | `UpdateRoutes.cs` |
| POST | `/api/update/check` | signed in | `UpdateRoutes.cs` |
| GET | `/api/update/status` | signed in | `UpdateRoutes.cs` |
| POST | `/api/volume` | signed in | `PlaybackRoutes.cs` |
| POST | `/api/zone-settings` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/zone-state` | signed in | `PlaybackRoutes.cs` |
| GET | `/api/zones` | signed in | `PlaybackRoutes.cs` |
|  | `/internal/jobs/after-scan` | the server's own key | `Jobs.Internal.cs` |
|  | `/internal/jobs/covers` | the server's own key | `Jobs.Internal.cs` |
|  | `/internal/jobs/prune` | the server's own key | `Jobs.Internal.cs` |
|  | `/internal/jobs/watch` | the server's own key | `Jobs.Internal.cs` |
|  | `/internal/jobs/year-report` | the server's own key | `Jobs.Internal.cs` |
|  | `/internal/playback/revision` | the server's own key | `Jobs.Internal.cs` |
| GET | `/server-info` | open | `Server.cs` |
|  | `/stream/(?:t([0-9]+)\|a([0-9]+(?:_[0-9]+)+))(?:\.(orig\|[0-9]+-[0-9]+w?\|d(?:64\|128\|256)))?\.([a-z0-9]+)` | signed in, or a signed address | `Streams.cs` |
|  | `/stream/slim/(SLIM_[0-9A-F]{12})/([0-9]{1,9})\.pcm` | signed in, or a signed address | `Renderers/Slim/SlimStream.cs` |
