// PickKnown.cs — the MusicBrainz ids the library already holds for its artists (item 559), so Smart Picks asks
// musicbrainz.org only for a starting artist it can't place itself. Each album filed under its act (item 330,
// Scanner.Album.cs FileUnderArtist: its tags' or identify's MusicBrainz artist) carries that act's id in the artists
// table; an artist's id is the one most of its albums are filed under. Only albums of one credited artist count (a
// "Joe & Jane" album's act says nothing of Joe alone), and only while the credit is still the one it was filed by (one
// renamed by hand is by its new name). MusicBrainz is shared by the whole server (MbSlot.cs: one request a second), and
// a library identified overnight keeps it busy enough to turn lookups away (503): Smart Picks' two dozen lookups then
// never got through, and no picks were made.
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Extras;

internal static class PickKnown
{
    /** Each artist's MusicBrainz id the library holds, by [canon] of its name. */
    public static Dictionary<string, string> Mbids(Snapshot s, Func<string, string> canon)
    {
        Dictionary<long, (string? Mbid, string? Note)> artists;
        try { using var c = Db.Open(); artists = ArtistRows.All(c); }
        catch (SqliteException) { return []; }   // no artists' table yet: every one asked of MusicBrainz
        var counts = new Dictionary<string, Dictionary<string, int>>(StringComparer.Ordinal);
        foreach (var al in s.Albums)
        {
            if (al.Compilation || al.ArtistNames.Length != 1 || al.ArtistId is not long id) continue;
            if (!artists.TryGetValue(id, out var a) || string.IsNullOrEmpty(a.Mbid)) continue;
            if (Names.ArtistKey(al.Artist) != Names.ArtistKey(al.ScannedArtist)) continue;
            var key = canon(al.ArtistNames[0].Name);
            if (key.Length == 0) continue;
            if (!counts.TryGetValue(key, out var byId)) counts[key] = byId = new Dictionary<string, int>(StringComparer.Ordinal);
            byId[a.Mbid] = byId.GetValueOrDefault(a.Mbid) + 1;
        }
        return counts.ToDictionary(kv => kv.Key, kv => kv.Value.OrderByDescending(x => x.Value).ThenBy(x => x.Key, StringComparer.Ordinal).First().Key, StringComparer.Ordinal);
    }
}
