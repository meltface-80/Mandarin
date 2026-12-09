// HealthRoutes.cs — GET /api/health (v0.8.48, stage 5 part 7 of
// old/csharp-migration.md), from index.js, in the same shape. Open, as
// it was: Mandarin OS's upkeep asks it.
//
//   { ok, version, albums, rooms, ffmpeg, soxr,
//     transcode_cache: { files, bytes, running, queued }, audio_engine,
//     busy: { any, playing, playing_in, scanning, making } — asked from this machine alone (item 389: Mandarin OS's upkeep),
//     home — where this server is at home, said on the home network and the tailnet alone (item 607) }
//
// The rooms are the hub's (Playback/Hub.cs); the rest: the library's count,
// ffmpeg, the conversions (made here since v0.8.40), and the audio engine,
// found where lib/local/engine.js looked for it (Local/AudioEngine.cs). Since
// v0.8.50 (stage 7) there is no csharp field: no other server's version to match.
// `mandarin-server --health` (Program.cs) is a health check: one GET
// of this, 0 when it answers 200.
using Mandarin.Server.Local;
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    private static Task<bool> Health(HttpContext ctx, Snapshot s, LibState st)
    {
        var (files, bytes, running, queued) = Transcoder.CacheStats();
        var o = new JsonObject
        {
            ["ok"] = true,
            ["version"] = Server.Version,
            ["albums"] = s.Count,
            // The rooms found, the hub's (v0.8.49).
            ["rooms"] = Playback.Hub.Current is { } hub ? hub.RoomCount : 0,
            ["ffmpeg"] = Transcoder.FfOk,
            ["soxr"] = Transcoder.Soxr,
            ["transcode_cache"] = new JsonObject { ["files"] = files, ["bytes"] = bytes, ["running"] = running, ["queued"] = queued },
            ["audio_engine"] = AudioEngine.Version()
        };
        // Where this server is at home (item 607): the app connecting from away, over the phone's own Tailscale, learns it
        // here, so once home it goes over the Wi-Fi again. Said to a caller on the home network or the tailnet, never to
        // one from the wider internet.
        if (System.Net.IPAddress.TryParse(Caller.ClientIp(ctx), out var from) && Playback.Hub.Current is { } home
            && (Addresses.Private(from) || Playback.Topology.IsCgnat(from.MapToIPv4().ToString())))
            o["home"] = home.BaseUrl;
        // Asked from this machine alone (Mandarin OS's weekly upkeep, its system page): whether anything is under way, so
        // an update or a restart waits for nothing to be playing, scanned or made. Never said to another machine.
        // Playing (item 421): the rooms and phones playing Mandarin's own music, in use, as the Album Scanner counts them
        // (Hub.Holding, item 417b), by name in playing_in: a hidden Sonos playing a film from the TV holds back no update.
        if (System.Net.IPAddress.TryParse(Caller.ClientIp(ctx), out var ip) && System.Net.IPAddress.IsLoopback(ip))
        {
            var holding = Playback.Hub.Current?.Holding() ?? [];
            var making = Upsample.MadeAsPlayed.Making;
            o["busy"] = new JsonObject
            {
                ["any"] = holding.Count > 0 || Scans.Running || making > 0,
                ["playing"] = holding.Count,
                ["playing_in"] = new JsonArray(holding.Select(h => (JsonNode)h.Name).ToArray()),
                ["scanning"] = Scans.Running,
                ["making"] = making
            };
        }
        return Send(ctx, o);
    }

    /*
     * `mandarin-server --health`: a health check (once the image's, item 394), in
     * place of `node -e` — one GET of /api/health on this
     * machine's port, its answer printed; 0 when it is 200, 1 when it isn't or
     * nothing answers within the check's time.
     */
    public static async Task<int> HealthCommand(int port)
    {
        try
        {
            using var http = new HttpClient(new SocketsHttpHandler { UseProxy = false }) { Timeout = TimeSpan.FromSeconds(4) };
            using var r = await http.GetAsync($"http://127.0.0.1:{port}/api/health");
            Console.WriteLine(await r.Content.ReadAsStringAsync());
            return r.StatusCode == System.Net.HttpStatusCode.OK ? 0 : 1;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            Console.Error.WriteLine($"no answer from port {port}: {e.Message}");
            return 1;
        }
    }
}
