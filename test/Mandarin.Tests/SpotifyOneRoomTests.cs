namespace Mandarin.Tests;

/// <summary>
/// Spotify in one room at a time (bug list item 707, Connect/SpotifyOneRoom.cs). Spotify makes one track at a time for an
/// account, so two rooms playing it took the making from each other, every track cut short. A Spotify track asked to
/// play now in one room while another plays Spotify is answered "Spotify is playing in &lt;that room&gt;" (409, with
/// spotify_elsewhere: its name), nothing changed; asked again with move_spotify, that room is stopped and this one
/// plays. Anything else, and Spotify queued, plays as ever. Two phones are the rooms: no Soloist needed, as what a room
/// plays is what it says it plays.
/// </summary>
public sealed class SpotifyOneRoomTests
{
    [Test]
    public async Task Spotify_playing_in_one_room_is_said_to_another_and_moved_only_when_asked()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var spotify = await SpotifyAlbum(s);
        var mine = (await s.Album("Album One"))!.Num("offset");

        // The lounge's phone plays the Spotify album, and says so.
        var lounge = (await s.Api("phone/hello", new { name = "Lounge" })).J.Str("zone_id");
        Assert.Equal(200, (await s.Api("play", new { offset = spotify, zone_or_output_id = lounge, kind = "play_now" })).Status);
        Assert.Equal(200, (await s.Api("phone/state", new { index = 0, position = 1, duration = 3, state = "playing", volume = 40 })).Status);

        // Another phone, the kitchen's.
        var kh = new Dictionary<string, string> { ["Authorization"] = "Bearer " + await Session.SignIn(s.Base, create: false) };
        var kitchen = (await Http.Post(s.Base + "/api/phone/hello", new { name = "Kitchen" }, kh)).J.Str("zone_id");
        Assert.NotEqual(lounge, kitchen);
        var seq = (await Http.Get(s.Base + "/api/phone/commands?after=0&wait=0", s.H)).J.Num("seq");

        // Spotify there: said, nothing changed; a track of it too.
        var said = await s.Api("play", new { offset = spotify, zone_or_output_id = kitchen, kind = "play_now" });
        Assert.Equal(409, said.Status);
        Assert.Equal("Spotify is playing in Lounge", said.J.Str("error"));
        Assert.Equal("Lounge", said.J.Str("spotify_elsewhere"));
        var track = await s.Api("play-track", new { offset = spotify, track = 1, zone_or_output_id = kitchen });
        Assert.Equal(409, track.Status);
        Assert.Equal("Lounge", track.J.Str("spotify_elsewhere"));
        Assert.DoesNotContain("\"stop\"", (await Http.Get(s.Base + $"/api/phone/commands?after={seq}&wait=0", s.H)).Text);

        // Your own music there, and Spotify queued after it: both as ever.
        Assert.Equal(200, (await s.Api("play", new { offset = mine, zone_or_output_id = kitchen, kind = "play_now" })).Status);
        Assert.Equal(200, (await s.Api("play", new { offset = spotify, zone_or_output_id = kitchen, kind = "queue" })).Status);

        // Moved: the lounge stopped, the kitchen plays it.
        var moved = await s.Api("play", new { offset = spotify, zone_or_output_id = kitchen, kind = "play_now", move_spotify = true });
        Assert.True(moved.Status == 200, moved.Status + " " + moved.Text);
        Assert.Contains("\"stop\"", (await Http.Get(s.Base + $"/api/phone/commands?after={seq}&wait=0", s.H)).Text);
        await Session.Until(() => Task.FromResult(s.Server.Logs.Any(l => l.Contains("[spotify] Lounge stopped: Spotify moved to Kitchen", StringComparison.Ordinal))), 5000, "said in the log");

        // The lounge's phone stopped: Spotify plays in the kitchen with nothing to say.
        Assert.Equal(200, (await s.Api("phone/state", new { index = 0, position = 1, duration = 3, state = "stopped", volume = 40 })).Status);
        Assert.Equal(200, (await s.Api("play", new { offset = spotify, zone_or_output_id = kitchen, kind = "play_now" })).Status);
    }

    // A Spotify album of the library, as the import writes it: two tracks of three seconds.
    internal static async Task<long> SpotifyAlbum(Session s)
    {
        s.Server.Exec("INSERT INTO albums(key, title, artist, sort_title, sort_artist, dir, track_count, duration, max_rate, max_bits, lossless, container, compilation, added_at, updated_at) " +
            "VALUES('spotify:alb707', 'Spotify Album', 'An Artist', 'spotify album', 'an artist', 'spotify://album/alb707', 2, 6, 44100, 24, 1, 'flac', 0, 1, 1)");
        var spotify = (long)s.Server.Scalar("SELECT id FROM albums WHERE key = 'spotify:alb707'")!;
        foreach (var (id, no) in new[] { ("trk1", 1), ("trk2", 2) })
            s.Server.Exec("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album_artist, album, track_no, disc_no, duration, codec, container, sample_rate, bits, channels, lossless) " +
                $"VALUES({spotify}, 'spotify://track/{id}', 0, 0, 'Song {no}', 'An Artist', 'An Artist', 'Spotify Album', {no}, 1, 3, 'flac', 'flac', 44100, 24, 2, 1)");
        await s.Server.Reload();
        return spotify;
    }
}
