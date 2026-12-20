// AlbumFiles.cs — an album's Extra (item 662, as Rouen's album-extra.md §2): every picture and every PDF in its folder
// and every folder inside it, at any depth, for the album page's Extra tab and its viewer (AlbumFileRoutes.cs).
//
// Where they are looked for: the folder the album's tracks are in; for a set split into disc folders ("CD1", "Disc 2",
// "Toys in the Attic (CD3)"), the folder above the discs, where a set's scans and booklet are kept, the discs read with
// it. A folder with music that isn't the album's (another album's, beside it or inside it) is passed over with
// everything inside it, as are a NAS's or a disk's own folders, links and names starting with a dot. A music folder
// itself (the library's root) is never read: an album filed loose there would list everyone's artwork.
//
// What is listed: pictures, whatever their name or format (known by extension, AlbumFileKinds.cs), and PDFs that
// poppler can read (their pages are drawn as pictures, Booklets.cs). Booklets first, then pictures; each by folder (the
// album's own first, then the folders inside it, nearer first), then by name in natural order. 500 at most, of 200
// folders read at most. A file is named by an id made of its path, size and time, never by a path.
using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Mandarin.Server;

internal static partial class AlbumFiles
{
    /// <summary>One of an album's files: its id, "image" or "pdf", its name without extension, the folder it is in
    /// below the album's ("" for the album's own), its size, its path on disk (never sent), and a PDF's pages.</summary>
    public sealed record Item(string Id, string Kind, string Name, string Folder, long Bytes, string Path, int Pages);

    private const int MostFolders = 200, MostItems = 500;
    private static readonly TimeSpan Kept = TimeSpan.FromMinutes(10);
    private static readonly ConcurrentDictionary<long, (DateTime At, string Stamp, List<Item> Items)> Cache = new();

    private static readonly HashSet<string> Music = new(StringComparer.OrdinalIgnoreCase)
    {
        ".flac", ".mp3", ".m4a", ".m4b", ".mp4", ".aac", ".alac", ".wav", ".aif", ".aiff", ".aifc",
        ".ogg", ".oga", ".opus", ".wma", ".dsf", ".dff", ".wv", ".ape", ".mpc",
    };
    // A NAS's or a disk's own folders: never an album's.
    private static readonly HashSet<string> NotOurs = new(StringComparer.OrdinalIgnoreCase)
    {
        "@eaDir", "#recycle", "#snapshot", "$RECYCLE.BIN", "System Volume Information", "lost+found",
    };

    // A disc named at the start of a folder's name ("CD1", "Disc 2", "disk_3", "Disque 4", "Disco 5").
    [GeneratedRegex(@"^(?:cd|dis[ck]|disque|disco)\s*[-_.#]?\s*0*([1-9]\d{0,2})(?!\d)", RegexOptions.IgnoreCase)]
    private static partial Regex DiscStart();
    // A disc named anywhere in it ("Toys in the Attic (CD3)", "[Disc 2]", "Rocks - CD 04"); "13CD Box Set" is none.
    [GeneratedRegex(@"(?<![\p{L}\p{N}])(?:cd|dis[ck]|disque)\s*[-_.#]?\s*0*([1-9]\d{0,2})(?!\d)", RegexOptions.IgnoreCase)]
    private static partial Regex DiscAnywhere();

    /// <summary>The disc a folder's name names, or null: at its start (`CD1`), or anywhere when [anywhere].</summary>
    public static int? DiscOf(string name, bool anywhere)
    {
        var m = DiscStart().Match(name);
        if (!m.Success && anywhere) m = DiscAnywhere().Match(name);
        return m.Success ? int.Parse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture) : null;
    }

    /// <summary>An album's files, booklets first; none for a streamed album. Kept ten minutes, or until its folder or a file listed changes.</summary>
    public static async Task<List<Item>> Of(Album al, IEnumerable<string> roots)
    {
        if (al.Service != null) return [];
        var tracks = TrackPaths(al.Id);
        var home = Home(tracks, roots.Select(Same).ToHashSet(StringComparer.Ordinal));
        if (home == null) return [];
        var stamp = Stamp(home);
        if (Cache.TryGetValue(al.Id, out var kept) && kept.Stamp == stamp && DateTime.UtcNow - kept.At < Kept && Unchanged(kept.Items)) return kept.Items;
        var items = await Task.Run(() => Walk(home, tracks));
        Cache[al.Id] = (DateTime.UtcNow, stamp, items);
        return items;
    }

    /// <summary>An album's folder as Extra reads it (a set's above its discs), or null where there's none.</summary>
    public static string? HomeOf(Album al, IEnumerable<string> roots) =>
        al.Service != null ? null : Home(TrackPaths(al.Id), roots.Select(Same).ToHashSet(StringComparer.Ordinal));

    /// <summary>The album's folder: the one its tracks are in, or above its disc folders; null where there's none to read.</summary>
    internal static string? Home(IReadOnlySet<string> tracks, IReadOnlySet<string> roots)
    {
        var folders = tracks.Select(p => System.IO.Path.GetDirectoryName(p)).OfType<string>().Select(Same).Distinct(StringComparer.Ordinal).ToList();
        if (folders.Count == 0) return null;
        string? home;
        if (folders.Count == 1)
        {
            home = folders[0];
            // A disc's folder ("CD1"): the album's is the one above it, where a set's scans are kept.
            if (DiscOf(System.IO.Path.GetFileName(home), false) != null && System.IO.Path.GetDirectoryName(home) is { Length: > 0 } up && !roots.Contains(up)) home = up;
            else if (DiscOf(System.IO.Path.GetFileName(home), true) != null && System.IO.Path.GetDirectoryName(home) is { Length: > 0 } set && IsSet(set, tracks)) home = set;
        }
        else
        {
            // Several folders: their common parent, when it is a set's (every folder in it with music is the album's).
            home = Common(folders);
            if (home == null || !IsSet(home, tracks)) home = folders.OrderBy(f => f.Length).First();
        }
        return roots.Contains(home) || roots.Any(r => IsInside(r, home)) ? null : home;
    }

    /* A set's folder: no music of its own but the album's, and every folder directly in it holding music holds the album's. */
    private static bool IsSet(string folder, IReadOnlySet<string> tracks)
    {
        try
        {
            if (Directory.EnumerateFiles(folder).Any(f => Music.Contains(System.IO.Path.GetExtension(f)) && !tracks.Contains(f))) return false;
            foreach (var sub in Directory.EnumerateDirectories(folder))
                if (Directory.EnumerateFiles(sub).Any(f => Music.Contains(System.IO.Path.GetExtension(f)) && !tracks.Contains(f))) return false;
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return false; }
    }

    private static string? Common(List<string> folders)
    {
        var parts = folders.Select(f => f.Split('/')).ToList();
        var n = 0;
        while (parts.All(p => p.Length > n && p[n] == parts[0][n])) n++;
        var common = string.Join('/', parts[0].Take(n));
        return common.Length == 0 ? null : common;
    }

    private static bool IsInside(string inner, string outer) => inner.StartsWith(outer.EndsWith('/') ? outer : outer + "/", StringComparison.Ordinal);

    /* The folder's walk, nearer folders first: its pictures and PDFs, booklets first. */
    private static List<Item> Walk(string home, IReadOnlySet<string> tracks)
    {
        var pdfs = new List<(int Order, string Path, string Folder)>();
        var pictures = new List<(int Order, string Path, string Folder)>();
        var queue = new Queue<string>();
        queue.Enqueue(home);
        var read = 0;
        while (queue.Count > 0 && read < MostFolders)
        {
            var folder = queue.Dequeue();
            List<string> files, subs;
            try
            {
                files = [.. Directory.EnumerateFiles(folder)];
                subs = [.. Directory.EnumerateDirectories(folder)];
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { continue; }
            // Another album's folder: music of its own that isn't this album's.
            if (folder != home && files.Any(f => Music.Contains(System.IO.Path.GetExtension(f)) && !tracks.Contains(f))) continue;
            var order = read++;
            var rel = folder == home ? "" : folder[(home.Length + 1)..];
            foreach (var f in files.Where(f => !Hidden(f) && !IsLink(f)))
            {
                var ext = System.IO.Path.GetExtension(f);
                if (ext.Equals(".pdf", StringComparison.OrdinalIgnoreCase)) pdfs.Add((order, f, rel));
                else if (AlbumFileKinds.IsPicture(ext)) pictures.Add((order, f, rel));
            }
            foreach (var sub in subs.Where(d => !Hidden(d) && !IsLink(d) && !NotOurs.Contains(System.IO.Path.GetFileName(d))).Order(Natural.Instance))
                queue.Enqueue(sub);
        }
        var items = new List<Item>();
        foreach (var (kind, list) in new[] { ("pdf", pdfs), ("image", pictures) })
            foreach (var (_, path, folder) in list.OrderBy(x => x.Order).ThenBy(x => System.IO.Path.GetFileName(x.Path), Natural.Instance))
            {
                if (items.Count >= MostItems) break;
                FileInfo fi;
                try { fi = new FileInfo(path); if (!fi.Exists) continue; }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException) { continue; }
                var pages = kind == "pdf" ? Booklets.Pages(fi) : 0;
                // A PDF poppler can't read, or one read where there's no poppler, can't be shown: left out.
                if (kind == "pdf" && pages < 1) continue;
                items.Add(new Item(IdOf(fi), kind, System.IO.Path.GetFileNameWithoutExtension(path), folder, fi.Length, fi.FullName, pages));
            }
        return items;
    }

    /* Every file kept is as it was listed: one rewritten in place (a booklet replaced) changes no folder's time. */
    private static bool Unchanged(List<Item> items)
    {
        try { return items.All(i => new FileInfo(i.Path) is { Exists: true } f && IdOf(f) == i.Id); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return false; }
    }

    private static bool Hidden(string path) => System.IO.Path.GetFileName(path).StartsWith('.');

    private static bool IsLink(string path)
    {
        try { return File.GetAttributes(path).HasFlag(FileAttributes.ReparsePoint); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return true; }
    }

    /* The album's track files, as the library has them. */
    private static HashSet<string> TrackPaths(long albumId)
    {
        var paths = new HashSet<string>(StringComparer.Ordinal);
        using var c = Db.Open();
        using var t = c.CreateCommand();
        t.CommandText = "SELECT DISTINCT path FROM tracks WHERE album_id = $id";
        t.Parameters.AddWithValue("$id", albumId);
        using var r = t.ExecuteReader();
        while (r.Read()) if (!r.IsDBNull(0)) paths.Add(Same(r.GetString(0)));
        return paths;
    }

    /* The album's folder's time and its folders': a file added or taken away changes it. */
    private static string Stamp(string home)
    {
        try { return home + "\n" + Directory.GetLastWriteTimeUtc(home).Ticks; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return home; }
    }

    /// <summary>A path as one, however it was written.</summary>
    internal static string Same(string path)
    {
        try { return System.IO.Path.TrimEndingDirectorySeparator(System.IO.Path.GetFullPath(path)); }
        catch (Exception e) when (e is ArgumentException or NotSupportedException or PathTooLongException) { return path; }
    }

    /// <summary>A file's id: its path, size and time, so a changed file has a new one (and a new address).</summary>
    public static string IdOf(FileInfo f) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes($"{f.FullName}\n{f.Length}\n{f.LastWriteTimeUtc.Ticks}")))[..16];

    /// <summary>Forgets what was read, for a test that changes a folder within the ten minutes.</summary>
    internal static void Forget() => Cache.Clear();
}

/// <summary>Names in natural order: "page 2" before "page 10", case aside.</summary>
internal sealed partial class Natural : IComparer<string>
{
    public static readonly Natural Instance = new();

    [GeneratedRegex(@"\d+|\D+")]
    private static partial Regex Runs();

    public int Compare(string? x, string? y)
    {
        var a = Runs().Matches(x ?? ""); var b = Runs().Matches(y ?? "");
        for (int i = 0; i < Math.Min(a.Count, b.Count); i++)
        {
            string p = a[i].Value, q = b[i].Value;
            int c;
            if (char.IsAsciiDigit(p[0]) && char.IsAsciiDigit(q[0]))
            {
                var (pt, qt) = (p.TrimStart('0'), q.TrimStart('0'));
                c = pt.Length != qt.Length ? pt.Length.CompareTo(qt.Length) : string.CompareOrdinal(pt, qt);
            }
            else c = string.Compare(p, q, StringComparison.OrdinalIgnoreCase);
            if (c != 0) return c;
        }
        var n = a.Count.CompareTo(b.Count);
        return n != 0 ? n : string.CompareOrdinal(x, y);
    }
}
