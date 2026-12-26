using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// The year in music (item 683, Playback/ListenReport.cs, ListenReports.cs, ReportRoutes.cs): made by Report (POST
/// /api/stats/reports) for the year so far, kept and opened again; made by itself on 24 December once a year, ready for
/// Home until opened; one made 1 to 6 January covers the year just ended; the look follows the calendar's seasons.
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

        var made = (await s.Api("stats/reports", new JsonObject())).J;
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

        var list = (await s.Api("stats/reports")).J;
        var kept = list["reports"]!.AsArray();
        Assert.Single(kept);
        Assert.Equal(made.Num("id"), kept[0].Num("id"));
        Assert.Equal(made.Str("title"), kept[0].Str("title"));
        Assert.False(kept[0]!["auto"]!.GetValue<bool>());
        Assert.Null(list["ready"]);
        var again = (await s.Api($"stats/report?id={made.Num("id")}")).J;
        Assert.Equal(60, again.Num("minutes"));
        Assert.Equal(404, (await s.Api("stats/report?id=99999")).Status);
    }

    [Test]
    public async Task On_24_December_it_is_made_by_itself_once_and_ready_for_Home_until_opened()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var y = DateTimeOffset.Now.Year;
        s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES(NULL, NULL, 'So What', 'Miles Davis', 'Kind of Blue', 'z', $1, 600)", Ms(y, 3, 1));
        // Heard after 24 December: not in the report made then.
        s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES(NULL, NULL, 'Blue', 'Joni Mitchell', 'Blue', 'z', $1, 600)", Ms(y, 12, 25));
        async Task<JsonNode> Due(long ms) => (await s.Server.Internal("/internal/jobs/year-report", new JsonObject { ["now"] = ms })).J;

        Assert.Null((await Due(Ms(y, 12, 23)))["made"]);
        var id = (await Due(Ms(y, 12, 24, 0)))["made"]!.GetValue<long>();
        Assert.Null((await Due(Ms(y, 12, 24, 1)))["made"]);
        Assert.Null((await Due(Ms(y, 12, 27)))["made"]);
        var kept = (await s.Api("stats/reports")).J["reports"]!.AsArray();
        Assert.Single(kept);
        Assert.True(kept[0]!["auto"]!.GetValue<bool>());
        Assert.Equal($"Your {y} in music", kept[0].Str("title"));
        Assert.Equal("christmas", kept[0].Str("season"));
        // Ready for Home while the Christmas look lasts (the server's clock: today), until it is opened.
        var christmas = DateTimeOffset.Now.Month == 12;
        var list = (await s.Api("stats/reports")).J;
        if (christmas) Assert.Equal(id, list["ready"]!.GetValue<long>());
        else Assert.Null(list["ready"]);
        var r = (await s.Api($"stats/report?id={id}")).J;
        Assert.Equal(10, r.Num("minutes"));
        Assert.Equal(1, r.Num("streak"));
        Assert.Equal(new DateTime(y, 3, 1).DayOfWeek.ToString().ToLowerInvariant(), r.Str("day"));
        Assert.Null((await s.Api("stats/reports")).J["ready"]);
    }

    [Test]
    public async Task The_look_follows_the_calendar_s_seasons_and_1_to_6_January_covers_the_year_just_ended()
    {
        Needs.Server();
        await using var s = await Session.Started();
        const int y = 2026;
        async Task<JsonNode> At(int m, int d) => (await s.Server.Internal("/internal/jobs/year-report", new JsonObject { ["now"] = Ms(y, m, d) })).J;
        var looks = new List<string>();
        foreach (var (m, d) in new[] { (1, 6), (1, 7), (2, 28), (3, 1), (5, 31), (6, 1), (8, 31), (9, 1), (11, 30), (12, 1) })
            looks.Add((await At(m, d)).Str("season")!);
        Assert.Equal("christmas|winter|winter|spring|spring|summer|summer|autumn|autumn|christmas", string.Join("|", looks));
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
