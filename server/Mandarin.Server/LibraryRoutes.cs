// LibraryRoutes.cs — the library's read routes (v0.8.4), from
// lib/server/api-library.js, in the same shapes. An album of a streaming
// service's page asks the service too (v0.8.44, ServiceRoutes.cs). A request
// no route here answers ends in Pages.NotThere.cs, never guessed at.
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Server;

internal static partial class Library
{
    private delegate Task<bool> Handler(HttpContext ctx, Snapshot s, LibState st);

    private static readonly Dictionary<string, Handler> Gets = new()
    {
        ["/api/library-stats"] = Stats,
        // The server's health, open (v0.8.48, HealthRoutes.cs).
        ["/api/health"] = Health,
        ["/api/library/albums"] = Albums,
        ["/api/library/mark"] = Mark,
        ["/api/library/facets"] = Facets,
        ["/api/random-albums"] = RandomAlbums,
        ["/api/album"] = AlbumPage,
        // Its versions on Qobuz and Tidal the library hasn't (item 555, LibraryRoutes.CatalogueVersions.cs).
        ["/api/album/versions/catalogue"] = CatalogueVersions,
        ["/api/search"] = Search,
        ["/api/artists"] = Artists,
        ["/api/artist-albums"] = ArtistAlbums,
        // The default service's albums of an artist, after the library's on their page; the setting (item 522, DiscographyRoutes.cs).
        ["/api/artist-discography"] = ArtistDiscography,
        ["/api/settings/default-service"] = DefaultServiceRoute,
        ["/api/filters/genres"] = GenresRoute,
        ["/api/filters/parents"] = ParentsRoute,   // the Genres screen's families (item 673, GenreParents.cs)
        ["/api/filters/decades"] = DecadesRoute,
        ["/api/favourites"] = Favourites,
        ["/api/listen-later"] = ListenLater,
        ["/api/history"] = HistoryList,   // Listening History (item 552, HistoryRoutes.cs)
        ["/api/settings/history"] = HistorySettings,
        ["/api/stats"] = StatsRoute,   // the stats page (item 681, StatsRoutes.cs)
        ["/api/stats/reports"] = ReportsList,   // the year in music (item 683, ReportRoutes.cs)
        ["/api/stats/report"] = ReportOpen,
        ["/api/settings/transfer"] = TransferSettings,   // the queue home and away (item 570, TransferRoutes.cs)
        ["/api/bookmarks"] = BookmarksList,   // the Library's bookmarks (item 567, BookmarkRoutes.cs)
        ["/api/home/genre-groups"] = GenreGroups,
        ["/api/home/album-of-the-day"] = AlbumOfTheDay,
        ["/api/home/history"] = History,
        ["/api/home/unplayed"] = Unplayed,
        ["/api/time-machine"] = TimeMachineTiles,   // Audio Time Machine's tiles (item 610, TimeMachineRoutes.cs)
        ["/api/time-machine/pick"] = TimeMachinePick,
        ["/api/settings/time-machine"] = TimeMachineSettingsRoute,
        ["/api/settings/smart-picks"] = SmartPicksSettings,
        ["/api/settings/home-rows"] = HomeRowsSettings,
        ["/api/identify"] = IdentifyState,
        ["/api/identify/candidates"] = IdentifyCandidates,
        ["/api/identify/sound"] = IdentifySoundState,
        ["/api/identify/pack"] = PackState,
        ["/api/loudness"] = LoudnessState,
        ["/api/covers/auto"] = AutoCoversState,
        ["/api/album-scanner"] = AlbumScannerState,
        ["/api/settings/share-card"] = ShareCardSettings,   // the share card's genres (item 566, ShareCardSettings.cs)
        ["/api/settings/acoustid-key"] = AcoustIdKeyState,
        ["/api/smart-picks"] = SmartPicks,
        ["/api/smart-picks/why"] = SmartPicksWhy,     // item 550, SmartPicksRoutes.cs
        ["/api/smart-picks/tune"] = SmartPicksTune,
        ["/api/album/extras"] = AlbumExtras,
        ["/api/album/booklets"] = AlbumBooklets,
        ["/api/booklet/page"] = BookletPage,
        ["/api/album/files"] = AlbumFilesList,   // an album's Extra (item 662, AlbumFileRoutes.cs)
        ["/api/album/file"] = AlbumFileSend,
        ["/api/album/file/thumb"] = AlbumFileThumb,
        ["/api/album/file/view"] = AlbumFileView,
        ["/api/artist-bio"] = ArtistBio,
        // The albums' credits and the acts behind them (bug list item 129, Credits/CreditRoutes.cs).
        ["/api/album/credits"] = AlbumCreditsRoute,
        ["/api/artist"] = ArtistRoute,
        ["/api/artist/similar"] = ArtistSimilar,
        ["/api/artist/similar-albums"] = ArtistSimilarAlbums,
        ["/api/credits/status"] = CreditsStatus,
        ["/api/pitchfork/reviews"] = PitchforkReviews,
        ["/api/pitchfork/review"] = PitchforkReviewMatch,
        ["/api/search/external"] = SearchExternal,
        ["/api/filters/tags"] = TagFilters,
        ["/api/album/edit"] = AlbumEditState,
        ["/api/album/art-search"] = AlbumArtSearch,
        ["/api/library/merged"] = MergedAlbums,   // albums that look like two copies merged (item 424, AlbumSplitRoutes.cs)
        ["/api/dsp/headphones"] = Headphones,
        ["/api/dsp/headphones/profile"] = HeadphoneProfile,
        ["/api/download/album"] = DownloadAlbum,
        ["/api/download/auto"] = DownloadAuto,
    };
    private static readonly Dictionary<string, Handler> Posts = new()
    {
        ["/api/settings/default-service"] = DefaultServiceRoute,   // item 522, DiscographyRoutes.cs
        ["/api/settings/smart-picks"] = SaveSmartPicksSettings,
        ["/api/settings/home-rows"] = SaveHomeRows,
        ["/api/favourites"] = SaveFavourite,
        ["/api/album/versions/main"] = SaveMainVersion,
        ["/api/listen-later"] = SaveLater,
        ["/api/spotify/ready"] = SpotifyReady,   // a Spotify album's page opened: its first track made ahead (item 713, SpotifyReadyRoute.cs)
        ["/api/history/remove"] = HistoryRemove,
        ["/api/settings/history"] = SaveHistorySettings,
        ["/api/settings/transfer"] = SaveTransferSettings,
        ["/api/bookmarks"] = SaveBookmark,
        ["/api/bookmarks/delete"] = DeleteBookmark,
        ["/api/stats/reports"] = ReportMake,   // a year in music made now (item 683, ReportRoutes.cs)
        ["/api/stats/reports/keep"] = ReportKeep,   // kept by Save, deleted by the bin (item 718)
        ["/api/stats/reports/delete"] = ReportDelete,
        ["/api/home/services/add"] = AddHomeSection,   // a Qobuz or Tidal section on Home (item 568, HomeSectionRoutes.cs)
        ["/api/home/services/open"] = OpenHomeSectionAlbums,   // its albums made rows, to be played (item 568)
        ["/api/identify/settings"] = IdentifySettings,
        ["/api/identify/accept"] = IdentifyAccept,
        ["/api/identify/reject"] = IdentifyReject,
        ["/api/identify/undo"] = IdentifyUndo,
        ["/api/identify/recheck"] = IdentifyRecheck,
        ["/api/identify/recheck-all"] = IdentifyRecheckAll,
        ["/api/identify/match"] = IdentifyMatch,
        ["/api/identify/sound"] = IdentifySoundStart,
        ["/api/identify/pack/download"] = PackDownload,
        ["/api/identify/pack/remove"] = PackRemove,
        ["/api/identify/pack/folder"] = PackFolder,
        ["/api/loudness"] = SaveLoudness,
        ["/api/covers/auto"] = SaveAutoCovers,
        ["/api/album-scanner"] = SaveAlbumScanner,
        ["/api/settings/share-card"] = SaveShareCardSettings,
        ["/api/settings/time-machine"] = SaveTimeMachineSettings,   // item 610, TimeMachineRoutes.cs
        ["/api/time-machine/look-up"] = TimeMachineLookUp,
        ["/api/settings/time-machine/preset"] = TimeMachinePreset,   // item 614, TimeMachinePresets.cs
        ["/api/settings/acoustid-key"] = SaveAcoustIdKey,
        ["/api/smart-picks/rebuild"] = RebuildSmartPicks,
        ["/api/smart-picks/block"] = BlockSmartPicksArtist,
        ["/api/smart-picks/tune"] = SaveSmartPicksTune,   // item 550, SmartPicksRoutes.cs
        ["/api/smart-picks/tune/artist"] = SaveSmartPicksTuneArtist,
        ["/api/album/edit"] = SaveAlbumEdit,
        ["/api/album/edit/reset"] = ResetAlbumEdit,
        // Two copies merged into one album, taken apart, joined back, or looked at again (item 424, AlbumSplitRoutes.cs).
        ["/api/album/split"] = SplitAlbumRoute,
        ["/api/album/join"] = JoinAlbumRoute,
        ["/api/album/look-again"] = LookAgainRoute,
        // Albums merged into one from the selection menu, and apart again (item 512, AlbumMergeRoutes.cs).
        ["/api/albums/merge"] = MergeAlbumsRoute,
        ["/api/albums/unmerge"] = UnmergeAlbumRoute,
        ["/api/dsp/headphones/parse"] = ParseHeadphoneProfile,
        ["/api/download/albums"] = DownloadAlbums,
        ["/api/phone/plays"] = PhonePlays,
    };

    /* Before the routes: what is answered here is answered; the rest goes on. */
    public static void Use(WebApplication app)
    {
        app.Use(async (ctx, next) =>
        {
            var m = ctx.Request.Method;
            // Playback (v0.8.49, stage 6, PlaybackRoutes.cs: once this server holds the job); backup & restore and built-in Tailscale (v0.8.22, AdminRoutes.cs): the library's copy not needed.
            if (await PlaybackRoutes.Route(ctx) || await AdminRoute(ctx)) return;
            // Restart, Shut down and the processor split (v0.8.31, PowerRoutes.cs): nor here.
            if (await PowerRoute(ctx)) return;
            // Settings → Updates (v0.8.48, UpdateRoutes.cs); the app's logging's server side (item 121, DiagnosticsRoutes.cs).
            if (await UpdateRoute(ctx) || await DiagnosticsRoute(ctx)) return;
            // Audio Devices: the writes (v0.8.48, DeviceRoutes.cs); the list, a device's page, Look again and Forget (v0.8.49, DeviceRoutes.Read.cs) once this server holds playback.
            if (await DeviceRoute(ctx) || await ImpulseRoute(ctx) || await DeviceReadRoute(ctx)) return;
            // /api/status and Clean up (v0.8.48, HousekeepingRoutes.cs).
            if (await HousekeepingRoute(ctx)) return;
            // The library's own files as a CSV for Mandarin Migration (item 436, ExportRoutes.cs).
            if (await ExportRoute(ctx)) return;
            // Rescan, Reindex and the music folders (v0.8.34, ScanRoutes.cs), once the scans are made here.
            if (await ScanRoute(ctx)) return;
            // The CD drive and the CDs held until chosen (CD-5, CdRoutes.cs), on a server that rips CDs.
            if (await CdRoute(ctx)) return;
            // Qobuz's and Tidal's catalogue, read-only (v0.8.39, ServiceRoutes.cs).
            if (await ServiceRoute(ctx)) return;
            // The account's favourites, the browsers' Favourites tab and Home's icons (item 658, ServiceFavouritesRoute.cs).
            if (await ServiceFavourites(ctx)) return;
            // And their albums opened, favourited and cleaned up (v0.8.44, ServiceRoutes.cs), likewise.
            if (await ServiceWrite(ctx)) return;
            // Spotify's sign-in (item 497, SpotifyRoutes.cs); the rest of its page is the services' below.
            if (await SpotifyRoute(ctx) || await SpotifyConnectRoute(ctx)) return;
            // And Settings → Services' state and switches, Update library now and the favourites' watch
            // (v0.8.45, ServiceRoutes.cs).
            if (await ServiceImport(ctx)) return;
            if (ctx.Request.Path.Value is { } p && ((HttpMethods.IsGet(m) || HttpMethods.IsHead(m)) ? Gets : HttpMethods.IsPost(m) ? Posts : null) is { } table
                && table.TryGetValue(p, out var h))
            {
                try
                {
                    var cur = await Current();
                    if (cur is var (s, st) && (await SendKept(ctx, p, s, st) || await h(ctx, s, st))) return;
                }
                catch (Exception e) when (!ctx.Response.HasStarted) { await Server.Failed(ctx, "library", e); return; }
            }
            await next();
        });
    }

    // ---------------------------------------------------------------- answers

    private static readonly JsonSerializerOptions Out = Http.Relaxed;

    /* res.json, as Express sends it (Http.cs): its weak ETag, and "not modified" for a copy still current; kept when its route asked (LibraryRoutes.Kept.cs). */
    private static Task<bool> Send(HttpContext ctx, JsonNode body, int status = 200)
    {
        var bytes = System.Text.Encoding.UTF8.GetBytes(body.ToJsonString(Out));
        var tag = Http.Tag(bytes);
        Keep(ctx, bytes, tag, status);
        return Http.Send(ctx, bytes, Http.JsonType, status, tag);
    }
    private static Task<bool> NotReady(HttpContext ctx) => Send(ctx, new JsonObject { ["error"] = "The library is still being scanned" }, 503);

    // req.query.x as String() makes it: undefined when absent, "a,b" when repeated.
    private static string? Q(HttpContext ctx, string name)
    {
        var v = Values(ctx, name);
        return v == null ? null : string.Join(",", v);
    }
    private static List<string>? Values(HttpContext ctx, string name)
    {
        var q = ctx.Request.Query;
        bool a = q.TryGetValue(name, out var x), b = q.TryGetValue(name + "[]", out var y);
        if (!a && !b) return null;
        var list = new List<string>();
        if (a) list.AddRange(x.Select(v => v ?? ""));
        if (b) list.AddRange(y.Select(v => v ?? ""));
        return list;
    }

    /* parseInt(s, 10), or null for NaN. */
    private static long? PInt(string? s)
    {
        if (s == null) return null;
        s = s.TrimStart();
        int i = 0;
        bool neg = false;
        if (i < s.Length && (s[i] == '+' || s[i] == '-')) { neg = s[i] == '-'; i++; }
        int start = i;
        while (i < s.Length && char.IsAsciiDigit(s[i])) i++;
        if (i == start) return null;
        var digits = s[start..i];
        if (digits.Length > 18) return neg ? long.MinValue : long.MaxValue;
        var r = long.Parse(digits, CultureInfo.InvariantCulture);
        return neg ? -r : r;
    }
    /* parseInt(s, 10) || d */
    private static long IntOr(string? s, long d) => PInt(s) is long v && v != 0 ? v : d;

    [GeneratedRegex(@"^[+-]?(?:Infinity|[0-9]+\.?[0-9]*(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?)\z")]
    private static partial Regex Decimal();
    /* Number(s) */
    public static double Num(string? s)
    {
        if (s == null) return double.NaN;
        s = Names.JsTrim(s);
        if (s.Length == 0) return 0;
        if (s.Length > 2 && s[0] == '0' && (s[1] | 0x20) is 'x' or 'o' or 'b')
        {
            int radix = (s[1] | 0x20) == 'x' ? 16 : (s[1] | 0x20) == 'o' ? 8 : 2;
            double v = 0;
            foreach (var c in s[2..])
            {
                int d = char.IsAsciiDigit(c) ? c - '0' : char.IsAsciiLetter(c) ? (c | 0x20) - 'a' + 10 : 99;
                if (d >= radix) return double.NaN;
                v = v * radix + d;
            }
            return v;
        }
        if (!Decimal().IsMatch(s)) return double.NaN;
        if (s.EndsWith("Infinity", StringComparison.Ordinal)) return s[0] == '-' ? double.NegativeInfinity : double.PositiveInfinity;
        return double.Parse(s, NumberStyles.Float, CultureInfo.InvariantCulture);
    }

    // ------------------------------------------------------------ an album

    private static (string? Quality, bool Hires) QualityOf(Album al)
    {
        if (!al.Lossless) return (al.Container, false);
        string? q = null;
        if (al.Bits != null && al.Rate != null) q = al.Bits + "/" + RateShort(al.Rate.Value);
        else if (al.Rate != null) q = RateShort(al.Rate.Value) + " kHz";
        return (q ?? al.Container, al.Bits > 16 || al.Rate > 48000);
    }

    /* library.json(al, extra): an album as every list shows it. */
    public static JsonObject AlbumJson(Snapshot s, Album al, JsonObject? extra = null)
    {
        var q = QualityOf(al);
        var o = new JsonObject { ["offset"] = al.Id, ["title"] = al.Title, ["subtitle"] = al.Artist, ["image_key"] = al.ImageKey, ["source"] = al.Service };
        if (al.Service != null) { var sid = AlbumIdOf(al.Key, al.Service); o["service_id"] = sid; o[al.Service + "_id"] = sid; }
        var marks = s.Marks;
        if (HeartedAt(s, al) != null) o["favourite"] = true;   // any of its versions hearted (item 554, Library.Hearts.cs)
        if (marks.Later.ContainsKey(al.Key)) o["later"] = true;
        if (!string.IsNullOrEmpty(q.Quality)) o["quality"] = q.Quality;
        if (q.Hires) o["hires"] = true;
        if (al.Year != null) o["year"] = al.Year;
        if (al.Discs > 1) o["discs"] = al.Discs;
        if (IsMerged(s, al.Key)) o["merged"] = true;   // albums merged into it (item 512, AlbumMergeRoutes.cs)
        if (al.Box != null) o["box"] = new JsonObject { ["name"] = al.Box.Name, ["disc"] = al.Box.Disc, ["of"] = al.Box.Of };
        if (al.ActNote != null) { o["artist_id"] = al.ActId ?? 0; if (al.ActNote.Length > 0) o["artist_note"] = al.ActNote; }   // its act, where acts share its name (item 330)
        if (Mqa.MqaStore.Albums(s).TryGetValue(al.Id, out var mqa)) o["mqa"] = Mqa.MqaStore.Json(mqa.Studio, mqa.OriginalRate, mqa.Bits);   // MQA, every track of it (item 418)
        if (al.Versions != null) { o["versions"] = al.Versions.Count; o["version"] = al.VersionLabel; o["base_title"] = AlbumFacts.SplitVersion(al.Title)?.Base ?? al.Title; }   // one of its versions (items 345, 349: its page's title, whichever is shown)
        if (extra != null) foreach (var (k, v) in extra.ToList()) { extra.Remove(k); o[k] = v; }
        return o;
    }
    private static JsonArray AlbumList(Snapshot s, IEnumerable<Album> albums) => new(albums.Select(a => (JsonNode)AlbumJson(s, a)).ToArray());
}
