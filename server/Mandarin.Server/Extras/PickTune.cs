// PickTune.cs — Smart Picks' Tune (item 550), Rouen's tune.js rule for rule, one Tune for the install (Mandarin has no
// profiles; kept as the setting smartPicksTune, and in a backup's settings):
//   Listening window  5 stops, Recent … All time: an album play's half-life (14, 45, 90, 365 days; All time: every play
//                     weighs 1). 3 months by default.
//   Adventure         5 stops, Close … Far: candidates by similarity (Close), by distance (Far, by default), or a blend.
//   Genres, Decades   each Never / Less / As I listen / More: × 0, 0.5, 1, 2.
//   Artists           More from X (always a seed) / Never start from X (never a seed); one or the other.
// Only what differs from "As I listen" is kept, so Reset is the empty record. A Tune sent is checked whole before any
// of it is taken: one bad field refuses all of it.
using System.Text.RegularExpressions;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

using Js = Mandarin.Server.Tags.Js;

internal static partial class PickTune
{
    public static readonly double[] WindowDays = [14, 45, 90, 365, double.PositiveInfinity];
    public static readonly string[] WindowLabels = ["Recent", "6 weeks", "3 months", "A year", "All time"];
    public static readonly string[] AdventureLabels = ["Close", "Near", "Middle", "Wide", "Far"];
    public const int Middle = 2, Far = 4;
    private static readonly string[] Levels = ["never", "less", "as", "more"];
    private const int MaxKeys = 60, MaxArtists = 100, MaxName = 200;

    public static double Factor(string? level) => level switch { "never" => 0, "less" => 0.5, "more" => 2, _ => 1 };

    public sealed record Artist(string Canon, string Name);

    public sealed record Tune(int Window, int Adventure, Dictionary<string, string> Genres, Dictionary<string, string> Decades, List<Artist> More, List<Artist> Never)
    {
        public double HalfLifeDays => WindowDays[Window];
    }

    /** A Tune refused, with the reason (sent back as the 400's error). */
    public sealed class Refused(string why) : Exception(why);

    public static Tune Default() => new(Middle, Far, [], [], [], []);

    private static int Stop(object? v, string what)
    {
        if (v is double d && d == Math.Floor(d) && d >= 0 && d <= 4) return (int)d;
        throw new Refused(what + " must be 0-4");
    }

    [GeneratedRegex(@"^(\d{0,3}0s|unknown)$")] private static partial Regex DecadeName();

    private static Dictionary<string, string> LevelsOf(object? v, string what, Func<string, bool> keyOk)
    {
        var outp = new Dictionary<string, string>();
        if (Js.IsNullish(v)) return outp;
        if (v is not JsObj o) throw new Refused(what + " must be an object");
        if (o.Count > MaxKeys) throw new Refused("too many " + what);
        foreach (var k in o.Keys)
        {
            if (!keyOk(k)) throw new Refused("not a " + what.TrimEnd('s') + ": " + Clip(k));
            var lv = o[k] as string;
            if (lv == null || !Levels.Contains(lv)) throw new Refused(what + " must be never, less, as or more");
            if (lv != "as") outp[k] = lv;
        }
        return outp;
    }

    private static string Clip(string s) => "\"" + (s.Length > 78 ? s[..78] : s) + "\"";

    private static List<Artist> ArtistsOf(object? v, string what, Func<string, string> canon)
    {
        if (Js.IsNullish(v)) return [];
        if (v is not List<object?> l) throw new Refused(what + " must be a list");
        if (l.Count > MaxArtists) throw new Refused("too many artists in " + what);
        var outp = new List<Artist>();
        foreach (var a in l)
        {
            var raw = a as string ?? (a is JsObj o && o["name"] is string n ? n : "");
            var name = raw.Trim();
            if (name.Length > MaxName) name = name[..MaxName];
            var c = name.Length > 0 ? canon(name) : "";
            if (c.Length == 0) throw new Refused("not an artist in " + what + ": " + Clip(name));
            if (outp.All(x => x.Canon != c)) outp.Add(new Artist(c, name));
        }
        return outp;
    }

    /** A Tune from what was sent or kept, every field checked before any is taken. Throws Refused with the reason. */
    public static Tune Parse(object? raw, Func<string, string> canon)
    {
        if (Js.IsNullish(raw)) return Default();
        if (raw is not JsObj o) throw new Refused("tune must be an object");
        var t = new Tune(
            Js.IsUndef(o["window"]) ? Middle : Stop(o["window"], "window"),
            Js.IsUndef(o["adventure"]) ? Far : Stop(o["adventure"], "adventure"),
            LevelsOf(o["genres"], "genres", k => k.Length is > 0 and <= 80),
            LevelsOf(o["decades"], "decades", k => DecadeName().IsMatch(k)),
            ArtistsOf(o["more"], "more", canon),
            ArtistsOf(o["never"], "never", canon));
        if (t.More.Any(a => t.Never.Any(n => n.Canon == a.Canon))) throw new Refused("an artist can't be both More and Never");
        return t;
    }

    /** The kept Tune, or "As I listen" where nothing usable was kept (a hand-edited setting never stops a build). */
    public static Tune Load(object? kept, Func<string, string> canon, Action<string>? log = null)
    {
        try { return Parse(kept, canon); }
        catch (Refused e) { log?.Invoke("[smart] the saved Tune was ignored: " + e.Message); return Default(); }
    }

    /** One artist moved: "more", "never" or "none" (neither). */
    public static Tune WithArtist(Tune t, string name, string asWhat, Func<string, string> canon)
    {
        var n = (name ?? "").Trim();
        if (n.Length > MaxName) n = n[..MaxName];
        var c = n.Length > 0 ? canon(n) : "";
        if (c.Length == 0) throw new Refused("not an artist: " + Clip(n));
        if (asWhat is not ("more" or "never" or "none")) throw new Refused("as must be more, never or none");
        var more = t.More.Where(a => a.Canon != c).ToList();
        var never = t.Never.Where(a => a.Canon != c).ToList();
        if (asWhat == "more") { if (more.Count >= MaxArtists) throw new Refused("too many artists in more"); more.Add(new Artist(c, n)); }
        if (asWhat == "never") { if (never.Count >= MaxArtists) throw new Refused("too many artists in never"); never.Add(new Artist(c, n)); }
        return t with { More = more, Never = never };
    }

    /** What the seeds need of a Tune: the genre and decade factors, and the artists. */
    public static PickSeeds.SeedTune SeedTune(Tune t) => new(
        g => Factor(t.Genres.GetValueOrDefault(g)), d => Factor(t.Decades.GetValueOrDefault(d)),
        t.More.Select(a => a.Canon).ToList(), t.Never.Select(a => a.Canon).ToHashSet());

    /** How a Tune reads, for Why these picks: only what differs from "As I listen". */
    public static List<string> Describe(Tune t)
    {
        var parts = new List<string>();
        if (t.Window != Middle) parts.Add("Listening window: " + WindowLabels[t.Window]);
        if (t.Adventure != Far) parts.Add("Adventure: " + AdventureLabels[t.Adventure]);
        static string Word(string lv) => lv switch { "never" => "Never", "less" => "Less", _ => "More" };
        foreach (var (g, lv) in t.Genres) parts.Add(g + ": " + Word(lv));
        foreach (var (d, lv) in t.Decades) parts.Add(d + ": " + Word(lv));
        if (t.More.Count > 0) parts.Add("More from " + string.Join(", ", t.More.Select(a => a.Name)));
        if (t.Never.Count > 0) parts.Add("Never start from " + string.Join(", ", t.Never.Select(a => a.Name)));
        return parts;
    }

    /** As kept and sent: { window, adventure, genres, decades, more: [{canon,name}], never: [...] }. */
    public static JsObj ToJs(Tune t)
    {
        var o = new JsObj();
        o["window"] = (double)t.Window;
        o["adventure"] = (double)t.Adventure;
        var g = new JsObj(); foreach (var (k, v) in t.Genres) g[k] = v; o["genres"] = g;
        var d = new JsObj(); foreach (var (k, v) in t.Decades) d[k] = v; o["decades"] = d;
        static List<object?> L(List<Artist> l) => l.Select(a => { var x = new JsObj(); x["canon"] = a.Canon; x["name"] = a.Name; return (object?)x; }).ToList();
        o["more"] = L(t.More);
        o["never"] = L(t.Never);
        return o;
    }
}
