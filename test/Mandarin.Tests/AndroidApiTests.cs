using Microsoft.Data.Sqlite;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Tests;

/// <summary>
/// The answers the Android app's typed client reads (stage N1 of old/plan-android-native.md),
/// as this server gives them on the suite's own library: test/golden/android-api.json, each with the
/// path it was asked by, which the app's own tests answer its client with (android/core, LibraryTest). A change to any of them fails here until the file is
/// written again, so the app is told: MANDARIN_GOLDEN_WRITE=1 writes it (then this passes), never CI.
/// What changes from run to run is kept as a placeholder: the cover keys (made from the files' times)
/// and the day; the album of the day, the day's pick of the library's, as the list's first.
/// </summary>
public sealed partial class AndroidApiTests
{
    private static readonly string FilePath = Path.Combine(ServerProcess.Root, "test", "golden", "android-api.json");

    /// <summary>Each answer by name, as asked.</summary>
    private static readonly (string Name, string Path)[] Asked =
    [
        ("albums", "/api/library/albums?count=60"),
        ("album", "/api/album?offset={first}"),
        ("artists", "/api/artists"),
        ("artist_albums", "/api/artist-albums?artist=Artist%20A"),
        ("search", "/api/search?q=album"),
        ("home_rows", "/api/settings/home-rows"),
        ("home_history", "/api/home/history"),
        ("home_unplayed", "/api/home/unplayed"),
        ("home_album_of_the_day", "/api/home/album-of-the-day?keep=1"),
        // Home's other rows (bug list item 57).
        ("smart_picks", "/api/smart-picks"),
        // Its Why these picks and Tune (item 550; core's PicksTune.kt).
        ("smart_picks_why", "/api/smart-picks/why"),
        ("smart_picks_tune", "/api/smart-picks/tune"),
        ("genre_parents", "/api/filters/parents"),   // the Genres screen's families (item 673)
        ("favourites", "/api/favourites"),
        ("listen_later", "/api/listen-later"),
        ("pick_unheard", "/api/pick-unheard"),
        // Audio Time Machine's tiles and its settings (items 610 and 611; core's TimeMachine.kt).
        ("time_machine", "/api/time-machine"),
        ("time_machine_settings", "/api/settings/time-machine"),
    ];

    [GeneratedRegex("^al-\\d+-[0-9a-f]+$")]
    private static partial Regex ImageKey();

    // The server's day is unpadded ("2026-11-2", library.dayKey), so a day or month under 10 is one figure.
    [GeneratedRegex("^\\d{4}-\\d{1,2}-\\d{1,2}$")]
    private static partial Regex Day();

    // On This Day's line is today's day and month ("11 December").
    [GeneratedRegex("^\\d{1,2} [A-Z][a-z]+$")]
    private static partial Regex DayAndMonth();

    [GeneratedRegex("^/api/image/al-\\d+-[0-9a-f]+\\?size=\\d+$")]
    private static partial Regex ImageUrl();

    // What differs from run to run, made the same.
    private static JsonNode? Steady(JsonNode? n, string? key = null)
    {
        switch (n)
        {
            case JsonObject o:
                var c = new JsonObject();
                foreach (var (k, v) in o) c[k] = Steady(v, k);
                return c;
            case JsonArray a:
                return new JsonArray(a.Select(v => Steady(v)).ToArray());
            case JsonValue v when v.TryGetValue<string>(out var s):
                if (key == "image_key" && ImageKey().IsMatch(s)) return "<image_key>";
                if (key == "day" && Day().IsMatch(s)) return "<day>";
                if (key == "line" && DayAndMonth().IsMatch(s)) return "<day and month>";
                if (key == "image" && ImageUrl().IsMatch(s)) return "<image>";
                return s;
            default:
                return n?.DeepClone();
        }
    }

    [Test]
    public async Task The_answers_the_Android_app_reads_are_as_it_was_told()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await LibraryServer.Start(Fixtures.MakeLibrary());
        var first = (await s.Albums()).First(a => a.Str("title") == "Album One")["offset"]!.ToJsonString();
        // Smart Picks (item 550) are albums on Qobuz or Tidal, made against ListenBrainz (test/smart-picks.test.js); with no
        // service here none are made, so today's two are put in as a build leaves them, once the first build has ended.
        for (var i = 0; i < 150 && (await s.GetJ("/api/smart-picks"))!["building"]!.GetValue<bool>(); i++) await Task.Delay(200);
        var today = (await s.GetJ("/api/smart-picks"))!["day"]!.GetValue<string>();
        using (var db = new SqliteConnection("Data Source=" + Path.Combine(s.Server.DataDir, "musicd.db") + ";Pooling=False"))
        {
            db.Open();
            foreach (var (rank, artist, album, title) in new[] { (1, "Labradford", "3001", "Mi Media Naranja"), (2, "Stars of the Lid", "3002", "Tired Sounds") })
            {
                using var cmd = db.CreateCommand();
                cmd.CommandText = "INSERT INTO smart_daily(day, rank, artist, canon, mbid, service, album, title, image, reason, seeds) VALUES($d, $r, $a, $c, NULL, 'qobuz', $al, $t, NULL, 'Because you play Artist A', '[\"Artist A\"]')";
                cmd.Parameters.AddWithValue("$d", today); cmd.Parameters.AddWithValue("$r", rank); cmd.Parameters.AddWithValue("$a", artist);
                cmd.Parameters.AddWithValue("$c", artist.ToLowerInvariant()); cmd.Parameters.AddWithValue("$al", album); cmd.Parameters.AddWithValue("$t", title);
                cmd.ExecuteNonQuery();
            }
            // And their Why, as the build keeps it (PickWhy.cs): a seed played, one owned and not found, one next in line.
            using var why = db.CreateCommand();
            why.CommandText = "INSERT INTO cache(ns, key, value, ts) VALUES('smart-why', 'why', $v, $t)";
            why.Parameters.AddWithValue("$v", """
                {"day":"x","at":1764322200000,"slots":[["Rock",1]],"seeds":[
                 {"name":"Artist A","genre":"Rock","decade":"1960s","via":"listening","score":1.2,"albumPlays":2,"recentPlays":1,"tracks":3,"hub":true,"albums":[{"title":"Album One","plays":2}],"used":true},
                 {"name":"Artist B","genre":"Jazz","decade":"unknown","via":"owned","score":0.5,"albumPlays":0,"recentPlays":0,"tracks":0,"hub":false,"albums":[],"used":false}],
                 "left":[{"name":"Various","score":0.1,"hub":false}],"picks":[{"artist":"Labradford","seeds":["Artist A"]}],
                 "tuned":["Adventure: Near"],"numbers":{"halfLifeDays":90,"track":0.1,"hub":0.25,"minShare":0.05}}
                """);
            why.Parameters.AddWithValue("$t", DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
            why.ExecuteNonQuery();
        }
        var got = new JsonObject();
        foreach (var (name, asked) in Asked)
        {
            var path = asked.Replace("{first}", first, StringComparison.Ordinal);
            got[name] = new JsonObject { ["path"] = path, ["answer"] = Steady(await s.GetJ(path)) };
        }
        // The album of the day is the day's pick: one of the library's albums, as the list has it, kept as its first.
        var list = got["albums"]!["answer"]!["albums"]!.AsArray();
        var day = got["home_album_of_the_day"]!["answer"]!.AsObject();
        Assert.True(list.Any(a => JsonNode.DeepEquals(a, day["album"])), "the album of the day is one of the library's, as the list has it");
        day["album"] = list[0]!.DeepClone();
        // Random Album's choice likewise: any of the library's, kept as its first.
        var picked = got["pick_unheard"]!["answer"]!.AsObject();
        Assert.True(list.Any(a => JsonNode.DeepEquals(a, picked["album"])), "Random Album's choice is one of the library's, as the list has it");
        picked["album"] = list[0]!.DeepClone();
        // Smart Picks kept by album name.
        var picks = got["smart_picks"]!["answer"]!["picks"]!.AsArray();
        var sorted = picks.OrderBy(p => p!["album"]!.GetValue<string>(), StringComparer.Ordinal).Select(p => p!.DeepClone()).ToArray();
        got["smart_picks"]!["answer"]!["picks"] = new JsonArray(sorted);
        var text = got.ToJsonString(new JsonSerializerOptions { WriteIndented = true }) + "\n";
        if (Environment.GetEnvironmentVariable("MANDARIN_GOLDEN_WRITE") == "1")
        {
            File.WriteAllText(FilePath, text);
            return;
        }
        Assert.True(File.Exists(FilePath), "test/golden/android-api.json: written with MANDARIN_GOLDEN_WRITE=1");
        var want = JsonNode.Parse(File.ReadAllText(FilePath))!.AsObject();
        foreach (var (name, _) in Asked)
            Assert.True(JsonNode.DeepEquals(want[name], got[name]),
                $"{name} has changed: the Android app reads it (android/core). Write the file again (MANDARIN_GOLDEN_WRITE=1) and see LibraryTest.\nnow: {got[name]?.ToJsonString()}\nwas: {want[name]?.ToJsonString()}");
    }
}
