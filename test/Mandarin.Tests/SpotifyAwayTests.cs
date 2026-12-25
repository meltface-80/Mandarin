namespace Mandarin.Tests;

/// <summary>
/// A Spotify track on the phone away from home (bug list item 603): asked for as Opus (?q=opus), it was made whole
/// first, as a Qobuz track is, but Soloist makes a Spotify track only as fast as it plays, so nothing came for minutes;
/// the phone's player gives up after 8 seconds of nothing, and started the track again, over and over, silent. Now
/// its Opus is sent as it is made, from the first second, by the same chain (OpusChain.cs) with its +3 dB in the
/// header; and kept once made whole, so the phone's report finds the file it was sent. Soloist and PulseAudio are the
/// stand-ins (test/StandIns), the track twenty seconds of tone, played in real time.
/// </summary>
public sealed partial class SpotifyAwayTests
{
    // The making whole, as the server says it: its length, made from the track's start and not cut short.
    [System.Text.RegularExpressions.GeneratedRegex(@"spotify:track:trk1: ([0-9]+\.[0-9]) s of 20 s made$")]
    private static partial System.Text.RegularExpressions.Regex MadeLine();

    [Test]
    public async Task A_Spotify_track_away_comes_as_Opus_as_it_is_made_not_once_it_is_whole()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var bin = Directory.CreateTempSubdirectory("mandarin-spotify-bin-").FullName;
        StandIn.Script("pulseaudio", Path.Combine(bin, "pulseaudio"));
        var archive = SpotifyConnectTests.Archive();
        await using var cdn = await FakeServer.Start(async ctx => { ctx.Response.ContentType = "application/gzip"; await ctx.Response.Body.WriteAsync(archive); });
        await using var s = await Session.Started(env: Env(bin, cdn.Base));
        var id = (await SignedIn(s, "trk1"))[0];

        // As the phone asks for it away: its first bytes, Opus, well inside the phone's 8 seconds (it used to wait the whole track).
        using var req = new HttpRequestMessage(HttpMethod.Get, s.Base + $"/stream/t{id}.flac?q=opus");
        req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", s.Token);
        var asked = System.Diagnostics.Stopwatch.StartNew();
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        using var r = await Http.Client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, cts.Token);
        Assert.Equal(200, (int)r.StatusCode);
        Assert.Equal("audio/ogg", r.Content.Headers.ContentType?.MediaType);
        await using var body = await r.Content.ReadAsStreamAsync(cts.Token);
        var head = new byte[4];
        await body.ReadExactlyAsync(head, cts.Token);
        var first = asked.Elapsed.TotalSeconds;
        Assert.True(first < 8, $"its first bytes after {first:0.0} s: the phone gives up at 8");
        Assert.Equal("OggS", System.Text.Encoding.ASCII.GetString(head));

        // All of it, as Soloist plays it: Opus of the twenty seconds, +3 dB in its header, as the chain makes it.
        using var rest = new MemoryStream();
        rest.Write(head);
        await body.CopyToAsync(rest, cts.Token);
        var opus = Path.Combine(Path.GetTempPath(), "mandarin-away-" + Guid.NewGuid().ToString("N") + ".opus");
        await File.WriteAllBytesAsync(opus, rest.ToArray());
        try
        {
            // All that was made, decoded and counted (48 kHz stereo, 16-bit), not read from ffmpeg's progress line, which
            // builds print differently. Measured against the making's own length, as the server logs it: the stand-in's
            // tone is timed by the clock while its pipe is read with a lead, so twenty seconds of it come out longer.
            var (decoded, pcm, derr) = FfmpegOut.Run(["-hide_banner", "-loglevel", "error", "-i", opus, "-f", "s16le", "-ac", "2", "-ar", "48000", "-"]);
            Assert.True(decoded == 0, derr);
            var seconds = pcm.Length / 4 / 48000.0;
            var made = 0.0;
            await Session.Until(() => Task.FromResult(s.Server.Logs.Select(l => MadeLine().Match(l)).FirstOrDefault(m => m.Success) is { } m
                && double.TryParse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture, out made)), 10000, "the making's length logged");
            Assert.True(made >= 19.5, $"{made:0.0} s made of 20");
            Assert.True(Math.Abs(seconds - made) < 0.2, $"{seconds:0.00} s of Opus, {made:0.0} s made");
            Assert.Equal(3.0, OpusHeaderGainDb(rest.ToArray()));
        }
        finally { File.Delete(opus); }

        // Kept once whole, named for the track, so the phone's report of what it heard finds what it was sent.
        await Session.Until(() => Task.FromResult(Directory.EnumerateFiles(Path.Combine(s.Lib.Data, "download-cache"), id + "-*.opus").Any()), 15000, "the Opus kept");
        var kept = Directory.EnumerateFiles(Path.Combine(s.Lib.Data, "download-cache"), id + "-*.opus").Single();
        Assert.Equal(rest.ToArray(), await File.ReadAllBytesAsync(kept));
    }

    // The stand-ins' environment: PulseAudio's on the PATH, Soloist fetched from [cdn], each track twenty seconds of tone.
    internal static Dictionary<string, string> Env(string bin, string cdn) => new()
    {
        ["PATH"] = bin + ":" + Environment.GetEnvironmentVariable("PATH"), ["SOLOIST_URL"] = cdn + "/soloist_release_x86_64.tar.gz",
        ["STANDIN_TRACK_MS"] = "20000"
    };

    // Spotify signed in, Spotify Connect set up and Soloist playing, and Spotify tracks [tracks] (twenty seconds each) on
    // an album of the library: their rows' ids.
    internal static async Task<long[]> SignedIn(Session s, params string[] tracks)
    {
        s.Server.Exec("INSERT OR REPLACE INTO settings(key, value) VALUES('spotify', $1)", "{\"token\":\"standin\",\"user\":{\"id\":\"tester\"}}");
        s.Server.Exec("INSERT INTO albums(key, title, artist, sort_title, sort_artist, dir, track_count, duration, max_rate, max_bits, lossless, container, compilation, added_at, updated_at) " +
            $"VALUES('spotify:alb123', 'Spotify Album', 'An Artist', 'spotify album', 'an artist', 'spotify://album/alb123', {tracks.Length}, {20 * tracks.Length}, 44100, 24, 1, 'flac', 0, 1, 1)");
        var album = (long)s.Server.Scalar("SELECT id FROM albums WHERE key = 'spotify:alb123'")!;
        for (var i = 0; i < tracks.Length; i++)
            s.Server.Exec("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album_artist, album, track_no, disc_no, duration, codec, container, sample_rate, bits, channels, lossless) " +
                $"VALUES({album}, 'spotify://track/{tracks[i]}', 0, 0, 'Song {i + 1}', 'An Artist', 'An Artist', 'Spotify Album', {i + 1}, 1, 20, 'flac', 'flac', 44100, 24, 2, 1)");
        await s.Server.Reload();
        Assert.Equal(200, (await s.Api("settings/spotify-connect", new { api_key = SpotifyConnectTests.Key, room = "lounge-1" })).Status);
        await Session.Until(async () => (string?)(await s.Api("settings/spotify-connect")).J["playback"] == "playing", 90000, "Soloist signed in");
        return tracks.Select(t => (long)s.Server.Scalar($"SELECT id FROM tracks WHERE path = 'spotify://track/{t}'")!).ToArray();
    }

    // OpusHead's output gain (Q7.8 dB) of the first Ogg page.
    private static double OpusHeaderGainDb(byte[] ogg)
    {
        var body = 27 + ogg[26];
        Assert.Equal("OpusHead", System.Text.Encoding.ASCII.GetString(ogg, body, 8));
        return (short)(ogg[body + 16] | (ogg[body + 17] << 8)) / 256.0;
    }
}
