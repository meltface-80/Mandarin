// Taste.cs — what you listen to, and what it suggests (v0.8.20): the parts of
// lib/server/features.js that learn from your plays, rule for rule, with the
// Deezer lookups of the share card's suggestions (api-library.js).
//
//  - The taste graph: the related lists of your most-played acts folded into
//    one map of act → nearness (Similar.cs), built once a day; the related
//    lists are kept a week, so the daily rebuild is usually no network at all.
//  - Smart Picks: five records you own and haven't been playing, by acts next
//    to the ones you have, steady for the day; with no history yet (or no
//    network) the least-played corners of the library.
//  - The share card's three acts: Deezer's related acts for the one playing
//    (kept a day), weighted by the taste graph, steered away from what was
//    shown lately (a month), each with a record (kept a week).
//
// Deezer is asked without a key. The plays themselves are still written, and
// thinned out, by the Node server, which plays.
using System.Globalization;
using Mandarin.Server.Identify;
using Mandarin.Server.Scan;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

using Js = Mandarin.Server.Tags.Js;

internal sealed partial class Taste(string? deezerBase, Action<string> log)
{
    public const string DeezerBase = "https://api.deezer.com";
    private const double Day = 86400000;

    private readonly string deezer = (string.IsNullOrEmpty(deezerBase) ? DeezerBase : deezerBase).TrimEnd('/');
    private readonly object gate = new();
    /* Whether this server may go on (the work set up, Jobs.cs). */
    public Func<bool> Ready { get; init; } = () => true;

    private static double NowMs => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    /* features.js dayKey(): the day on this machine's clock, "2026-10-08". */
    public static string DayKey(DateTime? d = null) => (d ?? DateTime.Now).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private Task<object?> Deezer(string path) => Lookups.Json(deezer + "/" + path, [], 8000);

    // ------------------------------------------------------------ the cache table

    /* db.cacheGet(ns, key, maxAgeMs): undefined when there's none, it's older, or it won't parse. */
    public static object? CacheGet(string ns, string key, double maxAgeMs)
    {
        using var c = Db.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT value, ts FROM cache WHERE ns = $n AND key = $k";
        cmd.Parameters.AddWithValue("$n", ns);
        cmd.Parameters.AddWithValue("$k", key);
        using var r = cmd.ExecuteReader();
        if (!r.Read()) return Undef.V;
        if (maxAgeMs > 0 && NowMs - (r.IsDBNull(1) ? 0 : r.GetDouble(1)) > maxAgeMs) return Undef.V;
        try { return JsJson.Parse(r.GetString(0)); } catch (Exception) { return Undef.V; }
    }
    public static void CachePut(string ns, string key, object? value)
    {
        using var c = Db.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "INSERT INTO cache(ns, key, value, ts) VALUES($n, $k, $v, $t) ON CONFLICT(ns, key) DO UPDATE SET value = excluded.value, ts = excluded.ts";
        cmd.Parameters.AddWithValue("$n", ns);
        cmd.Parameters.AddWithValue("$k", key);
        cmd.Parameters.AddWithValue("$v", Js.Json(value) ?? "null");
        cmd.Parameters.AddWithValue("$t", NowMs);
        cmd.ExecuteNonQuery();
    }

    // ------------------------------------------------------------ related acts

    /* An act's related acts, [{ name, id }] (three at most), kept a week. */
    public async Task<List<object?>> RelatedActs(string name)
    {
        var key = Names.Fold(name);
        var hit = CacheGet("related", key, 7 * Day);
        if (Js.Truthy(hit)) return hit as List<object?> ?? [];
        var search = await Deezer("search/artist?limit=" + Similar.SearchRows + "&q=" + Lookups.Encode(name));
        var acts = new List<object?>();
        foreach (var c in Similar.ReadDeezerArtists(search, name).Take(Similar.Candidates))
        {
            var rel = await Deezer("artist/" + Lookups.Encode(c.Id) + "/related?limit=25");
            acts = Similar.ReadDeezerRelated(rel).Select(a =>
            {
                var o = new JsObj();
                o["name"] = a.Name;
                o["id"] = a.Id;
                return (object?)o;
            }).ToList();
            if (acts.Count > 0) break;
        }
        CachePut("related", key, acts);
        return acts;
    }

    /* The plays since a time, as playedArtists ranks them: { artist, ts }. */
    private static List<(object? Artist, object? Ts)> Plays(double since)
    {
        var rows = new List<(object?, object?)>();
        using var c = Db.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT artist, ts FROM plays WHERE ts >= $t AND artist != ''";
        cmd.Parameters.AddWithValue("$t", since);
        using var r = cmd.ExecuteReader();
        while (r.Read()) rows.Add((r.IsDBNull(0) ? null : Convert.ToString(r.GetValue(0), CultureInfo.InvariantCulture), r.IsDBNull(1) ? null : Convert.ToDouble(r.GetValue(1), CultureInfo.InvariantCulture)));
        return rows;
    }

    private static string Split(object? artist) => Names.PrimaryArtist(artist);

    // ------------------------------------------------------------ the taste graph

    public sealed record Built(string? Day, Dictionary<string, Similar.Near> Graph, HashSet<string> Played, HashSet<string> Heavy);
    private static readonly Built Nothing = new(null, [], [], []);
    private volatile Built? built;
    private Task? building;

    /* The graph for today: built in the background when it isn't; until then, yesterday's (or nothing). */
    public Built Current()
    {
        var b = built;
        if (b == null || b.Day != DayKey()) Build();
        return built ?? Nothing;
    }

    public Task Build()
    {
        lock (gate)
        {
            if (building != null) return building;
            var done = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            building = done.Task;
            _ = Task.Run(async () =>
            {
                try { await BuildNow(); }
                catch (Exception e) { log($"[taste] {e.Message}"); }
                finally
                {
                    lock (gate) building = null;
                    done.SetResult();
                }
            });
            return building;
        }
    }

    /* Built again now (one already building finishes first): the graph as it stands after. */
    public async Task<Built> Rebuild()
    {
        Task? running;
        lock (gate) running = building;
        if (running != null) await running;
        await Build();
        return built ?? Nothing;
    }

    private async Task BuildNow()
    {
        // limit: Infinity is not a number playedArtists takes: its forty.
        var all = Similar.PlayedArtists(Plays(NowMs - 180 * Day), Split, 40);
        var seeds = all.Take(40).ToList();
        var rel = new Dictionary<string, List<object?>>();
        foreach (var s in seeds)
        {
            try { rel[s.Name] = await RelatedActs(s.Name); }
            catch (Exception) { rel[s.Name] = []; }
        }
        // The acts you play most — five or more days of them — need no introduction.
        var heavy = seeds.Where(s => s.Days >= 5).Take(5).Select(s => Similar.Normalize(s.Name)).ToHashSet();
        var graph = Similar.TasteGraph(seeds, n => rel.TryGetValue(n, out var l) ? l : null, NowMs);
        built = new Built(DayKey(), graph, all.Select(s => Similar.Normalize(s.Name)).ToHashSet(), heavy);
        if (seeds.Count > 0) log($"[taste] {graph.Count} acts near the {seeds.Count} you play");
    }

    // ------------------------------------------------------------ Smart Picks

    /* { enabled, hour, auto_add, service_ready }, as kept (enabled and hour as they were saved). */
    public static (object? Enabled, object? Hour) SmartSettings()
    {
        var on = SavedSettings.Setting("smartPicksEnabled");
        var hour = SavedSettings.Setting("smartPicksHour");
        return (on is Undef ? true : on, hour is Undef ? 4.0 : hour);
    }

    private Task? smartBuilding;
    /* Made again while they were being made (v0.8.42): made again once that build ends. */
    private bool smartAgain;
    public bool SmartBuilding { get { lock (gate) return smartBuilding != null; } }

    /*
     * Today's picks made, unless they are (or forced: made again). Made again
     * while a build is under way, they are made once more when it ends: that
     * build may have read the plays from before, and before v0.8.42 the ask
     * was dropped (Make again did nothing; the Smart Picks test timed out on
     * a slow Mac, its rebuild landing on the build after the scan).
     */
    public void Kick(Snapshot s, bool force, bool askOnly = false)
    {
        var (enabled, _) = SmartSettings();
        lock (gate)
        {
            if (!Js.Truthy(enabled) || s.Count == 0) return;
            if (smartBuilding != null) { if (force) smartAgain = true; return; }
            var day = DayKey();
            if (!force && (PickBuild.Read(day).Count > 0 || PickBuild.Tried(day))) return;
            // Neither Qobuz nor Tidal signed in: no build looked for on each look or after each scan (item 558).
            if (!force && PickResolve.Services(Catalogues, Mandarin.Server.Services.Discography.Default()).Count == 0) return;
            var done = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            smartBuilding = done.Task;
            _ = Task.Run(async () =>
            {
                try { if (Sources != null) await PickBuild.Run(s, day, Sources, Catalogues, askOnly, log); }
                catch (Exception e) { log($"[smart] {e.Message}"); }
                finally
                {
                    bool again;
                    lock (gate) { smartBuilding = null; again = smartAgain; smartAgain = false; }
                    done.SetResult();
                    if (again)
                    {
                        try { if (await Library.CurrentCopy() is { } now) Kick(now, true); }
                        catch (Exception e) { log($"[smart] {e.Message}"); }
                    }
                }
            });
        }
    }

    /* Qobuz or Tidal signed in (Services/Accounts.cs): today's picks made, where none were for want of one (item 558). */
    public static async Task AfterSignIn()
    {
        if (Jobs.Holds("taste") && Jobs.Taste is { } t && await Library.CurrentCopy() is { } s) t.Kick(s, false);
    }

    /* Where Smart Picks' candidates come from (item 550, PickSources.cs), and the services its albums are found on. */
    public PickSources? Sources { get; init; }
    public Func<string, Mandarin.Server.Services.Catalogue?> Catalogues { get; init; } = _ => null;

    /* GET /api/smart-picks: today's, made if they aren't (PickJson.cs). */
    public JsObj PicksJson(Snapshot s)
    {
        var day = DayKey();
        if (PickBuild.Read(day).Count == 0) Kick(s, false);
        return PickJson.Of(s, day, SmartBuilding, Catalogues);
    }

    /* Never this artist again in Smart Picks; today's picks of theirs taken off (PickJson.cs). */
    public static void Block(string artist) => PickJson.Block(artist);

    // ------------------------------------------------------------ every ten minutes

    private Timer? timer;

    /* features.js maintenance: today's picks once the hour has come, and the taste graph kept to the day. */
    public void Start()
    {
        timer = new Timer(_ => _ = Maintain(), null, TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(10));
    }

    private async Task Maintain()
    {
        try
        {
            if (!Ready() || await Library.CurrentCopy() is not { } s) return;
            var (enabled, hour) = SmartSettings();
            if (Js.Truthy(enabled) && DateTime.Now.Hour >= Js.ToNumber(hour)) Kick(s, false);
            if (s.Count > 0) Current();
        }
        catch (Exception e) { log($"[smart] {e.GetType().Name}: {e.Message}"); }
    }

    public void Stop() => timer?.Dispose();
}
