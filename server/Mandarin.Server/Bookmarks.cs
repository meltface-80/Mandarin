// Bookmarks.cs — the Library's bookmarks (item 567; Mallard's lib/bookmarks.js, bug-list items 82, 153, 183, 203): a
// bookmark saves the Library's view under a name and reopens it in one tap. A bookmark is a NAMED VIEW, nothing else:
// the Library's Focus (each facet's values, a "!" in front of one left out; the listening) and its sort, its way and a
// shuffle's seed, as the page keeps them (public/app/walls.js libView; the app's core LibraryView). No track, no place.
// Kept on the server for every device, the page's and the app's alike: the setting "bookmarks", which a backup carries
// with the other settings (Admin/Backup.cs SettingsKeys). Every rule here is pure; the routes are BookmarkRoutes.cs.
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static class Bookmarks
{
    /// <summary>How many bookmarks there can be.</summary>
    public const int Max = 50;
    /// <summary>The longest name kept: a longer one is cut there.</summary>
    public const int NameMost = 120;
    /// <summary>The longest Focus value kept, and how many values a facet keeps.</summary>
    private const int ValueMost = 200, ValuesMost = 100;

    /// <summary>Each sort the Library has, with the way it opens with (the page's LIB_SORT_OPTIONS).</summary>
    public static readonly (string Id, string Dir)[] Sorts =
        [("album", "asc"), ("artist", "asc"), ("year", "desc"), ("added", "desc"), ("plays", "desc"), ("lastplayed", "desc"), ("random", "asc")];
    /// <summary>The listening's choices (the page's LIB_PLAYED_OPTIONS).</summary>
    public static readonly string[] Playeds = ["any", "never", "6", "12"];
    /// <summary>The Focus's facets, in the sheet's order (the page's LIB_FACET_IDS).</summary>
    public static readonly string[] FacetIds = ["genre", "source", "decade", "format", "rate", "bits", "chan", "letter", "added"];

    private static string? Text(JsonNode? n) => n is JsonValue v && v.GetValueKind() == JsonValueKind.String ? v.GetValue<string>() : null;

    // A JSON number as JavaScript's Number would read it, else NaN.
    private static double Number(JsonNode? n) =>
        n is JsonValue v && v.GetValueKind() == JsonValueKind.Number ? double.Parse(v.ToJsonString(), CultureInfo.InvariantCulture) : double.NaN;

    // A Focus value as words: a string as it is, a whole number (a decade, a rate) as its figures; anything else none.
    private static string? Word(JsonNode? n)
    {
        if (Text(n) is { } s) return s;
        var d = Number(n);
        return double.IsFinite(d) && d == Math.Floor(d) && Math.Abs(d) < 1e15 ? ((long)d).ToString(CultureInfo.InvariantCulture) : null;
    }

    /// <summary>
    /// A view made sane: only the keys the Library's view has, each one of its own values (the sort one of the Library's,
    /// else Album name; the way asc or desc, else the sort's own; the seed a whole number from 1, else 1; the listening one
    /// of its four, else Any; each facet a list of words, each once). Whatever else it held is dropped, the name filter too
    /// (a momentary narrowing, never kept with the view).
    /// </summary>
    public static JsonObject SanitizeView(JsonNode? view)
    {
        var v = view as JsonObject;
        var sortWord = Text(v?["sort"]) ?? "";
        var sort = Sorts.FirstOrDefault(x => x.Id == sortWord);
        if (sort.Id == null) sort = Sorts[0];
        var dirWord = Text(v?["dir"]);
        var seedText = Text(v?["seed"]);
        var seed = seedText != null && long.TryParse(seedText.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var ps) ? ps : Number(v?["seed"]);
        var played = Text(v?["played"]);
        var o = new JsonObject
        {
            ["sort"] = sort.Id,
            ["dir"] = dirWord is "asc" or "desc" ? dirWord : sort.Dir,
            ["seed"] = double.IsFinite(seed) && seed >= 1 && seed <= int.MaxValue ? (long)Math.Floor(seed) : 1L,
            ["played"] = played != null && Playeds.Contains(played) ? played : "any",
        };
        foreach (var id in FacetIds)
        {
            var list = new List<string>();
            if (v?[id] is JsonArray a)
                foreach (var x in a)
                    if (Word(x) is { } w && w.Length > 0 && w.Length <= ValueMost && !list.Contains(w) && list.Count < ValuesMost) list.Add(w);
            o[id] = new JsonArray([.. list.Select(x => (JsonNode)JsonValue.Create(x))]);
        }
        return o;
    }

    /// <summary>A stored bookmark made sane on reading, or null (one with no name). [newId] and [now] fill what it lacks.</summary>
    public static JsonObject? Sanitize(JsonNode? r, Func<string> newId, long now)
    {
        if (r is not JsonObject o) return null;
        var name = (Text(o["name"]) ?? "").Trim();
        if (name.Length > NameMost) name = name[..NameMost];
        if (name.Length == 0) return null;
        var id = Text(o["id"]);
        var at = Number(o["at"]);
        return new JsonObject
        {
            ["id"] = string.IsNullOrEmpty(id) ? newId() : id,
            ["name"] = name,
            ["view"] = SanitizeView(o["view"]),
            ["at"] = double.IsFinite(at) ? (long)at : now,
        };
    }

    /// <summary>The kept bookmarks, in the order they were made, each made sane; [Max] at most.</summary>
    public static List<JsonObject> RowsOf(JsonNode? kept, Func<string> newId, long now) =>
        kept is JsonArray a ? [.. a.Select(r => Sanitize(r, newId, now)).OfType<JsonObject>().Take(Max)] : [];

    /// <summary>
    /// A bookmark made, or changed in its place where [id] names one (a rename keeps its place); saved under a NAME one
    /// already has (whatever its case), that one replaced, its id and time kept. The rows after, and the bookmark: null
    /// when it has no name or the list is full ([Max]), the rows then unchanged.
    /// </summary>
    public static (List<JsonObject> Rows, JsonObject? Rec) Put(List<JsonObject> rows, string? id, JsonNode? name, JsonNode? view, Func<string> newId, long now)
    {
        var at = string.IsNullOrEmpty(id) ? -1 : rows.FindIndex(r => Text(r["id"]) == id);
        var rec = Sanitize(new JsonObject
        {
            ["id"] = string.IsNullOrEmpty(id) ? newId() : id,
            ["name"] = name?.DeepClone(),
            ["view"] = view?.DeepClone(),
            ["at"] = at >= 0 ? rows[at]["at"]?.DeepClone() : now,
        }, newId, now);
        if (rec == null) return (rows, null);
        var out_ = rows.ToList();
        if (at >= 0) { out_[at] = rec; return (out_, rec); }
        var byName = out_.FindIndex(r => string.Equals(Text(r["name"]), Text(rec["name"]), StringComparison.OrdinalIgnoreCase));
        if (byName >= 0)
        {
            rec["id"] = out_[byName]["id"]?.DeepClone();
            rec["at"] = out_[byName]["at"]?.DeepClone();
            out_[byName] = rec;
            return (out_, rec);
        }
        if (out_.Count >= Max) return (rows, null);
        out_.Add(rec);
        return (out_, rec);
    }

    /// <summary>The rows without bookmark [id], or null when there is none of that id.</summary>
    public static List<JsonObject>? Remove(List<JsonObject> rows, string id)
    {
        var kept = rows.Where(r => Text(r["id"]) != id).ToList();
        return kept.Count == rows.Count ? null : kept;
    }

    /// <summary>A new bookmark's id: "bm_", the time and a few random letters, as Mallard's.</summary>
    public static string NewId() =>
        "bm_" + ToBase36(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()) + ToBase36(Random.Shared.NextInt64(36L * 36 * 36 * 36 * 36, 36L * 36 * 36 * 36 * 36 * 36));

    private static string ToBase36(long n)
    {
        const string digits = "0123456789abcdefghijklmnopqrstuvwxyz";
        var s = "";
        do { s = digits[(int)(n % 36)] + s; n /= 36; } while (n > 0);
        return s;
    }
}
