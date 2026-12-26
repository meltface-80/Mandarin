// SpotifyOneRoom.cs — Spotify in one room at a time, said plainly (bug list item 707). Spotify makes one track at a time
// for an account (SpotifyMakes.cs), so two rooms playing Spotify, or a room and the phone, took the making from each
// other in turn: each track was cut short, started again, skipped. A play of a Spotify track now, in one room while
// another plays Spotify, is answered "Spotify is playing in <that room>" (409, with spotify_elsewhere: its name, for
// the app to offer moving it); asked again with move_spotify, that room is stopped and this one plays. Queued Spotify
// tracks, and anything that isn't Spotify, play as ever.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Connect;

/// <summary>A Spotify track asked to play now while another room plays Spotify: <see cref="Name"/>, that room.</summary>
internal sealed class SpotifyElsewhere(string zoneId, string name) : HubError(409, $"Spotify is playing in {name}")
{
    /// <summary>The room playing Spotify.</summary>
    public string ZoneId => zoneId;

    /// <summary>Its name, as the app shows it.</summary>
    public string Name => name;
}

/// <summary>The one room Spotify plays in: another room's Spotify stopped only when asked to move it (item 707).</summary>
internal static class SpotifyOneRoom
{
    private static readonly AsyncLocal<bool> Moving = new();

    /// <summary>Set by a play route from its request's move_spotify: the room playing Spotify is stopped for this one.</summary>
    public static bool Move { get => Moving.Value; set => Moving.Value = value; }

    /// <summary>
    /// [track] to play now in [zoneId]: where another room is playing (or starting) a Spotify track, that room is stopped
    /// when <see cref="Move"/> is set, and otherwise <see cref="SpotifyElsewhere"/> is thrown, nothing changed.
    /// </summary>
    public static async Task Claim(Hub hub, Microsoft.Data.Sqlite.SqliteConnection c, Snapshot s, string zoneId, PlayTrack track)
    {
        if (!SpotifyTracks.IsSpotify(track)) return;
        var here = hub.Zone(zoneId)?.ZoneId ?? zoneId;
        foreach (var z in hub.Zones())
        {
            if (z.ZoneId == here) continue;
            var st = hub.StateOf(z.ZoneId);
            if (st?.State is not ("playing" or "loading") || st.TrackId is not { } id) continue;
            if (Tracks.Of(c, s, id) is not { } t || !SpotifyTracks.IsSpotify(t)) continue;
            if (!Move) throw new SpotifyElsewhere(z.ZoneId, z.DisplayName);
            Server.Log($"[spotify] {z.DisplayName} stopped: Spotify moved to {hub.Zone(here)?.DisplayName ?? here}");
            try { await hub.Control(z.ZoneId, "stop"); }
            catch (HubError) { /* gone already: nothing of it to stop */ }
        }
    }
}
