// RipRelease.cs — what a ripped CD is (CD-3 of todo.md): its releases asked of MusicBrainz by its disc ID, or, when
// none has that ID, by its table of contents (near matches). One release, or several that agree (the same album, artist
// and track titles: pressings differing only in country, label or year), is the album: the earliest of them, its tags
// written in full. Anything else (nothing found, near matches only, releases that differ, MusicBrainz not reached) is
// held for the owner to choose in the app, with what was found.
using System.Globalization;
using System.Text.Json.Nodes;
using Mandarin.Server.Identify;
using TJs = Mandarin.Server.Tags.Js;

namespace Mandarin.Server.Rip;

/// <summary>The release a disc is, and which of its media (discs) this one is.</summary>
internal sealed record RipAlbum(JsonObject Release, int Medium);

internal static class RipRelease
{
    private const string Inc = "recordings+artist-credits+release-groups+labels+isrcs+genres";

    /// <summary>The album, or null and why it is held, with the releases found (each as MusicBrainz has it).</summary>
    public static async Task<(RipAlbum? Album, string Why, List<JsonObject> Found)> Find(CdToc toc, string discId)
    {
        if (Jobs.Mb is not { } mb) return (null, "MusicBrainz isn't set up", []);
        List<JsonObject> exact, near = [];
        try
        {
            exact = await Look(mb, $"discid/{Uri.EscapeDataString(discId)}?inc={Inc}&cdstubs=no");
            if (exact.Count == 0) near = await Look(mb, $"discid/-?toc={Uri.EscapeDataString(toc.MusicBrainzToc())}&inc={Inc}&cdstubs=no");
        }
        catch (LookupError e) { return (null, "MusicBrainz couldn't be reached: " + e.Message, []); }
        if (exact.Count == 0 && near.Count == 0) return (null, "MusicBrainz doesn't know the disc", []);
        if (exact.Count == 0) return (null, $"MusicBrainz has no release with this disc, only {near.Count} near it", near);
        var titles = exact.Select(r => Same(r, Medium(r, discId, toc))).Distinct().ToList();
        if (titles.Count > 1) return (null, $"MusicBrainz has {exact.Count} releases with this disc, not all the same album", exact);
        var first = exact.OrderBy(r => Str(r["date"]) is { Length: > 0 } d ? d : "9999", StringComparer.Ordinal).First();
        return (new RipAlbum(first, Medium(first, discId, toc)), exact.Count == 1 ? "" : $"{exact.Count} releases with this disc, all the same album: the earliest", exact);
    }

    // The releases MusicBrainz answers [path] with; none where it knows none (404).
    private static async Task<List<JsonObject>> Look(MusicBrainz mb, string path)
    {
        try
        {
            var answer = await MusicBrainz.Ask(mb.BaseUrl, $"{mb.BaseUrl}/{path}&fmt=json", [("User-Agent", mb.UserAgent), ("Accept", "application/json")], 20000);
            return Releases(TJs.Json(answer) is { } text ? JsonNode.Parse(text) : null);
        }
        catch (LookupError e) when (e.Status == 404) { return []; }
    }

    private static List<JsonObject> Releases(JsonNode? answer) =>
        [.. (answer?["releases"] as JsonArray ?? []).OfType<JsonObject>().Where(r => Str(r["id"]).Length > 0)];

    /// <summary>Which of the release's media is the disc: the one with its disc ID, else the first with its number of tracks.</summary>
    public static int Medium(JsonObject release, string? discId, CdToc toc)
    {
        var media = Media(release);
        var byId = media.FindIndex(m => (m["discs"] as JsonArray ?? []).Any(d => Str(d?["id"]) == discId));
        if (byId >= 0) return byId;
        var byCount = media.FindIndex(m => Tracks(m).Count == toc.Audio.Count);
        return Math.Max(byCount, 0);
    }

    // The album, artist and track titles, said alike whatever their case or spacing: what pressings of one album share.
    private static string Same(JsonObject r, int medium) =>
        string.Join("\u0001", new[] { Str(r["title"]), Credit(r["artist-credit"]) }.Concat(Tracks(Media(r).ElementAtOrDefault(medium)).Select(t => Str(t["title"]))))
            .ToLowerInvariant().Replace(" ", "", StringComparison.Ordinal);

    /// <summary>A release's media, in order.</summary>
    public static List<JsonObject> Media(JsonObject r) =>
        [.. (r["media"] as JsonArray ?? []).OfType<JsonObject>().OrderBy(m => (int?)m["position"] ?? 0)];

    /// <summary>A medium's tracks, in order.</summary>
    public static List<JsonObject> Tracks(JsonObject? m) =>
        [.. (m?["tracks"] as JsonArray ?? []).OfType<JsonObject>().OrderBy(t => (int?)t["position"] ?? 0)];

    /// <summary>A credit as MusicBrainz shows it: each name and its join phrase.</summary>
    public static string Credit(JsonNode? credit) =>
        string.Concat((credit as JsonArray ?? []).OfType<JsonObject>().Select(c => Str(c["name"]) + Str(c["joinphrase"])));

    /// <summary>A text field, or "".</summary>
    public static string Str(JsonNode? v) => v is JsonValue j && j.TryGetValue<string>(out var s) ? s : "";

    /// <summary>
    /// Every tag of track <paramref name="n"/> (from 1) of the album's disc: names, numbers with totals, dates, genre,
    /// label, catalogue number, barcode, ISRC and the MusicBrainz IDs, as Picard writes them.
    /// </summary>
    public static List<(string, string)> Tags(RipAlbum a, int n)
    {
        var r = a.Release;
        var media = Media(r);
        var medium = media[a.Medium];
        var tracks = Tracks(medium);
        var t = tracks[n - 1];
        var rec = t["recording"] as JsonObject;
        var rg = r["release-group"] as JsonObject;
        var label = (r["label-info"] as JsonArray ?? []).OfType<JsonObject>().FirstOrDefault();
        string Inv(int i) => i.ToString(CultureInfo.InvariantCulture);
        // The track's own credit, else the album's (a track MusicBrainz gives none).
        var credit = Credit(t["artist-credit"] ?? rec?["artist-credit"]) is { Length: > 0 } ? t["artist-credit"] ?? rec?["artist-credit"] : r["artist-credit"];
        var tags = new List<(string, string)>
        {
            ("TITLE", Str(t["title"]) is { Length: > 0 } title ? title : Str(rec?["title"])),
            ("ARTIST", Credit(credit)),
            ("ALBUM", Str(r["title"])),
            ("ALBUMARTIST", Credit(r["artist-credit"])),
            ("TRACKNUMBER", Inv(n)), ("TRACKTOTAL", Inv(tracks.Count)),
            ("DISCNUMBER", Inv((int?)medium["position"] ?? a.Medium + 1)), ("DISCTOTAL", Inv(media.Count)),
            ("DATE", Str(r["date"])), ("ORIGINALDATE", Str(rg?["first-release-date"])),
            ("GENRE", Genre(r, rg)), ("LABEL", Str(label?["label"]?["name"])), ("CATALOGNUMBER", Str(label?["catalog-number"])),
            ("BARCODE", Str(r["barcode"])), ("RELEASECOUNTRY", Str(r["country"])), ("MEDIA", Str(medium["format"])),
            ("ISRC", (rec?["isrcs"] as JsonArray ?? []).Select(Str).FirstOrDefault(s => s.Length > 0) ?? ""),
            ("MUSICBRAINZ_ALBUMID", Str(r["id"])), ("MUSICBRAINZ_RELEASEGROUPID", Str(rg?["id"])),
            ("MUSICBRAINZ_TRACKID", Str(rec?["id"])), ("MUSICBRAINZ_RELEASETRACKID", Str(t["id"])),
        };
        foreach (var id in Ids(credit)) tags.Add(("MUSICBRAINZ_ARTISTID", id));
        foreach (var id in Ids(r["artist-credit"])) tags.Add(("MUSICBRAINZ_ALBUMARTISTID", id));
        return [.. tags.Where(x => x.Item2.Length > 0)];
    }

    private static IEnumerable<string> Ids(JsonNode? credit) =>
        (credit as JsonArray ?? []).OfType<JsonObject>().Select(c => Str(c["artist"]?["id"])).Where(s => s.Length > 0);

    // The genre MusicBrainz's voters gave the release most, else its release group, in title case.
    private static string Genre(JsonObject r, JsonObject? rg)
    {
        var g = new[] { r["genres"], rg?["genres"] }.Select(a => (a as JsonArray ?? []).OfType<JsonObject>().OrderByDescending(x => (int?)x["count"] ?? 0).Select(x => Str(x["name"])).FirstOrDefault(s => s.Length > 0)).FirstOrDefault(s => s != null);
        return g is { Length: > 0 } ? CultureInfo.InvariantCulture.TextInfo.ToTitleCase(g) : "";
    }

    /// <summary>
    /// What held.json says of a held disc: its ID and TOC, why it is held, its CD-Text, each release found in brief, and
    /// its <paramref name="files"/> (each track's file, CD-Text title, AccurateRip result and pre-emphasis).
    /// </summary>
    public static JsonObject Held(string id, CdToc toc, string why, List<JsonObject> found, JsonArray files) => new()
    {
        ["disc_id"] = id,
        ["toc"] = toc.MusicBrainzToc(),
        ["why"] = why,
        ["tracks"] = toc.Audio.Count,
        ["cd_text"] = new JsonObject { ["title"] = toc.Title, ["performer"] = toc.Performer },
        ["found"] = new JsonArray([.. found.Select(r => (JsonNode)Brief(r, Media(r).ElementAtOrDefault(Medium(r, id, toc))))]),
        ["files"] = files,
    };

    /// <summary>A release in brief, as the app lists it: its MBID, title, artist, date, country, label, catalogue number, barcode, and the disc's format and tracks.</summary>
    public static JsonObject Brief(JsonObject r, JsonObject? medium)
    {
        var label = (r["label-info"] as JsonArray ?? []).OfType<JsonObject>().FirstOrDefault();
        return new JsonObject
        {
            ["mbid"] = Str(r["id"]), ["title"] = Str(r["title"]), ["artist"] = Credit(r["artist-credit"]),
            ["date"] = Str(r["date"]), ["country"] = Str(r["country"]), ["label"] = Str(label?["label"]?["name"]),
            ["catalog"] = Str(label?["catalog-number"]), ["barcode"] = Str(r["barcode"]), ["format"] = Str(medium?["format"]),
            ["tracks"] = new JsonArray([.. Tracks(medium).Select(t => (JsonNode)Str(t["title"]))]),
        };
    }

    /// <summary>Release <paramref name="mbid"/> as MusicBrainz has it, its media's disc IDs too, or null and why not.</summary>
    public static async Task<(JsonObject? Release, string Why)> Get(string mbid)
    {
        if (Jobs.Mb is not { } mb) return (null, "MusicBrainz isn't set up");
        try
        {
            var answer = await MusicBrainz.Ask(mb.BaseUrl, $"{mb.BaseUrl}/release/{Uri.EscapeDataString(mbid)}?inc={Inc}+discids&fmt=json",
                [("User-Agent", mb.UserAgent), ("Accept", "application/json")], 20000);
            return TJs.Json(answer) is { } text && JsonNode.Parse(text) is JsonObject r && Str(r["id"]).Length > 0 ? (r, "") : (null, "MusicBrainz said nothing of it");
        }
        catch (LookupError e) { return (null, e.Status == 404 ? "MusicBrainz has no such release" : "MusicBrainz couldn't be reached: " + e.Message); }
    }

    /// <summary>
    /// MusicBrainz's releases of <paramref name="album"/> by <paramref name="artist"/> with a disc of <paramref name="tracks"/>
    /// tracks, in brief (that disc's format; the tracks' titles come once one is chosen); or null and why not.
    /// </summary>
    public static async Task<(JsonArray? Found, string Why)> Search(string artist, string album, int tracks)
    {
        if (Jobs.Mb is not { } mb) return (null, "MusicBrainz isn't set up");
        static string Q(string s) => "\"" + s.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("\"", "\\\"", StringComparison.Ordinal) + "\"";
        var terms = new List<string> { $"tracksmedium:{tracks}" };
        if (album.Trim().Length > 0) terms.Add("release:" + Q(album.Trim()));
        if (artist.Trim().Length > 0) terms.Add("artist:" + Q(artist.Trim()));
        try
        {
            var answer = await MusicBrainz.Ask(mb.BaseUrl, $"{mb.BaseUrl}/release/?query={Uri.EscapeDataString(string.Join(" AND ", terms))}&limit=25&fmt=json",
                [("User-Agent", mb.UserAgent), ("Accept", "application/json")], 20000);
            var found = Releases(TJs.Json(answer) is { } text ? JsonNode.Parse(text) : null);
            return (new JsonArray([.. found.Select(r => (r, m: Media(r).FirstOrDefault(m => (int?)m["track-count"] == tracks)))
                .Where(x => x.m != null).Select(x => (JsonNode)Brief(x.r, x.m))]), "");
        }
        catch (LookupError e) { return (null, e.Status == 404 ? "MusicBrainz found nothing" : "MusicBrainz couldn't be reached: " + e.Message); }
    }
}
