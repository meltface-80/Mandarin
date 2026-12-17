namespace Mandarin.Tests;

/// <summary>
/// The conversions' cache (bug list item 643): a file sent as it is made, with its length (a DSF made from PCM),
/// asked for from a byte no number holds is "not satisfiable" (Transcoder.Follow.cs), and for its last bytes past any
/// number, the whole of it, as a file kept is; never the server's error. Kept, the DSF is counted in /api/health's
/// cache as it is in the pruning (Transcoder.Stats.cs).
/// </summary>
public sealed class TranscodeCacheTests
{
    [Test]
    public async Task A_range_no_number_holds_is_answered_not_failed()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        await Session.Until(async () => (await s.Api("library-stats")).J.Num("albums") == 3, 30000, "the library");
        var song = s.Server.Rows("SELECT * FROM tracks WHERE title = $1", "Song 1")[0];
        var url = s.Base + $"/stream/t{song["id"]}.d64.dsf";
        const string huge = "99999999999999999999";
        // Asked for before it is made: sent as it is made, its ranges read there.
        var from = await Bytes.Get(url, new Dictionary<string, string>(s.H) { ["Range"] = $"bytes={huge}-" });
        Assert.Equal(416, from.Status);
        var length = from.Header("Content-Range")!["bytes */".Length..];
        var last = await Bytes.Get(url, new Dictionary<string, string>(s.H) { ["Range"] = $"bytes=-{huge}" });
        Assert.Equal((200, length), (last.Status, last.Header("Content-Length")));
        Assert.Equal("DSD ", System.Text.Encoding.ASCII.GetString(last.Body, 0, 4));
        var to = await Bytes.Get(url, new Dictionary<string, string>(s.H) { ["Range"] = $"bytes=0-{huge}" });
        Assert.Equal((200, length), (to.Status, to.Header("Content-Length")));
        // Kept, and counted (counted again at most every thirty seconds).
        await Session.Until(async () => (await s.Api("health")).J["transcode_cache"]!["files"]!.GetValue<double>() >= 1, 45000, "the DSF counted in the cache");
        Assert.True((await s.Api("health")).J["transcode_cache"]!["bytes"]!.GetValue<double>() >= long.Parse(length!, System.Globalization.CultureInfo.InvariantCulture), "its bytes too");
    }
}
