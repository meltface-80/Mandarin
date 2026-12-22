namespace Mandarin.Tests;

/// <summary>
/// Listening History (item 552, Playback/ListenHistory.cs): a track is in it once heard to its share (90% unless set),
/// apart from the plays (half a track or 30 seconds); an album's tracks heard one after another are one entry.
/// </summary>
public sealed class ListenHistoryTests
{
    [Test]
    public async Task A_track_is_in_the_history_once_heard_to_its_share_and_an_album_heard_through_is_one_entry()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var cd = (await s.Album("Album One"))!;
        var zoneId = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        Assert.Equal(200, (await s.Api("play", new { offset = cd.Num("offset"), zone_or_output_id = zoneId, kind = "play_now" })).Status);
        async Task Say(int index, double position) =>
            await s.Api("phone/state", new { index, position, duration = 60, state = "playing", volume = 40 });
        long Count(string table) => Convert.ToInt64(s.Server.Scalar("SELECT COUNT(*) FROM " + table), System.Globalization.CultureInfo.InvariantCulture);
        Assert.Equal(90, (await s.Api("settings/history")).J.Num("share"));

        // Half heard: a play, not yet History's; 53 of 60 seconds (88%) neither; 55 (92%) is.
        await Say(0, 2);
        await Say(0, 31);
        await Session.Until(() => Task.FromResult(Count("plays") == 1), 10000, "Song 1 played");
        await Say(0, 53);
        await Task.Delay(500);
        Assert.Equal(0, Count("listened"));
        await Say(0, 55);
        await Session.Until(() => Task.FromResult(Count("listened") == 1), 10000, "Song 1 heard");
        // Its length kept with it, as the phone said it (the stats' minutes, item 681).
        Assert.Equal(60.0, s.Server.Scalar("SELECT secs FROM listened"));

        // Its share set to half: Song 2 is History's at 31 seconds.
        Assert.Equal(50, (await s.Api("settings/history", new { share = 50 })).J.Num("share"));
        Assert.Equal(200, (await s.Api("play-from-here", new { zone_or_output_id = zoneId, queue_item_id = 2 })).Status);
        await Say(1, 0);
        await Say(1, 31);
        await Session.Until(() => Task.FromResult(Count("listened") == 2), 10000, "Song 2 heard");

        // Two of Album One's tracks one after another: one entry, the album to play again.
        var entries = (await s.Api("history")).J["entries"]!.AsArray();
        Assert.Single(entries);
        Assert.Equal("album", entries[0]!.Str("kind"));
        Assert.Equal(2, entries[0]!.Num("tracks"));
        Assert.Equal("Album One", entries[0]!.Str("title"));
        Assert.Equal(cd.Num("offset"), entries[0]!.Num("offset"));

        // Searched by title, artist or album: none for what isn't there; sorted all the same.
        Assert.Empty((await s.Api("history?q=nothing-like-it")).J["entries"]!.AsArray());
        Assert.Single((await s.Api("history?q=album%20one&sort=title")).J["entries"]!.AsArray());
        // Taken off: its tracks gone, the history empty.
        var ids = entries[0]!["ids"]!.AsArray().Select(x => (double)x!).ToArray();
        Assert.Equal(2, (await s.Api("history/remove", new { ids })).J.Num("removed"));
        Assert.Empty((await s.Api("history")).J["entries"]!.AsArray());
        Assert.Equal(0, Count("listened"));
    }
}
