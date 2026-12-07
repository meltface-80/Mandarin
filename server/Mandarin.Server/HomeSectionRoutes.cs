// HomeSectionRoutes.cs — a Qobuz or Tidal section added to Home from its browser (item 568, HomeSections.cs; Mallard's
// POST /api/home/apps/add and /api/apps/act-all):
//   POST /api/home/services/add   { service, tab, title } → { ok, id, added, rows }: the section's row at the top of
//                                 Home and of Settings → Home Screen, switched on; one there already stays where it is
//                                 (added false); 400 for what isn't a section. As many as are added.
//   POST /api/home/services/open  { service, album_ids } → { ok, albums: [{ album_id, offset }], failed }: albums of a
//                                 section, chosen on its wall or its carousel, made the library's rows (transient until
//                                 favourited, as opening one in the browser makes them), in the order asked; the page and
//                                 the app then play or queue them as any albums (/api/play-multi). 409 signed out.
// Its rows are Home's layout (/api/settings/home-rows), where it is moved, and switched off to be forgotten.
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    /** The most albums asked to be made rows at once: /api/play-multi's own limit. */
    private const int SectionAlbumsMax = 400;

    private static async Task<bool> AddHomeSection(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        if (HomeSections.Parse(b) is not { } sec) return await Send(ctx, new JsonObject { ["error"] = "service, tab and title required" }, 400);
        bool added;
        JsonArray rows;
        lock (HomeRowsLock)
        {
            using var c = Db.Open();
            var layout = HomeRows(c);
            added = !layout.Any(r => r.Id == sec.Id);
            if (added) layout.Insert(0, (sec.Id, true, sec));
            SetSetting(c, "homeRows", RowsJson(layout));
            rows = HomeRowsAnswer(c);
        }
        return await Send(ctx, new JsonObject { ["ok"] = true, ["id"] = sec.Id, ["added"] = added, ["rows"] = rows });
    }

    /* An album id as asked: a string or a whole number, at most 64 long; null for anything else. */
    private static string? SectionAlbumId(JsonNode? n)
    {
        if (n is not JsonValue v) return null;
        var id = v.GetValueKind() switch
        {
            JsonValueKind.String => v.GetValue<string>().Trim(),
            JsonValueKind.Number when v.TryGetValue<long>(out var l) => l.ToString(System.Globalization.CultureInfo.InvariantCulture),
            _ => null
        };
        return string.IsNullOrEmpty(id) || id.Length > 64 ? null : id;
    }

    private static async Task<bool> OpenHomeSectionAlbums(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        var o = b as JsonObject;
        var service = o?["service"] is JsonValue sv && sv.GetValueKind() == JsonValueKind.String ? sv.GetValue<string>() : null;
        var ids = o?["album_ids"] is JsonArray arr ? arr.Select(SectionAlbumId).ToList() : null;
        if (service is not ("qobuz" or "tidal") || CatalogueOf(service) is not { } svc || ids == null || ids.Count == 0 || ids.Any(i => i == null))
            return await Send(ctx, new JsonObject { ["error"] = "service and album_ids required" }, 400);
        if (ids.Count > SectionAlbumsMax) return await Send(ctx, new JsonObject { ["error"] = "at most " + SectionAlbumsMax + " albums at a time" }, 400);
        // Signed out: 409, not the browser's 401, which the page reads as this device signed out (sign-out-guard.js).
        if (!svc.Connected()) return await Send(ctx, new JsonObject { ["error"] = "Not signed in to " + svc.Name, ["connected"] = false }, 409);
        var albums = new JsonArray();
        var failed = 0;
        var made = false;
        var now = await CurrentCopy();
        foreach (var id in ids.Distinct().OfType<string>())
        {
            if (svc.AlbumRow(id) is long known && now?.Find(known) != null) { albums.Add(new JsonObject { ["album_id"] = id, ["offset"] = known }); continue; }
            try
            {
                var offset = await svc.EnsureAlbum(id);
                made = true;
                albums.Add(new JsonObject { ["album_id"] = id, ["offset"] = offset });
            }
            catch (Exception e) when (!ctx.RequestAborted.IsCancellationRequested)
            {
                // One the service couldn't give (gone from its catalogue, a passing failure): left out, and counted.
                failed++;
                Server.Log($"[{svc.Id}] home section open {id}: {e.GetType().Name}: {e.Message}");
            }
        }
        if (made) await svc.Changed("opened");
        return await Send(ctx, new JsonObject { ["ok"] = true, ["albums"] = albums, ["failed"] = failed });
    }
}
