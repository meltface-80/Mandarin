// SpotifyNext.cs — the next Spotify track made as soon as the one playing is (bug list item 710). Spotify makes one track
// at a time, a little faster than it plays (SpotifyMakes.cs); a play makes its first track and the one after it ahead
// (Items.Prefetch), but each track after those was made only once its device asked for it, at the track change, and
// Soloist took seconds to start: silence between tracks on a player that asks for the next track as it comes to it.
// Now, as soon as a track's making is whole, the next Spotify track of each room playing it is made ahead, as the play's
// own were: it waits its turn behind anything asked for now, and is the device's at once when it asks.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Connect;

/// <summary>The next Spotify track of a room made ahead once the one it plays is made whole.</summary>
internal static class SpotifyNext
{
    /// <summary>Spotify track [id] made whole: the Spotify track after it, in each room playing it, made ahead.</summary>
    public static async Task After(string id)
    {
        if (Hub.Current is not { } hub || await Library.CurrentCopy() is not { } s) return;
        try
        {
            using var c = Db.Open();
            var path = "spotify://track/" + id;
            foreach (var z in hub.Zones())
            {
                var st = hub.StateOf(z.ZoneId);
                if (st?.State is not ("playing" or "loading") || st.TrackId is not { } now) continue;
                if (Tracks.Of(c, s, now) is not { } t || t.Path != path) continue;
                var q = await hub.Queue(z.ZoneId);
                var at = q.Items.FindIndex(e => e.TrackId == now);
                if (q.Current >= 1 && q.Current <= q.Items.Count && q.Items[(int)q.Current - 1].TrackId == now) at = (int)q.Current - 1;
                if (at < 0 || at + 1 >= q.Items.Count || q.Items[at + 1].TrackId is not { } after) continue;
                if (Tracks.Of(c, s, after) is not { } next || !SpotifyTracks.IsSpotify(next)) continue;
                Server.Log($"[spotify] {z.DisplayName}: {next.Path.Replace("spotify://track/", "spotify:track:", StringComparison.Ordinal)} made ahead, the one playing made");
                Items.Prefetch(Items.ItemsFor(c, s, hub, z.ZoneId, [next]));
            }
        }
        catch (Exception e) when (e is HubError or IOException or InvalidOperationException or HttpRequestException or Microsoft.Data.Sqlite.SqliteException)
        {
            /* not told: made when its device asks for it, as ever */
        }
    }
}
