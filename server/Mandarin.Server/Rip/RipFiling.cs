// RipFiling.cs — where a ripped CD's files go (CD-3 of todo.md). A disc whose album is known is filed as
// Artist/Album (Year)/01 Title.flac, a set's discs as 1-01 Title.flac in the one folder, with cover.jpg (the Cover Art
// Archive's front) beside them and rip.log saying how each disc went; one not known is held, outside the music folders,
// until chosen in the app, with what MusicBrainz found (held.json). Names are made safe for any filesystem the music
// may be shared to. Which disc went where is kept (cd-rips.json in the data folder), so a disc already ripped is known
// while its files are there.
using System.Text;
using System.Text.Json.Nodes;

using Mandarin.Server.Identify;

namespace Mandarin.Server.Rip;

internal static class RipFiling
{
    private static readonly object Gate = new();
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };

    /// <summary>Where discs are held until chosen.</summary>
    public static string Held => Path.Combine(Server.DataDir, "CD rips held");

    /// <summary>Where the Cover Art Archive is (the configuration's coverart_url in the tests).</summary>
    public static string CoverArt { get; set; } = "https://coverartarchive.org";

    private static string Index => Path.Combine(Server.DataDir, "cd-rips.json");

    /// <summary>A name made safe: no characters Windows or a share refuses, no dots or spaces at the end, at most 120 long.</summary>
    public static string Safe(string s)
    {
        var sb = new StringBuilder();
        foreach (var c in s) sb.Append(c < 32 || "\\/:*?\"<>|".Contains(c) ? '_' : c);
        var name = sb.ToString().Trim();
        if (name.Length > 120) name = name[..120];
        name = name.TrimEnd('.', ' ');
        return name.Length > 0 ? name : "_";
    }

    /// <summary>The album's folder under <paramref name="root"/>: Artist/Album (Year).</summary>
    public static string Folder(string root, RipAlbum a)
    {
        var r = a.Release;
        var rg = r["release-group"] as JsonObject;
        var date = RipRelease.Str(rg?["first-release-date"]) is { Length: >= 4 } first ? first : RipRelease.Str(r["date"]);
        var album = RipRelease.Str(r["title"]) + (date.Length >= 4 ? $" ({date[..4]})" : "");
        return Path.Combine(root, Safe(RipRelease.Credit(r["artist-credit"])), Safe(album));
    }

    /// <summary>Track <paramref name="n"/>'s file name: "01 Title.flac", or "1-01 Title.flac" in a set of discs.</summary>
    public static string Name(RipAlbum a, int n, string title)
    {
        var discs = RipRelease.Media(a.Release).Count;
        var disc = (int?)RipRelease.Media(a.Release)[a.Medium]["position"] ?? a.Medium + 1;
        return Safe((discs > 1 ? $"{disc}-" : "") + $"{n:00} {title}") + ".flac";
    }

    /// <summary>The front cover from the Cover Art Archive (the release's, else its group's), saved to <paramref name="path"/>; whether there is one.</summary>
    public static async Task<bool> Cover(RipAlbum a, string path)
    {
        var rg = RipRelease.Str(a.Release["release-group"]?["id"]);
        foreach (var url in new[] { $"release/{RipRelease.Str(a.Release["id"])}/front-1200", rg.Length > 0 ? $"release-group/{rg}/front-1200" : null })
        {
            if (url == null) continue;
            try
            {
                Lookups.Allowed(CoverArt);
                using var r = await Http.GetAsync($"{CoverArt.TrimEnd('/')}/{url}");
                if (!r.IsSuccessStatusCode) continue;
                await File.WriteAllBytesAsync(path, await r.Content.ReadAsByteArrayAsync());
                return true;
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException or LookupError) { return false; }
        }
        return false;
    }

    /// <summary>Where disc <paramref name="id"/> was filed, while every one of its files is still there; or null.</summary>
    public static string? Ripped(string id)
    {
        lock (Gate)
        {
            if (Read()[id] is not JsonObject e) return null;
            var files = (e["files"] as JsonArray ?? []).Select(RipRelease.Str).ToList();
            return files.Count > 0 && files.All(File.Exists) ? RipRelease.Str(e["folder"]) : null;
        }
    }

    /// <summary>Disc <paramref name="id"/> kept as filed in <paramref name="folder"/> as <paramref name="files"/>.</summary>
    public static void Keep(string id, string folder, IEnumerable<string> files)
    {
        lock (Gate)
        {
            var all = Read();
            all[id] = new JsonObject { ["folder"] = folder, ["files"] = new JsonArray([.. files.Select(f => (JsonNode)f)]) };
            File.WriteAllText(Index, all.ToJsonString());
        }
    }

    private static JsonObject Read()
    {
        try { return File.Exists(Index) && JsonNode.Parse(File.ReadAllText(Index)) is JsonObject o ? o : []; }
        catch (System.Text.Json.JsonException) { return []; }
    }

    /// <summary>
    /// The files in <paramref name="work"/> (named as they will be) moved into <paramref name="folder"/>, a file there of
    /// the same name replaced; its cover.jpg kept where it has one; <paramref name="log"/> added to its rip.log.
    /// </summary>
    public static List<string> Move(string work, string folder, string log)
    {
        Directory.CreateDirectory(folder);
        var moved = new List<string>();
        foreach (var f in Directory.GetFiles(work, "*.flac").Order(StringComparer.Ordinal))
        {
            var to = Path.Combine(folder, Path.GetFileName(f));
            File.Move(f, to, true);
            moved.Add(to);
        }
        var cover = Path.Combine(work, "cover.jpg");
        if (File.Exists(cover) && !File.Exists(Path.Combine(folder, "cover.jpg"))) File.Move(cover, Path.Combine(folder, "cover.jpg"));
        File.AppendAllText(Path.Combine(folder, "rip.log"), log);
        return moved;
    }
}
