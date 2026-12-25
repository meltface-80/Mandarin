// HousekeepingRoutes.cs — the library's housekeeping (v0.8.48, stage 5 part 2
// of old/csharp-migration.md), from lib/server/api-library.js, in the
// same shapes and words, once the scans are made here (Scans.cs):
//
//   GET  /api/status            the library's part from here (the scan's state, the
//                               music folders, the count, the data folder kept or not),
//                               the rooms' part as the Node server says it with its state
//   GET  /api/library/cleanup   what Clean up could remove: the albums whose files are
//                               gone, and each service's (Services/Rows.cs)
//   POST /api/library/cleanup   { kind: "files" }: the missing folders' albums removed,
//                               their edits, hearts and Listen later with them; a
//                               service's kind stays ServiceRoutes.cs's
using System.Text.Json.Nodes;
using Mandarin.Server.Scan;

namespace Mandarin.Server;

using TJs = Mandarin.Server.Tags.Js;

internal static partial class Library
{
    private static readonly string[] ServiceIds = ["qobuz", "tidal"];
    private static readonly string[] AlbumMarkTables = ["album_edits", "favourites", "listen_later", "track_edits"];

    /* The housekeeping routes: true when answered here. */
    private static async Task<bool> HousekeepingRoute(HttpContext ctx)
    {
        var m = ctx.Request.Method;
        var p = ctx.Request.Path.Value ?? "";
        bool get = HttpMethods.IsGet(m) || HttpMethods.IsHead(m), post = HttpMethods.IsPost(m);
        try
        {
            if (!Scans.On) return false;
            return get && p == "/api/status" ? await Status(ctx)
                : get && p == "/api/library/cleanup" ? await CleanUpCounts(ctx)
                : post && p == "/api/library/cleanup" && await CleanUpFiles(ctx);
        }
        catch (Exception e) when (!ctx.Response.HasStarted)
        {
            // As the Node server's wrap() answers what throws.
            Server.Log($"[library] {p}: {e.GetType().Name}: {e.Message}");
            return await JsError(ctx, 500, e.Message);
        }
    }

    // ------------------------------------------------------------------ /api/status

    private static async Task<bool> Status(HttpContext ctx)
    {
        if (await Current() is not var (s, st)) return false;
        // The rooms' part, the hub's (v0.8.49).
        if (Playback.Hub.Current is not { } hub) return false;
        JsonNode zones; JsonObject sonos;
        using (var c = Db.Open()) zones = hub.Zones().Count(z => PlaybackRoutes.Shown(c, z));
        sonos = new JsonObject { ["rooms"] = hub.RoomCount, ["discovered"] = hub.Discovered, ["searching"] = hub.Searching, ["error"] = hub.LastError };
        var away = Auth.IsAway(ctx);
        var state = Scans.State;
        var roots = Scans.Roots();
        return await Send(ctx, new JsonObject
        {
            ["away"] = away,
            ["paired"] = true,
            ["core_id"] = "musicd-server",
            ["core_name"] = "Mandarin",
            ["zone_count"] = away ? 0 : zones,
            ["library_importing"] = Js.Truthy(state["running"]),
            ["library_recheck_pending"] = false,
            ["index_built_at"] = st.BuiltAt is { } built ? built : null,
            ["index_count"] = s.Count,
            ["sonos"] = sonos,
            ["music_dir"] = Scans.MusicDir,
            ["music_dir_exists"] = roots.Any(PosixFs.Exists),
            ["music_dirs"] = new JsonArray(roots.Select(r => (JsonNode)r).ToArray()),
            ["install"] = LogHeader.InstallKey(),   // the empty library's words, for how it is installed (item 389)
            ["scan"] = new JsonObject
            {
                ["running"] = Js.Truthy(state["running"]),
                ["progress"] = state["progress"]?.DeepClone(),
                ["files_seen"] = state["files"]?.DeepClone(),
                ["last"] = state["lastResult"]?.DeepClone()
            },
            ["version"] = AppVersion,
            ["server"] = true,
            // The long polls waiting now, and the playback requests holding the database (none for a wait).
            ["waits"] = new JsonObject { ["zone_state"] = hub.Waiting, ["phone_commands"] = hub.Phones.Waiting, ["database"] = PlaybackRoutes.Holding }
        });
    }

    // ------------------------------------------------------------------ Clean up

    /* staleFiles: the folders the last scan kept as missing, the tracks under them, and the albums every track of which is. */
    private sealed record StaleFiles(List<string> Dirs, List<long> Albums, int Tracks);

    private static StaleFiles StaleFilesNow()
    {
        var last = Scans.State["lastResult"] as JsonObject;
        var dirs = (last?["offline_dirs"] as JsonArray ?? []).Select(d => NodePath.Resolve(Js.Str(d?["dir"]))).ToList();
        if (dirs.Count == 0) return new([], [], 0);
        bool Under(string p) => dirs.Any(d => p == d || p.StartsWith(d + "/", StringComparison.Ordinal));
        using var c = Db.Open();
        var rows = Rows(c, "SELECT id, album_id, path FROM tracks").Where(r => r[2] is string p && !p.Contains("://") && Under(p)).ToList();
        var byAlbum = new Dictionary<long, int>();
        var order = new List<long>();
        foreach (var r in rows)
        {
            var id = (long)r[1]!;
            if (byAlbum.TryGetValue(id, out var n)) byAlbum[id] = n + 1; else { byAlbum[id] = 1; order.Add(id); }
        }
        var albums = new List<long>();
        foreach (var id in order)
        {
            var total = (long)Rows(c, "SELECT COUNT(*) AS n FROM tracks WHERE album_id = $1", id)[0][0]!;
            if (byAlbum[id] == total) albums.Add(id);
        }
        return new(dirs, albums, rows.Count);
    }

    private static Task<bool> CleanUpCounts(HttpContext ctx)
    {
        var f = StaleFilesNow();
        var o = new JsonObject { ["files"] = new JsonObject { ["albums"] = f.Albums.Count, ["tracks"] = f.Tracks, ["folders"] = f.Dirs.Count } };
        // Spotify counted once it is in use (item 497): signed in, or with albums here.
        foreach (var id in Jobs.Spotify?.InUse() == true ? [.. ServiceIds, "spotify"] : ServiceIds)
        {
            var svc = CatalogueOf(id);
            o[id] = new JsonObject { ["albums"] = svc?.Stale() ?? 0, ["signed_in"] = svc?.Connected() ?? false };
        }
        return Send(ctx, o);
    }

    /* POST /api/library/cleanup { kind }: the music folders' kind here; a service's is ServiceRoutes.cs's (the body put back for it). */
    private static async Task<bool> CleanUpFiles(HttpContext ctx)
    {
        if (!BodyFits(ctx)) return false;
        var (ok, b) = await ServiceBody(ctx);
        if (!ok) return false;
        var kind = Prop(b, "kind");
        if (Scans.Running) return await JsError(ctx, 409, ScanUnderWay);
        if (kind is string k && (ServiceIds.Contains(k) || k == "spotify")) return false;
        if (!TJs.StrictEq(kind, "files")) return await JsError(ctx, 400, "kind must be files, " + string.Join(" or ", ServiceIds));
        if (await Current() is not var (s, _)) return false;
        var f = StaleFilesNow();
        var keys = f.Albums.Select(id => s.Find(id)?.Key).Where(key => !string.IsNullOrEmpty(key)).ToList();
        var removed = 0;
        var made = Scans.WhileNoScan(() =>
        {
            using var db = Scans.OpenDb();
            var sc = Scans.Scanner(db);
            foreach (var d in f.Dirs) removed += sc.RemoveUnder(d);
            using var tx = db.BeginTransaction();
            foreach (var key in keys) foreach (var t in AlbumMarkTables) Exec(db, tx, $"DELETE FROM {t} WHERE key = $a", ("$a", key!));
            tx.Commit();
        });
        if (!made) return await JsError(ctx, 409, ScanUnderWay);
        var count = await Scans.Changed(cleaned: true);
        return await Send(ctx, new JsonObject { ["ok"] = true, ["kind"] = "files", ["removed"] = removed, ["albums"] = f.Albums.Count, ["count"] = count ?? await CountNow() });
    }
}
