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

    /**
     * [name]'s MusicBrainz id by the barcode of an album of theirs the library has (a Qobuz or Tidal one's too, which carry
     * their UPC), as the MusicBrainz pack credits it (item 560); null where none of theirs carries one the pack knows.
     */
    public static string? ByBarcode(string name, Identify.MbPack pack)
    {
        try
        {
            using var c = Db.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "SELECT barcode FROM albums WHERE artist = $n COLLATE NOCASE AND barcode IS NOT NULL AND barcode <> '' LIMIT 5";
            cmd.Parameters.AddWithValue("$n", name);
            using var r = cmd.ExecuteReader();
            while (r.Read()) if (pack.LeadArtistByBarcode(r.GetString(0)) is { } id) return id;
        }
        catch (SqliteException) { /* none to give */ }
        return null;
    }

    /**
     * A track of [name]'s for ListenBrainz to place them by: one played this past year (the plays read by their time's
     * index, never all of them: PlayHistoryIndexTests), else one the library has.
     */
    public static string? TrackOf(string name)
    {
        try
        {
            using var c = Db.Open();
            foreach (var sql in new[]
            {
                "SELECT title FROM plays WHERE ts >= $t AND artist = $n COLLATE NOCASE AND title IS NOT NULL AND title <> '' LIMIT 1",
                "SELECT t.title FROM tracks t JOIN albums a ON a.id = t.album_id WHERE a.artist = $n COLLATE NOCASE AND t.title IS NOT NULL AND t.title <> '' LIMIT 1",
            })
            {
                using var cmd = c.CreateCommand();
                cmd.CommandText = sql;
                cmd.Parameters.AddWithValue("$n", name);
                if (sql.Contains("$t", StringComparison.Ordinal)) cmd.Parameters.AddWithValue("$t", DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() - 365L * 86_400_000);
                if (cmd.ExecuteScalar() is string t && t.Length > 0) return t;
            }
        }
        catch (SqliteException) { /* none to give: ListenBrainz isn't asked */ }
        return null;
    }
}
