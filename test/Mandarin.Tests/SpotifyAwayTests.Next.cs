namespace Mandarin.Tests;

/// <summary>
/// The next Spotify track fetched ahead away from home (bug list item 605): the phone's player fetches the tracks after
/// the playing one into its cache. Asked for now while the playing one was being made, the next one stopped it: Spotify
/// plays one track at a time, and the one read as Opus (SpotifyOpus.cs, item 603) wasn't counted as a device reading
/// it. Cut, the phone fetched it again from where it had got to, out of a new making: some albums came as a garbled
/// mess. Now the playing one is made to its end first; the next waits for it.
/// </summary>
public sealed partial class SpotifyAwayTests
{
    [Test]
    public async Task The_next_Spotify_track_fetched_ahead_away_waits_for_the_one_playing()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var bin = Directory.CreateTempSubdirectory("mandarin-spotify-bin-").FullName;
        StandIn.Script("pulseaudio", Path.Combine(bin, "pulseaudio"));
        var archive = SpotifyConnectTests.Archive();
        await using var cdn = await FakeServer.Start(async ctx => { ctx.Response.ContentType = "application/gzip"; await ctx.Response.Body.WriteAsync(archive); });
        await using var s = await Session.Started(env: Env(bin, cdn.Base));
        var ids = await SignedIn(s, "trk1", "trk2");

        // The first track playing on the phone, away: Opus as it is made.
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(90));
        using var r = await Http.Client.SendAsync(Opus(s, ids[0]), HttpCompletionOption.ResponseHeadersRead, cts.Token);
        Assert.Equal(200, (int)r.StatusCode);
        await using var body = await r.Content.ReadAsStreamAsync(cts.Token);
        using var got = new MemoryStream();
        var buf = new byte[1 << 14];
        while (got.Length < 4096) got.Write(buf, 0, await body.ReadAsync(buf, cts.Token));

        // The next fetched ahead into the phone's cache as the first plays, given up after the phone's 8 seconds.
        var ahead = Task.Run(async () =>
        {
            using var wait = new CancellationTokenSource(TimeSpan.FromSeconds(8));
            try
            {
                using var n = await Http.Client.SendAsync(Opus(s, ids[1]), HttpCompletionOption.ResponseHeadersRead, wait.Token);
                await (await n.Content.ReadAsStreamAsync(wait.Token)).CopyToAsync(Stream.Null, wait.Token);
            }
            catch (Exception e) when (e is OperationCanceledException or HttpRequestException or IOException) { /* given up, as the phone does */ }
        });

        // The first comes whole all the same: never given way to the next.
        await body.CopyToAsync(got, cts.Token);
        await ahead;
        Assert.DoesNotContain(s.Server.Logs, l => l.Contains("spotify:track:trk1: no longer played", StringComparison.Ordinal));
        var opus = Path.Combine(Path.GetTempPath(), "mandarin-away-" + Guid.NewGuid().ToString("N") + ".opus");
        await File.WriteAllBytesAsync(opus, got.ToArray());
        try
        {
            var (decoded, pcm, derr) = FfmpegOut.Run(["-hide_banner", "-loglevel", "error", "-i", opus, "-f", "s16le", "-ac", "2", "-ar", "48000", "-"]);
            Assert.True(decoded == 0, derr);
            var seconds = pcm.Length / 4 / 48000.0;
            Assert.True(seconds >= 19.5, $"{seconds:0.00} s of Opus of the first track's 20");
        }
        finally { File.Delete(opus); }
    }

    // As the phone asks for track [id] away: Opus, with its token.
    private static HttpRequestMessage Opus(Session s, long id)
    {
        var req = new HttpRequestMessage(HttpMethod.Get, s.Base + $"/stream/t{id}.flac?q=opus");
        req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", s.Token);
        return req;
    }
}
