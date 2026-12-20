// LibraryRoutes.Loudness.cs — the loudness measuring's switch and how far it has got (/api/loudness), kept in
// Waveforms.cs until the waveforms were taken out (item 654).
using Mandarin.Server.Tags;

namespace Mandarin.Server;

internal static partial class Library
{
    /* GET /api/loudness: the switch and how far the measuring has got. */
    private static Task<bool> LoudnessState(HttpContext ctx, Snapshot s, LibState st)
    {
        if (!Jobs.Held || Jobs.Loudness is not { } l) return Task.FromResult(false);
        return SendJs(ctx, l.Status(st));
    }

    /* POST /api/loudness { measure } */
    private static async Task<bool> SaveLoudness(HttpContext ctx, Snapshot s, LibState st)
    {
        if (!Jobs.Held || Jobs.Loudness is not { } l) return false;
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        l.Set(FromNode(b) as JsObj ?? new JsObj());
        return await SendJs(ctx, l.Status(st));
    }
}
