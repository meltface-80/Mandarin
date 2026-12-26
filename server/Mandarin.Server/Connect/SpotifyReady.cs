// SpotifyReady.cs — a Spotify album's first track made as its page is opened (bug list item 713). Spotify gives no file,
// only its player's sound, made a little faster than it plays, after Soloist has started and signed in: seconds before
// the first sound, where a Qobuz track, fetched faster than it plays, starts at once. The app now says when a Spotify
// album's page is opened (POST /api/spotify/ready), and its first track is made there and then, so Play reads a track
// already made, or well under way. It is a play of that track on the account, as the owner agreed. Never while a room
// plays Spotify (its making is that room's), nor where Spotify Connect isn't set up; another page opened, or a play of
// anything else, takes its place (SpotifyMakes.Opened). A sound server is made ready as well (SoloistRoom.cs, item 714).
using Mandarin.Server.Playback;

namespace Mandarin.Server.Connect;

/// <summary>The first track of a Spotify album whose page was opened, made ahead.</summary>
internal static class SpotifyReady
{
    /// <summary>
    /// [first], the first track of an album whose page was opened: made ahead where it is a Spotify track, Spotify is set
    /// up and no room plays Spotify. What came of it: SpotifyMakes.Opened's word, or "no" (not Spotify's, not set up,
    /// or a room playing Spotify).
    /// </summary>
    public static string Opened(Hub hub, Microsoft.Data.Sqlite.SqliteConnection c, Snapshot s, PlayTrack? first)
    {
        if (first == null || !SpotifyTracks.IsSpotify(first) || SpotifyTracks.Unready() != null) return "no";
        foreach (var z in hub.Zones())
        {
            var st = hub.StateOf(z.ZoneId);
            if (st?.State is ("playing" or "loading") && st.TrackId is { } now && Tracks.Of(c, s, now) is { } t && SpotifyTracks.IsSpotify(t)) return "no";
        }
        // A sound server made ready too (item 714), for whichever of its tracks is played first.
        SoloistSpare.Prepare(SpotifyLive.TrackSetup().PulseAudio, Path.Combine(SpotifyLive.DataDir, "spotify", "track"), Server.Log);
        var id = first.Path["spotify://track/".Length..];
        var said = SpotifyMakes.Opened(id, first.Duration);
        if (said == "started") Server.Log($"[spotify] spotify:track:{id}: made ahead, its album opened");
        return said;
    }
}
