// TimeMachineRoutes.cs — Audio Time Machine (bug list item 610): what Home's tiles show, the album a tile chooses, and
// the settings (Settings → Audio Time Machine), the rules being TimeMachine.cs's. The day is the library's (LibState.Day,
// turning over at 00:01 on the server's clock, as Album of the day does):
//   GET  /api/time-machine                        { day, tiles: [{ id, on, count?, label?, line? }] }, in the owner's order
//   GET  /api/time-machine/pick?tile=otd|turning|drift|ago|spin
//                                                 { tile, album, line } — album null with `said` (why) when there is none
//   GET  /api/settings/time-machine               { settings, genres: [{ name, albums }], days: { known, total }, drift: { at, line } }
//   GET  …also presets: [6 × null or { name }], preset: the one in use, 1–6 or null (TimeMachinePresets.cs, item 614)
//   POST /api/settings/time-machine { …, restart? }   the fields sent changed (each checked: 400 with why), restart
//                                                 putting Time Drift back to its first year; answered as the GET
//   POST /api/time-machine/look-up                { started }: the albums without their day looked up on MusicBrainz now
using System.Globalization;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Library
{
    // What each tile chose lately, so a tap again offers another while there are others (a few per tile).
    private static readonly Dictionary<string, LinkedList<long>> TimeMachineLately = [];
    private const int LatelyMost = 6;

    private static TimeMachineSettings TimeMachineSettingsOf(SqliteConnection c) => TimeMachine.Read(Setting(c, TimeMachine.Key, null));

    /// <summary>The library's day (LibState.Day, "2026-12-7") as a date; today on this clock before one is known.</summary>
    private static DateOnly TimeMachineToday(LibState st)
    {
        var p = st.Day.Split('-');
        return p.Length == 3 && int.TryParse(p[0], CultureInfo.InvariantCulture, out var y) && int.TryParse(p[1], CultureInfo.InvariantCulture, out var m)
            && int.TryParse(p[2], CultureInfo.InvariantCulture, out var d) ? new DateOnly(y, m, d) : DateOnly.FromDateTime(DateTime.Now.AddMinutes(-1));
    }

    private static long LocalMs(DateOnly d) => new DateTimeOffset(DateTime.SpecifyKind(d.ToDateTime(TimeOnly.MinValue), DateTimeKind.Local)).ToUnixTimeMilliseconds();

    private static DateOnly DriftAt(SqliteConnection c, TimeMachineSettings cfg) =>
        Setting(c, TimeMachine.DriftKey, null) is JsonObject o && o["at"] is JsonValue v && v.TryGetValue<string>(out var at)
            && DateOnly.TryParseExact(at, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) && o["from"] is JsonValue fv
            && fv.TryGetValue<double>(out var from) && from == cfg.DriftFrom ? d : new DateOnly(cfg.DriftFrom, 1, 1);

    private static void SetDriftAt(SqliteConnection c, TimeMachineSettings cfg, DateOnly at) =>
        SetSetting(c, TimeMachine.DriftKey, new JsonObject { ["at"] = at.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), ["from"] = cfg.DriftFrom });

    /// <summary>A Year Ago: the albums of [pool] played on this day in the years before (± the days either side when widened), each with its play.</summary>
    private static (List<(Album Al, long Ts)> Albums, bool Widened) YearAgo(SqliteConnection c, List<Album> pool, DateOnly today, bool widen)
    {
        if (Long(Rows(c, "SELECT MIN(ts) FROM plays")[0][0]) is not long first) return ([], false);
        var firstYear = DateTimeOffset.FromUnixTimeMilliseconds(first).LocalDateTime.Year;
        var ids = pool.ToDictionary(a => a.Id);
        foreach (var wide in widen ? new[] { 0, TimeMachine.Wide } : [0])
        {
            var last = new Dictionary<long, long>();
            foreach (var (from, to) in TimeMachine.AgoWindows(today, firstYear, wide))
                foreach (var r in Rows(c, "SELECT album_id, MAX(ts) FROM plays WHERE ts >= $1 AND ts < $2 AND +album_id IS NOT NULL GROUP BY +album_id", LocalMs(from), LocalMs(to.AddDays(1))))
                    if (r[0] is long id && Long(r[1]) is long ts && ids.ContainsKey(id) && (!last.TryGetValue(id, out var was) || ts > was)) last[id] = ts;
            if (last.Count > 0) return (last.Select(x => (ids[x.Key], x.Value)).ToList(), wide > 0);
        }
        return ([], widen);
    }

    private static Task<bool> TimeMachineTiles(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        var cfg = TimeMachineSettingsOf(c);
        var today = TimeMachineToday(st);
        var pool = TimeMachine.Pool(s.Shown, cfg);
        var tiles = new JsonArray();
        foreach (var (id, on) in cfg.Tiles)
        {
            var t = new JsonObject { ["id"] = id, ["on"] = on };
            switch (id)
            {
                case "otd":
                    var (otd, wider) = TimeMachine.OnThisDay(pool, today, cfg.Widen);
                    t["count"] = otd.Count; t["line"] = TimeMachine.Said(today, false); t["widened"] = wider;
                    break;
                case "turning":
                    var turning = TimeMachine.Turning(pool, today, cfg.Marks, 7);
                    if (turning.Count == 0) turning = TimeMachine.Turning(pool, today, cfg.Marks, 31);
                    var mark = TimeMachine.TurningMark(turning);
                    t["count"] = turning.Count; t["mark"] = mark; t["label"] = mark is int m ? $"Turning {m}" : "Turning";
                    break;
                case "drift":
                    var at = DriftAt(c, cfg);
                    t["line"] = at.ToString("MMM yyyy", CultureInfo.InvariantCulture); t["at"] = at.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                    break;
                case "ago":
                    t["count"] = YearAgo(c, TimeMachine.Pool(s.Shown, cfg, dated: false), today, cfg.Widen).Albums.Count;
                    break;
                case "spin":
                    t["count"] = TimeMachine.Years(pool).Count;
                    break;
            }
            tiles.Add(t);
        }
        return Send(ctx, new JsonObject { ["day"] = st.Day, ["tiles"] = tiles });
    }

    // One of [choices], not one this tile chose lately while there is another; remembered as chosen.
    private static T Fresh<T>(string tile, List<T> choices, Func<T, Album> al)
    {
        lock (TimeMachineLately)
        {
            if (!TimeMachineLately.TryGetValue(tile, out var lately)) TimeMachineLately[tile] = lately = new LinkedList<long>();
            var fresh = choices.Where(x => !lately.Contains(al(x).Id)).ToList();
            var pick = (fresh.Count > 0 ? fresh : choices)[Random.Shared.Next(fresh.Count > 0 ? fresh.Count : choices.Count)];
            lately.Remove(al(pick).Id);
            lately.AddLast(al(pick).Id);
            while (lately.Count > Math.Min(LatelyMost, Math.Max(0, choices.Count - 1))) lately.RemoveFirst();
            return pick;
        }
    }

    private static Task<bool> TimeMachinePick(HttpContext ctx, Snapshot s, LibState st)
    {
        var tile = Q(ctx, "tile") ?? "";
        if (!TimeMachine.TileIds.Contains(tile)) return JsError(ctx, 400, "tile must be otd, turning, drift, ago or spin");
        using var c = Db.Open();
        var cfg = TimeMachineSettingsOf(c);
        var today = TimeMachineToday(st);
        var pool = TimeMachine.Pool(s.Shown, cfg);
        Task<bool> Chosen(Album al, string line) => Send(ctx, new JsonObject { ["tile"] = tile, ["album"] = AlbumJson(s, al), ["line"] = line });
        Task<bool> None(string said) => Send(ctx, new JsonObject { ["tile"] = tile, ["album"] = null, ["said"] = said });
        switch (tile)
        {
            case "otd":
            {
                var (albums, _) = TimeMachine.OnThisDay(pool, today, cfg.Widen);
                if (albums.Count == 0) return None("No album came out on " + TimeMachine.Said(today, false) + " in any year");
                var p = Fresh(tile, albums, x => x.Al);
                return Chosen(p.Al, TimeMachine.Released(p.Al));
            }
            case "turning":
            {
                var turning = TimeMachine.Turning(pool, today, cfg.Marks, 7);
                if (turning.Count == 0) turning = TimeMachine.Turning(pool, today, cfg.Marks, 31);
                if (turning.Count == 0) return None("No album turns " + string.Join(", ", cfg.Marks) + " in the coming month");
                var p = Fresh(tile, turning, x => x.Al);
                return Chosen(p.Al, TimeMachine.Turns(p.Age, p.On, today));
            }
            case "drift":
            {
                var (al, next, again) = TimeMachine.Drift(pool, DriftAt(c, cfg), cfg.DriftStep, cfg.DriftFrom, Random.Shared);
                if (al == null) return None("No dated albums to drift through");
                SetDriftAt(c, cfg, next);
                var at = TimeMachine.DriftDay(al)!.Value;
                var when = TimeMachine.DateOf(al)!.Value.Month == null ? at.Year.ToString(CultureInfo.InvariantCulture) : TimeMachine.Month(at);
                return Chosen(al, (again ? "Back to the start · " : "Time Drift · ") + when);
            }
            case "ago":
            {
                var (albums, _) = YearAgo(c, TimeMachine.Pool(s.Shown, cfg, dated: false), today, cfg.Widen);
                if (albums.Count == 0) return None("Nothing was played on " + TimeMachine.Said(today, false) + " in the years before");
                var p = Fresh(tile, albums, x => x.Al);
                return Chosen(p.Al, "You played it on " + TimeMachine.Said(DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeMilliseconds(p.Ts).LocalDateTime)));
            }
            default:
            {
                var years = TimeMachine.Years(pool);
                if (years.Count == 0) return None("No dated albums to spin");
                var year = years.Keys.ElementAt(Random.Shared.Next(years.Count));
                var al = Fresh(tile, years[year], x => x);
                return Chosen(al, year.ToString(CultureInfo.InvariantCulture));
            }
        }
    }

    private static JsonObject TimeMachineState(SqliteConnection c, Snapshot s)
    {
        var cfg = TimeMachineSettingsOf(c);
        var own = s.Shown.Where(a => a.Service == null || cfg.Services).ToList();   // Qobuz's and Tidal's too where let in (item 613)
        var at = DriftAt(c, cfg);
        var (presets, inUse) = PresetsJson(c, cfg);
        return new JsonObject
        {
            ["settings"] = TimeMachine.Json(cfg),
            ["genres"] = new JsonArray(GenreCounts(s).Select(g => (JsonNode)new JsonObject { ["name"] = g.Title, ["albums"] = g.Count }).ToArray()),
            ["days"] = new JsonObject { ["known"] = own.Count(a => TimeMachine.DayOf(a) != null), ["total"] = own.Count },
            ["drift"] = new JsonObject { ["at"] = at.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), ["line"] = TimeMachine.Month(at) },
            ["presets"] = presets,   // the six boxes (item 614), null where empty
            ["preset"] = inUse,
        };
    }

    private static Task<bool> TimeMachineSettingsRoute(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return Send(ctx, TimeMachineState(c, s));
    }

    private static async Task<bool> SaveTimeMachineSettings(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        if (b is not JsonObject change) return await JsError(ctx, 400, "Send the settings to change");
        using var c = Db.Open();
        var was = TimeMachineSettingsOf(c);
        TimeMachineSettings cfg;
        try { cfg = TimeMachine.Apply(was, change); }
        catch (ArgumentException e) { return await JsError(ctx, 400, e.Message); }
        var restart = change["restart"] is JsonValue rv && rv.TryGetValue<bool>(out var r) && r;
        SetSetting(c, TimeMachine.Key, TimeMachine.Json(cfg));
        if (restart || cfg.DriftFrom != was.DriftFrom) SetDriftAt(c, cfg, new DateOnly(cfg.DriftFrom, 1, 1));
        return await Send(ctx, TimeMachineState(c, s));
    }

    private static Task<bool> TimeMachineLookUp(HttpContext ctx, Snapshot s, LibState st)
    {
        var days = Jobs.Days;
        if (days != null) _ = days.Run(force: true);   // the misses asked about again at once (item 613)
        return Send(ctx, new JsonObject { ["started"] = days != null });
    }
}
