namespace Mandarin.Tests;

/// <summary>
/// The next Spotify track made as soon as the one playing is (bug list item 710, Connect/SpotifyNext.cs). A play makes
/// its first track and the one after it ahead; each track after those was made only once its device asked for it, at
/// the track change, and Soloist took seconds to start: silence between tracks. Now, once the playing track's making is
/// whole, the next is made ahead, no device having asked. Soloist and PulseAudio are the stand-ins (test/StandIns): each
/// track a three-second tone.
/// </summary>
public sealed class SpotifyNextTests
{
    [Test]
    public async Task The_track_after_the_one_playing_is_made_once_that_one_is_made_whole()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, album, _) = await SpotifyMakesTests.Started([3, 3, 3, 3]);
        await using var session = s;
        await using var soloist = cdn;
        bool Made(int n) => SpotifyMakesTests.Runs(s).Any(l => l.StartsWith($"spotify:track:trk{n} ", StringComparison.Ordinal));

        // Played on the phone, which comes to the second track: the first two are made ahead of play, as ever.
        var phone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        Assert.Equal(200, (await s.Api("play", new { offset = album, zone_or_output_id = phone, kind = "play_now" })).Status);
        Assert.Equal(200, (await s.Api("phone/state", new { index = 1, position = 0.5, duration = 3, state = "playing", volume = 40 })).Status);
        await Session.Until(() => Task.FromResult(Made(2)), 60000, "the second track made");

        // The second made whole: the third made ahead, no device having asked for it; the fourth not yet.
        await Session.Until(() => Task.FromResult(Made(3)), 30000, "the third track made once the one playing was: " + string.Join("\n", SpotifyMakesTests.Runs(s)));
        Assert.Contains(s.Server.Logs, l => l.Contains("[spotify] Pixel 8: spotify:track:trk3 made ahead, the one playing made", StringComparison.Ordinal));
        await Task.Delay(5000);
        Assert.False(Made(4), "only the one after the track playing: " + string.Join("\n", SpotifyMakesTests.Runs(s)));
    }
}
