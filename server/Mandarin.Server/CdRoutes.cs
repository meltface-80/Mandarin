// CdRoutes.cs — the CD drive in the app (CD-5 of todo.md), on a server that rips CDs (Mandarin OS), from Settings →
// Music folders:
//
//   GET  /api/cd                  what each drive is doing, and the CDs held until chosen (Rip/HeldDiscs.cs)
//   POST /api/cd/held/search      { id, artist, album }: MusicBrainz's releases with the held disc's number of tracks
//   POST /api/cd/held/file        { id, mbid }: filed as that release; { id, as_is: true }: by its own CD-Text names
//   POST /api/cd/held/delete      { id }: the held rip thrown away
using System.Text.Json.Nodes;
using Mandarin.Server.Rip;

namespace Mandarin.Server;

internal static partial class Library
{
    /* The CD routes: true when answered here. */
    private static async Task<bool> CdRoute(HttpContext ctx)
    {
        var m = ctx.Request.Method;
        var p = ctx.Request.Path.Value ?? "";
        bool get = HttpMethods.IsGet(m) || HttpMethods.IsHead(m), post = HttpMethods.IsPost(m);
        return get && p == "/api/cd" ? await CdState(ctx)
            : post && p == "/api/cd/held/search" ? await CdSearch(ctx)
            : post && p == "/api/cd/held/file" ? await CdFile(ctx)
            : post && p == "/api/cd/held/delete" && await CdDelete(ctx);
    }

    private static Task<bool> NoCd(HttpContext ctx) => Send(ctx, new JsonObject { ["error"] = "This server doesn't rip CDs" }, 404);

    // Each drive and what it is doing ("" when it is idle), and the held CDs.
    private static Task<bool> CdState(HttpContext ctx) => !CdDrives.On ? NoCd(ctx) : Send(ctx, new JsonObject
    {
        ["drives"] = new JsonArray([.. CdDrives.Look().Select(d => (JsonNode)new JsonObject
        {
            ["device"] = d.Drive.Device, ["model"] = d.Drive.Model, ["doing"] = Ripper.Doing.GetValueOrDefault(d.Drive.Device, ""),
        })]),
        ["held"] = HeldDiscs.List(),
    });

    private static async Task<bool> CdSearch(HttpContext ctx)
    {
        if (!CdDrives.On) return await NoCd(ctx);
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var (found, why, status) = await HeldDiscs.Search(RipRelease.Str(b["id"]), RipRelease.Str(b["artist"]), RipRelease.Str(b["album"]));
        return await Send(ctx, found != null ? new JsonObject { ["found"] = found } : new JsonObject { ["error"] = why }, status);
    }

    private static async Task<bool> CdFile(HttpContext ctx)
    {
        if (!CdDrives.On) return await NoCd(ctx);
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var (id, mbid, asIs) = (RipRelease.Str(b["id"]), RipRelease.Str(b["mbid"]), Js.Truthy(b["as_is"]));
        if (!asIs && mbid.Length == 0) return await Send(ctx, new JsonObject { ["error"] = "mbid, or as_is" }, 400);
        var (folder, no, code) = asIs ? await HeldDiscs.FileAsIs(id) : await HeldDiscs.FileAs(id, mbid);
        return await Send(ctx, folder != null ? new JsonObject { ["ok"] = true, ["folder"] = folder, ["held"] = HeldDiscs.List() } : new JsonObject { ["error"] = no }, code);
    }

    private static async Task<bool> CdDelete(HttpContext ctx)
    {
        if (!CdDrives.On) return await NoCd(ctx);
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        return await HeldDiscs.Delete(RipRelease.Str(b["id"])) ? await Send(ctx, new JsonObject { ["ok"] = true, ["held"] = HeldDiscs.List() })
            : await Send(ctx, new JsonObject { ["error"] = "No held CD by that ID" }, 404);
    }
}
