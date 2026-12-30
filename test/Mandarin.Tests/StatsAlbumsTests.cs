using System.IO.Compression;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.Sqlite;

namespace Mandarin.Tests;

/// <summary>
/// The stats' own database (bug list item 743, Playback/StatsAlbums.cs): an album heard keeps its entry in stats.db,
/// its names, tracks and cover with it, whatever leaves the library; one already gone when its entry is made gets the
/// cover of the library's album of the same artist and title, else MusicBrainz's (the Cover Art Archive), asked once; an
/// id the library has since given another album is not that album; stats.db goes into a backup with the database and
/// comes back with it.
/// </summary>
public sealed class StatsAlbumsTests
{
    private static List<Dictionary<string, object?>> Kept(string data, string sql)
    {
        var file = Path.Combine(data, "stats.db");
        if (!File.Exists(file)) return [];
        using var c = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString());
        c.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = sql;
        using var r = cmd.ExecuteReader();
        var rows = new List<Dictionary<string, object?>>();
        while (r.Read())
        {
            var row = new Dictionary<string, object?>();
            for (int i = 0; i < r.FieldCount; i++) row[r.GetName(i)] = r.IsDBNull(i) ? null : r.GetValue(i);
            rows.Add(row);
        }
        return rows;
    }

    private static void Write(string data, string sql)
    {
        using var c = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = Path.Combine(data, "stats.db"), Pooling = false }.ToString());
        c.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = sql;
        cmd.ExecuteNonQuery();
    }

    private static string? From(string data, long library) =>
        Kept(data, $"SELECT art_from FROM albums WHERE library = {library}").FirstOrDefault()?["art_from"] as string;

    // A cover's colour, its one pixel's red, green and blue.
    private static async Task<byte[]> Colour(Session s, string key, string dir)
    {
        var got = await Bytes.Get(s.Base + "/api/image/" + key + "?size=300", s.H);
        Assert.True(got.Status == 200, $"the cover {key}: {got.Status}");
        Directory.CreateDirectory(dir);
        var jpg = Path.Combine(dir, key + ".jpg"); var raw = Path.Combine(dir, key + ".rgb");
        await File.WriteAllBytesAsync(jpg, got.Body);
        Fixtures.Run(["-y", "-loglevel", "error", "-i", jpg, "-vf", "scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", raw]);
        return await File.ReadAllBytesAsync(raw);
    }

    private static bool Red(byte[] p) => p.Length == 3 && p[0] > 200 && p[1] < 60 && p[2] < 60;
    private static bool Blue(byte[] p) => p.Length == 3 && p[0] < 60 && p[1] < 60 && p[2] > 200;

    [Test]
    public async Task An_album_gone_from_the_library_keeps_its_names_cover_and_plays_in_the_stats_and_the_history()
    {
        Needs.Server(); Needs.Ffmpeg();
        var lib = Fixtures.MakeLibrary();
        await using var s = await Session.Started(new Dictionary<string, object?> { ["statsAlbums"] = true }, lib);
        var one = (long)(await s.Album("Album One"))!.Num("offset")!.Value;
        var tracks = Enumerable.Range(1, 3).Select(n => (long)s.Server.Scalar("SELECT id FROM tracks WHERE album_id = $1 AND track_no = $2", one, n)!).ToList();
        var now = DateTimeOffset.Now.ToUnixTimeMilliseconds();
        // Heard all through twice in one sitting: two plays, counted from its tracks.
        for (var i = 0; i < 6; i++)
            s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($1, $2, $3, 'Artist A', 'Album One', 'z', $4, 240)",
                one, tracks[i % 3], $"Song {i % 3 + 1}", now - (30 - 4 * i) * 60_000L);
        var before = (await s.Api("stats")).J["top_albums"]!.AsArray().Single()!;
        Assert.Equal(one, before.Num("offset"));
        Assert.Equal(2, before.Num("plays"));
        Assert.StartsWith("al-", before.Str("image_key"));
        await Session.Until(() => Task.FromResult(From(lib.Data, one) == "library"), 30000, "Album One's entry, its cover with it");

        // Its folder gone, and let go: the album leaves the library.
        var gone = Path.Combine(lib.Music, "Artist A");
        Directory.Delete(gone, true);
        Assert.Equal(200, (await s.Api("library/rescan", new { force = true })).Status);
        await Session.Until(async () => (await s.Api("status")).Json?["scan"]?["running"]?.GetValue<bool>() != true, 30000, "the scan");
        Assert.Equal(200, (await s.Api("library/forget-folder", new { dir = gone })).Status);
        Assert.Null(await s.Album("Album One"));

        var after = (await s.Api("stats")).J["top_albums"]!.AsArray().Single()!;
        Assert.Equal("Album One", after.Str("title"));
        Assert.Equal("Artist A", after.Str("artist"));
        Assert.Null(after["offset"]);
        Assert.Equal(2, after.Num("plays"));   // its tracks kept with it: still two times all through, not one sitting
        var key = after.Str("image_key")!;
        Assert.StartsWith("st-", key);
        Assert.True(Red(await Colour(s, key, Path.Combine(lib.Root, "seen"))), "its own red cover, kept");
        var entry = (await s.Api("history")).J["entries"]!.AsArray()[0]!;
        Assert.Equal(("album", "Album One", "Artist A", key), (entry.Str("kind"), entry.Str("title"), entry.Str("artist"), entry.Str("image_key")));
        Assert.Null(entry["offset"]);
    }

    [Test]
    public async Task An_album_already_gone_gets_the_librarys_cover_of_the_same_album_else_MusicBrainzs_asked_once_and_a_reused_id_is_not_that_album()
    {
        Needs.Server(); Needs.Ffmpeg();
        var lib = Fixtures.MakeLibrary();
        var blue = Path.Combine(lib.Root, "blue.jpg");
        Fixtures.Run(["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=500x500", "-frames:v", "1", blue]);
        var asked = new System.Collections.Concurrent.ConcurrentQueue<string>();
        await using var mb = await FakeServer.Start(async ctx =>
        {
            var path = ctx.Request.Path.Value ?? "";
            if (path == "/mb/release/")
            {
                var q = ctx.Request.Query["query"].ToString();
                asked.Enqueue(q);
                var hit = q.Contains("Far and Wide", StringComparison.Ordinal)
                    ? new JsonArray(new JsonObject { ["title"] = "Far and Wide", ["release-group"] = new JsonObject { ["id"] = "rg-far" }, ["artist-credit"] = new JsonArray(new JsonObject { ["name"] = "The Pineapple Thief" }) })
                    : [];
                ctx.Response.ContentType = "application/json";
                await ctx.Response.WriteAsync(new JsonObject { ["releases"] = hit }.ToJsonString());
            }
            else if (path == "/caa/release-group/rg-far")
            {
                ctx.Response.ContentType = "application/json";
                await ctx.Response.WriteAsync("""{"images":[{"front":true}]}""");
            }
            else if (path == "/caa/release-group/rg-far/front-500")
            {
                ctx.Response.ContentType = "image/jpeg";
                await ctx.Response.Body.WriteAsync(await File.ReadAllBytesAsync(blue));
            }
            else ctx.Response.StatusCode = 404;
        });
        await using var s = await Session.Started(new Dictionary<string, object?> { ["statsAlbums"] = true, ["mbBaseUrl"] = mb.Base + "/mb", ["coverartBaseUrl"] = mb.Base + "/caa" }, lib);
        var one = (long)(await s.Album("Album One"))!.Num("offset")!.Value;
        var now = DateTimeOffset.Now.ToUnixTimeMilliseconds();
        void Heard(long album, string artist, string title, double minutesAgo) =>
            s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($1, NULL, 'T', $2, $3, 'z', $4, 240)",
                album, artist, title, now - (long)(minutesAgo * 60_000));
        // Gone before this server kept entries: one the library has another copy of, one MusicBrainz knows, one nobody does;
        // and Album One's id under another album's names (an id given again since).
        Heard(900001, "Artist A", "Album One", 400);
        Heard(900002, "The Pineapple Thief", "Far and Wide", 300);
        Heard(900003, "Nobody", "Nowhere Album", 200);
        Heard(one, "Someone Else", "Someone Else's Album", 100);
        await s.Api("stats");
        await Session.Until(() => Task.FromResult(From(lib.Data, 900001) == "match" && From(lib.Data, 900002) == "caa" && From(lib.Data, 900003) == "none"), 30000,
            "the covers looked for");

        var top = (await s.Api("stats?period=all")).J["top_albums"]!.AsArray();
        JsonNode Named(string title) => top.Single(a => a.Str("title") == title)!;
        Assert.True(Red(await Colour(s, Named("Album One").Str("image_key")!, Path.Combine(lib.Root, "seen"))), "the library's Album One's cover");
        Assert.Null(Named("Album One")["offset"]);
        Assert.True(Blue(await Colour(s, Named("Far and Wide").Str("image_key")!, Path.Combine(lib.Root, "seen"))), "the Cover Art Archive's");
        Assert.Null(Named("Nowhere Album")["image_key"]);
        Assert.Null(Named("Someone Else's Album")["offset"]);
        Assert.Null(Named("Someone Else's Album")["image_key"]);
        Assert.DoesNotContain(top, a => a.Num("offset") == one);

        // Another pass, and another album asked about after Nowhere Album in it: MusicBrainz asked about Nowhere Album once.
        Heard(900004, "Somebody", "Later Album", 50);
        await s.Api("stats");
        await Session.Until(() => Task.FromResult(From(lib.Data, 900004) == "none"), 30000, "Later Album looked for");
        Assert.Equal(1, asked.Count(q => q.Contains("Nowhere Album", StringComparison.Ordinal)));
    }

    [Test]
    public async Task The_stats_database_goes_into_a_backup_with_the_database_and_comes_back_with_it()
    {
        Needs.Server(); Needs.Ffmpeg();
        var lib = Fixtures.MakeLibrary();
        await using var s = await Session.Started(lib: lib);
        await s.Api("stats");
        Write(lib.Data, """
            INSERT INTO albums(library, ntitle, title, artist, genres, updated) VALUES(900009, 'kept only', 'Kept Only', 'Nobody', '["Marker"]', 1)
            """);
        await s.Reauth();
        var made = await s.Api("backup/save", new { include = new[] { "database" } });
        Assert.True(made.Status == 200, made.Text);
        var id = made.J["backup"].Str("id")!;
        var got = await Bytes.Get(s.Base + "/api/backup/download/" + id, s.H);
        var names = new List<string>();
        await using (var tar = new System.Formats.Tar.TarReader(new GZipStream(new MemoryStream(got.Body), CompressionMode.Decompress)))
            while (await tar.GetNextEntryAsync() is { } e) names.Add(e.Name);
        Assert.Contains("stats.db", names);

        Write(lib.Data, "UPDATE albums SET genres = '[\"Changed\"]' WHERE library = 900009");
        var boot = (string?)(await Http.Get(s.Base + "/server-info")).Json?["boot"];
        s.Server.CloseDb();
        var r = await s.Api("backup/restore/" + id, new { include = new[] { "database" } });
        Assert.True(r.Status == 200, r.Text);
        await Session.Until(async () =>
        {
            try { return (string?)(await Http.Get(s.Base + "/server-info")).Json?["boot"] is { } b && b != boot; }
            catch (HttpRequestException) { return false; }
        }, 30000, "the server started again");
        Assert.Equal("[\"Marker\"]", Kept(lib.Data, "SELECT genres FROM albums WHERE library = 900009").Single()["genres"]);
        Assert.Single(Directory.GetFiles(Path.Combine(lib.Data, "backups"), "stats-before-restore-*.db"));
    }
}
