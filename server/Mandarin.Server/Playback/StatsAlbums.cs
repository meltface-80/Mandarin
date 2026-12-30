// StatsAlbums.cs — the stats' own database (bug list item 743): stats.db beside musicd.db, an entry for every album
// Listening History has heard, kept whatever leaves the library (Clean up, a service's account removed, its folder
// gone): its names, genres and tracks as the library last had them, and its cover, the picture itself in the entry.
// The stats, the year in music and Listening History name an album from its entry once the library no longer has it.
//
// An entry is the album as it was heard: the library's id for it then and its title then (the history's album_id and
// album), so it is found again with nothing of musicd.db's. The library's album at that id is still the one heard
// while it is the same album (Same): the same row (its added_at), or the same names as scanned (an album that left and
// came back under its old id); an id the library has since given another album is not. Two entries of one album (its
// title edited between plays) are one album in the stats (MergeKey). Kept up by StatsAlbumsKeeper.cs; backed up with
// the database (Admin/Backup.Make.cs) and put back with it.
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Playback;

internal static class StatsAlbums
{
    /// <summary>The file (stats.db in the data folder), set as the server starts; "" where there is none.</summary>
    public static string File = "";

    /// <summary>An album as the stats keep it: the library's id and title it was heard under, its row's added_at and
    /// scanned names while the library had it (<c>Scanned</c> null for one made from the history's names alone), its
    /// names, genres and tracks (id → seconds; null when not known), the library's image key its cover was taken under,
    /// and its cover's hash and source (library, match, caa, none: looked for, none found).</summary>
    public sealed record Entry(long Id, long Library, string NTitle, long? Added, string? Scanned, string Title, string Artist,
        IReadOnlyList<string> Genres, IReadOnlyDictionary<long, double>? Tracks, string? LibImage, string? ArtHash, string? ArtFrom, long ArtTried)
    {
        /// <summary>Its cover's address (Images.cs), or null without one.</summary>
        public string? ImageKey => ArtHash != null ? $"st-{Id}-{ArtHash}" : null;
    }

    private const string Schema = """
CREATE TABLE IF NOT EXISTS albums (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  library   INTEGER NOT NULL,
  ntitle    TEXT NOT NULL,
  added     INTEGER,
  scanned   TEXT,
  title     TEXT NOT NULL,
  artist    TEXT NOT NULL,
  genres    TEXT NOT NULL DEFAULT '[]',
  tracks    TEXT,
  lib_image TEXT,
  art       BLOB,
  art_hash  TEXT,
  art_from  TEXT,
  art_tried INTEGER NOT NULL DEFAULT 0,
  updated   INTEGER NOT NULL,
  UNIQUE(library, ntitle)
);
""";

    /// <summary>Whether there is a stats database here.</summary>
    public static bool On => File.Length > 0;

    /// <summary>The database opened (made where there is none yet).</summary>
    public static SqliteConnection Open()
    {
        var c = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = File, Mode = SqliteOpenMode.ReadWriteCreate, Pooling = true, DefaultTimeout = 10
        }.ToString());
        c.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;" + Schema;
        cmd.ExecuteNonQuery();
        return c;
    }

    /// <summary>Every entry (without its picture), by the library's id and the folded title it was heard under; none where
    /// the database can't be read.</summary>
    public static Dictionary<(long, string), Entry> All()
    {
        var all = new Dictionary<(long, string), Entry>();
        if (!On) return all;
        try
        {
            using var c = Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "SELECT id, library, ntitle, added, scanned, title, artist, genres, tracks, lib_image, art_hash, art_from, art_tried FROM albums";
            using var r = cmd.ExecuteReader();
            while (r.Read())
            {
                string? S(int i) => r.IsDBNull(i) ? null : r.GetString(i);
                var e = new Entry(r.GetInt64(0), r.GetInt64(1), r.GetString(2), r.IsDBNull(3) ? null : r.GetInt64(3), S(4), r.GetString(5), r.GetString(6),
                    JsonSerializer.Deserialize<List<string>>(S(7) ?? "[]") ?? [], S(8) is { } t ? Tracks(t) : null, S(9), S(10), S(11), r.GetInt64(12));
                all[(e.Library, e.NTitle)] = e;
            }
        }
        catch (Exception e) when (e is SqliteException or JsonException) { Server.Log($"[stats] the stats' albums couldn't be read: {e.Message}"); }
        return all;
    }

    private static Dictionary<long, double> Tracks(string json) =>
        (JsonSerializer.Deserialize<Dictionary<string, double>>(json) ?? []).ToDictionary(kv => long.Parse(kv.Key, System.Globalization.CultureInfo.InvariantCulture), kv => kv.Value);

    /// <summary>An entry's picture and its hash, or nulls.</summary>
    public static (byte[]? Art, string? Hash) Art(long id)
    {
        if (!On) return (null, null);
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT art, art_hash FROM albums WHERE id = $id";
        cmd.Parameters.AddWithValue("$id", id);
        using var r = cmd.ExecuteReader();
        return r.Read() && !r.IsDBNull(0) ? ((byte[])r.GetValue(0), r.IsDBNull(1) ? null : r.GetString(1)) : (null, null);
    }

    /// <summary>An entry made, or one there brought up to date (all but its cover): the entry as kept.</summary>
    public static Entry Save(Entry e)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = """
            INSERT INTO albums(library, ntitle, added, scanned, title, artist, genres, tracks, updated)
            VALUES($l, $n, $a, $s, $t, $ar, $g, $tr, $u)
            ON CONFLICT(library, ntitle) DO UPDATE SET added = excluded.added, scanned = excluded.scanned, title = excluded.title,
              artist = excluded.artist, genres = excluded.genres, tracks = excluded.tracks, updated = excluded.updated
            RETURNING id
            """;
        cmd.Parameters.AddWithValue("$l", e.Library);
        cmd.Parameters.AddWithValue("$n", e.NTitle);
        cmd.Parameters.AddWithValue("$a", e.Added is long a ? a : DBNull.Value);
        cmd.Parameters.AddWithValue("$s", (object?)e.Scanned ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$t", e.Title);
        cmd.Parameters.AddWithValue("$ar", e.Artist);
        cmd.Parameters.AddWithValue("$g", JsonSerializer.Serialize(e.Genres));
        cmd.Parameters.AddWithValue("$tr", e.Tracks is { } t ? JsonSerializer.Serialize(t.ToDictionary(kv => kv.Key.ToString(System.Globalization.CultureInfo.InvariantCulture), kv => kv.Value)) : DBNull.Value);
        cmd.Parameters.AddWithValue("$u", DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
        return e with { Id = Convert.ToInt64(cmd.ExecuteScalar(), System.Globalization.CultureInfo.InvariantCulture) };
    }

    /// <summary>An entry's cover kept: the picture (null keeps the one there), where it came from, the library's image key
    /// it was taken under, and when it was looked for. The entry as kept.</summary>
    public static Entry SetArt(Entry e, byte[]? art, string? from, string? libImage, long tried)
    {
        var hash = art != null ? Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(art))[..12].ToLowerInvariant() : e.ArtHash;
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = art != null
            ? "UPDATE albums SET art = $art, art_hash = $h, art_from = $f, lib_image = $li, art_tried = $at WHERE id = $id"
            : "UPDATE albums SET art_from = $f, lib_image = $li, art_tried = $at WHERE id = $id";
        if (art != null) { cmd.Parameters.AddWithValue("$art", art); cmd.Parameters.AddWithValue("$h", hash); }
        cmd.Parameters.AddWithValue("$f", (object?)from ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$li", (object?)libImage ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$at", tried);
        cmd.Parameters.AddWithValue("$id", e.Id);
        cmd.ExecuteNonQuery();
        return e with { ArtHash = hash, ArtFrom = from, LibImage = libImage, ArtTried = tried };
    }

    /// <summary>The database copied whole into <paramref name="to"/> (a backup's): false where there is none yet.</summary>
    public static bool CopyTo(string to)
    {
        if (!On || !System.IO.File.Exists(File)) return false;
        using var src = Open();
        using var dst = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = to, Pooling = false }.ToString());
        dst.Open();
        src.BackupDatabase(dst);
        return true;
    }

    // ------------------------------------------------------------ which album a track heard was on

    /// <summary>An album's names as scanned, folded: what tells it from another album later given its id.</summary>
    public static string ScannedOf(Album al) => Names.Fold(al.ScannedArtist) + "\n" + Names.Fold(al.ScannedTitle);

    /// <summary>Whether the library's <paramref name="al"/> is the album <paramref name="e"/> was made for: the same row,
    /// the same names as scanned, or (an entry made from the history's names) the title it was heard under.</summary>
    public static bool Same(Entry e, Album al) =>
        (e.Added is long a && al.Added == a) || (e.Scanned is { } sc && sc == ScannedOf(al)) ||
        (e.Scanned == null && (Names.Fold(al.Title) == e.NTitle || Names.Fold(al.ScannedTitle) == e.NTitle));

    /// <summary>Whether the library's <paramref name="al"/>, at the id <paramref name="r"/> was heard under, is the album
    /// heard: its title or artist then, or the track one of its own (<paramref name="tracks"/>, its tracks' ids, asked for only then).</summary>
    public static bool Heard(Album al, ListenHistory.Row r, Func<IReadOnlySet<long>?>? tracks)
    {
        var t = Names.Fold(r.AlbumTitle);
        if (t == Names.Fold(al.Title) || t == Names.Fold(al.ScannedTitle)) return true;
        var a = Names.Fold(r.Artist);
        if (a.Length > 0 && (a == Names.Fold(al.Artist) || a == Names.Fold(al.ScannedArtist) || al.ArtistNames.Any(n => n.N == a))) return true;
        return r.Track is long tr && tracks?.Invoke() is { } own && own.Contains(tr);
    }

    /// <summary>The album a track heard was on: the library's while it is the one heard, else its entry here, else neither.</summary>
    public static (Album? Library, Entry? Kept) Resolve(Snapshot s, IReadOnlyDictionary<(long, string), Entry> kept, ListenHistory.Row r, Func<IReadOnlySet<long>?>? tracks)
    {
        if (r.Album is not long id) return (null, null);
        kept.TryGetValue((id, Names.Fold(r.AlbumTitle)), out var e);
        var al = s.Find(id);
        if (al != null && (e != null ? Same(e, al) : Heard(al, r, tracks))) return (al, null);
        return (null, e);
    }

    /// <summary>What an entry is counted under in the stats: one album's entries (its title edited between plays) as one.</summary>
    public static string MergeKey(Entry e) => "kept:" + e.Library + ":" + (e.Added is long a ? "a" + a : "t" + e.NTitle);

    /// <summary>An entry as the stats name an album.</summary>
    public static ListenStats.AlbumInfo Info(Entry e) =>
        new(null, e.Title, e.Artist, e.ImageKey, e.Genres) { Key = MergeKey(e), Tracks = e.Tracks?.Keys.ToHashSet() };
}
