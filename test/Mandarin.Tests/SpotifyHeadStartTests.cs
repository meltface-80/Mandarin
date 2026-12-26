namespace Mandarin.Tests;

/// <summary>
/// A Spotify track's head start away from home (bug list item 708). Soloist makes a Spotify track only a little faster
/// than it plays, so away the phone started it on a second and a half held and stalled at the first hiccup of the
/// network. A phone's queue marks a Spotify track "made" (made as it plays), and only those, so the app holds more of
/// it before it starts; every other track is sent as it was.
/// </summary>
public sealed class SpotifyHeadStartTests
{
    [Test]
    public async Task A_phones_queue_marks_Spotify_tracks_made_and_no_other()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var s = await Session.Started();
        var spotify = await SpotifyOneRoomTests.SpotifyAlbum(s);
        var mine = (await s.Album("Album One"))!.Num("offset");
        var phone = (await s.Api("phone/hello", new { name = "Pixel 8" })).J.Str("zone_id");
        var seq = (await s.Api("phone/commands?after=0&wait=0")).J.Num("seq");

        Assert.Equal(200, (await s.Api("play", new { offset = mine, zone_or_output_id = phone, kind = "play_now" })).Status);
        Assert.Equal(200, (await s.Api("play", new { offset = spotify, zone_or_output_id = phone, kind = "queue" })).Status);
        var commands = (await s.Api($"phone/commands?after={seq}&wait=0")).J["commands"]!.AsArray();
        var items = commands.SelectMany(c => c!["items"]?.AsArray() ?? []).Select(i => i!.AsObject()).ToList();

        var own = items.Where(i => !IsSpotify(s, i)).ToList();
        var made = items.Where(i => IsSpotify(s, i)).ToList();
        Assert.Equal(2, made.Count);
        Assert.All(made, i => Assert.True((bool)i["made"]!));
        Assert.NotEmpty(own);
        Assert.All(own, i => Assert.False(i.ContainsKey("made"), i.ToJsonString()));
    }

    private static bool IsSpotify(Session s, System.Text.Json.Nodes.JsonObject item) =>
        item["track_id"] is { } id && s.Server.Scalar($"SELECT path FROM tracks WHERE id = {(long)id}")?.ToString()?.StartsWith("spotify://", StringComparison.Ordinal) == true;
}
