using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// Audio Time Machine (bug list item 610, TimeMachine.cs and TimeMachineRoutes.cs): Home's tiles and the album each
/// chooses, from the albums' release days and the plays, keeping to the owner's years and genres; the settings checked.
/// </summary>
public sealed class TimeMachineTests
{
    private static readonly CultureInfo En = CultureInfo.InvariantCulture;
    // The library's day, as the server keys it (turning over at 00:01).
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.Now.AddMinutes(-1));

    private static void Album(string music, string artist, string title, string date, string genre) =>
        Fixtures.Gen(Path.Combine(music, artist, title, "01.flac"), seconds: 1,
            tags: new Dictionary<string, object> { ["title"] = title + " 1", ["artist"] = artist, ["album"] = title, ["track"] = 1, ["date"] = date, ["genre"] = genre });

    private static string Iso(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    // The fixture library (Album One 1997, Hi Res 2020, Best Of undated) and five more: one out on this day 30 years
    // ago, a Christmas album out on this day too, one turning 40 in three days, and two from the 1960s.
    private static async Task<Session> Started()
    {
        var lib = Fixtures.MakeLibrary();
        Album(lib.Music, "Artist T", "Today Album", Iso(Today.AddYears(-30)), "Rock");
        Album(lib.Music, "Artist C", "Carols", Iso(Today.AddYears(-20)), "Christmas");
        Album(lib.Music, "Artist F", "Forty", Iso(Today.AddDays(3).AddYears(-40)), "Pop");
        Album(lib.Music, "Artist D", "Drift Sixty-Five", "1965-02-01", "Pop");
        Album(lib.Music, "Artist D", "Drift Sixty-Six", "1966-06-15", "Pop");
        var s = await Session.Started(lib: lib);
        await Session.Until(async () => (await s.Api("library-stats")).J.Num("albums") == 8, 30000, "the eight albums");
        return s;
    }

    private static async Task<JsonNode> Tile(Session s, string id) => (await s.Api("time-machine")).J["tiles"].Items().First(t => t.Str("id") == id)!;
    private static async Task<JsonNode> Pick(Session s, string tile)
    {
        var r = await s.Api("time-machine/pick?tile=" + tile);
        Assert.Equal(200, r.Status);
        return r.J;
    }

    [Test]
    public async Task Each_tile_chooses_by_its_rule_within_the_years_and_genres_kept_to()
    {
        await using var s = await Started();

        // The tiles, in their first order, all on; Christmas left out from the start.
        var tiles = (await s.Api("time-machine")).J["tiles"].Items().ToList();
        Assert.Equal(new[] { "otd", "turning", "drift", "ago", "spin" }, tiles.Select(t => t.Str("id")).ToArray());
        Assert.True(tiles.All(t => t.Bool("on") == true));
        Assert.Equal(1, (await Tile(s, "otd")).Num("count"));
        Assert.Equal(Today.ToString("d MMM", En), (await Tile(s, "otd")).Str("line"));
        var otd = await Pick(s, "otd");
        Assert.Equal("Today Album", otd["album"].Str("title"));
        Assert.Equal("Released " + Today.AddYears(-30).ToString("d MMMM yyyy", En), otd.Str("line"));

        // Turning: the album 40 in three days, the tile named for it.
        var turning = await Tile(s, "turning");
        Assert.Equal("Turning 40", turning.Str("label"));
        Assert.Equal(1, turning.Num("count"));
        var t = await Pick(s, "turning");
        Assert.Equal("Forty", t["album"].Str("title"));
        Assert.Equal("Turns 40 on " + Today.AddDays(3).ToString("dddd d MMMM", En), t.Str("line"));

        // Spin a Year: the years with albums (Best Of has none); the line is the album's year.
        var years = new HashSet<int> { 1997, 2020, Today.AddYears(-30).Year, Today.AddDays(3).AddYears(-40).Year, 1965, 1966 };
        Assert.Equal(years.Count, (await Tile(s, "spin")).Num("count"));
        var spin = await Pick(s, "spin");
        Assert.Equal(spin["album"].Num("year")!.Value.ToString(CultureInfo.InvariantCulture), spin.Str("line"));

        // Time Drift from 1965, a quarter at a time: the album in that quarter, then (none in the next) the first after it.
        Assert.Equal("Jan 1965", (await Tile(s, "drift")).Str("line"));
        var d1 = await Pick(s, "drift");
        Assert.Equal("Drift Sixty-Five", d1["album"].Str("title"));
        Assert.Equal("Time Drift · February 1965", d1.Str("line"));
        Assert.Equal("May 1965", (await Tile(s, "drift")).Str("line"));
        var d2 = await Pick(s, "drift");
        Assert.Equal("Drift Sixty-Six", d2["album"].Str("title"));
        Assert.Equal("Sep 1966", (await Tile(s, "drift")).Str("line"));
        // Started again: 1965 again.
        await s.Api("settings/time-machine", new { restart = true });
        Assert.Equal("Drift Sixty-Five", (await Pick(s, "drift"))["album"].Str("title"));
        // From 2019: Hi Res (2020, its year alone), then, none after it, back to the start.
        await s.Api("settings/time-machine", new { driftFrom = 2019 });
        var d3 = await Pick(s, "drift");
        Assert.Equal("Hi Res", d3["album"].Str("title"));
        Assert.Equal("Time Drift · 2020", d3.Str("line"));
        Assert.Equal("Back to the start · 2020", (await Pick(s, "drift")).Str("line"));

        // A Year Ago: nothing played yet; then Album One, played a year ago today.
        Assert.Equal(0, (await Tile(s, "ago")).Num("count"));
        Assert.Null((await Pick(s, "ago"))["album"]);
        var one = (await s.Api("library/albums?count=50")).J["albums"].Items().First(x => x.Str("title") == "Album One");
        var yearAgo = Today.AddYears(-1).ToDateTime(new TimeOnly(12, 0));
        s.Server.InsertPlay((long)one.Num("offset")!.Value, null, "Song 1", "Artist A", "Album One", "TEST", new DateTimeOffset(yearAgo).ToUnixTimeMilliseconds());
        Assert.Equal(1, (await Tile(s, "ago")).Num("count"));
        var ago = await Pick(s, "ago");
        Assert.Equal("Album One", ago["album"].Str("title"));
        Assert.Equal("You played it on " + Today.AddYears(-1).ToString("d MMMM yyyy", En), ago.Str("line"));

        // Christmas let back in: two albums today, and a tap again offers the other.
        await s.Api("settings/time-machine", new { leaveOut = Array.Empty<string>() });
        Assert.Equal(2, (await Tile(s, "otd")).Num("count"));
        var a = (await Pick(s, "otd"))["album"].Str("title");
        var b = (await Pick(s, "otd"))["album"].Str("title");
        Assert.NotEqual(a, b);

        // The years kept to: the 1960s alone. Nothing came out on this day then, and two years to spin.
        await s.Api("settings/time-machine", new { from = 1960, to = 1969 });
        Assert.Equal(0, (await Tile(s, "otd")).Num("count"));
        var none = await Pick(s, "otd");
        Assert.Null(none["album"]);
        Assert.StartsWith("No album came out on", none.Str("said"));
        Assert.Equal(2, (await Tile(s, "spin")).Num("count"));
    }

    [Test]
    public async Task The_settings_are_checked_and_kept()
    {
        await using var s = await Started();
        var st = (await s.Api("settings/time-machine")).J;
        Assert.Equal(new[] { "Christmas", "Holiday", "Spoken Word", "Comedy" }, st["settings"]!["leaveOut"].Items().Select(x => x!.GetValue<string>()).ToArray());
        Assert.Equal("3m", st["settings"].Str("driftStep"));
        Assert.Contains("Christmas", st["genres"].Items().Select(g => g.Str("name")));
        // Every album but Best Of knows its year; five know the day.
        Assert.Equal(5, st["days"].Num("known"));
        Assert.Equal(8, st["days"].Num("total"));

        foreach (var bad in new object[] { new { driftStep = "2w" }, new { from = 2000, to = 1990 }, new { marks = Array.Empty<int>() }, new { widen = "yes" }, new { from = 1500 } })
            Assert.Equal(400, (await s.Api("settings/time-machine", bad)).Status);

        // Tiles reordered and one switched off: the rest after them, on.
        var saved = (await s.Api("settings/time-machine", new { tiles = new object[] { new { id = "spin", on = false }, new { id = "otd", on = true } }, marks = new[] { 50, 10 } })).J;
        Assert.Equal(new[] { "spin", "otd", "turning", "drift", "ago" }, saved["settings"]!["tiles"].Items().Select(x => x.Str("id")).ToArray());
        Assert.False(saved["settings"]!["tiles"].Items().First().Bool("on"));
        Assert.Equal(new[] { "spin", "otd", "turning", "drift", "ago" }, (await s.Api("time-machine")).J["tiles"].Items().Select(x => x.Str("id")).ToArray());
        Assert.Equal(new[] { 10.0, 50.0 }, saved["settings"]!["marks"].Items().Select(x => x!.GetValue<double>()).ToArray());
        // Kept, and with the backup's settings.
        Assert.Equal("spin", s.Server.Setting("timeMachine")!["tiles"]![0].Str("id"));

        // No 40th to mark: the tile is "Turning" with none.
        var turning = (await s.Api("time-machine")).J["tiles"].Items().First(x => x.Str("id") == "turning");
        Assert.Equal("Turning", turning.Str("label"));
        Assert.Equal(0, turning.Num("count"));

        Assert.Equal(400, (await s.Api("time-machine/pick?tile=random")).Status);
        Assert.Equal(400, (await s.Api("time-machine/pick?tile=nope")).Status);
    }
}
