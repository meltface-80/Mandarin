namespace Mandarin.Tests;

/// <summary>
/// A Spotify track begun part way (bug list item 592, Services/ServiceFrom.cs, Connect/SoloistSeek.cs). The owner's log:
/// a seek on the Bridge asked for the track again from that point and was refused (400), and the phone, whose player
/// can't seek in a track still being made, started it again. Now the track from a point comes: from the file made of it
/// where it was made whole, from its making where that has come so far, else from Soloist begun there by its seek
/// command, nothing of it before the point. Soloist and PulseAudio are the stand-ins (test/StandIns): its tone 440 Hz,
/// an octave up (880 Hz) once it has been sent part way.
/// </summary>
public sealed class SpotifySeekTests
{
    // Its pitch over [from, from + 0.5 s) of the left side of [x] (S32 stereo, 44.1 kHz): zero crossings, twice a cycle.
    private static double Hz(int[] x, double from)
    {
        var a = (int)(from * 44100);
        var crossings = 0;
        for (var i = a + 1; i < a + 22050 && 2 * i < x.Length; i++)
            if (x[2 * (i - 1)] < 0 != x[2 * i] < 0) crossings++;
        return crossings;   // in half a second: two a cycle, so the frequency
    }

    private static string Seeks(Session s) => Path.Combine(s.Lib.Data, "spotify", "soloist", "seeks.log");

    [Test]
    public async Task A_seek_past_what_is_made_begins_Soloist_there_with_nothing_from_before_it()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, _, tracks) = await SpotifyMakesTests.Started([60], toneMs: 60000);
        await using var session = s;
        await using var soloist = cdn;

        // The Bridge sent 45 s into a minute-long track: asked for it from there.
        var r = await Bytes.Get(s.Base + $"/stream/t{tracks[0]}.44100-24.flac?ss=45", s.H);
        Assert.True(r.Status == 200, r.Status + " " + System.Text.Encoding.UTF8.GetString(r.Body));
        var x = SpotifyTracksTests.Decoded(r.Body);
        var seconds = x.Length / 2 / 44100.0;
        // The stand-in's tone goes on as fast as it is read: the rest of it, a little more than 15 s.
        Assert.True(seconds is > 12 and < 24, $"the rest of it: {seconds:0.00} s");
        // From the point, from its first moment: nothing of the track's start before it.
        Assert.True(Hz(x, 0) is > 860 and < 900, $"its first half second at {Hz(x, 0)} Hz");
        Assert.True(Hz(x, seconds - 1) is > 860 and < 900, $"its last at {Hz(x, seconds - 1)} Hz");
        Assert.Contains("\"command\":\"seek\",\"position_ms\":45000", await File.ReadAllTextAsync(Seeks(s)), StringComparison.Ordinal);
        Assert.Contains(s.Server.Logs, l => l.Contains("spotify:track:trk1: begun at 45 s", StringComparison.Ordinal));
        Assert.Contains(s.Server.Logs, l => System.Text.RegularExpressions.Regex.IsMatch(l, @"spotify:track:trk1: [0-9.]+ s of 60 s made from 45 s$"));
    }

    [Test]
    public async Task A_seek_in_a_track_made_whole_is_answered_from_its_file()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, _, tracks) = await SpotifyMakesTests.Started([3]);
        await using var session = s;
        await using var soloist = cdn;
        var stream = s.Base + $"/stream/t{tracks[0]}.44100-24.flac";
        var whole = await Bytes.Get(stream, s.H);
        Assert.Equal(200, whole.Status);
        var length = SpotifyTracksTests.Decoded(whole.Body).Length / 2 / 44100.0;
        await Session.Until(() => Task.FromResult(Directory.EnumerateFiles(Path.Combine(s.Lib.Data, "transcode"), "*.flac").Any()), 15000, "the track kept");

        var r = await Bytes.Get(stream + "?ss=1.5", s.H);
        Assert.Equal(200, r.Status);
        var seconds = SpotifyTracksTests.Decoded(r.Body).Length / 2 / 44100.0;
        Assert.True(Math.Abs(seconds - (length - 1.5)) < 0.1, $"from 1.5 s of {length:0.00} s: {seconds:0.00} s");
        Assert.Single(SpotifyMakesTests.Runs(s));
        Assert.False(File.Exists(Seeks(s)), "Soloist never sent anywhere");
    }

    [Test]
    public async Task A_seek_within_what_is_being_made_reads_its_making_from_there()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, _, tracks) = await SpotifyMakesTests.Started([60], toneMs: 60000);
        await using var session = s;
        await using var soloist = cdn;
        var stream = s.Base + $"/stream/t{tracks[0]}.44100-24.flac";

        // Played some seconds, then sent back to 2 s: the Bridge lets go and asks for it from there.
        using (var first = new CancellationTokenSource())
        {
            var reading = SpotifyMakesTests.Fetch(s, stream, first.Token);
            await Session.Until(() => Task.FromResult(SpotifyMakesTests.Runs(s).Length > 0), 30000, "playing");
            await Task.Delay(6000);
            await first.CancelAsync();
            try { (await reading).Dispose(); } catch (OperationCanceledException) { /* let go */ }
        }
        using var back = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        using var r = await SpotifyMakesTests.Fetch(s, stream + "?ss=2", back.Token);
        Assert.Equal(200, (int)r.StatusCode);
        var got = new byte[1 << 16];
        await using (var body = await r.Content.ReadAsStreamAsync(back.Token))
            Assert.True(await body.ReadAtLeastAsync(got, got.Length, false, back.Token) == got.Length, "its sound");

        // Read from what was made: the one run of Soloist, never sent anywhere.
        Assert.Single(SpotifyMakesTests.Runs(s));
        Assert.False(File.Exists(Seeks(s)), "Soloist never sent anywhere");
    }
}
