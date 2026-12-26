// HeldDiscs.cs — the CDs held until chosen (CD-5 of todo.md): ripped and checked, but MusicBrainz couldn't name them for
// sure, so kept outside the music folders (RipFiling.Held) with what was found (held.json). From Settings → Music folders
// the owner picks a release found, or one searched for on MusicBrainz, or files the disc by its own CD-Text names, or
// deletes the rip (the owner's choice of all four). Filing retags each FLAC (metaflac), names it as a found album's is
// named, adds the cover, and moves it where CD rips go (RipDestination.cs), as a disc MusicBrainz knew is filed.
using System.Globalization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Server.Rip;

internal static partial class HeldDiscs
{
    // One filing at a time: two taps on File, or File and Delete together, never cross.
    private static readonly SemaphoreSlim Gate = new(1, 1);

    // A disc ID (MusicBrainz's base64, with '.', '_' and '-'): nothing that leaves the held folder.
    [GeneratedRegex(@"^[A-Za-z0-9._-]{1,64}$")]
    private static partial Regex DiscId();

    /// <summary>A held disc's held.json and its folder, or null where there is none by that ID.</summary>
    private static (JsonObject Held, string Dir)? Read(string id)
    {
        if (!DiscId().IsMatch(id) || id.Contains("..", StringComparison.Ordinal)) return null;
        var dir = Path.Combine(RipFiling.Held, id);
        try { return File.Exists(Path.Combine(dir, "held.json")) && JsonNode.Parse(File.ReadAllText(Path.Combine(dir, "held.json"))) is JsonObject o ? (o, dir) : null; }
        catch (System.Text.Json.JsonException) { return null; }
    }

    /// <summary>Every held disc, as held.json has it, with its "id".</summary>
    public static JsonArray List()
    {
        if (!Directory.Exists(RipFiling.Held)) return [];
        var list = new JsonArray();
        foreach (var dir in Directory.GetDirectories(RipFiling.Held).Order(StringComparer.Ordinal))
        {
            if (Read(Path.GetFileName(dir)) is not { } h) continue;
            h.Held["id"] = Path.GetFileName(dir);
            list.Add((JsonNode)h.Held);
        }
        return list;
    }

    /// <summary>MusicBrainz's releases of <paramref name="album"/> by <paramref name="artist"/> with the held disc's number of tracks; or why not, with an HTTP status.</summary>
    public static async Task<(JsonArray? Found, string Why, int Status)> Search(string id, string artist, string album)
    {
        if (Read(id) is not { } h) return (null, "No held CD by that ID", 404);
        if (artist.Trim().Length == 0 && album.Trim().Length == 0) return (null, "Say the artist, the album or both", 400);
        var (found, why) = await RipRelease.Search(artist, album, (int?)h.Held["tracks"] ?? 0);
        return found == null ? (null, why, 502) : (found, "", 200);
    }

    /// <summary>The held disc filed as release <paramref name="mbid"/>: the folder it went to, or why not, with an HTTP status.</summary>
    public static async Task<(string? Folder, string Why, int Status)> FileAs(string id, string mbid)
    {
        await Gate.WaitAsync();
        try
        {
            if (Read(id) is not { } h) return (null, "No held CD by that ID", 404);
            var (release, why) = await RipRelease.Get(mbid);
            if (release == null) return (null, why, 502);
            var files = Files(h.Held);
            var media = RipRelease.Media(release);
            var medium = media.FindIndex(m => (m["discs"] as JsonArray ?? []).Any(d => RipRelease.Str(d?["id"]) == id));
            if (medium < 0) medium = media.FindIndex(m => RipRelease.Tracks(m).Count == files.Count);
            if (medium < 0) return (null, $"That release has no disc of {files.Count} tracks", 400);
            if (RipDestination.Where() is not (string dest, _)) return (null, "CD rips can't be filed now: " + RipDestination.Where().Why, 409);
            var album = new RipAlbum(release, medium);
            var cover = Path.Combine(h.Dir, "cover.jpg");
            if (!File.Exists(cover) && !await RipFiling.Cover(album, cover)) cover = "";
            var named = new List<(string From, string To)>();
            for (var i = 0; i < files.Count; i++)
            {
                var tags = RipRelease.Tags(album, i + 1);
                tags.AddRange(Kept(id, files[i]));
                if (await CdTools.Retag(Path.Combine(h.Dir, files[i].File), tags, cover.Length > 0 ? cover : null) is { } no) return (null, $"track {i + 1}: {no}", 500);
                named.Add((files[i].File, RipFiling.Name(album, i + 1, tags.First(t => t.Item1 == "TITLE").Item2)));
            }
            var r = album.Release;
            var said = $"filed as {RipRelease.Credit(r["artist-credit"])}, {RipRelease.Str(r["title"])} ({RipRelease.Str(r["date"])} {RipRelease.Str(r["country"])}, {mbid}), chosen in the app";
            return (Finish(id, h.Dir, named, RipFiling.Folder(dest, album), said), "", 200);
        }
        finally { Gate.Release(); }
    }

    /// <summary>The held disc filed by its own CD-Text names (Unknown Artist, Unknown Album where it has none): the folder it went to, or why not.</summary>
    public static async Task<(string? Folder, string Why, int Status)> FileAsIs(string id)
    {
        await Gate.WaitAsync();
        try
        {
            if (Read(id) is not { } h) return (null, "No held CD by that ID", 404);
            if (RipDestination.Where() is not (string dest, _)) return (null, "CD rips can't be filed now: " + RipDestination.Where().Why, 409);
            var text = h.Held["cd_text"] as JsonObject;
            var artist = RipRelease.Str(text?["performer"]) is { Length: > 0 } p ? p : "Unknown Artist";
            var albumName = RipRelease.Str(text?["title"]) is { Length: > 0 } t ? t : "Unknown Album";
            var files = Files(h.Held);
            var named = new List<(string From, string To)>();
            for (var i = 0; i < files.Count; i++)
            {
                string N(int n) => n.ToString(CultureInfo.InvariantCulture);
                var tags = new List<(string, string)>
                {
                    ("TITLE", files[i].Title), ("ARTIST", artist), ("ALBUMARTIST", artist), ("ALBUM", albumName),
                    ("TRACKNUMBER", N(i + 1)), ("TRACKTOTAL", N(files.Count)),
                };
                tags.AddRange(Kept(id, files[i]));
                if (await CdTools.Retag(Path.Combine(h.Dir, files[i].File), tags) is { } no) return (null, $"track {i + 1}: {no}", 500);
                named.Add((files[i].File, RipFiling.Safe($"{i + 1:00} {files[i].Title}") + ".flac"));
            }
            var folder = Path.Combine(dest, RipFiling.Safe(artist), RipFiling.Safe(albumName));
            return (Finish(id, h.Dir, named, folder, $"filed as {artist}, {albumName} by its CD-Text, chosen in the app"), "", 200);
        }
        finally { Gate.Release(); }
    }

    /// <summary>The held disc's rip thrown away; whether there was one.</summary>
    public static async Task<bool> Delete(string id)
    {
        await Gate.WaitAsync();
        try
        {
            if (Read(id) is not { } h) return false;
            Directory.Delete(h.Dir, true);
            Server.Log($"[cd] held disc {id} deleted in the app");
            return true;
        }
        finally { Gate.Release(); }
    }

    private sealed record HeldFile(string File, string Title, string AccurateRip, bool PreEmphasis);

    // Its tracks' files, as held.json lists them.
    private static List<HeldFile> Files(JsonObject held) =>
        [.. (held["files"] as JsonArray ?? []).OfType<JsonObject>().Select(f => new HeldFile(RipRelease.Str(f["file"]), RipRelease.Str(f["title"]),
            RipRelease.Str(f["accuraterip"]), f["pre_emphasis"] is JsonValue v && v.TryGetValue<bool>(out var pre) && pre))];

    // What the rip itself found, kept whatever it is filed as: its disc ID, the AccurateRip result, pre-emphasis.
    private static IEnumerable<(string, string)> Kept(string id, HeldFile f)
    {
        yield return ("MUSICBRAINZ_DISCID", id);
        if (f.AccurateRip.Length > 0) yield return ("ACCURATERIPRESULT", f.AccurateRip);
        if (f.PreEmphasis) yield return ("PRE_EMPHASIS", "yes");
    }

    // Each file given its name, moved into [folder] with the cover and rip.log (said how it was filed), the disc kept
    // as ripped there, and the held folder gone.
    private static string Finish(string id, string dir, List<(string From, string To)> named, string folder, string said)
    {
        foreach (var (from, to) in named) File.Move(Path.Combine(dir, from), Path.Combine(dir, to), true);
        var log = File.Exists(Path.Combine(dir, "rip.log")) ? File.ReadAllText(Path.Combine(dir, "rip.log")) : "";
        log += $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} INFO disc {id} {said}: {folder}\n";
        RipFiling.Keep(id, folder, RipFiling.Move(dir, folder, log));
        Directory.Delete(dir, true);
        Server.Log($"[cd] held disc {id} {said}: {folder}");
        return folder;
    }
}
