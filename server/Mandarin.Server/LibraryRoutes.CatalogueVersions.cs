// LibraryRoutes.CatalogueVersions.cs — an album's versions on Qobuz and Tidal that the library hasn't (item 555):
//   GET /api/album/versions/catalogue?offset=N → { versions: [{ service, from, id, title, version, artist, year, tracks,
//       seconds, quality, hires, image, favourite }] }
// The same album by the same act on each service signed in: its title without its version's words ("Stars Of CCTV
// (Deluxe Edition)" is "Stars Of CCTV"), as the library's versions are found (Library.Versions.cs). Those the library has
// as this album's versions are left out (the Versions tab lists them already); one in your favourites that the library
// doesn't show (its "show my library" switch off) is said so: favourite. Asked when the Versions tab is drawn, and kept
// a day (the search's answer; whether each is a favourite is the library's, read now). Added with ⊕ and taken off with
// ⊖ by the service's favourite routes (POST /api/{service}/favorite, unfavorite).
using Mandarin.Server.Extras;
using Mandarin.Server.Services;
using Mandarin.Server.Tags;

namespace Mandarin.Server;

internal static partial class Library
{
    private const double CatalogueVersionsKeptMs = 86400000;

    /** [title] without its version's words, folded, as versions are matched. */
    private static string BaseTitle(string? title) => Names.Fold(ShelfFacts.SplitVersion(title)?.Base ?? title ?? "");

    /** The service's albums that are [al]'s album: by its act, of its title once version words are off; kept a day. */
    private static async Task<List<JsObj>> CatalogueMatches(Catalogue svc, Album al)
    {
        var act = Names.ArtistKey(al.Artist);
        var title = BaseTitle(al.Title);
        var key = act + "|" + title;
        if (Taste.CacheGet("catalogue-versions:" + svc.Id, key, CatalogueVersionsKeptMs) is List<object?> kept) return kept.OfType<JsObj>().ToList();
        var found = await svc.Search((ShelfFacts.SplitVersion(al.Title)?.Base ?? al.Title) + " " + al.Artist, 0, new Ask(null), 25);
        var list = (found["albums"] as List<object?> ?? []).OfType<JsObj>()
            .Where(a => Names.ArtistKey(a["artist"] as string) == act && BaseTitle(a["title"] as string) == title).ToList();
        Taste.CachePut("catalogue-versions:" + svc.Id, key, list.Select(x => (object?)x).ToList());
        return list;
    }

    private static async Task<bool> CatalogueVersions(HttpContext ctx, Snapshot s, LibState st)
    {
        var al = s.Find(Num(Q(ctx, "offset")));
        if (al == null) return await Send(ctx, new System.Text.Json.Nodes.JsonObject { ["error"] = "That album is no longer in the library — rescan to refresh" }, 409);
        var mine = VersionKeys(s, al).ToHashSet(StringComparer.Ordinal);   // this album's versions in the library
        // Your favourites on each service, as the library keeps them (Library.cs): an album's row stays after it is let go.
        var kept = new HashSet<string>(StringComparer.Ordinal);
        using (var c = Db.Open()) foreach (var r in Rows(c, "SELECT key FROM cache WHERE ns IN ('qobuz-kept', 'tidal-kept')")) if (r[0] is string k) kept.Add(k);
        var outp = new List<object?>();
        foreach (var svc in Import.Services().Where(x => x.Connected()))
        {
            List<JsObj> found;
            try { found = await CatalogueMatches(svc, al); }
            catch (Exception e) when (e is ServiceError or HttpRequestException or TaskCanceledException or Mandarin.Server.Tags.JsError)
            {
                Server.Log($"[{svc.Id}] versions of {al.Title}: {e.Message}");
                continue;
            }
            foreach (var a in found)
            {
                var id = a["id"] as string ?? "";
                if (id.Length == 0 || mine.Contains(svc.Key + id)) continue;
                var o = new JsObj();
                o["service"] = svc.Id; o["from"] = svc.Name; o["id"] = id;
                foreach (var k in new[] { "title", "version", "artist", "year", "quality", "hires", "image" }) o[k] = a[k];
                o["tracks"] = a["tracks_count"]; o["seconds"] = a["duration"];
                o["favourite"] = kept.Contains(svc.Key + id);
                outp.Add(o);
            }
        }
        var answer = new JsObj();
        answer["versions"] = outp;
        return await SendJs(ctx, answer);
    }
}
