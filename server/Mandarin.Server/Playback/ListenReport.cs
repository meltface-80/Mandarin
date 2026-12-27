// ListenReport.cs — the year in music (item 683): the stats page's numbers (ListenStats.cs) for the year a report
// covers, and what else the report's cards say. Made by Report on the stats page or Home's Stats tile, kept by Save
// (ListenReports.cs). Its look follows the day it is made, by the calendar's seasons (the server's clock):
//   christmas  1 December to 6 January
//   winter     7 January to the end of February
//   spring     March to May
//   summer     June to August
//   autumn     September to November, but for
//   halloween  15 to 31 October (item 719)
// It covers the year so far (1 January to the day it is made); one made 1 to 6 January covers all of the year just
// ended. On top of the stats page's numbers (minutes, albums, albums_through, genres, top_albums, genre_shares):
//   year, season, title  "Your 2026 in music" (christmas), "Your Halloween in music", else "Your autumn in music" and so on
//   made, from, to       when it was made, and the span it covers (ms; to the moment it was made)
//   months               the minutes of each month, January first (twelve)
//   streak               the most days in a row with something heard
//   day, part            when the most was heard: the day of the week ("sunday") and the part of the day
//                        (morning 5–12, afternoon 12–17, evening 17–22, night), by minutes; none with nothing heard
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

internal static class ListenReport
{
    /// <summary>The look of a report made on <paramref name="day"/> (local).</summary>
    public static string Season(DateTime day) => day.Month switch
    {
        12 => "christmas",
        1 when day.Day <= 6 => "christmas",
        1 or 2 => "winter",
        >= 3 and <= 5 => "spring",
        >= 6 and <= 8 => "summer",
        10 when day.Day >= 15 => "halloween",
        _ => "autumn",
    };

    /// <summary>The year a report made <paramref name="now"/> covers, and its span: the year so far; 1 to 6 January, all of the year just ended.</summary>
    public static (int Year, long From, long To) Span(DateTimeOffset now)
    {
        var local = now.ToLocalTime();
        var year = local.Month == 1 && local.Day <= 6 ? local.Year - 1 : local.Year;
        long Jan1(int y) => new DateTimeOffset(new DateTime(y, 1, 1, 0, 0, 0, DateTimeKind.Local)).ToUnixTimeMilliseconds();
        return (year, Jan1(year), year < local.Year ? Jan1(local.Year) : now.ToUnixTimeMilliseconds());
    }

    /// <summary>The report's title for its <paramref name="season"/> and <paramref name="year"/>.</summary>
    public static string Title(string season, int year) => season switch
    {
        "christmas" => $"Your {year} in music",
        "halloween" => "Your Halloween in music",
        _ => $"Your {season} in music",
    };

    private static readonly string[] Seasons = ["christmas", "winter", "spring", "summer", "autumn", "halloween"];

    /// <summary>Whether <paramref name="o"/>, sent back to be kept (item 718), is a report as Compute makes one: its year, season, title, when it was made and its months.</summary>
    public static bool Whole(JsonObject o) =>
        o["made"] is JsonValue m && m.TryGetValue<double>(out _) && o["year"] is JsonValue y && y.TryGetValue<double>(out _)
        && o["season"] is JsonValue s && s.TryGetValue<string>(out var season) && Seasons.Contains(season)
        && o["title"] is JsonValue t && t.TryGetValue<string>(out var title) && title.Length > 0 && o["months"] is JsonArray { Count: 12 };

    /// <summary>The report made <paramref name="now"/> from Listening History's <paramref name="rows"/> (oldest first).</summary>
    public static JsonObject Compute(IReadOnlyList<ListenHistory.Row> rows, DateTimeOffset now, ListenStats.Lookup lib)
    {
        var (year, from, to) = Span(now);
        var heard = rows.Where(r => r.Ts >= from && r.Ts <= to).ToList();
        var o = ListenStats.Compute(heard, from, lib);
        var season = Season(now.ToLocalTime().DateTime);
        o["year"] = year;
        o["season"] = season;
        o["title"] = Title(season, year);
        o["made"] = now.ToUnixTimeMilliseconds();
        o["from"] = from;
        o["to"] = to;

        var months = new double[12];
        var days = new Dictionary<DayOfWeek, double>();
        var parts = new Dictionary<string, double>();
        var dates = new SortedSet<DateOnly>();
        foreach (var r in heard)
        {
            var at = DateTimeOffset.FromUnixTimeMilliseconds(r.Ts).ToLocalTime();
            var secs = ListenStats.SecsOf(r, lib);
            months[at.Month - 1] += secs;
            days[at.DayOfWeek] = days.GetValueOrDefault(at.DayOfWeek) + secs;
            var part = Part(at.Hour);
            parts[part] = parts.GetValueOrDefault(part) + secs;
            dates.Add(DateOnly.FromDateTime(at.DateTime));
        }
        o["months"] = new JsonArray([.. months.Select(m => (JsonNode)ListenStats.Minutes(m))]);
        o["streak"] = Streak(dates);
        o["day"] = days.Count == 0 ? null : days.OrderByDescending(d => d.Value).ThenBy(d => d.Key).First().Key.ToString().ToLowerInvariant();
        o["part"] = parts.Count == 0 ? null : parts.OrderByDescending(p => p.Value).ThenBy(p => p.Key, StringComparer.Ordinal).First().Key;
        return o;
    }

    /// <summary>The part of the day an hour (0–23) is in.</summary>
    public static string Part(int hour) => hour switch
    {
        >= 5 and < 12 => "morning",
        >= 12 and < 17 => "afternoon",
        >= 17 and < 22 => "evening",
        _ => "night",
    };

    // The most days in a row among the days something was heard.
    private static int Streak(SortedSet<DateOnly> dates)
    {
        int best = 0, run = 0;
        DateOnly? last = null;
        foreach (var d in dates)
        {
            run = last is { } l && d.DayNumber - l.DayNumber == 1 ? run + 1 : 1;
            best = Math.Max(best, run);
            last = d;
        }
        return best;
    }
}
