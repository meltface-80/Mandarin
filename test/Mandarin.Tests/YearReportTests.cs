using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// The year in music (item 683, Playback/ListenReport.cs, ListenReports.cs, ReportRoutes.cs): made by Report (POST
/// /api/stats/reports) for the year so far, shown and not kept until Save keeps it, then opened again or deleted (item
/// 718); nothing made by itself, the year's report due for Home from 24 December to 6 January until one is made; one
/// made 1 to 6 January covers the year just ended; the look follows the calendar's seasons, Halloween's 15 to 31 October (item 719).
/// </summary>
public sealed class YearReportTests
{
    private static long Ms(int y, int m, int d, int h = 12) => new DateTimeOffset(new DateTime(y, m, d, h, 0, 0, DateTimeKind.Local)).ToUnixTimeMilliseconds();

    [Test]
    public async Task Report_makes_the_year_so_far_keeps_it_and_opens_it_again()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var one = (long)(await s.Album("Album One"))!.Num("offset")!.Value;
        var t = Enumerable.Range(1, 3).Select(n => s.Server.Scalar("SELECT id FROM tracks WHERE album_id = $1 AND track_no = $2", one, n)).OfType<long>().ToList();
        var now = DateTimeOffset.Now;
        // The year it covers: this one, or 1 to 6 January the one just ended.
        var y = now.Month == 1 && now.Day <= 6 ? now.Year - 1 : now.Year;
        // Heard all through twice in it (on its first two days, at noon), and once the year before.
        foreach (var d in new[] { 1, 2 })
            for (var i = 0; i < 3; i++) s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($1, $2, 'Song', 'Artist A', 'Album One', 'z', $3, 600)",
                one, t[i], Ms(y, 1, d) + i * 600_000);
        s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($1, $2, 'Song', 'Artist A', 'Album One', 'z', $3, 600)", one, t[0], Ms(y - 1, 6, 1));

        // Made, shown and not kept (item 718).
        var made = (await s.Api("stats/reports", new JsonObject { ["keep"] = false })).J;
        Assert.Equal(y, made.Num("year"));
        Assert.Equal(60, made.Num("minutes"));
        var top = made["top_albums"]!.AsArray();
        Assert.Equal("Album One", top[0].Str("title"));
        Assert.Equal(2, top[0].Num("plays"));
        Assert.Equal(1.0, top[0].Num("gap_days"));
        var months = made["months"]!.AsArray().Select(m => m!.GetValue<long>()).ToArray();
        Assert.Equal(12, months.Length);
        Assert.Equal(60, months[0]);
        Assert.Equal(2, made.Num("streak"));
        Assert.Equal("afternoon", made.Str("part"));
        Assert.Equal(Ms(y, 1, 1, 0), made.Num("from"));
        Assert.Null(made["id"]);
        Assert.Empty((await s.Api("stats/reports")).J["reports"]!.AsArray());

        // Save: kept as it was made, listed and opened again.
        var id = (await s.Api("stats/reports/keep", made.AsObject().DeepClone())).J.Num("id")!.Value;
        var list = (await s.Api("stats/reports")).J;
        var kept = list["reports"]!.AsArray();
        Assert.Single(kept);
        Assert.Equal(id, kept[0].Num("id"));
        Assert.Equal(made.Str("title"), kept[0].Str("title"));
        Assert.Equal(made.Num("made"), kept[0].Num("made"));
        Assert.False(kept[0]!["auto"]!.GetValue<bool>());
        var again = (await s.Api($"stats/report?id={id}")).J;
        Assert.Equal(60, again.Num("minutes"));
        Assert.Equal(2, again.Num("streak"));
        Assert.Equal(404, (await s.Api("stats/report?id=99999")).Status);
        // What isn't a report isn't kept.
        Assert.Equal(400, (await s.Api("stats/reports/keep", new JsonObject { ["title"] = "Mine", ["year"] = y })).Status);
        Assert.Single((await s.Api("stats/reports")).J["reports"]!.AsArray());

        // The bin: deleted, gone from the list and no longer opened; deleted again, none.
        Assert.True((await s.Api("stats/reports/delete", new JsonObject { ["id"] = id })).J["ok"]!.GetValue<bool>());
        Assert.Empty((await s.Api("stats/reports")).J["reports"]!.AsArray());
        Assert.Equal(404, (await s.Api($"stats/report?id={id}")).Status);
        Assert.Equal(404, (await s.Api("stats/reports/delete", new JsonObject { ["id"] = id })).Status);

        // An older app's Report ({}): kept at once, as before.
        var old = (await s.Api("stats/reports", new JsonObject())).J;
        Assert.Equal(old.Num("id"), (await s.Api("stats/reports")).J["reports"]!.AsArray().Single().Num("id"));
    }

    [Test]
    public async Task Nothing_is_made_by_itself_and_the_year_s_report_is_due_from_24_December_until_one_is_made()
    {
        Needs.Server();
        await using var s = await Session.Started();
        var y = DateTimeOffset.Now.Year;
        async Task<JsonNode> At(long ms, bool make = false) => (await s.Server.Internal("/internal/jobs/year-report", new JsonObject { ["now"] = ms, ["make"] = make })).J;

        Assert.Null((await At(Ms(y, 12, 23)))["due"]);
        Assert.Equal($"Your {y} in music", (await At(Ms(y, 12, 24, 0))).Str("due"));
        Assert.Equal($"Your {y} in music", (await At(Ms(y, 12, 31, 23))).Str("due"));
        Assert.Equal($"Your {y} in music", (await At(Ms(y + 1, 1, 6))).Str("due"));
        Assert.Null((await At(Ms(y + 1, 1, 7)))["due"]);
        // A report made before 24 December leaves it due; one made on 26 December, not kept, ends it, to 6 January.
        await At(Ms(y, 12, 23), make: true);
        Assert.Equal($"Your {y} in music", (await At(Ms(y, 12, 24))).Str("due"));
        Assert.Null((await At(Ms(y, 12, 26), make: true))["due"]);
        Assert.Null((await At(Ms(y + 1, 1, 3)))["due"]);
        // The next year's is due again on its 24 December.
        Assert.Equal($"Your {y + 1} in music", (await At(Ms(y + 1, 12, 24))).Str("due"));
        // Nothing kept by itself, then or since.
        Assert.Empty((await s.Api("stats/reports")).J["reports"]!.AsArray());
    }

    [Test]
    public async Task The_look_follows_the_calendar_s_seasons_and_1_to_6_January_covers_the_year_just_ended()
    {
        Needs.Server();
        await using var s = await Session.Started();
        const int y = 2026;
        async Task<JsonNode> At(int m, int d) => (await s.Server.Internal("/internal/jobs/year-report", new JsonObject { ["now"] = Ms(y, m, d) })).J;
        var looks = new List<string>();
        foreach (var (m, d) in new[] { (1, 6), (1, 7), (2, 28), (3, 1), (5, 31), (6, 1), (8, 31), (9, 1), (10, 14), (10, 15), (10, 31), (11, 1), (11, 30), (12, 1) })
            looks.Add((await At(m, d)).Str("season")!);
        Assert.Equal("christmas|winter|winter|spring|spring|summer|summer|autumn|autumn|halloween|halloween|autumn|autumn|christmas", string.Join("|", looks));
        // 6 January: all of the year just ended; 7 January: this one, so far.
        var jan6 = await At(1, 6);
        Assert.Equal(y - 1, jan6.Num("year"));
        Assert.Equal(Ms(y - 1, 1, 1, 0), jan6.Num("from"));
        Assert.Equal(Ms(y, 1, 1, 0), jan6.Num("to"));
        var jan7 = await At(1, 7);
        Assert.Equal(y, jan7.Num("year"));
        Assert.Equal(Ms(y, 1, 1, 0), jan7.Num("from"));
        Assert.Equal(Ms(y, 1, 7), jan7.Num("to"));
    }
}
