// PicksCommand.cs — Smart Picks' pure rules asked directly (item 550), through `mandarin-server score` (ExtrasCommand's
// fn "picks"), so test/smart-picks-rules.test.js holds them to Rouen's own unit tests, case for case:
//   { fn: "picks", weights: [[age, halfLifeDays|null]], scores: [scoreInput], chooses: [{ input: scoreInput, cap, tune }],
//     shares: [{ totals, room, cap }], collects: [{ rows, seedNames }], ranks: [{ cands, adventure }], diversifies: [cands],
//     reasons: [names], tunes: [raw], withs: [{ tune, name, as }], describes: [tune], albumPlays: [{ plays, tracks }],
//     alones: [plays], pages: [{ rows: [[row, ts]], size }] }
//   scoreInput: { albums: [{ key, title, credits: [{ canon, name }], genres, year }], albumPlays: [{ key, ts }],
//     trackPlays: [{ key, artists, ts }], hubs, now, pickKeys, halfLifeDays (null: All time) }
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

using Js = Mandarin.Server.Tags.Js;

internal static class PicksCommand
{
    private static List<object?> L(object? v) => v as List<object?> ?? [];
    private static JsObj O(object? v) => v as JsObj ?? new JsObj();
    private static string S(object? v) => v as string ?? "";
    private static double N(object? v) => v is double d ? d : 0;
    private static List<object?> Each(object? xs, Func<object?, object?> f) => L(xs).Select(f).ToList();
    private static string Canon(string s) => string.Join(" ", System.Text.RegularExpressions.Regex.Split(s.ToLowerInvariant(), "[^a-z0-9]+").Where(x => x.Length > 0));

    private static PickSeeds.Credit[] Credits(object? v) => L(v).Select(c => new PickSeeds.Credit(S(O(c)["canon"]), S(O(c)["name"]))).ToArray();

    private static Dictionary<string, PickSeeds.Scored> ScoreOf(JsObj i) => PickSeeds.Score(
        L(i["albums"]).Select(a => { var o = O(a); return new PickSeeds.PAlbum(S(o["key"]), S(o["title"]), Credits(o["credits"]), L(o["genres"]).Select(S).ToArray(), o["year"] is double y ? (long)y : null); }).ToList(),
        L(i["albumPlays"]).Select(p => new PickSeeds.AlbumPlay(S(O(p)["key"]), N(O(p)["ts"]))).ToList(),
        L(i["trackPlays"]).Select(p => { var o = O(p); return new PickSeeds.TrackPlay(o["key"] as string, Credits(o["artists"]), N(o["ts"])); }).ToList(),
        L(i["hubs"]).Select(S).ToHashSet(), N(i["now"]),
        i["pickKeys"] is List<object?> pk ? pk.Select(S).ToHashSet() : null,
        HalfLife(i["halfLifeDays"]));

    private static double HalfLife(object? v) => v is double d ? d : v is null ? double.PositiveInfinity : PickSeeds.HalfLifeDays;

    private static JsObj Map(Dictionary<string, double> m) { var o = new JsObj(); foreach (var (k, v) in m) o[k] = v; return o; }

    private static JsObj ScoredJs(PickSeeds.Scored r)
    {
        var o = new JsObj();
        o["name"] = r.Name; o["score"] = r.Score; o["raw"] = r.Raw; o["hub"] = r.Hub; o["owned"] = (double)r.Owned;
        o["albumPlays"] = (double)r.AlbumPlays; o["recentPlays"] = (double)r.RecentPlays; o["tracks"] = (double)r.Tracks;
        o["genres"] = Map(r.Genres); o["decades"] = Map(r.Decades); o["main"] = r.Main; o["ownGenre"] = r.OwnGenre; o["ownDecade"] = r.OwnDecade;
        o["albums"] = r.Albums.Select(a => (object?)new List<object?> { a.Title, (double)a.Plays }).ToList();
        return o;
    }

    private static List<object?> Slots(List<(string Genre, int N)> s) => s.Select(x => (object?)new List<object?> { x.Genre, (double)x.N }).ToList();

    private static PickRank.Candidate Cand(object? v)
    {
        var o = O(v);
        return new PickRank.Candidate { Mbid = S(o["mbid"]), Name = S(o["name"]), Canon = S(o["canon"]), Score = N(o["score"]), Seeds = L(o["seeds"]).Select(S).ToList(), SeedNames = L(o["seedNames"]).Select(S).ToList() };
    }

    private static JsObj CandJs(PickRank.Candidate c)
    {
        var o = new JsObj();
        o["mbid"] = c.Mbid; o["name"] = c.Name; o["canon"] = c.Canon; o["score"] = c.Score;
        o["seeds"] = c.Seeds.Select(x => (object?)x).ToList(); o["seedNames"] = c.SeedNames.Select(x => (object?)x).ToList();
        return o;
    }

    private static object? Refusing(Func<object?> f)
    {
        try { return f(); }
        catch (PickTune.Refused e) { var o = new JsObj(); o["error"] = e.Message; return o; }
    }

    private static List<PickListening.Play> Plays(object? v) => L(v).Select(p =>
    {
        var o = O(p);
        return new PickListening.Play(o["album"] is double a ? (long)a : null, o["track"] is double t ? (long)t : null, S(o["zone"]), N(o["ts"]));
    }).ToList();

    public static JsObj Run(JsObj job)
    {
        var o = new JsObj();
        o["weight"] = Each(job["weights"], a => PickSeeds.PlayWeight(N(L(a)[0]), L(a).Count > 1 ? HalfLife(L(a)[1]) : PickSeeds.HalfLifeDays));
        o["score"] = Each(job["scores"], i => { var r = new JsObj(); foreach (var (k, v) in ScoreOf(O(i))) r[k] = ScoredJs(v); return r; });
        o["choose"] = Each(job["chooses"], c0 =>
        {
            var c = O(c0);
            var tune = Js.IsNullish(c["tune"]) ? null : PickTune.SeedTune(PickTune.Parse(c["tune"], Canon));
            var ch = PickSeeds.Choose(ScoreOf(O(c["input"])), (int)N(c["cap"]), tune);
            var r = new JsObj();
            r["seeds"] = ch.Seeds.Select(s => { var x = new JsObj(); x["name"] = s.S.Name; x["genre"] = s.Genre; x["decade"] = s.Decade; x["via"] = s.Via; return (object?)x; }).ToList();
            r["left"] = ch.Left.Select(s => (object?)s.Name).ToList();
            r["slots"] = Slots(ch.Slots);
            return r;
        });
        o["share"] = Each(job["shares"], s0 =>
        {
            var s = O(s0);
            var totals = O(s["totals"]).Keys.ToDictionary(k => k, k => N(O(s["totals"])[k]));
            var room = O(s["room"]).Keys.ToDictionary(k => k, k => (int)N(O(s["room"])[k]));
            return Slots(PickSeeds.ShareSlots(totals, room, (int)N(s["cap"])));
        });
        o["collect"] = Each(job["collects"], c0 =>
        {
            var c = O(c0);
            var names = O(c["seedNames"]).Keys.ToDictionary(k => k, k => S(O(c["seedNames"])[k]));
            var rows = L(c["rows"]).Select(r => { var x = O(r); return new PickRank.Row(S(x["mbid"]), S(x["name"]), N(x["score"]), x["seed"] as string); });
            return PickRank.Collect(rows, names, Canon).Select(x => (object?)CandJs(x)).ToList();
        });
        o["rank"] = Each(job["ranks"], r0 => PickRank.Rank(L(O(r0)["cands"]).Select(Cand), O(r0)["adventure"] is double a ? (int)a : 4).Select(x => (object?)x.Name).ToList());
        o["diversify"] = Each(job["diversifies"], d => PickRank.Diversify(L(d).Select(Cand)).Select(x => (object?)x.Name).ToList());
        o["reason"] = Each(job["reasons"], n => PickRank.Reason(L(n).Select(S).ToList()));
        o["tune"] = Each(job["tunes"], t => Refusing(() => PickTune.ToJs(PickTune.Parse(t, Canon))));
        o["with"] = Each(job["withs"], w0 => Refusing(() => { var w = O(w0); return PickTune.ToJs(PickTune.WithArtist(PickTune.Parse(w["tune"], Canon), S(w["name"]), S(w["as"]), Canon)); }));
        o["describe"] = Each(job["describes"], t => PickTune.Describe(PickTune.Parse(t, Canon)).Select(x => (object?)x).ToList());
        o["albumPlays"] = Each(job["albumPlays"], a0 =>
        {
            var a = O(a0);
            var tracks = O(a["tracks"]);
            IReadOnlyCollection<long> Of(long id) => L(tracks[id.ToString(System.Globalization.CultureInfo.InvariantCulture)]).Select(x => (long)N(x)).ToList();
            return PickListening.AlbumPlays(Plays(a["plays"]), Of).Select(p => (object?)new List<object?> { (double)p.AlbumId, p.Zone, p.Ts }).ToList();
        });
        o["alone"] = Each(job["alones"], p => PickListening.TracksAlone(Plays(p)).Select(x => (object?)x.Ts).ToList());
        o["pages"] = Each(job["pages"], p0 =>
        {
            // The rows as plays_ts gives them: of a time on, by time (rowid where alike), up to a page; how many reads it took.
            var p = O(p0);
            var rows = L(p["rows"]).Select(r => ((long)N(L(r)[0]), N(L(r)[1]))).OrderBy(r => r.Item2).ThenBy(r => r.Item1).ToList();
            var reads = 0;
            var got = PickListening.ByTime((at, size) => { reads++; return rows.Where(r => r.Item2 >= at).Take(size).Select(r => (r.Item1, r.Item2, (double)r.Item1)).ToList(); }, (int)N(p["size"]));
            var r = new JsObj();
            r["rows"] = got.Select(x => (object?)x).ToList();
            r["reads"] = (double)reads;
            return r;
        });
        return o;
    }
}
