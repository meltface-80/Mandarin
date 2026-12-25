namespace Mandarin.Tests;

/// <summary>
/// A Spotify track played by itself, carried bit for bit and proved so (bug list item 596, Connect/SoloistExact.cs,
/// Playback/SignalPath.Spotify.cs). The signal path showed an amber dot for every Spotify track: Mandarin re-made what
/// Soloist's sound server wrote and couldn't say it was exact. A sound server converting through floats writes Spotify's
/// 24-bit samples scaled by 2^31 − 1, and a 24-bit FLAC keeps only their top 24 bits, a step below Spotify's own on every
/// positive one: so each is put back as the shift has it. The track's samples are proved as they come, and the signal
/// path is green only once they prove it, the track sent at 44.1 kHz and the depth proved or deeper, nothing done to it.
/// </summary>
public sealed class SpotifyExactTests
{
    private const double Scale = 2147483647.0 / 8388608.0;

    // A 440 Hz tone of 24-bit values, as a sound server writes them: shifted, or scaled from floats. Both channels.
    private static (long[] Written, long[] Spotify) Tone(int frames, bool floats, int bits = 24)
    {
        var written = new List<long>();
        var spotify = new List<long>();
        for (int n = 0; n < frames; n++)
        {
            // At full scale, as the PulseAudio stand-in plays it through floats: a scaled sample is a step off only above half scale.
            long k = (long)Math.Round(Math.Sin(2 * Math.PI * 440 * n / 44100) * ((1 << (bits - 1)) - 1)) << (24 - bits);
            long w = floats ? (long)Math.Round(k * Scale) : k << 8;
            written.AddRange([w, w]);
            spotify.AddRange([k << 8, k << 8]);
        }
        return (written.ToArray(), spotify.ToArray());
    }

    private static long[] Snapped(System.Text.Json.Nodes.JsonNode o) => o["snapped"]!.AsArray().Select(x => (long)(double)x!).ToArray();

    [Test]
    public async Task Spotifys_samples_are_kept_as_Spotify_has_them_and_the_signal_path_is_green_only_once_they_prove_it()
    {
        Needs.Server();
        Task<System.Text.Json.Nodes.JsonNode> Run(long[] samples, int times, double[] sent) =>
            Score.Run(new { fn = "spotifyexact", samples, times, sent });

        // Scaled from floats: each put back as Spotify has it (a step below on every positive one, kept as it came),
        // proved 24-bit after half a second of each channel, its source and output green at 44.1 kHz in 24 bits.
        var (floats, spotify) = Tone(4410, floats: true);
        Assert.Contains(floats.Zip(spotify), x => x.First >> 8 != x.Second >> 8);   // truncated, it would not be Spotify's
        var o = await Run(floats, 6, [44100, 24, 0]);
        Assert.Equal(spotify, Snapped(o));
        Assert.Equal("lossless 24-bit", (string?)o["says"]);
        Assert.Equal("lossless", (string?)o["source"]![0]);
        Assert.Contains("bit for bit from Spotify", (string?)o["source"]![1]);
        Assert.True((bool)o["as_came"]!);

        // Not as it came: levelled, resampled, or brought down to 16 bits.
        foreach (var sent in new[] { new double[] { 44100, 24, -3 }, [48000, 24, 0], [44100, 16, 0] })
            Assert.False((bool)(await Run(floats, 6, sent))["as_came"]!, string.Join("/", sent));

        // Spotify's 16-bit, shifted: as it came, proved 16-bit, green at 16 bits or deeper.
        var (cd, _) = Tone(4410, floats: false, bits: 16);
        o = await Run(cd, 6, [44100, 16, 0]);
        Assert.Equal(cd, Snapped(o));
        Assert.Equal("lossless 16-bit", (string?)o["says"]);
        Assert.True((bool)o["as_came"]!);

        // Off the grid (Spotify's volume, or lossy): left as it came, not proved, never green.
        var off = floats.Select((v, i) => i % 7 == 0 ? v + 3 : v).ToArray();
        o = await Run(off, 6, [44100, 24, 0]);
        Assert.Equal("not bit-perfect", (string?)o["says"]);
        Assert.Equal("pending", (string?)o["source"]![0]);
        Assert.False((bool)o["as_came"]!);
        Assert.Equal(off.Select((v, i) => i % 7 == 0 ? v : spotify[i]).ToArray(), Snapped(o));   // the ones off it as they came, the rest put back

        // Too little sound yet: not said, not green.
        o = await Run(floats[..200], 1, [44100, 24, 0]);
        Assert.Equal("", (string?)o["says"]);
        Assert.Equal("pending", (string?)o["source"]![0]);
        Assert.False((bool)o["as_came"]!);
    }

    [Test]
    public async Task A_track_from_a_sound_server_converting_through_floats_is_made_with_Spotifys_own_samples()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var bin = Directory.CreateTempSubdirectory("mandarin-spotify-bin-").FullName;
        StandIn.Script("pulseaudio", Path.Combine(bin, "pulseaudio"));
        var archive = SpotifyConnectTests.Archive();
        await using var cdn = await FakeServer.Start(async ctx => { ctx.Response.ContentType = "application/gzip"; await ctx.Response.Body.WriteAsync(archive); });
        await using var s = await Session.Started(env: new Dictionary<string, string>
        {
            ["PATH"] = bin + ":" + Environment.GetEnvironmentVariable("PATH"), ["SOLOIST_URL"] = cdn.Base + "/soloist_release_x86_64.tar.gz",
            ["MANDARIN_STANDIN_FLOATS"] = "1",
        });
        s.Server.Exec("INSERT OR REPLACE INTO settings(key, value) VALUES('spotify', $1)", "{\"token\":\"standin\",\"user\":{\"id\":\"tester\"}}");
        s.Server.Exec("INSERT INTO albums(key, title, artist, sort_title, sort_artist, dir, track_count, duration, max_rate, max_bits, lossless, container, compilation, added_at, updated_at) " +
            "VALUES('spotify:alb123', 'Spotify Album', 'An Artist', 'spotify album', 'an artist', 'spotify://album/alb123', 1, 3, 44100, 24, 1, 'flac', 0, 1, 1)");
        var album = (long)s.Server.Scalar("SELECT id FROM albums WHERE key = 'spotify:alb123'")!;
        s.Server.Exec("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album_artist, album, track_no, disc_no, duration, codec, container, sample_rate, bits, channels, lossless) " +
            $"VALUES({album}, 'spotify://track/trk1', 0, 0, 'Song 1', 'An Artist', 'An Artist', 'Spotify Album', 1, 1, 3, 'flac', 'flac', 44100, 24, 2, 1)");
        await s.Server.Reload();
        var id = (long)s.Server.Scalar("SELECT id FROM tracks WHERE path = 'spotify://track/trk1'")!;
        Assert.Equal(200, (await s.Api("settings/spotify-connect", new { api_key = SpotifyConnectTests.Key, room = "lounge-1" })).Status);
        await Session.Until(async () => (string?)(await s.Api("settings/spotify-connect")).J["playback"] == "playing", 90000, "Soloist signed in");

        var got = await Bytes.Get(s.Base + $"/stream/t{id}.44100-24.flac", s.H);
        Assert.True(got.Status == 200, got.Status + " " + System.Text.Encoding.UTF8.GetString(got.Body));
        var made = SpotifyTracksTests.Decoded(got.Body);
        Assert.True(made.Length > 44100 * 2, made.Length + " samples");

        // Every sample Spotify's own 24-bit value of the tone, from where it starts in it: found by its first samples.
        var (_, tone) = Tone(44100 * 8, floats: false);
        var at = Enumerable.Range(0, tone.Length / 2 - made.Length / 2).FirstOrDefault(n => Enumerable.Range(0, 32).All(i => tone[2 * (n + i)] == made[2 * i]), -1);
        Assert.True(at >= 0, "the made track's start isn't Spotify's tone: " + string.Join(",", made.Take(8)));
        var differ = Enumerable.Range(0, made.Length).Count(i => made[i] != tone[2 * at + i]);
        Assert.Equal(0, differ);
        await Session.Until(() => Task.FromResult(s.Server.Logs.Any(l => l.Contains("spotify:track:trk1: its sound lossless 24-bit", StringComparison.Ordinal))), 15000, "proved in the log");
    }
}
