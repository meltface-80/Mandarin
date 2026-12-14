using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// The Time Machine's tiles playing on (bug list item 621, TimeMachineRun.cs and Playback/TimeMachineRuns.cs): a tap of
/// Spin a Year, Time Drift, A Year Ago or Turning plays an album now and, each time the room's queue comes to its last
/// seconds, another by the tile's rule, until the room is stopped, something else is played, or the tile has none left.
/// A phone is the room: it says where it is in its queue as the app does (phone/state).
/// </summary>
public sealed class TimeMachineRunsTests
{
    private static readonly CultureInfo En = CultureInfo.InvariantCulture;
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.Now.AddMinutes(-1));
    private static string Iso(DateOnly d) => d.ToString("yyyy-MM-dd", En);

    private static void Album(string music, string artist, string title, string date) =>
        Fixtures.Gen(Path.Combine(music, artist, title, "01.flac"), seconds: 1,
            tags: new Dictionary<string, object> { ["title"] = title + " 1", ["artist"] = artist, ["album"] = title, ["track"] = 1, ["date"] = date, ["genre"] = "Rock" });

    // The fixture library (Album One 1997, Hi Res 2020, Best Of undated) and four more: two of 1971, one turning 25
    // tomorrow, one turning 40 in four days.
    private static async Task<(Session S, string Zone)> Started()
    {
        var lib = Fixtures.MakeLibrary();
        Album(lib.Music, "Artist S", "Spun A", "1971-03-01");
        Album(lib.Music, "Artist S", "Spun B", "1971-09-01");
        Album(lib.Music, "Artist T", "Twenty-Five", Iso(Today.AddDays(1).AddYears(-25)));
        Album(lib.Music, "Artist T", "Forty", Iso(Today.AddDays(4).AddYears(-40)));
        var s = await Session.Started(lib: lib);
        await Session.Until(async () => (await s.Api("library-stats")).J.Num("albums") == 7, 30000, "the seven albums");
        var zone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id")!;
        return (s, zone);
    }

    private static async Task<JsonNode> Tap(Session s, string zone, string tile)
    {
        var r = await s.Api("time-machine/play", new { tile, zone_or_output_id = zone });
        Assert.Equal(200, r.Status);
        return r.J;
    }

    // The phone at the last seconds of the last track of its queue, playing: where the room asks for more.
    private static async Task Low(Session s, string zone)
    {
        var q = (await s.Api("queue?zone=" + zone)).J;
        var n = q["items"].Items().Count() + q["history"].Items().Count();
        Assert.Equal(200, (await s.Api("phone/state", new { index = n - 1, position = 50, duration = 60, state = "playing", volume = 40 })).Status);
    }

    private static Task Said(Session s, string line, string what) =>
        Session.Until(() => Task.FromResult(s.Server.Logs.Any(l => l.Contains(line, StringComparison.Ordinal))), 15000, what);

    private static int Count(Session s, string line) => s.Server.Logs.Count(l => l.Contains(line, StringComparison.Ordinal));

    [Test]
    public async Task Spin_a_Year_plays_its_year_on_until_every_album_of_it_has_played_and_a_tap_again_spins_another()
    {
        var (s, zone) = await Started();
        await using var _ = s;
        await s.Api("settings/time-machine", new { from = 1971, to = 1971 });

        var first = await Tap(s, zone, "spin");
        Assert.Equal(1971, first.Num("year"));
        Assert.Equal("Spin a Year · 1971", first.Str("line"));
        var a = first["album"].Str("title")!;
        Assert.Contains(a, new[] { "Spun A", "Spun B" });
        var b = a == "Spun A" ? "Spun B" : "Spun A";

        // The queue nearly done: the year's other album on its end.
        await Low(s, zone);
        await Said(s, $"Spin a Year queued \"{b}\"", "the year's other album");
        // Done again: 1971 has no more, and the run ends.
        await Low(s, zone);
        await Said(s, "Spin a Year ended (Every album of 1971 has played)", "the run's end");

        // A tap again spins another year than the one playing, where there is another.
        await s.Api("settings/time-machine", new { from = 1971, to = 2020 });
        for (var i = 0; i < 4; i++)
        {
            var y1 = (await Tap(s, zone, "spin")).Num("year");
            var y2 = (await Tap(s, zone, "spin")).Num("year");
            Assert.NotEqual(y1, y2);
        }
    }

    [Test]
    public async Task Time_Drift_and_Turning_play_on_by_their_rules()
    {
        var (s, zone) = await Started();
        await using var _ = s;
        // Time Drift from 1971, a quarter at a time: Spun A (March), then, none in June to August, Spun B (September).
        await s.Api("settings/time-machine", new { driftFrom = 1971 });
        var d = await Tap(s, zone, "drift");
        Assert.Equal("Spun A", d["album"].Str("title"));
        Assert.Equal("Time Drift · March 1971", d.Str("line"));
        await Low(s, zone);
        await Said(s, "Time Drift queued \"Spun B\" by Artist S (Time Drift · September 1971)", "Time Drift's next album");

        // Turning: the soonest birthday first (25 tomorrow), then the next (40 in four days); then none left.
        var t = await Tap(s, zone, "turning");
        Assert.Equal("Twenty-Five", t["album"].Str("title"));
        Assert.Equal("Turns 25 tomorrow", t.Str("line"));
        Assert.Contains(s.Server.Logs, l => l.Contains("Time Drift ended (something else played)", StringComparison.Ordinal));
        await Low(s, zone);
        await Said(s, "Turning queued \"Forty\" by Artist T (Turns 40 on " + Today.AddDays(4).ToString("dddd d MMMM", En) + ")", "Turning's next album");
        await Low(s, zone);
        await Said(s, "Turning ended (Every album turning this month has played)", "Turning's end");
    }

    [Test]
    public async Task A_Year_Ago_plays_that_days_albums_in_the_order_played_and_nothing_until_a_year_of_plays()
    {
        var (s, zone) = await Started();
        await using var _ = s;
        long Ms(DateOnly day, int hour) => new DateTimeOffset(day.ToDateTime(new TimeOnly(hour, 0))).ToUnixTimeMilliseconds();
        async Task<long> Offset(string title) => (long)(await s.Album(title))!.Num("offset")!.Value;

        // No plays: nothing, and why.
        var none = await Tap(s, zone, "ago");
        Assert.Null(none["album"]);
        Assert.Equal("A Year Ago begins a year after Mandarin's first play", none.Str("said"));
        // Played first today: a year from today.
        s.Server.InsertPlay(await Offset("Spun A"), null, "Spun A 1", "Artist S", "Spun A", "TEST", Ms(Today, 9));
        var soon = await Tap(s, zone, "ago");
        Assert.Null(soon["album"]);
        Assert.Equal("A Year Ago begins on " + Today.AddYears(1).ToString("d MMMM yyyy", En) + ", a year after Mandarin's first play", soon.Str("said"));
        Assert.Equal(0, (await s.Api("time-machine")).J["tiles"].Items().First(x => x.Str("id") == "ago")!.Num("count"));

        // A year ago today: Hi Res at ten, Album One at noon, Hi Res again at two; and the day before, Spun B.
        var ago = Today.AddYears(-1);
        s.Server.InsertPlay(await Offset("Hi Res"), null, "Hi 1", "Artist B", "Hi Res", "TEST", Ms(ago, 10));
        s.Server.InsertPlay(await Offset("Album One"), null, "Song 1", "Artist A", "Album One", "TEST", Ms(ago, 12));
        s.Server.InsertPlay(await Offset("Hi Res"), null, "Hi 1", "Artist B", "Hi Res", "TEST", Ms(ago, 14));
        s.Server.InsertPlay(await Offset("Spun B"), null, "Spun B 1", "Artist S", "Spun B", "TEST", Ms(ago.AddDays(-1), 12));
        Assert.Equal(2, (await s.Api("time-machine")).J["tiles"].Items().First(x => x.Str("id") == "ago")!.Num("count"));
        var first = await Tap(s, zone, "ago");
        Assert.Equal("Hi Res", first["album"].Str("title"));
        Assert.Equal("You played it on " + ago.ToString("d MMMM yyyy", En), first.Str("line"));
        await Low(s, zone);
        await Said(s, "A Year Ago queued \"Album One\"", "the day's next album");
        await Low(s, zone);
        await Said(s, "A Year Ago ended (Everything played on " + ago.ToString("d MMMM yyyy", En) + " has played)", "the day played through");
    }

    [Test]
    public async Task A_run_ends_when_the_room_is_stopped_or_something_else_is_played()
    {
        var (s, zone) = await Started();
        await using var _ = s;
        await s.Api("settings/time-machine", new { from = 1971, to = 1971 });

        // Stopped: nothing more is queued when the queue next runs low.
        await Tap(s, zone, "spin");
        Assert.Equal(200, (await s.Api("control", new { zone_or_output_id = zone, command = "stop" })).Status);
        await Said(s, "Spin a Year ended (stopped)", "the run ended by Stop");
        await Low(s, zone);
        await Task.Delay(1500);
        Assert.Equal(0, Count(s, "Spin a Year queued"));

        // Something else played: the same.
        await Tap(s, zone, "spin");
        var one = (await s.Album("Album One"))!;
        Assert.Equal(200, (await s.Api("play", new { offset = one.Num("offset"), zone_or_output_id = zone, kind = "play_now" })).Status);
        await Said(s, "Spin a Year ended (something else played)", "the run ended by another play");
        await Low(s, zone);
        await Task.Delay(1500);
        Assert.Equal(0, Count(s, "Spin a Year queued"));

        // An album only queued after it is not something else played: the run goes on.
        await Tap(s, zone, "spin");
        Assert.Equal(200, (await s.Api("play", new { offset = one.Num("offset"), zone_or_output_id = zone, kind = "queue" })).Status);
        await Low(s, zone);
        await Said(s, "Spin a Year queued", "the run going on after an album queued");
    }
}
