// ListenHistory.cs — Listening History (item 552): each track heard to the end, or near it, kept in its own table
// (listened), apart from the plays that Smart Picks, Most played and Listen later read (a play counts at half a track or
// 30 seconds; History at [Share] of it, 90% unless set in Settings, 50 to 100). Read back as entries, newest first: the
// tracks of one album heard one after another, no more than [GapMs] apart, are that album's one entry where there are two
// or more; any other track is its own. Searched by title, artist and album; sorted by when, artist or title; an entry
// taken off removes its tracks. The hub says when a track is heard (Hub.cs OnListened). Each keeps how long it is
// (secs, item 681: the stats' minutes), a streamed track's too, which the library hasn't. Each album heard is kept in the
// stats' own database too, its cover with it (item 743, StatsAlbumsKeeper.cs), whatever later leaves the library.
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Playback;

internal static class ListenHistory
{
    public const string ShareKey = "historyShare";
    public const double GapMs = 30 * 60_000;
    private static double? share;

    /* The share of a track heard that counts it (0.5 to 1); kept here once read, and as it is set. */
    public static double Share
    {
        get
        {
            if (share is double s) return s;
            var v = Extras.SavedSettings.Setting(ShareKey) is double d ? d : 90;
            share = Math.Clamp(v, 50, 100) / 100;
            return share.Value;
        }
    }

    /* The share set ([percent], 50 to 100): what is kept, as a percent. */
    public static double SetShare(double percent)
    {
        var p = Math.Round(Math.Clamp(percent, 50, 100));
        Extras.SavedSettings.SetSetting(ShareKey, p);
        share = p / 100;
        return p;
    }

    private const string Table = """
CREATE TABLE IF NOT EXISTS listened (
  id        INTEGER PRIMARY KEY,
  album_id  INTEGER,
  track_id  INTEGER,
  title     TEXT,
  artist    TEXT,
  album     TEXT,
  zone      TEXT,
  ts        INTEGER NOT NULL,
  secs      REAL
);
CREATE INDEX IF NOT EXISTS listened_ts ON listened(ts);
""";

    /* The table made, and secs added to one kept before item 681 (its rows' lengths then the library's). */
    public static void Ensure(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = Table;
        cmd.ExecuteNonQuery();
        using var cols = c.CreateCommand();
        cols.CommandText = "SELECT COUNT(*) FROM pragma_table_info('listened') WHERE name = 'secs'";
        if (Convert.ToInt64(cols.ExecuteScalar(), System.Globalization.CultureInfo.InvariantCulture) > 0) return;
        using var add = c.CreateCommand();
        add.CommandText = "ALTER TABLE listened ADD COLUMN secs REAL";
        // Two reads of a restored table at once: the second finds it added.
        try { add.ExecuteNonQuery(); }
        catch (SqliteException e) when (e.Message.Contains("duplicate column", StringComparison.Ordinal)) { }
    }

    /* The hub's word that [zoneId]'s track was heard: kept. Its table made now, so every reader finds it. */
    public static void Wire(Hub hub)
    {
        try { using var c = Db.Open(); Ensure(c); }
        catch (SqliteException e) { hub.Log($"[history] {e.Message}"); }
        hub.OnListened += (zoneId, st) => _ = Record(zoneId, st).ContinueWith(t => hub.Log($"[history] {t.Exception?.InnerException?.Message}"), TaskContinuationOptions.OnlyOnFaulted);
    }

    private static async Task Record(string zoneId, ZoneState e)
    {
        var s = await Library.CurrentCopy();
        using var c = Db.Open();
        Ensure(c);
        var t = e.TrackId != null && s != null ? Tracks.Of(c, s, e.TrackId.Value) : null;
        var al = t != null && s != null ? s.Find(t.AlbumId) : null;
        Add(c, al?.Id, t?.Id, t?.Title is { Length: > 0 } tt ? tt : e.Title, t?.Artist is { Length: > 0 } ta ? ta : e.Artist,
            al?.Title is { Length: > 0 } at ? at : e.Album, zoneId, (long)Hub.Now(), e.Duration > 0 ? e.Duration : t?.Duration);
        if (al != null) StatsAlbumsKeeper.Nudge();
    }

    /* One track heard, kept (the tests' too). */
    public static void Add(SqliteConnection c, long? album, long? track, string? title, string? artist, string? albumTitle, string zone, long ts, double? secs = null)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES($a, $t, $ti, $ar, $al, $z, $ts, $s)";
        cmd.Parameters.AddWithValue("$a", album is long a ? a : DBNull.Value);
        cmd.Parameters.AddWithValue("$t", track is long tr ? tr : DBNull.Value);
        cmd.Parameters.AddWithValue("$ti", (object?)title ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$ar", (object?)artist ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$al", (object?)albumTitle ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$z", zone);
        cmd.Parameters.AddWithValue("$ts", ts);
        cmd.Parameters.AddWithValue("$s", secs is > 0 ? secs.Value : DBNull.Value);
        cmd.ExecuteNonQuery();
    }

    public sealed record Row(long Id, long? Album, long? Track, string Title, string Artist, string AlbumTitle, string Zone, long Ts, double? Secs = null);

    /* Every track heard, oldest first. */
    public static List<Row> Rows(SqliteConnection c)
    {
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT id, album_id, track_id, title, artist, album, zone, ts, secs FROM listened ORDER BY ts, id";
        using var r = cmd.ExecuteReader();
        var rows = new List<Row>();
        string S(int i) => r.IsDBNull(i) ? "" : r.GetString(i);
        while (r.Read())
            rows.Add(new Row(r.GetInt64(0), r.IsDBNull(1) ? null : r.GetInt64(1), r.IsDBNull(2) ? null : r.GetInt64(2), S(3), S(4), S(5), S(6), r.GetInt64(7), r.IsDBNull(8) ? null : r.GetDouble(8)));
        return rows;
    }

    /* The entries: an album's tracks heard one after another (two or more, each no more than GapMs after the last) one entry; every other track its own. Oldest first. */
    public static List<List<Row>> Entries(List<Row> rows)
    {
        var entries = new List<List<Row>>();
        List<Row>? run = null;
        foreach (var r in rows)
        {
            if (run != null && r.Album != null && run[^1].Album == r.Album && r.Ts - run[^1].Ts <= GapMs) { run.Add(r); continue; }
            if (run != null) entries.AddRange(Split(run));
            run = [r];
        }
        if (run != null) entries.AddRange(Split(run));
        return entries;
    }

    // A run of one album's tracks: one entry where it is two or more.
    private static IEnumerable<List<Row>> Split(List<Row> run) => run.Count >= 2 ? [run] : run.Select(r => new List<Row> { r });

    /* The tracks behind [ids] taken off the history: how many. */
    public static int Remove(SqliteConnection c, IEnumerable<long> ids)
    {
        Ensure(c);
        var n = 0;
        foreach (var id in ids)
        {
            using var cmd = c.CreateCommand();
            cmd.CommandText = "DELETE FROM listened WHERE id = $id";
            cmd.Parameters.AddWithValue("$id", id);
            n += cmd.ExecuteNonQuery();
        }
        return n;
    }
}
