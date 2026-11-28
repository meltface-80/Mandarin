// PickWhy.cs — Why these picks (item 550), Rouen's whyOf: what a build shows of itself, kept beside the day's picks (the
// cache's smart-why, 30 days) and sent by GET /api/smart-picks/why:
//   { day, at, slots: [[genre, n]], seeds: [{ name, genre, decade, via, score, albumPlays, recentPlays, tracks, hub,
//     albums: [{ title, plays }] (3), used }], left: [{ name, score, hub }] (12), picks: [{ artist, seeds }] (4 each),
//     tuned: [what differs from As I listen], numbers: { halfLifeDays (null: All time), track, hub, minShare } }
// "used": false where MusicBrainz couldn't identify the seed, so it gave no similar artists.
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

internal static class PickWhy
{
    private static double R2(double n) => Math.Round(n * 100) / 100;

    private static JsObj O(params (string K, object? V)[] kv) { var o = new JsObj(); foreach (var (k, v) in kv) o[k] = v; return o; }

    public static JsObj Of(string day, PickSeeds.Chosen chosen, IReadOnlyCollection<string> noMbid, double at, PickTune.Tune tune, IReadOnlyList<PickBuild.Row> picks)
    {
        var missing = noMbid.ToHashSet();
        return O(("day", day), ("at", at),
            ("slots", chosen.Slots.Where(x => x.N > 0).Select(x => (object?)new List<object?> { x.Genre, (double)x.N }).ToList()),
            ("seeds", chosen.Seeds.Select(x => (object?)O(("name", x.S.Name), ("genre", x.Genre), ("decade", x.Decade), ("via", x.Via),
                ("score", R2(x.S.Score)), ("albumPlays", (double)x.S.AlbumPlays), ("recentPlays", (double)x.S.RecentPlays), ("tracks", (double)x.S.Tracks),
                ("hub", x.S.Hub), ("albums", x.S.Albums.Take(3).Select(a => (object?)O(("title", a.Title), ("plays", (double)a.Plays))).ToList()),
                ("used", !missing.Contains(x.S.Name)))).ToList()),
            ("left", chosen.Left.Select(x => (object?)O(("name", x.Name), ("score", R2(x.Score)), ("hub", x.Hub))).ToList()),
            ("picks", picks.Select(p => (object?)O(("artist", p.Artist), ("seeds", p.SeedNames.Take(4).Select(n => (object?)n).ToList()))).ToList()),
            ("tuned", PickTune.Describe(tune).Select(x => (object?)x).ToList()),
            ("numbers", O(("halfLifeDays", double.IsInfinity(tune.HalfLifeDays) ? null : tune.HalfLifeDays), ("track", PickSeeds.TrackWeight),
                ("hub", PickSeeds.HubFactor), ("minShare", PickSeeds.MinShare))));
    }
}
