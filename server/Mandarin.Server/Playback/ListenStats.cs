// ListenStats.cs — the stats page's numbers (item 681), from Listening History (ListenHistory.cs: a track counts once
// heard to its share, 90% unless set), for this year (from 1 January on the server's clock) or all of it:
//   minutes         how long the tracks heard are: each its own length as kept when heard (secs), else the library's
//   albums          how many different albums had a track heard: a library album by its id, a streamed one by its
//                   artist and title
//   albums_through  how many times an album was heard all through, every one of its tracks, in one sitting (History's
//                   entry: no more than 30 minutes between tracks); an album heard through twice counts twice. Only the
//                   library's albums, whose tracks are known
//   genres          how many of the parent genres (GenreParents.cs, the Genres screen's fifteen) were heard
//   top_albums      the ten most listened (item 682): by plays, an album's play being once heard end to end in a
//                   sitting (every track; twice through in one sitting, two plays), or each sitting for an album whose
//                   tracks aren't known (one no longer in the library, by its names). Equal plays, the one played most
//                   often wins: the shortest time between its plays on average; one play each (or the same), the
//                   one played most recently. An album never heard through isn't among them. Each with its plays, its
//                   minutes, how many sittings it was heard in, and gap_days: the days between its plays on average
//                   (none with one play). Qobuz's and Tidal's albums are library albums
//                   (Services/Rows.cs), their tracks known, so they count as the library's own do. An album the
//                   library no longer has is its entry in the stats' own database (item 743, StatsAlbums.cs): its
//                   names, cover and genres, and its tracks where they were known, as the library last had them.
//   genre_shares    the parent genres' shares of the minutes, the five largest and the rest as Other; an album in two
//                   families gives each half of its minutes; a track whose album has no family isn't counted in them.
//                   The percents add up to 100.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

internal static class ListenStats
{
    /// <summary>An album as the stats name it: its id in the library (none for a streamed one), names, cover and genres;
    /// for one the library no longer has (item 743), what it is counted under and its tracks where they were known.</summary>
    public sealed record AlbumInfo(long? Id, string Title, string Artist, string? ImageKey, IReadOnlyList<string> Genres)
    {
        public string? Key { get; init; }
        public IReadOnlySet<long>? Tracks { get; init; }
    }

    /// <summary>What the library says of the albums and tracks the history names; <c>Heard</c>, where it is given, says
    /// which album a track heard was on (the library's, else the stats' own entry, item 743) in place of <c>Album</c>.</summary>
    public sealed record Lookup(Func<long, AlbumInfo?> Album, IReadOnlyDictionary<long, double> TrackSecs, IReadOnlyDictionary<long, HashSet<long>> AlbumTracks)
    {
        public Func<ListenHistory.Row, AlbumInfo?>? Heard { get; init; }
    }

    /// <summary>How many genres the page lists at most (the rest as Other).</summary>
    public const int Top = 5;

    /// <summary>How many albums the page lists at most.</summary>
    public const int TopAlbums = 10;

    /// <summary>The stats of the <paramref name="rows"/> heard at or after <paramref name="from"/> (ms; 0: all of them).</summary>
    public static JsonObject Compute(IReadOnlyList<ListenHistory.Row> rows, long from, Lookup lib)
    {
        var heard = rows.Where(r => r.Ts >= from).ToList();
        double Secs(ListenHistory.Row r) => SecsOf(r, lib);

        var albums = new Dictionary<string, Tally>();
        var families = new Dictionary<string, double>();
        double total = 0;
        foreach (var r in heard)
        {
            var secs = Secs(r);
            total += secs;
            var info = Info(r, lib);
            if (info == null) continue;
            var key = Key(r, info);
            if (!albums.TryGetValue(key, out var tally)) albums[key] = tally = new Tally(info);
            tally.Secs += secs;
            var keys = info.Genres.Select(GenreParents.Of).OfType<string>().Distinct().ToList();
            foreach (var k in keys) families[k] = families.GetValueOrDefault(k) + secs / keys.Count;
        }

        long through = 0;
        foreach (var (key, run) in Sittings(heard, lib))
        {
            var tally = albums[key];
            tally.Sittings++;
            var info = Info(run[0], lib);
            var all = info?.Tracks ?? (info?.Id is long id && lib.AlbumTracks.TryGetValue(id, out var t) ? t : null);
            if (all is { Count: > 0 })
            {
                var passes = Passes(run, all);
                through += passes.Count;
                tally.Plays.AddRange(passes);
            }
            else tally.Plays.Add(run[^1].Ts);
        }

        var top = albums.Values.Where(a => a.Plays.Count > 0).OrderByDescending(a => a.Plays.Count).ThenBy(a => a.Gap)
            .ThenByDescending(a => a.Plays.Max()).Take(TopAlbums);
        return new JsonObject
        {
            ["minutes"] = Minutes(total),
            ["albums"] = albums.Count,
            ["albums_through"] = through,
            ["genres"] = families.Count,
            ["top_albums"] = new JsonArray([.. top.Select(a => (JsonNode)new JsonObject
            {
                ["offset"] = a.Info.Id, ["title"] = a.Info.Title, ["artist"] = a.Info.Artist, ["image_key"] = a.Info.ImageKey,
                ["plays"] = a.Plays.Count, ["gap_days"] = a.Plays.Count < 2 ? null : Math.Round(a.Gap / 86_400_000, 1), ["minutes"] = Minutes(a.Secs), ["sittings"] = a.Sittings,
            })]),
            ["genre_shares"] = Shares(families),
        };
    }

    /// <summary>How long a track heard is: its own length as kept when heard, else the library's, else none.</summary>
    public static double SecsOf(ListenHistory.Row r, Lookup lib) =>
        r.Secs is > 0 ? r.Secs.Value : r.Track is long t && lib.TrackSecs.TryGetValue(t, out var d) ? d : 0;

    /// <summary>Whole minutes, the nearest.</summary>
    public static long Minutes(double secs) => (long)Math.Round(secs / 60, MidpointRounding.AwayFromZero);

    // The album a track heard is on: the library's (or the stats' entry for it, item 743), else the names it was heard under (a streamed album); none without an album's name.
    private static AlbumInfo? Info(ListenHistory.Row r, Lookup lib)
    {
        var known = lib.Heard != null ? lib.Heard(r) : r.Album is long id ? lib.Album(id) : null;
        if (known != null) return known;
        return r.AlbumTitle.Trim().Length == 0 ? null : new AlbumInfo(null, r.AlbumTitle, r.Artist, null, []);
    }

    // The sittings: an album's tracks heard one after another, each no more than History's gap (30 minutes) after the last,
    // a streamed album's as a library one's; a track with no album in none.
    private static List<(string Key, List<ListenHistory.Row> Run)> Sittings(List<ListenHistory.Row> heard, Lookup lib)
    {
        var out_ = new List<(string, List<ListenHistory.Row>)>();
        foreach (var r in heard)
        {
            var info = Info(r, lib);
            if (info == null) continue;
            var key = Key(r, info);
            if (out_.Count > 0 && out_[^1].Item1 == key && r.Ts - out_[^1].Item2[^1].Ts <= ListenHistory.GapMs) out_[^1].Item2.Add(r);
            else out_.Add((key, [r]));
        }
        return out_;
    }

    private static string Key(ListenHistory.Row r, AlbumInfo info) =>
        info.Key ?? (info.Id is long id ? "id:" + id : "name:" + Names.Fold(r.Artist) + "\n" + Names.Fold(r.AlbumTitle));

    // Each time one sitting heard every track of its album, when (its last track): the tracks gathered in order, a pass
    // counted (and begun again) each time they are all there.
    private static List<long> Passes(List<ListenHistory.Row> entry, IReadOnlySet<long> all)
    {
        var done = new List<long>();
        var seen = new HashSet<long>();
        foreach (var r in entry)
        {
            if (r.Track is not long t || !all.Contains(t)) continue;
            seen.Add(t);
            if (seen.Count < all.Count) continue;
            done.Add(r.Ts);
            seen.Clear();
        }
        return done;
    }

    // The families' shares of their minutes, the largest five and the rest as Other, each a whole percent, the percents adding up to 100.
    private static JsonArray Shares(Dictionary<string, double> families)
    {
        var sum = families.Values.Sum();
        if (sum <= 0) return [];
        var order = GenreParents.All.Select((p, i) => (p.Key, i)).ToDictionary(x => x.Key, x => x.i);
        var ranked = families.OrderByDescending(f => f.Value).ThenBy(f => order.GetValueOrDefault(f.Key, 99)).ToList();
        var parts = ranked.Take(Top).Select(f => (f.Key, Title: GenreParents.All.First(p => p.Key == f.Key).Title, Secs: f.Value)).ToList();
        if (ranked.Count > Top) parts.Add(("other", "Other", ranked.Skip(Top).Sum(f => f.Value)));
        var percents = WholePercents(parts.Select(p => p.Secs).ToList(), sum);
        return [.. parts.Select((p, i) => (JsonNode)new JsonObject { ["key"] = p.Key, ["title"] = p.Title, ["minutes"] = Minutes(p.Secs), ["percent"] = percents[i] })];
    }

    /// <summary>Whole percents of <paramref name="sum"/> that add up to 100: each rounded down, the points left over given to the largest remainders.</summary>
    public static List<int> WholePercents(IReadOnlyList<double> parts, double sum)
    {
        var exact = parts.Select(p => p * 100 / sum).ToList();
        var whole = exact.Select(e => (int)Math.Floor(e)).ToList();
        var left = 100 - whole.Sum();
        foreach (var i in exact.Select((e, i) => (Rem: e - Math.Floor(e), i)).OrderByDescending(x => x.Rem).ThenBy(x => x.i).Take(Math.Max(0, left)).Select(x => x.i))
            whole[i]++;
        return whole;
    }

    private sealed class Tally(AlbumInfo info)
    {
        public readonly AlbumInfo Info = info;
        public double Secs;
        public long Sittings;
        public readonly List<long> Plays = [];

        /* The time between its plays on average (ms); none with one play. */
        public double Gap => Plays.Count < 2 ? 0 : (double)(Plays.Max() - Plays.Min()) / (Plays.Count - 1);
    }
}
