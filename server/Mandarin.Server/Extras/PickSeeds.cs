// PickSeeds.cs — which of your artists Smart Picks starts from (item 550), Rouen's seeds.js rule for rule
// (Rouen's dev/design/smart-picks.md §3):
//   Score     each artist's score from whole albums played (each 0.5 + 0.5 × 2^(−age/half-life), an album's summed then
//             square-rooted, an artist's albums added; nothing divided by albums owned), and the tracks played outside any
//             album's run, at most one a day an artist, weighed by age the same way, all of an artist's summed,
//             square-rooted and counted a tenth (§3.1); a famous artist (the hub chart) at a quarter (§3.2); each artist's
//             score shared out by its albums' genres (an album in two, half each) and decades, and its main genre.
//   Choose    the seed slots shared out by genre in proportion to the listening (an album counted once, however many
//             artists it credits; a genre at 5% or more has one at least), each genre's filled from the artists whose
//             main genre it is, dealt round-robin across decades, highest first (§3.3); topped up with the most-owned
//             artists not in the hub chart when listening gives too few (§3.4). Tune (§5, PickTune.cs) reaches both.
//   Why       what Why these picks shows of a build (§6).
// Pure: the library, the plays, the genres and the years are handed in, so every rule is tested without a database.
using System.Globalization;

namespace Mandarin.Server.Extras;

internal static class PickSeeds
{
    public const double HalfLifeDays = 90, TrackWeight = 0.1, HubFactor = 0.25, MinShare = 0.05;
    public const string NoGenre = "Other";
    private const double DayMs = 86400000;
    /** Rouen's RUN_GAP_MS: a track within this of its album's whole play is part of that play. */
    public const double RunGapMs = 12 * 3600 * 1000;

    public sealed record Credit(string Canon, string Name);
    public sealed record PAlbum(string Key, string Title, Credit[] Credits, string[] Genres, long? Year);
    public sealed record AlbumPlay(string Key, double Ts);
    public sealed record TrackPlay(string? Key, Credit[] Artists, double Ts);

    public sealed class Scored
    {
        public string Canon = "", Name = "";
        public double Score, Raw;
        public bool Hub;
        public int Owned, AlbumPlays, RecentPlays, Tracks;
        public List<(string Title, int Plays)> Albums = [];
        public Dictionary<string, double> Genres = [], Decades = [], Share = [];
        public string? Main, OwnGenre;
        public string OwnDecade = "unknown";
    }

    public sealed record Seed(Scored S, string? Genre, string? Decade, string Via);

    /** Tune's reach into the seeds (PickTune.SeedTune): genre and decade factors, More from X first, Never start from X. */
    public sealed record SeedTune(Func<string, double> Genre, Func<string, double> Decade, List<string> More, HashSet<string> Never)
    {
        public static readonly SeedTune AsIListen = new(_ => 1, _ => 1, [], []);
    }

    public sealed record Chosen(List<Seed> Seeds, List<Scored> Left, List<(string Genre, int N)> Slots);

    private static int Ord(string a, string b) => string.CompareOrdinal(a, b);

    /** The weight of one album play [age] ms old; an infinite half-life (All time) weighs every play 1. */
    public static double PlayWeight(double age, double halfLifeDays = HalfLifeDays) =>
        0.5 + 0.5 * Math.Pow(2, -Math.Max(0, age) / (halfLifeDays * DayMs));

    public static string DecadeOf(long? year) => year is > 0 ? (year.Value / 10 * 10).ToString(CultureInfo.InvariantCulture) + "s" : "unknown";

    private static void Inc(Dictionary<string, double> m, string k, double v) => m[k] = m.GetValueOrDefault(k) + v;

    /** Every artist of the library, scored (§3.1, §3.2). [pickKeys]: albums Smart Picks put aside, silent until played whole. */
    public static Dictionary<string, Scored> Score(IReadOnlyList<PAlbum> albums, IReadOnlyList<AlbumPlay> albumPlays, IReadOnlyList<TrackPlay> trackPlays,
        ISet<string> hubs, double now, ISet<string>? pickKeys = null, double halfLifeDays = HalfLifeDays)
    {
        var byKey = new Dictionary<string, PAlbum>();
        foreach (var al in albums) byKey.TryAdd(al.Key, al);
        var outp = new Dictionary<string, Scored>();
        Scored Rec(Credit a)
        {
            if (!outp.TryGetValue(a.Canon, out var r)) outp[a.Canon] = r = new Scored { Canon = a.Canon, Name = a.Name, Hub = hubs.Contains(a.Canon) };
            return r;
        }
        var owns = new Dictionary<string, List<PAlbum>>();
        foreach (var al in albums)
            foreach (var a in al.Credits)
            {
                Rec(a).Owned++;
                if (!owns.TryGetValue(a.Canon, out var l)) owns[a.Canon] = l = [];
                l.Add(al);
            }
        void Add(Scored r, PAlbum? al, double w, int credits)
        {
            r.Raw += w;
            var genres = al != null && al.Genres.Length > 0 ? al.Genres : [NoGenre];
            foreach (var g in genres)
            {
                Inc(r.Genres, g, w / genres.Length);
                Inc(r.Share, g, w / genres.Length / Math.Max(1, credits));
            }
            Inc(r.Decades, DecadeOf(al?.Year), w);
        }

        var perAlbum = new Dictionary<string, (double Sum, int N, int Recent)>();
        var order = new List<string>();
        foreach (var p in albumPlays)
        {
            if (!byKey.ContainsKey(p.Key)) continue;
            if (!perAlbum.TryGetValue(p.Key, out var a)) { a = (0, 0, 0); order.Add(p.Key); }
            perAlbum[p.Key] = (a.Sum + PlayWeight(now - p.Ts, halfLifeDays), a.N + 1, a.Recent + (now - p.Ts <= HalfLifeDays * DayMs ? 1 : 0));
        }
        foreach (var key in order)
        {
            var a = perAlbum[key];
            var al = byKey[key];
            var w = Math.Sqrt(a.Sum);
            foreach (var c in al.Credits)
            {
                var r = Rec(c);
                Add(r, al, w, al.Credits.Length);
                r.AlbumPlays += a.N;
                r.RecentPlays += a.Recent;
                r.Albums.Add((al.Title, a.N));
            }
        }

        var playedAt = new Dictionary<string, List<double>>();
        foreach (var p in albumPlays) { if (!playedAt.TryGetValue(p.Key, out var l)) playedAt[p.Key] = l = []; l.Add(p.Ts); }
        var counted = new HashSet<string>();
        var tracksBy = new Dictionary<string, List<(PAlbum? Al, double W)>>();
        foreach (var t in trackPlays)
        {
            if (t.Key != null && pickKeys != null && pickKeys.Contains(t.Key) && !perAlbum.ContainsKey(t.Key)) continue;   // a pick being tried
            if (t.Key != null && playedAt.TryGetValue(t.Key, out var at) && at.Any(ts => Math.Abs(ts - t.Ts) <= RunGapMs)) continue;
            var day = DateTimeOffset.FromUnixTimeMilliseconds((long)t.Ts).LocalDateTime.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            foreach (var a in t.Artists)
            {
                if (!outp.ContainsKey(a.Canon)) continue;   // only the library's artists seed
                if (!counted.Add(a.Canon + "|" + day)) continue;
                Rec(a).Tracks++;
                if (!tracksBy.TryGetValue(a.Canon, out var m)) tracksBy[a.Canon] = m = [];
                var al = t.Key != null && byKey.TryGetValue(t.Key, out var k) ? k : null;
                var i = m.FindIndex(x => ReferenceEquals(x.Al, al));
                var w = PlayWeight(now - t.Ts, halfLifeDays);
                if (i >= 0) m[i] = (al, m[i].W + w); else m.Add((al, w));
            }
        }
        // All of an artist's together, as one album's plays are: summed, square-rooted, a tenth of that. A track from
        // outside the library is filed by the artist's own library albums, not under "Other".
        foreach (var (canon, m) in tracksBy)
        {
            var total = m.Sum(x => x.W);
            var scaled = TrackWeight * Math.Sqrt(total);
            var r = outp[canon];
            foreach (var (al, v) in m)
            {
                var part = scaled * v / total;
                if (al != null) { Add(r, al, part, al.Credits.Length); continue; }
                var mine = owns.GetValueOrDefault(canon) ?? [];
                if (mine.Count == 0) { Add(r, null, part, 1); continue; }
                foreach (var own in mine) Add(r, own, part / mine.Count, own.Credits.Length);
            }
        }

        foreach (var r in outp.Values)
        {
            var f = r.Hub ? HubFactor : 1;
            r.Score = r.Raw * f;
            if (f != 1)
                foreach (var d in new[] { r.Genres, r.Share, r.Decades })
                    foreach (var k in d.Keys.ToList()) d[k] *= f;
            var top = Top(r.Genres);
            r.Main = top is { } t && r.Genres[t] > 0 ? t : null;
            var g = new Dictionary<string, double>();
            var dec = new Dictionary<string, double>();
            foreach (var own in owns.GetValueOrDefault(r.Canon) ?? [])
            {
                foreach (var x in own.Genres.Length > 0 ? own.Genres : [NoGenre]) Inc(g, x, 1);
                Inc(dec, DecadeOf(own.Year), 1);
            }
            r.OwnGenre = Top(g);
            r.OwnDecade = Top(dec) ?? "unknown";
            r.Albums.Sort((x, y) => y.Plays != x.Plays ? y.Plays - x.Plays : Ord(x.Title, y.Title));
        }
        return outp;
    }

    /** The key with the most, ties by name; null for none. */
    private static string? Top(Dictionary<string, double> m) =>
        m.Count == 0 ? null : m.OrderByDescending(e => e.Value).ThenBy(e => e.Key, StringComparer.Ordinal).First().Key;

    /**
     * The seed slots shared out by genre: each in proportion to its share, a genre at MinShare or more with one at least,
     * the rest by the largest remainders; never more than a genre has artists to fill.
     */
    public static List<(string Genre, int N)> ShareSlots(Dictionary<string, double> totals, Dictionary<string, int> room, int cap)
    {
        var sum = totals.Values.Sum();
        var slots = new Dictionary<string, int>();
        var genres = totals.Keys.OrderByDescending(g => totals[g]).ThenBy(g => g, StringComparer.Ordinal).ToList();
        if (sum == 0 || cap <= 0) return [];
        var exact = genres.ToDictionary(g => g, g => totals[g] / sum * cap);
        foreach (var g in genres) slots[g] = Math.Min(Math.Max((int)Math.Floor(exact[g]), totals[g] / sum >= MinShare ? 1 : 0), room.GetValueOrDefault(g));
        int Used() => slots.Values.Sum();
        while (Used() > cap)
        {
            var g = genres.Where(x => slots[x] > 1).OrderByDescending(x => slots[x] - exact[x]).FirstOrDefault();
            if (g == null) break;
            slots[g]--;
        }
        while (Used() > cap)
        {
            var g = genres.Where(x => slots[x] > 0).OrderBy(x => exact[x]).First();
            slots[g]--;
        }
        for (var guard = 0; Used() < cap && guard < cap * 4; guard++)
        {
            var g = genres.Where(x => slots[x] < room.GetValueOrDefault(x)).OrderByDescending(x => exact[x] - slots[x]).FirstOrDefault();
            if (g == null) break;
            slots[g]++;
        }
        return genres.Select(g => (g, slots[g])).ToList();
    }

    /** An artist's decade: the one it is most played in. */
    public static string DecadeOfArtist(Scored r) => Top(r.Decades) ?? "unknown";

    /**
     * The seeds: More from X first (Tune, §5), then shared by genre, round-robin across decades, then topped up (§3.3,
     * §3.4). [Left]: the next 12 artists that scored and were not chosen, for Why these picks (§6).
     */
    public static Chosen Choose(Dictionary<string, Scored> scored, int cap, SeedTune? tune = null)
    {
        var t = tune ?? SeedTune.AsIListen;
        var taken = new HashSet<string>();
        var seeds = new List<Seed>();
        int ByName(Scored a, Scored b) => Ord(a.Canon, b.Canon);
        foreach (var canon in t.More)
        {
            if (!scored.TryGetValue(canon, out var r) || taken.Contains(canon) || t.Never.Contains(canon) || seeds.Count >= cap) continue;
            taken.Add(canon);
            seeds.Add(new Seed(r, r.Main, r.Decades.Count > 0 ? DecadeOfArtist(r) : null, "more"));
        }
        bool Allowed(Scored r)
        {
            if (t.Never.Contains(r.Canon) || taken.Contains(r.Canon)) return false;
            var g = r.Main ?? r.OwnGenre;
            return (g == null || t.Genre(g) > 0) && t.Decade(r.Decades.Count > 0 ? DecadeOfArtist(r) : r.OwnDecade) > 0;
        }
        var all = scored.Values.Where(Allowed).ToList();
        var listened = all.Where(r => r.Score > 0).ToList();
        var totals = new Dictionary<string, double>();
        var room = new Dictionary<string, int>();
        foreach (var r in listened)
        {
            foreach (var (g, v) in r.Share) if (v > 0 && t.Genre(g) > 0) Inc(totals, g, v * t.Genre(g));
            if (r.Main != null) room[r.Main] = room.GetValueOrDefault(r.Main) + 1;
        }
        foreach (var g in totals.Keys) room.TryAdd(g, 0);
        var slots = ShareSlots(totals, room, cap - seeds.Count);
        foreach (var (g, n) in slots)
        {
            var want = n;
            if (want == 0) continue;
            var byDecade = new Dictionary<string, List<Scored>>();
            foreach (var r in listened)
            {
                if (r.Main != g || taken.Contains(r.Canon)) continue;
                var d = DecadeOfArtist(r);
                if (!byDecade.TryGetValue(d, out var l)) byDecade[d] = l = [];
                l.Add(r);
            }
            double GScore(Scored r) => r.Genres.GetValueOrDefault(g);
            foreach (var l in byDecade.Values) l.Sort((a, b) => GScore(b) != GScore(a) ? GScore(b).CompareTo(GScore(a)) : ByName(a, b));
            var decades = byDecade.Keys.OrderByDescending(d => byDecade[d].Sum(GScore)).ThenBy(d => d, StringComparer.Ordinal).ToList();
            bool Left() => decades.Any(d => byDecade[d].Any(x => !taken.Contains(x.Canon)));
            for (var round = 0; want > 0 && seeds.Count < cap && Left() && round <= cap * 2 + 2; round++)
                foreach (var d in decades)
                {
                    var f = t.Decade(d);
                    var deal = (int)Math.Floor((round + 1) * f) - (int)Math.Floor(round * f);
                    for (; deal > 0 && want > 0 && seeds.Count < cap; deal--)
                    {
                        var r = byDecade[d].FirstOrDefault(x => !taken.Contains(x.Canon));
                        if (r == null) break;
                        taken.Add(r.Canon);
                        seeds.Add(new Seed(r, g, d, "listening"));
                        want--;
                    }
                }
        }
        var best = listened.ToList();
        best.Sort((a, b) => b.Score != a.Score ? b.Score.CompareTo(a.Score) : ByName(a, b));
        foreach (var r in best)
        {
            if (seeds.Count >= cap) break;
            if (!taken.Add(r.Canon)) continue;
            seeds.Add(new Seed(r, r.Main, null, "listening"));
        }
        var owned = all.Where(x => !x.Hub && !taken.Contains(x.Canon)).ToList();
        owned.Sort((a, b) => b.Owned != a.Owned ? b.Owned - a.Owned : ByName(a, b));
        foreach (var r in owned)
        {
            if (seeds.Count >= cap) break;
            taken.Add(r.Canon);
            seeds.Add(new Seed(r, null, null, "owned"));
        }
        var left = best.Where(r => !taken.Contains(r.Canon)).Take(12).ToList();
        return new Chosen(seeds, left, slots);
    }
}
