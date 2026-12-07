// PickResolve.cs — a candidate artist made a pick (item 550), Rouen's resolve.js find without its Roon search: the
// album on Qobuz or Tidal, the default service first (Settings → Services), then the other where it is signed in. A
// search's first album by that very artist (its name the same, as Similar.Normalize has it), else the artist found by
// name and their first album. What a service said is kept 7 days, a miss too, but only where it answered: a failure is
// never kept. A service turning requests away (429) is said, so the build stops and keeps what it found.
using Mandarin.Server.Identify;
using Mandarin.Server.Services;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

internal static class PickResolve
{
    private const double KeptMs = 7 * 24 * 3600 * 1000.0;

    /** A pick's album: which service, its id there, its title, artist and cover. */
    public sealed record Found(string Service, string Id, string Title, string Artist, string? Image);

    /** A service turned requests away: the build stops here. */
    public sealed class TooMany(string service) : Exception(service + " is turning requests away");

    private static string Str(object? v) => v is null or Undef ? "" : Mandarin.Server.Tags.Js.Str(v);

    /** The services to ask, the default first: those signed in. */
    public static List<Catalogue> Services(Func<string, Catalogue?> of, string preferred) =>
        new[] { preferred, "qobuz", "tidal" }.Where(id => id.Length > 0).Distinct().Select(of).OfType<Catalogue>().Where(c => c.Connected()).ToList();

    /** [name]'s album on the first of [services] that has one; null where none does. */
    public static async Task<Found?> Find(string name, IReadOnlyList<Catalogue> services, Ask ask)
    {
        var want = Similar.Normalize(name);
        if (want.Length == 0) return null;
        foreach (var svc in services)
        {
            var key = svc.Id + "\n" + want;
            if (Taste.CacheGet("smart-album", key, KeptMs) is JsObj kept)
            {
                if (Str(kept["id"]).Length > 0) return new Found(svc.Id, Str(kept["id"]), Str(kept["title"]), Str(kept["artist"]), kept["image"] as string);
                continue;   // a miss kept: this service hasn't them
            }
            JsObj? album;
            try { album = await Ask(svc, name, want, ask); }
            catch (LookupError e) when (e.Status == 429) { throw new TooMany(svc.Name); }
            catch (Exception) { continue; }   // not answered: never kept
            Taste.CachePut("smart-album", key, album ?? new JsObj());
            if (album != null) return new Found(svc.Id, Str(album["id"]), Str(album["title"]), Str(album["artist"]), album["image"] as string);
        }
        return null;
    }

    private static async Task<JsObj?> Ask(Catalogue svc, string name, string want, Ask ask)
    {
        var found = await svc.Search(name, 0, ask, 10);
        var byThem = (found["albums"] as List<object?> ?? []).OfType<JsObj>().FirstOrDefault(a => Similar.Normalize(Str(a["artist"])) == want);
        if (byThem != null) return Slim(byThem);
        if ((found["artists"] as List<object?> ?? []).OfType<JsObj>().FirstOrDefault(a => Similar.Normalize(Str(a["name"])) == want) is not { } ar) return null;
        var page = await svc.ArtistAlbums(Str(ar["id"]), 0, ask, 10);
        return (page["albums"] as List<object?> ?? []).OfType<JsObj>().FirstOrDefault() is { } first ? Slim(first) : null;
    }

    private static JsObj Slim(JsObj a)
    {
        var o = new JsObj();
        o["id"] = Str(a["id"]); o["title"] = Str(a["title"]); o["artist"] = Str(a["artist"]); o["image"] = a["image"] as string;
        return o;
    }
}
