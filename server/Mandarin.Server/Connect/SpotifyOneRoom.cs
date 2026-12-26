// SpotifyOneRoom.cs — Spotify in one room at a time, said plainly (bug list item 707). Spotify makes one track at a time
// for an account (SpotifyMakes.cs), so two rooms playing Spotify, or a room and the phone, took the making from each
// other in turn: each track was cut short, started again, skipped. A play of a Spotify track now, in one room while
// another plays Spotify, is answered "Spotify is playing in <that room>" (409, with spotify_elsewhere: its name, for
// the app to offer moving it); asked again with move_spotify, that room is stopped and this one plays. Queued Spotify
// tracks, and anything that isn't Spotify, play as ever. While a room plays Spotify, a stray ask for a Spotify track no
// playing room has queued is turned away before it is made (item 709).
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

    /// <summary>
    /// While a room plays Spotify, that room's name where Spotify track [id] is in no playing room's queue: a stray ask
    /// (item 709), such as a phone fetching ahead from a list it no longer plays, which used to take Spotify's one making
    /// from the room. Null where a room playing Spotify has it, where no room plays Spotify, and where it can't be told.
    /// </summary>
    public static async Task<string?> Stray(string id)
    {
        if (Hub.Current is not { } hub || await Library.CurrentCopy() is not { } s) return null;
        try
        {
            using var c = Db.Open();
            var path = "spotify://track/" + id;
            var ids = Library.Rows(c, "SELECT id FROM tracks WHERE path = $1", path).Select(r => Convert.ToInt64(r[0], System.Globalization.CultureInfo.InvariantCulture)).ToHashSet();
            string? playing = null;
            foreach (var z in hub.Zones())
            {
                var st = hub.StateOf(z.ZoneId);
                if (st?.State is not ("playing" or "loading") || st.TrackId is not { } now) continue;
                if (Tracks.Of(c, s, now) is not { } t || !SpotifyTracks.IsSpotify(t)) continue;
                playing ??= z.DisplayName;
                if (ids.Contains(now) || (await hub.Queue(z.ZoneId)).Items.Any(e => e.TrackId is { } q && ids.Contains(q))) return null;
            }
            return playing;
        }
        catch (Exception e) when (e is HubError or IOException or InvalidOperationException or HttpRequestException or Microsoft.Data.Sqlite.SqliteException)
        {
            return null;   // not told: made as ever
        }
    }

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, DateTime> said = new();

    /// <summary>Whether a stray ask for [id] is to be said in the log now: once in ten minutes for each track.</summary>
    public static bool Say(string id)
    {
        var now = DateTime.UtcNow;
        if (said.TryGetValue(id, out var at) && now - at < TimeSpan.FromMinutes(10)) return false;
        said[id] = now;
        return true;
    }
}
