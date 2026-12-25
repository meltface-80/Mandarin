namespace Mandarin.Tests;

/// <summary>
/// A Spotify track of the library played by itself (bug list item 588, Connect/SpotifyTracks.cs, SoloistSingle.cs), as
/// Music Assistant plays Spotify: Soloist started with --single-track on a copy of Spotify Connect's sign-in, Lossless
/// asked for and Spotify's normalisation off, its sound cut from the pipe and made as any track is. So a Spotify album
/// queues after other music, as Qobuz's does (it used to be refused: item 517 played it only through Spotify Connect).
/// Soloist and PulseAudio are the stand-ins (test/StandIns): the track is a tone after a second and a half of silence,
/// as long as the catalogue says (three seconds).
/// </summary>
public sealed class SpotifyTracksTests
{
    [Test]
    public async Task A_Spotify_track_of_the_library_is_queued_and_made_by_itself_as_any_track_is()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var bin = Directory.CreateTempSubdirectory("mandarin-spotify-bin-").FullName;
        StandIn.Script("pulseaudio", Path.Combine(bin, "pulseaudio"));
        var archive = SpotifyConnectTests.Archive();
        await using var cdn = await FakeServer.Start(async ctx => { ctx.Response.ContentType = "application/gzip"; await ctx.Response.Body.WriteAsync(archive); });
        await using var s = await Session.Started(env: new Dictionary<string, string>
        {
            ["PATH"] = bin + ":" + Environment.GetEnvironmentVariable("PATH"), ["SOLOIST_URL"] = cdn.Base + "/soloist_release_x86_64.tar.gz"
        });

        // The Spotify account signed in, and a Spotify album of the library, as the import writes it.
        s.Server.Exec("INSERT OR REPLACE INTO settings(key, value) VALUES('spotify', $1)", "{\"token\":\"standin\",\"user\":{\"id\":\"tester\"}}");
        s.Server.Exec("INSERT INTO albums(key, title, artist, sort_title, sort_artist, dir, track_count, duration, max_rate, max_bits, lossless, container, compilation, added_at, updated_at) " +
            "VALUES('spotify:alb123', 'Spotify Album', 'An Artist', 'spotify album', 'an artist', 'spotify://album/alb123', 2, 6, 44100, 24, 1, 'flac', 0, 1, 1)");
        var album = (long)s.Server.Scalar("SELECT id FROM albums WHERE key = 'spotify:alb123'")!;
        foreach (var (id, no) in new[] { ("trk1", 1), ("trk2", 2) })
            s.Server.Exec("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album_artist, album, track_no, disc_no, duration, codec, container, sample_rate, bits, channels, lossless) " +
                $"VALUES({album}, 'spotify://track/{id}', 0, 0, 'Song {no}', 'An Artist', 'An Artist', 'Spotify Album', {no}, 1, 3, 'flac', 'flac', 44100, 24, 2, 1)");
        await s.Server.Reload();
        var first = (long)s.Server.Scalar("SELECT id FROM tracks WHERE path = 'spotify://track/trk1'")!;
        var stream = s.Base + $"/stream/t{first}.44100-24.flac";

        // Spotify Connect not set up: the track can't be made (refused, or cut off as a failed making is), and the log says what to do.
        try { Assert.NotEqual(200, (await Bytes.Get(stream, s.H)).Status); }
        catch (HttpRequestException) { /* cut off */ }
        await Session.Until(() => Task.FromResult(s.Server.Logs.Any(l => l.Contains("Playing Spotify needs Spotify Connect set up", StringComparison.Ordinal))), 15000, "said what to do");

        Assert.Equal(200, (await s.Api("settings/spotify-connect", new { api_key = SpotifyConnectTests.Key, room = "lounge-1" })).Status);
        await Session.Until(async () => (string?)(await s.Api("settings/spotify-connect")).J["playback"] == "playing", 90000, "Soloist signed in");

        // Played on the phone, and queued after other music too: both taken, as a Qobuz album's are.
        var phone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        var mine = (await s.Album("Album One"))!.Num("offset");
        var played = await s.Api("play", new { offset = mine, zone_or_output_id = phone, kind = "play_now" });
        Assert.True(played.Status == 200, played.Status + " " + played.Text);
        var queued = await s.Api("play", new { offset = album, zone_or_output_id = phone, kind = "queue" });
        Assert.True(queued.Status == 200, queued.Status + " " + queued.Text);

        // The track as a device fetches it: Soloist on the one track, on a copy of the sign-in, Lossless, not normalised.
        var got = await Bytes.Get(stream, s.H);
        Assert.True(got.Status == 200, got.Status + " " + System.Text.Encoding.UTF8.GetString(got.Body));
        Assert.Equal("fLaC", System.Text.Encoding.ASCII.GetString(got.Body, 0, 4));
        var single = File.ReadAllLines(Path.Combine(s.Lib.Data, "spotify", "soloist", "single.log"));
        var run = single.First(l => l.StartsWith("spotify:track:trk1 ", StringComparison.Ordinal));
        Assert.Contains(Path.Combine(s.Lib.Data, "spotify", "track", "data") + " ", run);
        Assert.Contains("audio.play_bitrate_enumeration=5", run);
        Assert.Contains("audio.normalize_v2=false", run);
        // A device of its own on the account, never Spotify Connect's (item 591): under Connect's name it was stopped part way.
        Assert.Contains("[Mandarin (tracks)] ", run);

        // The tone and only the tone: the silence before Soloist played and after it stopped left out, its 24 bits kept.
        var samples = Decoded(got.Body);
        var seconds = samples.Length / 2 / 44100.0;
        Assert.True(seconds is > 2.5 and < 8, $"{seconds:0.00} s made");
        Assert.True(samples[0] != 0 || samples[2] != 0, "no silence before it");
        Assert.True(samples[^2] != 0 || samples[^4] != 0, "no silence after it");
        Assert.All(samples.Take(44100), v => Assert.Equal(0, v & 0xFF));
        Assert.DoesNotContain(s.Server.Logs, l => l.Contains(SpotifyConnectTests.Key, StringComparison.Ordinal));
    }

    // A FLAC's samples as S32, both channels in turn.
    internal static int[] Decoded(byte[] flac)
    {
        var path = Path.Combine(Path.GetTempPath(), "mandarin-spotify-" + Guid.NewGuid().ToString("N") + ".flac");
        File.WriteAllBytes(path, flac);
        try
        {
            var (code, b, err) = FfmpegOut.Run(["-hide_banner", "-loglevel", "error", "-i", path, "-f", "s32le", "-c:a", "pcm_s32le", "-"]);
            Assert.True(code == 0, err);
            var x = new int[b.Length / 4];
            Buffer.BlockCopy(b, 0, x, 0, x.Length * 4);
            return x;
        }
        finally { File.Delete(path); }
    }
}
