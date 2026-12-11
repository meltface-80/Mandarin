// TimeMachine.cs — Audio Time Machine's rules (bug list item 610): the albums each of Home's tiles plays, from the
// library's own release dates (the tags', or the day MusicBrainz gave, Extras/ReleaseDays.cs) and its plays. Every rule
// here is pure, given the albums, the day and the settings; the routes, the settings kept and the plays read are
// TimeMachineRoutes.cs. The owner's tiles:
//
//  - On This Day: albums released on today's day and month, in any year (widened to the 3 days either side when none);
//  - Turning: albums that reach a birthday the owner marks (10, 25, 40, 50 years) in the coming week (the month, when
//    the week has none), the tile named for the birthday most of them reach;
//  - Time Drift: the albums in the order they came out, from a year the owner sets, each one moving the clock on;
//  - A Year Ago: what was played on this day in the years before (widened as On This Day is);
//  - Spin a Year: a year at random, an album of it.
//
// Every tile keeps to the years and the genres the owner sets, and to the library's own albums unless Qobuz's and
// Tidal's are asked for. Random Album, first of Home's six, is not one of these: it plays as it always has
// (/api/pick-unheard), and is switched on and off where it always was (Settings → Setup → Home Screen).
using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Server;

/// <summary>Audio Time Machine's settings, as kept (the setting <see cref="TimeMachine.Key"/>).</summary>
internal sealed record TimeMachineSettings
{
    public List<(string Id, bool On)> Tiles { get; init; } = TimeMachine.TileIds.Select(id => (id, true)).ToList();
    public int? From { get; init; }
    public int? To { get; init; }
    public List<string> LeaveOut { get; init; } = ["Christmas", "Holiday", "Spoken Word", "Comedy"];
    public bool Services { get; init; }
    public bool Widen { get; init; } = true;
    public int DriftFrom { get; init; } = 1965;
    public string DriftStep { get; init; } = "3m";
    public List<int> Marks { get; init; } = [10, 25, 40, 50];
}

/// <summary>The rules that choose what each Audio Time Machine tile plays.</summary>
internal static class TimeMachine
{
    /// <summary>The setting the owner's choices are kept in.</summary>
    public const string Key = "timeMachine";
    /// <summary>The setting Time Drift's clock is kept in (moved on by every album it plays).</summary>
    public const string DriftKey = "timeMachineDrift";
    /// <summary>The tiles, in their first order.</summary>
    public static readonly string[] TileIds = ["otd", "turning", "drift", "ago", "spin"];
    /// <summary>How far Time Drift moves on with each album.</summary>
    public static readonly string[] Steps = ["1m", "3m", "1y"];
    /// <summary>How many days either side of today a widened tile looks.</summary>
    public const int Wide = 3;

    private static readonly CultureInfo En = CultureInfo.InvariantCulture;

    /// <summary>An album's release date as far as it is known: the year, then the month and the day where known.</summary>
    public static (int Year, int? Month, int? Day)? DateOf(Album al)
    {
        var d = al.Date ?? (al.Year is long y ? y.ToString(CultureInfo.InvariantCulture) : null);
        if (d == null || d.Length < 4 || !int.TryParse(d.AsSpan(0, 4), NumberStyles.None, CultureInfo.InvariantCulture, out var year) || year < 1) return null;
        int? Part(int at) => d.Length >= at + 2 && int.TryParse(d.AsSpan(at, 2), NumberStyles.None, CultureInfo.InvariantCulture, out var n) ? n : null;
        var month = Part(5) is int m && m is >= 1 and <= 12 ? m : (int?)null;
        var day = month != null && Part(8) is int dd && dd >= 1 && dd <= DateTime.DaysInMonth(year, month.Value) ? dd : (int?)null;
        return (year, month, day);
    }

    /// <summary>The day an album came out, where the day is known.</summary>
    public static DateOnly? DayOf(Album al) => DateOf(al) is { Month: int m, Day: int d } x ? new DateOnly(x.Year, m, d) : null;

    /// <summary>
    /// The albums the tiles choose from: the years and genres kept to, the services' left out unless asked for. Undated
    /// [dated]: A Year Ago's, which goes by what was played, so an album with no date (or of a year left out) is one too.
    /// </summary>
    public static List<Album> Pool(IEnumerable<Album> albums, TimeMachineSettings cfg, bool dated = true)
    {
        var leave = cfg.LeaveOut.Select(g => g.Trim().ToLowerInvariant()).ToHashSet(StringComparer.Ordinal);
        return albums.Where(al =>
        {
            if (al.Service != null && !cfg.Services) return false;
            if (!dated) return !al.Genres.Any(g => leave.Contains(g.Trim().ToLowerInvariant()));
            if (DateOf(al) is not { } d) return false;
            if (cfg.From is int f && d.Year < f) return false;
            if (cfg.To is int t && d.Year > t) return false;
            return !al.Genres.Any(g => leave.Contains(g.Trim().ToLowerInvariant()));
        }).ToList();
    }

    // How many days apart two days of the year are, the year's end joined to its start (31 December is a day from 1 January).
    private static int Apart(DateOnly a, DateOnly today)
    {
        var x = new DateOnly(2000, a.Month, a.Day).DayOfYear;
        var y = new DateOnly(2000, today.Month, today.Day).DayOfYear;
        var d = Math.Abs(x - y);
        return Math.Min(d, 366 - d);
    }

    /// <summary>On This Day: the albums out on today's day and month, the nearest days either side when none (and widening is on).</summary>
    public static (List<(Album Al, DateOnly Day)> Albums, bool Widened) OnThisDay(IEnumerable<Album> pool, DateOnly today, bool widen)
    {
        var dated = pool.Select(al => (Al: al, Day: DayOf(al))).Where(x => x.Day is { } d && d <= today).Select(x => (x.Al, x.Day!.Value)).ToList();
        var exact = dated.Where(x => Apart(x.Item2, today) == 0).ToList();
        if (exact.Count > 0 || !widen) return (exact, false);
        for (var n = 1; n <= Wide; n++)
        {
            var near = dated.Where(x => Apart(x.Item2, today) <= n).ToList();
            if (near.Count > 0) return (near, true);
        }
        return ([], true);
    }

    /// <summary>Turning: the albums reaching one of [marks] years old from today to [days] days on, each with its birthday and age.</summary>
    public static List<(Album Al, int Age, DateOnly On)> Turning(IEnumerable<Album> pool, DateOnly today, IReadOnlyList<int> marks, int days)
    {
        var last = today.AddDays(days - 1);
        var found = new List<(Album, int, DateOnly)>();
        foreach (var al in pool)
        {
            if (DayOf(al) is not { } d) continue;
            foreach (var m in marks)
            {
                var on = d.AddYears(m);
                if (on >= today && on <= last) { found.Add((al, m, on)); break; }
            }
        }
        return found;
    }

    /// <summary>The birthday the Turning tile is named for: the one most albums reach, the soonest of those tied.</summary>
    public static int? TurningMark(List<(Album Al, int Age, DateOnly On)> turning) =>
        turning.Count == 0 ? null : turning.GroupBy(t => t.Age).OrderByDescending(g => g.Count()).ThenBy(g => g.Min(t => t.On)).First().Key;

    /// <summary>Where an album sits in time for Time Drift: its day, or the first of its month or year.</summary>
    public static DateOnly? DriftDay(Album al) => DateOf(al) is { } d ? new DateOnly(d.Year, d.Month ?? 1, d.Day ?? 1) : null;

    /// <summary>A day moved on by one of Time Drift's steps.</summary>
    public static DateOnly Step(DateOnly at, string step) => step switch
    {
        "1m" => at.AddMonths(1),
        "1y" => at.AddYears(1),
        _ => at.AddMonths(3),
    };

    /// <summary>
    /// Time Drift's next album from the clock [at]: one of those out before the next step, or the first out after it;
    /// back to [from]'s first day when none is left. The clock after it is the album's own day moved on by the step.
    /// </summary>
    public static (Album? Al, DateOnly Next, bool Again) Drift(IEnumerable<Album> pool, DateOnly at, string step, int from, Random rnd)
    {
        var dated = pool.Select(al => (Al: al, Day: DriftDay(al))).Where(x => x.Day != null).Select(x => (x.Al, Day: x.Day!.Value)).ToList();
        var again = false;
        var later = dated.Where(x => x.Day >= at).ToList();
        if (later.Count == 0)
        {
            again = true;
            at = new DateOnly(Math.Max(1, from), 1, 1);
            later = dated.Where(x => x.Day >= at).ToList();
            if (later.Count == 0 && dated.Count > 0) { at = dated.Min(x => x.Day); later = dated; }   // the year set is after every album
        }
        if (later.Count == 0) return (null, at, again);
        var end = Step(at, step);
        var within = later.Where(x => x.Day < end).ToList();
        var first = later.Min(x => x.Day);
        var pick = within.Count > 0 ? within[rnd.Next(within.Count)] : later.Where(x => x.Day == first).ElementAt(rnd.Next(later.Count(x => x.Day == first)));
        var next = Step(pick.Day > at ? pick.Day : at, step);
        return (pick.Al, next, again);
    }

    /// <summary>Spin a Year: the years the pool has albums of, each with them.</summary>
    public static SortedDictionary<int, List<Album>> Years(IEnumerable<Album> pool)
    {
        var years = new SortedDictionary<int, List<Album>>();
        foreach (var al in pool)
            if (DateOf(al) is { } d) { if (!years.TryGetValue(d.Year, out var l)) years[d.Year] = l = []; l.Add(al); }
        return years;
    }

    /// <summary>A Year Ago: the windows, for each year before [today] back to [firstYear], of its same day, ± [wide] days.</summary>
    public static List<(DateOnly From, DateOnly To)> AgoWindows(DateOnly today, int firstYear, int wide)
    {
        var w = new List<(DateOnly, DateOnly)>();
        for (var y = today.Year - 1; y >= firstYear; y--)
        {
            var same = today.AddYears(y - today.Year);
            w.Add((same.AddDays(-wide), same.AddDays(wide)));
        }
        return w;
    }

    /// <summary>A day as the tiles say it: "11 December 1973", or "11 Dec" short.</summary>
    public static string Said(DateOnly d, bool year = true) => d.ToString(year ? "d MMMM yyyy" : "d MMM", En);

    /// <summary>What a Time Drift clock reads: "March 1968".</summary>
    public static string Month(DateOnly d) => d.ToString("MMMM yyyy", En);

    /// <summary>The line under an album chosen by On This Day, from what is known of its date.</summary>
    public static string Released(Album al) => DateOf(al) switch
    {
        { Month: int m, Day: int d } x => "Released " + Said(new DateOnly(x.Year, m, d)),
        { Month: int m } x => "Released " + new DateOnly(x.Year, m, 1).ToString("MMMM yyyy", En),
        { } x => "Released " + x.Year.ToString(CultureInfo.InvariantCulture),
        _ => "",
    };

    /// <summary>The line under an album chosen by Turning: "Turns 40 today", "Turns 40 on Tuesday 15 December".</summary>
    public static string Turns(int age, DateOnly on, DateOnly today) =>
        $"Turns {age} " + (on == today ? "today" : on == today.AddDays(1) ? "tomorrow" : "on " + on.ToString("dddd d MMMM", En));

    // ------------------------------------------------------------------ the settings, read and written

    /// <summary>The kept settings read, anything not understood left at its first value.</summary>
    public static TimeMachineSettings Read(JsonNode? n)
    {
        var d = new TimeMachineSettings();
        if (n is not JsonObject o) return d;
        try { return Apply(d, o); } catch (ArgumentException) { return d; }
    }

    /// <summary>[change] applied to [cfg]: the fields it names, each checked; a value not allowed throws ArgumentException with why.</summary>
    public static TimeMachineSettings Apply(TimeMachineSettings cfg, JsonObject change)
    {
        static int? Year(JsonNode? v, string name) => v switch
        {
            null => null,
            JsonValue x when x.TryGetValue<double>(out var y) && y == Math.Floor(y) && y is >= 1900 and <= 2100 => (int)y,
            _ => throw new ArgumentException(name + " must be a year from 1900 to 2100, or null"),
        };
        static bool Bool(JsonNode? v, string name) => v is JsonValue x && x.TryGetValue<bool>(out var b) ? b : throw new ArgumentException(name + " must be true or false");
        if (change.ContainsKey("tiles"))
        {
            if (change["tiles"] is not JsonArray arr) throw new ArgumentException("tiles must be a list");
            var seen = new List<(string, bool)>();
            foreach (var t in arr)
            {
                var id = t?["id"] is JsonValue iv && iv.TryGetValue<string>(out var s) ? s : null;
                if (id == null || !TileIds.Contains(id) || seen.Any(x => x.Item1 == id)) continue;
                seen.Add((id, Bool(t!["on"], "on")));
            }
            foreach (var id in TileIds) if (!seen.Any(x => x.Item1 == id)) seen.Add((id, true));
            cfg = cfg with { Tiles = seen };
        }
        if (change.ContainsKey("from")) cfg = cfg with { From = Year(change["from"], "from") };
        if (change.ContainsKey("to")) cfg = cfg with { To = Year(change["to"], "to") };
        if (cfg.From is int f && cfg.To is int t2 && f > t2) throw new ArgumentException("from must not be after to");
        if (change.ContainsKey("leaveOut"))
        {
            if (change["leaveOut"] is not JsonArray arr || arr.Count > 500) throw new ArgumentException("leaveOut must be a list of genres");
            cfg = cfg with { LeaveOut = arr.Select(g => g is JsonValue v && v.TryGetValue<string>(out var s) && s.Trim().Length > 0 ? s.Trim() : throw new ArgumentException("leaveOut must be a list of genres"))
                .Distinct(StringComparer.OrdinalIgnoreCase).ToList() };
        }
        if (change.ContainsKey("services")) cfg = cfg with { Services = Bool(change["services"], "services") };
        if (change.ContainsKey("widen")) cfg = cfg with { Widen = Bool(change["widen"], "widen") };
        if (change.ContainsKey("driftFrom")) cfg = cfg with { DriftFrom = Year(change["driftFrom"], "driftFrom") ?? throw new ArgumentException("driftFrom must be a year") };
        if (change.ContainsKey("driftStep"))
            cfg = cfg with { DriftStep = change["driftStep"] is JsonValue sv && sv.TryGetValue<string>(out var st) && Steps.Contains(st) ? st : throw new ArgumentException("driftStep must be 1m, 3m or 1y") };
        if (change.ContainsKey("marks"))
        {
            if (change["marks"] is not JsonArray arr || arr.Count is 0 or > 12) throw new ArgumentException("marks must be a list of 1 to 12 ages");
            cfg = cfg with { Marks = arr.Select(m => m is JsonValue v && v.TryGetValue<double>(out var a) && a == Math.Floor(a) && a is >= 1 and <= 100 ? (int)a : throw new ArgumentException("marks must be whole years from 1 to 100"))
                .Distinct().Order().ToList() };
        }
        return cfg;
    }

    /// <summary>The settings as kept and as the page and the app read them.</summary>
    public static JsonObject Json(TimeMachineSettings cfg) => new()
    {
        ["tiles"] = new JsonArray(cfg.Tiles.Select(t => (JsonNode)new JsonObject { ["id"] = t.Id, ["on"] = t.On }).ToArray()),
        ["from"] = cfg.From,
        ["to"] = cfg.To,
        ["leaveOut"] = new JsonArray(cfg.LeaveOut.Select(g => (JsonNode)g).ToArray()),
        ["services"] = cfg.Services,
        ["widen"] = cfg.Widen,
        ["driftFrom"] = cfg.DriftFrom,
        ["driftStep"] = cfg.DriftStep,
        ["marks"] = new JsonArray(cfg.Marks.Select(m => (JsonNode)m).ToArray()),
    };
}
