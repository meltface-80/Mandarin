using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// The stats page (item 681, Playback/ListenStats.cs, GET /api/stats): from Listening History, this year's or all of it,
/// the minutes heard, the different albums, the times an album was heard all through in one sitting, the parent genres
/// heard and their shares of the minutes (adding up to 100), and the most listened albums; a streamed album by its names.
/// </summary>
public sealed class StatsTests
{
    [Test]
    public async Task This_year_s_numbers_and_all_of_them_from_the_history()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var one = (long)(await s.Album("Album One"))!.Num("offset")!.Value;
        var hi = (long)(await s.Album("Hi Res"))!.Num("offset")!.Value;
        List<long> Tracks(long album) =>
            [.. Enumerable.Range(1, 3).Select(n => s.Server.Scalar("SELECT id FROM tracks WHERE album_id = $1 AND track_no = $2", album, n)).OfType<long>()];
        var oneT = Tracks(one);
        var hiT = Tracks(hi);
        Assert.Equal(3, oneT.Count);
        Assert.Equal(2, hiT.Count);
        var now = DateTimeOffset.Now;
        var yearStart = new DateTimeOffset(now.Year, 1, 1, 0, 0, 0, now.Offset);
        var lastYear = yearStart.AddDays(-1).ToUnixTimeMilliseconds();
        // This year's plays within the year, run on its first day too.
        var anchor = now - yearStart < TimeSpan.FromDays(1) ? yearStart.AddDays(1) : now;
        long Ago(double minutes) => anchor.AddMinutes(-minutes).ToUnixTimeMilliseconds();
        void Heard(long? album, long? track, string title, string artist, string albumTitle, long ts, double? secs) =>
            s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($1, $2, $3, $4, $5, 'z', $6, $7)",
                album, track, title, artist, albumTitle, ts, secs);
        // Album One all through (4 minutes a track), then two of its tracks again: one time through.
        for (var i = 0; i < 3; i++) Heard(one, oneT[i], "Song", "Artist A", "Album One", Ago(300 - 4 * i), 240);
        for (var i = 0; i < 2; i++) Heard(one, oneT[i], "Song", "Artist A", "Album One", Ago(120 - 4 * i), 240);
        // Hi Res all through (5 minutes a track): a second time through.
        for (var i = 0; i < 2; i++) Heard(hi, hiT[i], "Hi", "Artist B", "Hi Res", Ago(60 - 5 * i), 300);
        // A streamed album (no library album, no genre), two tracks of 10 minutes: one album more, no time through.
        for (var i = 0; i < 2; i++) Heard(null, null, "So What", "Miles Davis", "Kind of Blue", Ago(45 - 10 * i), 600);
        // Album One's third track alone, kept before its length was (the library's: 3 seconds).
        Heard(one, oneT[2], "Song 3", "Artist A", "Album One", Ago(20), null);
        // Last year: 100 minutes of Album One, in All time only.
        Heard(one, oneT[0], "Song 1", "Artist A", "Album One", lastYear, 6000);

        var year = (await s.Api("stats")).J;
        Assert.Equal("year", year.Str("period"));
        Assert.Equal(now.Year, year.Num("year"));
        // 5 × 240 + 3 (Album One) + 600 (Hi Res) + 1200 (Kind of Blue) = 3003 seconds: 50 minutes.
        Assert.Equal(50, year.Num("minutes"));
        Assert.Equal(3, year.Num("albums"));
        Assert.Equal(2, year.Num("albums_through"));
        Assert.Equal(2, year.Num("genres"));
        // One play each (Album One's later sittings didn't hear it all through): the most recently played first (item 682).
        var top = year["top_albums"]!.AsArray();
        Assert.Equal("Kind of Blue|Hi Res|Album One", string.Join("|", top.Select(a => a.Str("title"))));
        Assert.Null(top[0]!["offset"]);
        Assert.Equal("Miles Davis", top[0].Str("artist"));
        Assert.Equal(1, top[0].Num("plays"));
        Assert.Equal(one, top[2].Num("offset"));
        Assert.Equal(20, top[2].Num("minutes"));
        Assert.Equal(1, top[2].Num("plays"));
        Assert.Equal(3, top[2].Num("sittings"));
        // Rock 1203 seconds, Jazz 600: 67% and 33%, adding up to 100.
        var shares = year["genre_shares"]!.AsArray();
        Assert.Equal("Rock|Jazz", string.Join("|", shares.Select(g => g.Str("title"))));
        Assert.Equal([67.0, 33.0], shares.Select(g => g.Num("percent")!.Value).ToArray());

        var all = (await s.Api("stats?period=all")).J;
        Assert.Equal("all", all.Str("period"));
        Assert.Equal(150, all.Num("minutes"));
        Assert.Equal(3, all.Num("albums"));
        Assert.Equal(lastYear, all.Num("since"));
        Assert.Equal(120, all["top_albums"]!.AsArray().Single(a => a.Str("title") == "Album One").Num("minutes"));
        Assert.Equal([92.0, 8.0], all["genre_shares"]!.AsArray().Select(g => g.Num("percent")!.Value).ToArray());
        // Stats is one of Home's rows, the last, on.
        var rows = (await s.Api("settings/home-rows")).J["rows"]!.AsArray();
        Assert.Equal("stats", rows[^1].Str("id"));
        Assert.True(rows[^1]!["on"]!.GetValue<bool>());
    }

    [Test]
    public async Task The_most_listened_albums_are_the_ten_most_played_end_to_end_equal_plays_the_more_often_played_then_the_latest()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var one = (long)(await s.Album("Album One"))!.Num("offset")!.Value;
        var hi = (long)(await s.Album("Hi Res"))!.Num("offset")!.Value;
        List<long> Tracks(long album) =>
            [.. Enumerable.Range(1, 3).Select(n => s.Server.Scalar("SELECT id FROM tracks WHERE album_id = $1 AND track_no = $2", album, n)).OfType<long>()];
        var oneT = Tracks(one);
        var hiT = Tracks(hi);
        var now = DateTimeOffset.Now;
        long Ago(double days, double minutes = 0) => now.AddDays(-days).AddMinutes(minutes).ToUnixTimeMilliseconds();
        void Heard(long? album, long? track, string artist, string albumTitle, long ts, double secs) =>
            s.Server.Exec("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($1, $2, 'T', $3, $4, 'z', $5, $6)",
                album, track, artist, albumTitle, ts, secs);
        void Through(long album, List<long> tracks, string artist, string title, double days)
        {
            for (var i = 0; i < tracks.Count; i++) Heard(album, tracks[i], artist, title, Ago(days, 4 * i), 240);
        }
        // Album One heard through twice, three days apart, long ago; Hi Res twice, thirty days apart, the second lately,
        // and one track of it again (not all through: no play). Equal plays: Album One, the more often played, first.
        Through(one, oneT, "Artist A", "Album One", 40);
        Through(one, oneT, "Artist A", "Album One", 37);
        Through(hi, hiT, "Artist B", "Hi Res", 32);
        Through(hi, hiT, "Artist B", "Hi Res", 2);
        Heard(hi, hiT[0], "Artist B", "Hi Res", Ago(1), 240);
        // An album no longer in the library (by its names): each sitting a play, two, sixty days apart.
        Heard(null, null, "Miles Davis", "Kind of Blue", Ago(70), 600);
        Heard(null, null, "Miles Davis", "Kind of Blue", Ago(10), 600);
        // Nine heard once each, the older ones longer: one play each, the latest first, whatever the minutes.
        for (var n = 1; n <= 9; n++) Heard(null, null, "Various", $"Once {n}", Ago(3 + n), 600 * n);

        var top = (await s.Api("stats?period=all")).J["top_albums"]!.AsArray();
        Assert.Equal("Album One|Hi Res|Kind of Blue|Once 1|Once 2|Once 3|Once 4|Once 5|Once 6|Once 7", string.Join("|", top.Select(a => a.Str("title"))));
        Assert.Equal([2.0, 2.0, 2.0, 1.0], top.Take(4).Select(a => a.Num("plays")!.Value).ToArray());
        Assert.Equal(3, top[1].Num("sittings"));
    }
}
