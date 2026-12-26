namespace Mandarin.Tests;

/// <summary>
/// Each Spotify track made once, whoever asks for it (bug list item 591, Connect/SpotifyMakes.cs). The owner's log: the
/// track made ahead of play and the device's own fetch each started Soloist, each stopping the other; a phone fetching
/// the next track (for a gapless start) stopped the one it was playing; the Bridge's stopped after seconds; and a track
/// stopped part way was kept as the whole track, so it played four seconds long ever after. Now a play's tracks are
/// made one at a time, each by one Soloist run that every ask reads from its start, the one playing never stopped for
/// the next, and a track that ends short is cut, never kept. Soloist and PulseAudio are the stand-ins (test/StandIns):
/// each track a three-second tone.
/// </summary>
public sealed partial class SpotifyMakesTests
{
    [System.Text.RegularExpressions.GeneratedRegex(@"spotify:track:trk1: [0-9]+\.[0-9] s of 60 s made, cut short: Soloist stopped \(0\)")]
    private static partial System.Text.RegularExpressions.Regex Said();

    internal static async Task<(Session S, FakeServer Cdn, long Album, long[] Tracks)> Started(double[] lengths, int toneMs = 3000, bool dry = false, Dictionary<string, string>? env = null)
    {
        var bin = Directory.CreateTempSubdirectory("mandarin-spotify-bin-").FullName;
        StandIn.Script("pulseaudio", Path.Combine(bin, "pulseaudio"));
        var archive = SpotifyConnectTests.Archive();
        var cdn = await FakeServer.Start(async ctx => { ctx.Response.ContentType = "application/gzip"; await ctx.Response.Body.WriteAsync(archive); });
        var s = await Session.Started(env: new Dictionary<string, string>
        {
            ["PATH"] = bin + ":" + Environment.GetEnvironmentVariable("PATH"), ["SOLOIST_URL"] = cdn.Base + "/soloist_release_x86_64.tar.gz",
            ["STANDIN_TRACK_MS"] = toneMs.ToString(System.Globalization.CultureInfo.InvariantCulture), ["STANDIN_DRY"] = dry ? "1" : ""
        }.Concat(env ?? []).ToDictionary());
        s.Server.Exec("INSERT OR REPLACE INTO settings(key, value) VALUES('spotify', $1)", "{\"token\":\"standin\",\"user\":{\"id\":\"tester\"}}");
        s.Server.Exec("INSERT INTO albums(key, title, artist, sort_title, sort_artist, dir, track_count, duration, max_rate, max_bits, lossless, container, compilation, added_at, updated_at) " +
            $"VALUES('spotify:alb123', 'Spotify Album', 'An Artist', 'spotify album', 'an artist', 'spotify://album/alb123', {lengths.Length}, {lengths.Sum()}, 44100, 24, 1, 'flac', 0, 1, 1)");
        var album = (long)s.Server.Scalar("SELECT id FROM albums WHERE key = 'spotify:alb123'")!;
        for (var i = 0; i < lengths.Length; i++)
            s.Server.Exec("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album_artist, album, track_no, disc_no, duration, codec, container, sample_rate, bits, channels, lossless) " +
                $"VALUES({album}, 'spotify://track/trk{i + 1}', 0, 0, 'Song {i + 1}', 'An Artist', 'An Artist', 'Spotify Album', {i + 1}, 1, {lengths[i]}, 'flac', 'flac', 44100, 24, 2, 1)");
        await s.Server.Reload();
        var tracks = Enumerable.Range(1, lengths.Length).Select(i => (long)s.Server.Scalar($"SELECT id FROM tracks WHERE path = 'spotify://track/trk{i}'")!).ToArray();
        Assert.Equal(200, (await s.Api("settings/spotify-connect", new { api_key = SpotifyConnectTests.Key, room = "lounge-1" })).Status);
        await Session.Until(async () => (string?)(await s.Api("settings/spotify-connect")).J["playback"] == "playing", 90000, "Soloist signed in");
        return (s, cdn, album, tracks);
    }

    // A device's fetch of [url], answered as soon as its sound starts.
    internal static Task<HttpResponseMessage> Fetch(Session s, string url, CancellationToken ct)
    {
        var req = new HttpRequestMessage(HttpMethod.Get, url);
        foreach (var (k, v) in s.H) req.Headers.TryAddWithoutValidation(k, v);
        return Http.Client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
    }

    internal static string[] Runs(Session s) =>
        File.Exists(Path.Combine(s.Lib.Data, "spotify", "soloist", "single.log")) ? File.ReadAllLines(Path.Combine(s.Lib.Data, "spotify", "soloist", "single.log")) : [];

    [Test]
    public async Task A_track_is_made_once_for_every_ask_and_the_one_playing_is_never_stopped_for_the_next()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, album, tracks) = await Started([3, 3]);
        await using var session = s;
        await using var soloist = cdn;

        // Played on the phone: both tracks made ahead of play, the first first.
        var phone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        var played = await s.Api("play", new { offset = album, zone_or_output_id = phone, kind = "play_now" });
        Assert.True(played.Status == 200, played.Status + " " + played.Text);
        await Session.Until(() => Task.FromResult(Runs(s).Any(l => l.StartsWith("spotify:track:trk1 ", StringComparison.Ordinal))), 30000, "the first track made");

        // The phone fetches the first (as the device it is: a name of its own), and while it plays it, the second.
        var first = Bytes.Get(s.Base + $"/stream/t{tracks[0]}.44100-24.flac", s.H);
        await Task.Delay(1000);
        var second = Bytes.Get(s.Base + $"/stream/t{tracks[1]}.44100-24.flac", s.H);
        var a = await first;
        var b = await second;
        Assert.True(a.Status == 200 && b.Status == 200, $"{a.Status} {b.Status}");

        // Each whole, the first never stopped for the second, and each made by one Soloist run.
        foreach (var (got, name) in new[] { (a.Body, "the first"), (b.Body, "the second") })
        {
            var seconds = SpotifyTracksTests.Decoded(got).Length / 2 / 44100.0;
            Assert.True(seconds is > 2.5 and < 8, $"{name}: {seconds:0.00} s");
        }
        var runs = Runs(s);
        Assert.True(runs.Count(l => l.StartsWith("spotify:track:trk1 ", StringComparison.Ordinal)) == 1, string.Join("\n", runs));
        Assert.True(runs.Count(l => l.StartsWith("spotify:track:trk2 ", StringComparison.Ordinal)) == 1, string.Join("\n", runs));
        Assert.DoesNotContain(s.Server.Logs, l => l.Contains("another track asked for now", StringComparison.Ordinal) || l.Contains("transcode failed", StringComparison.Ordinal));
    }

    [Test]
    public async Task A_track_cut_short_is_cut_for_the_device_and_never_kept_as_the_track()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        // A minute long, as Spotify has it; Soloist stops after three seconds of it (as it was stopped part way).
        var (s, cdn, _, tracks) = await Started([60]);
        await using var session = s;
        await using var soloist = cdn;
        var stream = s.Base + $"/stream/t{tracks[0]}.44100-24.flac";

        for (var time = 1; time <= 2; time++)
        {
            // Cut: never an answer that ends as if whole.
            var whole = false;
            try { whole = (await Bytes.Get(stream, s.H)).Status == 200; }
            catch (HttpRequestException) { /* cut off */ }
            catch (IOException) { /* cut off */ }
            Assert.False(whole, $"fetch {time}: ended as if whole");
            await Session.Until(() => Task.FromResult(s.Server.Logs.Count(l => Said().IsMatch(l)) == time), 15000, "said how it ended");

            // Nothing kept as the track: asked again, it is made again.
            await Session.Until(() => Task.FromResult(!Directory.EnumerateFiles(Path.Combine(s.Lib.Data, "transcode")).Any()), 10000, "nothing kept");
            Assert.Equal(time, Runs(s).Count(l => l.StartsWith("spotify:track:trk1 ", StringComparison.Ordinal)));
        }
    }

    [Test]
    public async Task A_track_ends_where_the_sound_server_falls_silent_after_it_and_the_next_one_plays()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        // Item 593: after the track, Soloist's sound server writes nothing at all, and Soloist stays (the owner's log: a
        // track that never ended, every one after it refused).
        var (s, cdn, _, tracks) = await Started([3, 3], dry: true);
        await using var session = s;
        await using var soloist = cdn;
        foreach (var (track, name) in new[] { (tracks[0], "the first"), (tracks[1], "the next") })
        {
            using var within = new CancellationTokenSource(TimeSpan.FromSeconds(45));
            byte[] body;
            try
            {
                using var r = await Fetch(s, s.Base + $"/stream/t{track}.44100-24.flac", within.Token);
                Assert.Equal(200, (int)r.StatusCode);
                body = await r.Content.ReadAsByteArrayAsync(within.Token);
            }
            catch (OperationCanceledException) { throw new Xunit.Sdk.XunitException($"{name}: never ended"); }
            var seconds = SpotifyTracksTests.Decoded(body).Length / 2 / 44100.0;
            Assert.True(seconds is > 2.5 and < 8, $"{name}: {seconds:0.00} s");
        }
        Assert.Contains(s.Server.Logs, l => System.Text.RegularExpressions.Regex.IsMatch(l, @"spotify:track:trk1: [0-9.]+ s of 3 s made$"));
    }

    [Test]
    public async Task A_track_skipped_from_gives_way_at_once_to_the_one_asked_for()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        // Two tracks a minute long, each played for its minute.
        var (s, cdn, album, tracks) = await Started([60, 60], toneMs: 60000);
        await using var session = s;
        await using var soloist = cdn;
        var phone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        Assert.Equal(200, (await s.Api("play", new { offset = album, zone_or_output_id = phone, kind = "play_now" })).Status);

        // The first played a moment, then skipped from: its fetch let go, the next asked for.
        using (var first = new CancellationTokenSource())
        {
            var reading = Fetch(s, s.Base + $"/stream/t{tracks[0]}.44100-24.flac", first.Token);
            await Session.Until(() => Task.FromResult(Runs(s).Any(l => l.StartsWith("spotify:track:trk1 ", StringComparison.Ordinal))), 30000, "the first playing");
            await Task.Delay(1500);
            await first.CancelAsync();
            try { (await reading).Dispose(); } catch (OperationCanceledException) { /* let go */ }
        }
        await Task.Delay(500);
        var asked = DateTime.UtcNow;
        using var next = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        using var r = await Fetch(s, s.Base + $"/stream/t{tracks[1]}.44100-24.flac", next.Token);
        Assert.Equal(200, (int)r.StatusCode);
        // Its sound within seconds, not after the rest of the first's minute.
        var took = (DateTime.UtcNow - asked).TotalSeconds;
        Assert.True(took < 15, $"{took:0.0} s");
        Assert.Contains(s.Server.Logs, l => l.Contains("spotify:track:trk1: no longer played; spotify:track:trk2 is made instead", StringComparison.Ordinal));
    }
}
