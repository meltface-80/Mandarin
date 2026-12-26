namespace Mandarin.Tests;

/// <summary>
/// A Spotify album's first track made as its page is opened (bug list item 713, Connect/SpotifyReady.cs). Spotify gives
/// no file, only its player's sound, seconds after Soloist starts: where a Qobuz track starts at once, a Spotify one
/// waited. The app says when a Spotify album's page is opened, and its first track is made there and then, so a play of
/// it reads that making (Soloist run once for it). Another album's page opened takes its place; nothing is made while
/// a room plays Spotify. Soloist and PulseAudio are the stand-ins (test/StandIns).
/// </summary>
public sealed class SpotifyReadyTests
{
    [Test]
    public async Task A_Spotify_album_opened_has_its_first_track_made_and_a_play_of_it_reads_that_making()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, album, tracks) = await SpotifyMakesTests.Started([8, 8], toneMs: 8000);
        await using var session = s;
        await using var soloist = cdn;
        // Another Spotify album, its one track trk9.
        s.Server.Exec("INSERT INTO albums(key, title, artist, sort_title, sort_artist, dir, track_count, duration, max_rate, max_bits, lossless, container, compilation, added_at, updated_at) " +
            "VALUES('spotify:alb713', 'Other Album', 'An Artist', 'other album', 'an artist', 'spotify://album/alb713', 1, 8, 44100, 24, 1, 'flac', 0, 1, 1)");
        var other = (long)s.Server.Scalar("SELECT id FROM albums WHERE key = 'spotify:alb713'")!;
        s.Server.Exec("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album_artist, album, track_no, disc_no, duration, codec, container, sample_rate, bits, channels, lossless) " +
            $"VALUES({other}, 'spotify://track/trk9', 0, 0, 'Song 9', 'An Artist', 'An Artist', 'Other Album', 1, 1, 8, 'flac', 'flac', 44100, 24, 2, 1)");
        await s.Server.Reload();
        async Task<string?> Open(long offset) => (string?)(await s.Api("spotify/ready", new { offset })).Json?["ready"];
        int Runs(string id) => SpotifyMakesTests.Runs(s).Count(l => l.StartsWith($"spotify:track:{id} ", StringComparison.Ordinal));

        // The first album opened: its first track made, no play asked for; opened again, it is the same making.
        Assert.Equal("started", await Open(album));
        await Session.Until(() => Task.FromResult(Runs("trk1") == 1), 30000, "the first track made as its page opened");
        Assert.Contains(s.Server.Logs, l => l.Contains("[spotify] spotify:track:trk1: made ahead, its album opened", StringComparison.Ordinal));
        Assert.Equal("making", await Open(album));

        // The other album opened while it is made: that one made in its place, the first given way.
        Assert.Equal("started", await Open(other));
        await Session.Until(() => Task.FromResult(Runs("trk9") == 1), 30000, "the other album's track made in its place");
        Assert.Contains(s.Server.Logs, l => l.Contains("spotify:track:trk1:", StringComparison.Ordinal) && l.Contains("given way", StringComparison.Ordinal));

        // Played on the phone once it is made whole: the play reads that making, Soloist never run again for it.
        await Session.Until(async () => await Open(other) == "made", 30000, "the other album's track made whole");
        var phone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        Assert.Equal(200, (await s.Api("play", new { offset = other, zone_or_output_id = phone, kind = "play_now" })).Status);
        var got = await Bytes.Get(s.Base + $"/stream/t{(long)s.Server.Scalar("SELECT id FROM tracks WHERE path = 'spotify://track/trk9'")!}.44100-24.flac", s.H);
        Assert.Equal(200, got.Status);
        Assert.True(SpotifyTracksTests.Decoded(got.Body).Length / 2 / 44100.0 > 7.5, "the whole track");
        Assert.Equal(1, Runs("trk9"));

        // While a room plays Spotify, an album opened has nothing made.
        Assert.Equal(200, (await s.Api("phone/state", new { index = 0, position = 1, duration = 8, state = "playing", volume = 40 })).Status);
        Assert.Equal("no", await Open(album));
        await Task.Delay(3000);
        Assert.Equal(1, Runs("trk1"));
        _ = tracks;
    }
}
