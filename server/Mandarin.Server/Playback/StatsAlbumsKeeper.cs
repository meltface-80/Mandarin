// StatsAlbumsKeeper.cs — the stats' entries kept (bug list item 743, StatsAlbums.cs): every album Listening History
// heard given its entry in stats.db, and each entry its cover, in the background: when a track is heard
// (ListenHistory.cs), as the server starts, and after the stats or the history are read. One pass at a time; asked
// while it runs, it goes round once more.
//   - an album the library has (the one heard, StatsAlbums.Resolve): its entry made, or brought up to date, from the
//     library's (names, genres, its tracks and their lengths), and the library's cover drawn into it (600 px) each
//     time the library's changes
//   - an album the library no longer has when its entry is made: the history's names (the artist most of its tracks
//     were heard under), its tracks not known; its cover the library's album of the same artist and title (looked for
//     at each pass), else MusicBrainz's: a release of that title and artist with a front cover at the Cover Art
//     Archive, asked once (again after six hours only where MusicBrainz or the archive didn't answer)
// While music plays, one cover drawn a pass at most (the album just heard): the rest wait for it to stop, as the cover
// finder does (Extras/AutoCovers.cs). Off in the tests unless asked (stats_albums: true), as the other background work
// that draws and looks up is (Jobs.cs).
using Mandarin.Server.Extras;
using Mandarin.Server.Identify;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Playback;

internal static class StatsAlbumsKeeper
{
    /// <summary>Whether the entries are kept (Jobs.cs).</summary>
    public static volatile bool On;

    private const int Side = 600;
    private const long AskAgainMs = 6 * 3600_000;
    private static readonly SemaphoreSlim Running = new(1, 1);
    private static int again, drawn;

    /// <summary>A pass asked for: now, or once the one running is done.</summary>
    public static void Nudge()
    {
        if (!On || !StatsAlbums.On) return;
        Interlocked.Exchange(ref again, 1);
        if (!Running.Wait(0)) return;
        _ = Task.Run(async () =>
        {
            try { while (Interlocked.Exchange(ref again, 0) == 1) await Pass(); }
            catch (Exception e) { Server.Log($"[stats] the stats' albums: {e.GetType().Name}: {e.Message}"); }
            finally { Running.Release(); }
            if (Volatile.Read(ref again) == 1) Nudge();
        });
    }

    private static async Task Pass()
    {
        if (await Library.CurrentCopy() is not { } s) return;
        List<ListenHistory.Row> rows;
        var tracks = new Dictionary<long, Dictionary<long, double>>();
        using (var c = Db.Open())
        {
            rows = ListenHistory.Rows(c);
            var ids = rows.Select(r => r.Album).OfType<long>().ToHashSet();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "SELECT id, album_id, duration FROM tracks";
            using var r = cmd.ExecuteReader();
            while (r.Read())
            {
                if (r.IsDBNull(1) || !ids.Contains(r.GetInt64(1))) continue;
                if (!tracks.TryGetValue(r.GetInt64(1), out var t)) tracks[r.GetInt64(1)] = t = [];
                t[r.GetInt64(0)] = r.IsDBNull(2) ? 0 : r.GetDouble(2);
            }
        }
        var kept = StatsAlbums.All();
        drawn = 0;
        foreach (var g in rows.Where(r => r.Album != null).GroupBy(r => (r.Album!.Value, Names.Fold(r.AlbumTitle))))
        {
            if (!On) return;
            kept.TryGetValue(g.Key, out var e);
            var al = s.Find(g.Key.Item1);
            var own = tracks.GetValueOrDefault(g.Key.Item1);
            var ownIds = own?.Keys.ToHashSet();
            if (al != null && (e != null ? StatsAlbums.Same(e, al) : g.Any(r => StatsAlbums.Heard(al, r, () => ownIds))))
                await FromLibrary(e, g.Key, al, own);
            else await Gone(e ?? StatsAlbums.Save(new StatsAlbums.Entry(0, g.Key.Item1, g.Key.Item2, null, null, g.Last().AlbumTitle,
                g.GroupBy(r => r.Artist).OrderByDescending(x => x.Count()).ThenByDescending(x => x.Max(r => r.Ts)).First().Key, [], null, null, null, null, 0)), s);
        }
    }

    // The entry of an album the library has, as the library has it, its cover with it.
    private static async Task FromLibrary(StatsAlbums.Entry? e, (long Id, string NTitle) key, Album al, Dictionary<long, double>? own)
    {
        var want = new StatsAlbums.Entry(e?.Id ?? 0, key.Id, key.NTitle, al.Added, StatsAlbums.ScannedOf(al), al.Title, al.Artist, [.. al.Genres],
            own, e?.LibImage, e?.ArtHash, e?.ArtFrom, e?.ArtTried ?? 0);
        if (e == null || e.Added != want.Added || e.Scanned != want.Scanned || e.Title != want.Title || e.Artist != want.Artist
            || !e.Genres.SequenceEqual(want.Genres) || !SameTracks(e.Tracks, own))
            e = StatsAlbums.Save(want);
        if (e.LibImage == al.ImageKey) return;
        var (art, how) = await Draw(al);
        // Not drawn now (ffmpeg, the drive away): the next pass tries again. None of its own: as it is, not asked again till its cover changes.
        if (how == Covers.Drawn.Failed) return;
        StatsAlbums.SetArt(e, art, art != null ? "library" : e.ArtFrom, al.ImageKey, e.ArtTried);
    }

    private static bool SameTracks(IReadOnlyDictionary<long, double>? a, Dictionary<long, double>? b) =>
        (a == null || a.Count == 0) == (b == null || b.Count == 0) && (a == null || b == null || (a.Count == b.Count && a.All(kv => b.TryGetValue(kv.Key, out var v) && v == kv.Value)));

    // The cover of an album gone from the library: the library's album of the same artist and title, else MusicBrainz's.
    private static async Task Gone(StatsAlbums.Entry e, Snapshot s)
    {
        if (e.ArtHash != null && e.ArtFrom != "match") return;
        var title = Names.Fold(e.Title);
        var artist = Names.Fold(e.Artist);
        var match = s.Albums.FirstOrDefault(a => !a.Transient && Names.Fold(a.Title) == title
            && (Names.Fold(a.Artist) == artist || a.ArtistNames.Any(n => n.N == artist)));
        if (match != null)
        {
            if (e.LibImage == match.ImageKey) return;
            if (e.Genres.Count == 0 && match.Genres.Count > 0) e = StatsAlbums.Save(e with { Genres = [.. match.Genres] });
            var (art, how) = await Draw(match);
            if (how != Covers.Drawn.Failed && art != null) StatsAlbums.SetArt(e, art, "match", match.ImageKey, e.ArtTried);
            if (art != null || e.ArtFrom == "none") return;
        }
        if (e.ArtHash != null || e.ArtFrom == "none") return;
        var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        if (e.ArtTried > 0 && now - e.ArtTried < AskAgainMs) return;
        var (found, answered) = await FromMusicBrainz(e.Title, e.Artist);
        if (found != null) Server.Log($"[stats] {e.Artist} — {e.Title}: its cover found at the Cover Art Archive");
        StatsAlbums.SetArt(e, found, found != null ? "caa" : answered ? "none" : null, e.LibImage, now);
    }

    // The library's album's own cover at 600 px: the picture, and how the drawing went.
    private static async Task<(byte[]? Art, Covers.Drawn How)> Draw(Album al)
    {
        while (drawn > 0 && Identify.AlbumScanner.Playing() && On) await Task.Delay(5000);
        drawn++;
        var dir = Path.Combine(Path.GetDirectoryName(StatsAlbums.File)!, "stats-tmp");
        Directory.CreateDirectory(dir);
        var file = Path.Combine(dir, $"{al.Id}-{Guid.NewGuid():N}.jpg");
        try
        {
            var how = await Covers.Draw(al, file, Side);
            return (how == Covers.Drawn.Yes && File.Exists(file) ? await File.ReadAllBytesAsync(file) : null, how);
        }
        finally { try { File.Delete(file); } catch (IOException) { /* gone */ } }
    }

    // A front cover of a release of [title] by [artist] at the Cover Art Archive, through the cover finder's catalogues
    // (their pace, the tests' stand-ins): the picture (600 px), and whether MusicBrainz and the archive answered whole.
    private static async Task<(byte[]? Art, bool Answered)> FromMusicBrainz(string title, string artist)
    {
        if (AutoCovers.Current?.Catalogues is not { } cat || ArtFind.Loose(title).Length == 0) return (null, false);
        var look = new CoverCatalogues.Look();
        var get = cat.For(look);
        try
        {
            var q = $"release:\"{title.Replace("\"", "")}\" AND artist:\"{artist.Replace("\"", "")}\"";
            var j = await get($"https://musicbrainz.org/ws/2/release/?fmt=json&limit=6&query={Lookups.Encode(q)}");
            var seen = new HashSet<string>();
            foreach (var r in (j as JsObj)?["releases"] as List<object?> ?? [])
            {
                if (r is not JsObj rel || rel["release-group"] is not JsObj rg || rg["id"] is not string id || !seen.Add(id)) continue;
                var name = rel["artist-credit"] is List<object?> { Count: > 0 } credits && credits[0] is JsObj first ? first["name"] : null;
                if (ArtFind.SameText(title, rel["title"]) < 0.8 || ArtFind.SameArtist(artist, name) < 0.8) continue;
                var images = await get($"https://coverartarchive.org/release-group/{id}") as JsObj;
                if (images?["images"] is not List<object?> { Count: > 0 }) continue;
                var (art, _, _) = await Library.FoundCover(cat.Here($"https://coverartarchive.org/release-group/{id}/front-500"), 200);
                if (art != null && await Covers.Fitted(art, Side) is { } fitted) return (fitted, true);
            }
            return (null, !look.Short);
        }
        catch (Exception e) when (e is LookupError or JsError or HttpRequestException or TaskCanceledException)
        {
            return (null, !look.Short && e is not LookupError { Status: 0 or >= 500 });
        }
    }
}
