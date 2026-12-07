// PickSources.cs — where Smart Picks' candidates come from (item 550), Rouen's lib/discovery.js and fetchArtistMbid:
//   Similar   ListenBrainz's similar artists for the seeds' MusicBrainz ids, ten seeds a request (its own one-request
//             batching), each row tagged with the seed it came from (reference_mbid: the distance); one batch failing
//             leaves the rest. Each seed's rows kept 30 days, misses too where the answer could be laid to seeds.
//   Hubs      ListenBrainz's 1000 most-listened artists of all time, kept 14 days: a seed among them counts a quarter,
//             a candidate among them is no discovery. An empty chart stops the build (no guess).
//   Mbid      a seed's MusicBrainz id, by a search whose top hit must be the same name (MusicBrainz always answers
//             something: "Low" found someone else), through Mandarin's MusicBrainz client and its queue; kept 90 days.
// No key is needed for any of them.
using Mandarin.Server.Identify;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

using Js = Mandarin.Server.Tags.Js;

internal sealed class PickSources(string? listenBrainzApi, string? listenBrainzLabs, MusicBrainz mb, Action<string> log)
{
    public const string ApiBase = "https://api.listenbrainz.org", LabsBase = "https://labs.api.listenbrainz.org";
    /** One of the similar-artists endpoint's published algorithms: the widest window, the tightest threshold (Rouen's). */
    public const string Algorithm = "session_based_days_9000_session_300_contribution_5_threshold_15_limit_50_skip_30";
    public const int Batch = 10, TopMax = 1000;
    private const double Day = 86400000;
    private readonly string api = (string.IsNullOrEmpty(listenBrainzApi) ? ApiBase : listenBrainzApi).TrimEnd('/');
    private readonly string labs = (string.IsNullOrEmpty(listenBrainzLabs) ? LabsBase : listenBrainzLabs).TrimEnd('/');

    private static List<object?> L(object? v) => v as List<object?> ?? [];
    private static JsObj O(object? v) => v as JsObj ?? new JsObj();
    private static string S(object? v) => Js.IsNullish(v) ? "" : Js.Str(v);

    /** The similar artists of every seed, by MusicBrainz id: cached ones from the cache, the rest asked for in batches. */
    public async Task<List<PickRank.Row>> Similar(IReadOnlyList<string> mbids)
    {
        var rows = new List<PickRank.Row>();
        var ask = new List<string>();
        foreach (var id in mbids.Distinct())
        {
            if (Taste.CacheGet("smart-similar", id, 30 * Day) is List<object?> kept) rows.AddRange(kept.Select(Row).OfType<PickRank.Row>());
            else ask.Add(id);
        }
        for (var i = 0; i < ask.Count; i += Batch)
        {
            var batch = ask.Skip(i).Take(Batch).ToList();
            object? got;
            try
            {
                var qs = string.Join("&", batch.Select(id => "artist_mbids=" + Uri.EscapeDataString(id))) + "&algorithm=" + Algorithm;
                got = await Lookups.Json(labs + "/similar-artists/json?" + qs, [], 25000);
            }
            catch (Exception e) { log($"[smart] ListenBrainz's similar artists for {batch.Count} seed(s): {e.Message}"); continue; }
            var answer = L(got).Select(Row).OfType<PickRank.Row>().ToList();
            rows.AddRange(answer);
            // Kept by seed; a seed with none kept as none only where the answer said which seed each row was for.
            var attributed = answer.Count == 0 || answer.All(r => !string.IsNullOrEmpty(r.Seed));
            foreach (var id in batch)
            {
                var mine = answer.Where(r => r.Seed == id).ToList();
                if (mine.Count > 0 || attributed) Taste.CachePut("smart-similar", id, mine.Select(r => (object?)RowJs(r)).ToList());
            }
        }
        return rows;
    }

    private static PickRank.Row? Row(object? v)
    {
        var o = O(v);
        var mbid = S(o["artist_mbid"]);
        var name = S(o["name"]);
        if (mbid.Length == 0 || name.Length == 0) return null;
        return new PickRank.Row(mbid, name, o["score"] is double d ? d : 0, S(o["reference_mbid"]) is { Length: > 0 } seed ? seed : null);
    }

    private static JsObj RowJs(PickRank.Row r)
    {
        var o = new JsObj();
        o["artist_mbid"] = r.Mbid; o["name"] = r.Name; o["score"] = r.Score; o["reference_mbid"] = r.Seed;
        return o;
    }

    /** The famous: ListenBrainz's most-listened artists of all time, by [canon]; kept 14 days. Empty: not answered. */
    public async Task<HashSet<string>> Hubs(Func<string, string> canon)
    {
        if (Taste.CacheGet("smart-hubs", "all_time", 14 * Day) is List<object?> kept && kept.Count > 0)
            return kept.Select(S).Where(x => x.Length > 0).ToHashSet();
        object? got;
        try { got = await Lookups.Json(api + "/1/stats/sitewide/artists?count=" + TopMax + "&range=all_time", [], 25000); }
        catch (Exception e) { log("[smart] ListenBrainz's chart: " + e.Message); return []; }
        var names = L(O(O(got)["payload"])["artists"]).Select(a => canon(S(O(a)["artist_name"]))).Where(x => x.Length > 0).Distinct().ToList();
        if (names.Count > 0) Taste.CachePut("smart-hubs", "all_time", names.Select(n => (object?)n).ToList());
        return names.ToHashSet();
    }

    /** An artist's MusicBrainz id: a search's hit of the same name ([canon]), kept 90 days; null where none matches. */
    public async Task<string?> Mbid(string name, Func<string, string> canon)
    {
        var key = canon(name);
        if (key.Length == 0) return null;
        if (Taste.CacheGet("smart-mbid", key, 90 * Day) is string kept) return kept.Length > 0 ? kept : null;
        object? got;
        // MusicBrainz.Get asks for JSON itself: fmt given twice is refused (406, item 557).
        try { got = await mb.Get("artist", ("query", "artist:\"" + MusicBrainz.Quote(name) + "\""), ("limit", 5.0)); }
        catch (LookupError e) when (e.Paused || e.Status is 0 or 429 or >= 500) { throw new Unavailable(e.Message); }
        catch (LookupError e) { log($"[smart] MusicBrainz for {name}: {e.Message}"); return null; }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or IOException) { throw new Unavailable(e.Message); }
        var hit = L(O(got)["artists"]).Select(O).FirstOrDefault(a => canon(S(a["name"])) == key);
        var id = hit == null ? "" : S(hit["id"]);
        Taste.CachePut("smart-mbid", key, id);
        return id.Length > 0 ? id : null;
    }

    /** A seed's id found before (by ListenBrainz or MusicBrainz), kept 90 days; null where none is kept. */
    public string? KeptMbid(string name, Func<string, string> canon) =>
        canon(name) is { Length: > 0 } key && Taste.CacheGet("smart-mbid", key, 90 * Day) is string { Length: > 0 } kept ? kept : null;

    /**
     * A seed's MusicBrainz id from ListenBrainz (item 559): its name with a track of theirs, matched as ListenBrainz
     * matches listens (/1/metadata/lookup), so MusicBrainz, the whole server's, isn't asked. Only an answer crediting the
     * same name counts; none, or no answer, and MusicBrainz is asked after all.
     */
    public async Task<string?> MbidFromListenBrainz(string name, string track, Func<string, string> canon)
    {
        var key = canon(name);
        if (key.Length == 0 || track.Length == 0) return null;
        object? got;
        try { got = await Lookups.Json(api + "/1/metadata/lookup/?artist_name=" + Uri.EscapeDataString(name) + "&recording_name=" + Uri.EscapeDataString(track), [], 15000); }
        catch (Exception e) when (e is LookupError or HttpRequestException or TaskCanceledException or IOException)
        {
            log($"[smart] ListenBrainz for {name}: {e.Message}");
            return null;
        }
        var o = O(got);
        var id = L(o["artist_mbids"]).Select(S).FirstOrDefault(x => x.Length > 0);
        if (id == null || canon(S(o["artist_credit_name"])) != key) return null;
        Taste.CachePut("smart-mbid", key, id);
        return id;
    }

    /** MusicBrainz isn't answering now (resting after a 503, or down): asking for the next artist would be turned away too. */
    public sealed class Unavailable(string message) : Exception(message);
}
