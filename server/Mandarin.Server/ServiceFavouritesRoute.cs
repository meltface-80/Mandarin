// ServiceFavouritesRoute.cs — GET /api/<qobuz|tidal|spotify>/favourites (items 658, 688: Spotify's saved albums): the account's
// favourite albums, newest first, { connected, albums } as the browser's other lists answer
// (ServiceRoutes.cs); signed out, 401 { connected: false } as they do.
using System.Text.RegularExpressions;
using Mandarin.Server.Services;

namespace Mandarin.Server;

internal static partial class Library
{
    [GeneratedRegex(@"^/api/(qobuz|tidal|spotify)/favourites$")]
    private static partial Regex ServiceFavouritesPath();

    /* The favourites' list: true when answered here. */
    private static async Task<bool> ServiceFavourites(HttpContext ctx)
    {
        var m = ctx.Request.Method;
        if (!HttpMethods.IsGet(m) && !HttpMethods.IsHead(m)) return false;
        var match = ServiceFavouritesPath().Match(ctx.Request.Path.Value ?? "");
        if (!match.Success || CatalogueOf(match.Groups[1].Value) is not { } svc) return false;
        try
        {
            if (!svc.Connected()) return await SignedOut(ctx, svc);
            var ask = new Ask((await State())?.Version);
            return await SendJs(ctx, Jso(("connected", true), ("albums", await svc.Favourites(ask))));
        }
        catch (Exception e) when (!ctx.Response.HasStarted)
        {
            if (e is not (ServiceError or Tags.JsError)) Server.Log($"[{svc.Id}] {ctx.Request.Path}: {e.GetType().Name}: {e.Message}");
            return await ImportFailed(ctx, e);
        }
    }
}
