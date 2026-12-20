// BoxDiscs.cs — an album of two discs or more as a box set (item 659, as Rouen's box-sets.md): its discs, each with
// its number, its title, its tracks' count and length, the folder it is in and its cover, for /api/album's `box`.
//
// A disc's title: its files' own (DISCSUBTITLE, TSST, WM/SetSubTitle: read from the disc's first file when the box's
// page is asked, kept until the file changes), else its folder's name with the disc's part taken off ("CD2 - Get
// Your Wings", "Toys in the Attic (CD3)"); none, the app's "Disc 2", where that leaves nothing or the box's own title.
// A disc's folder: the folder directly inside the box's (AlbumFiles.HomeOf) that holds its tracks and no other
// disc's; everything inside it is the disc's (its Extra, its cover), the rest of the box's folder the box's own. A
// disc's cover: a picture in its folder named cover, front or folder, the nearest first; none, the box's.
using System.Collections.Concurrent;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Server;

internal static partial class BoxDiscs
{
    /// <summary>One of an album's tracks as a box is made from it: its disc, its file and its length.</summary>
    public sealed record Track(long Disc, string? Path, double Seconds);

    private static readonly ConcurrentDictionary<string, string?> Subtitles = new();

    // A disc named in a folder's name, with the brackets round it: "(CD3)", "[Disc 2]", "CD 04", "Disque 1".
    [GeneratedRegex(@"[\(\[]?\s*(?<![\p{L}\p{N}])(?:cd|dis[ck]|disque|disco)\s*[-_.#]?\s*0*[1-9]\d{0,2}(?!\d)\s*[\)\]]?", RegexOptions.IgnoreCase)]
    private static partial Regex DiscPart();

    /// <summary>A disc folder's name with its disc's part taken off: "CD2 - Get Your Wings" is "Get Your Wings"; "CD1" none.</summary>
    public static string? TitleFromFolder(string name)
    {
        if (AlbumFiles.DiscOf(name, true) == null) return null;
        var t = DiscPart().Replace(name, " ").Trim(' ', '-', '–', '—', '_', '.', ':', ',');
        t = Regex.Replace(t, @"\s{2,}", " ");
        return t.Length > 0 ? t : null;
    }

    /// <summary>The box's discs in order, or null where its tracks lie on fewer than two.</summary>
    public static JsonArray? Json(Album al, IReadOnlyList<Track> tracks, IReadOnlyList<AlbumFiles.Item> files, IEnumerable<string> roots)
    {
        var discs = tracks.GroupBy(t => t.Disc).OrderBy(g => g.Key).ToList();
        if (discs.Count < 2) return null;
        var home = AlbumFiles.HomeOf(al, roots);
        var folders = discs.ToDictionary(g => g.Key, g => FolderOf(home, g, tracks));
        var box = new JsonArray();
        foreach (var g in discs)
        {
            var folder = folders[g.Key];
            var title = Subtitle(g.FirstOrDefault()?.Path) ?? (folder != null ? TitleFromFolder(folder.Split('/')[^1]) : null);
            if (title != null && string.Equals(title.Trim(), al.Title.Trim(), StringComparison.OrdinalIgnoreCase)) title = null;
            var cover = folder == null ? null : files.FirstOrDefault(f => f.Kind == "image" && Inside(f.Folder, folder)
                && System.IO.Path.GetFileNameWithoutExtension(f.Path).ToLowerInvariant() is "cover" or "front" or "folder");
            box.Add(new JsonObject
            {
                ["n"] = g.Key,
                ["title"] = title,
                ["tracks"] = g.Count(),
                ["length"] = (long)Math.Floor(g.Sum(t => t.Seconds) + 0.5),
                ["folder"] = folder,
                ["cover"] = cover?.Id,
            });
        }
        return box;
    }

    /// <summary>Whether a file in [folder] (below the album's) is inside the disc's [disc] folder.</summary>
    public static bool Inside(string folder, string disc) => folder == disc || folder.StartsWith(disc + "/", StringComparison.Ordinal);

    /* The disc's folder below the box's: the first folder down holding all its tracks and no other disc's; null where there's none. */
    private static string? FolderOf(string? home, IGrouping<long, Track> disc, IReadOnlyList<Track> all)
    {
        if (home == null) return null;
        string? Top(string? path)
        {
            var dir = path == null ? null : System.IO.Path.GetDirectoryName(AlbumFiles.Same(path));
            if (dir == null || !dir.StartsWith(home + "/", StringComparison.Ordinal)) return null;
            return dir[(home.Length + 1)..].Split('/')[0];
        }
        var tops = disc.Select(t => Top(t.Path)).Distinct().ToList();
        if (tops.Count != 1 || tops[0] is not { } top) return null;
        return all.Any(t => t.Disc != disc.Key && Top(t.Path) == top) ? null : top;
    }

    /* The disc's title in its first file's tags, read once while the file stays as it is. */
    private static string? Subtitle(string? path)
    {
        if (path == null) return null;
        string key;
        try { var f = new FileInfo(path); if (!f.Exists) return null; key = $"{f.FullName}\n{f.Length}\n{f.LastWriteTimeUtc.Ticks}"; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
        return Subtitles.GetOrAdd(key, _ =>
        {
            try
            {
                var v = Tags.TagReader.ParseFile(path).Common["discsubtitle"];
                var s = (v is List<object?> l ? l.FirstOrDefault() : v) as string;
                return string.IsNullOrWhiteSpace(s) ? null : s.Trim();
            }
            catch (Exception) { return null; }   // a file the reader can't read: no title of its own
        });
    }
}
