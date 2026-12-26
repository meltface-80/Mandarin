// SpotifyReadyRoute.cs — POST /api/spotify/ready { offset }: a Spotify album's page opened in the app (bug list item
// 713); its first track made ahead (Connect/SpotifyReady.cs). Answers { ready }: "started", "making", "made", "busy" or
// "no".
using System.Text.Json.Nodes;
using Mandarin.Server.Playback;

namespace Mandarin.Server;

internal static partial class Library
{
    private static async Task<bool> SpotifyReady(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var said = "no";
        if (s.Find(JsNumber(b["offset"])) is { } al && Hub.Current is { } hub)
            using (var c = Db.Open())
                said = Connect.SpotifyReady.Opened(hub, c, s, Playback.Tracks.OfAlbum(c, s, al.Id).FirstOrDefault());
        return await Send(ctx, new JsonObject { ["ready"] = said });
    }
}
