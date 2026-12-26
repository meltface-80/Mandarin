using System.Diagnostics;

namespace Mandarin.Tests;

/// <summary>
/// A Spotify track being made, heard as soon as it is made (bug list item 715, Connect/SpotifyFlac.cs). Its FLAC, read as
/// it is made and decoded as a room's continuous stream decodes it (Renderers/Slim/SlimStream.cs), was seconds behind
/// what Soloist had played: ffmpeg wrote it in blocks of 256 KB, and reading it checked ten 4608-sample frames ahead.
/// Soloist is the stand-in, its sound a second at once and then 1.1 times as fast as it plays.
/// </summary>
public sealed class SpotifyHeardTests
{
    private const int Second = 44100 * 8;   // S32 stereo, as made and as decoded

    [Test]
    public async Task What_is_made_of_a_Spotify_track_is_heard_within_a_second()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, _, tracks) = await SpotifyMakesTests.Started([12], toneMs: 12000);
        await using var session = s;
        await using var soloist = cdn;
        using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        using var res = await SpotifyMakesTests.Fetch(s, s.Base + $"/stream/t{tracks[0]}.44100-24.flac", stop.Token);
        Assert.Equal(200, (int)res.StatusCode);

        // Decoded as the room's stream decodes it, from what comes as it comes.
        var psi = new ProcessStartInfo("ffmpeg") { RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var a in new[] { "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-map", "0:a:0", "-ac", "2", "-c:a", "pcm_s32le", "-f", "s32le", "pipe:1" }) psi.ArgumentList.Add(a);
        using var ff = Process.Start(psi)!;
        _ = ff.StandardError.ReadToEndAsync(stop.Token);
        var feed = Task.Run(async () =>
        {
            try { await (await res.Content.ReadAsStreamAsync(stop.Token)).CopyToAsync(ff.StandardInput.BaseStream, 4096, stop.Token); }
            catch (Exception e) when (e is IOException or OperationCanceledException) { /* the decoder let go */ }
        });
        var made = Path.Combine(s.Lib.Data, "spotify", "track", "made");
        double Made() => Directory.Exists(made) ? Directory.GetFiles(made, "trk1-*.raw").Select(f => new FileInfo(f).Length).DefaultIfEmpty(0).Max() / (double)Second : 0;

        // Where 1, 2 and 3 seconds of it are out: how far Soloist had come by then.
        var buf = new byte[1 << 16];
        long got = 0;
        var ahead = new List<double>();
        while (ahead.Count < 3)
        {
            var n = await ff.StandardOutput.BaseStream.ReadAsync(buf, stop.Token);
            Assert.True(n > 0, "the track decoded as it is made");
            got += n;
            while (ahead.Count < 3 && got >= (ahead.Count + 1L) * Second) ahead.Add(Made() - (ahead.Count + 1));
        }
        ff.Kill();
        stop.Cancel();
        await feed;
        var said = string.Join(", ", ahead.Select(a => a.ToString("0.00", System.Globalization.CultureInfo.InvariantCulture) + " s"));
        Assert.True(ahead.Skip(1).All(a => a < 1.0), $"what is heard is within a second of what is made (made ahead of it: {said})");
    }
}
