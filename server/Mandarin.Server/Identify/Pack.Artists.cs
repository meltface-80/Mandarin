// Pack.Artists.cs — the MusicBrainz pack's artists (item 560, tools/mbpack/artists.js): each artist a release credits,
// by its MusicBrainz id, its name and aliases, and how many releases credit it; and each packed release's credited
// artists. So an artist's id is found by its name (Smart Picks' starting artists), and a release's act by the release
// (identify filing an album under its act, a Qobuz or Tidal album by its barcode), on this machine: musicbrainz.org's one
// request a second is the whole server's, and a library being identified kept it too busy to answer them. A pack built
// before item 560 has none of it: each of these answers null, and musicbrainz.org is asked as before.
namespace Mandarin.Server.Identify;

internal sealed partial class MbPack
{
    private bool? artists;

    /* Whether this pack carries the artists (one built before item 560 doesn't). */
    private bool Artists()
    {
        lock (gate) if (artists is bool known) return known;
        var has = Query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'artist_names'").Count > 0;
        lock (gate) artists = has;
        return has;
    }

    /* The artist [name] is (its name or an alias, case aside), the one more releases credit where several share it: its id and MusicBrainz's word for it; null where the pack has none. */
    public (string Mbid, string? Note)? ArtistByName(string name)
    {
        if (string.IsNullOrWhiteSpace(name) || !Artists()) return null;
        var rows = Query(@"SELECT a.gid, a.note FROM artist_names n JOIN artists a ON a.id = n.artist
                            WHERE n.name = $1 ORDER BY a.releases DESC, a.id LIMIT 1", name.Trim());
        return rows.Count == 0 || GidText(rows[0][0]) is not string id ? null : (id, rows[0][1] as string);
    }

    /* The lead act (the first credited) of the packed release with MusicBrainz id [gid] (its 16 bytes): its id and word; null where the pack doesn't say. */
    public (string Mbid, string? Note)? LeadArtist(byte[] gid)
    {
        if (!Artists()) return null;
        var rows = Query(@"SELECT a.gid, a.note FROM releases r JOIN release_artists ra ON ra.rel = r.id JOIN artists a ON a.id = ra.artist
                            WHERE r.gid = $1 ORDER BY ra.pos LIMIT 1", gid);
        return rows.Count == 0 || GidText(rows[0][0]) is not string id ? null : (id, rows[0][1] as string);
    }

    /* The lead act of the packed releases with this barcode (the one most of them credit first): its id; null where none. */
    public string? LeadArtistByBarcode(object? barcode)
    {
        if (CodeOf(barcode) is not string c || !Artists()) return null;
        var rows = Query(@"SELECT a.gid, COUNT(*) AS n FROM releases r JOIN release_artists ra ON ra.rel = r.id AND ra.pos = 0
                             JOIN artists a ON a.id = ra.artist WHERE r.code = $1 GROUP BY a.id ORDER BY n DESC, a.id LIMIT 1", c);
        return rows.Count == 0 ? null : GidText(rows[0][0]) as string;
    }

    public void Close()
    {
        lock (gate)
        {
            if (closed) return;
            closed = true;
            try { db.Dispose(); } catch (Exception) { /* closed */ }
        }
    }
}
