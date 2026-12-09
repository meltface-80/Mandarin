// ServiceOpus.cs — a Qobuz or Tidal track away from home as Opus (bug list item 580). Asked for with ?q=opus, as the
// app asks for a library track away, a service's track went as the FLAC the service gave: hi-res over the phone's data
// where a file of the library came as Opus 256. Now it is fetched as it comes, at the best the setting allows (the
// original, as the owner's chain begins), kept in the transcode folder as any streamed track is, and made Opus by the
// same chain as a library file (OpusChain.cs): 64-bit float, −3 dB, soxr to 48 kHz, 32-bit float to libopus 256 kbps,
// +3 dB in the file's header. A device fetching it is a play, reported as one fetching the FLAC is.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Services;

internal static class ServiceOpus
{
    /* The track of [svc] at [path] (its row's rate, depth, channels and length) as Opus: fetched, made, sent. */
    public static async Task<bool> Answer(HttpContext ctx, long id, string path, long rate, long bits, long channels, double duration, Catalogue svc)
    {
        // Nothing of a service plays without the account, made already or not.
        if (!svc.Connected()) return Status(ctx, 403);
        var r = rate != 0 ? rate : 44100;
        var b = bits != 0 ? bits : 16;
        // As it comes, its own rate and depth: the service asked for the original (DeviceCeiling: as it is).
        var plan = ConvPlan.Of(Jv.Obj(("transcode", true), ("mime", "audio/flac"), ("ext", "flac"), ("rate", (double)r), ("bits", (double)b),
            ("reason", "from " + svc.Name + ", as it comes, for Opus")));
        var st = new StreamTrack(id, path, rate, bits, duration);
        if (HttpMethods.IsGet(ctx.Request.Method)) svc.Played(st, DeviceCeiling.For(st, plan));
        // Spotify's is made only as fast as it plays: sent as it is made, never made whole first (item 603).
        if (Connect.SpotifyOpus.Is(path)) return await Connect.SpotifyOpus.Answer(ctx, id, path, channels, duration);
        // Named by the stream quality setting where a file is named by its time, as the FLAC is.
        var tier = (long)svc.Tier();
        var job = Transcoder.Start(new ConvTrack(id, path, tier), plan);
        await job.Finished.Task;
        if (job.Failed || !File.Exists(job.Final))
        {
            Server.Log($"[stream] opus {id}: couldn't be fetched from {svc.Name}");
            return Status(ctx, 500);
        }
        (string Path, string Ext, string Mime) f;
        try { f = await Downloads.FileFor(new Downloads.Track(id, job.Final, "flac", r, b, channels, tier, 0), "opus", CpuKind.Playback); }
        catch (IOException e)
        {
            Server.Log($"[stream] opus {id} {e.Message}");
            return Status(ctx, 500);
        }
        return await Streams.SendFile(ctx, f.Path, f.Mime);
    }

    private static bool Status(HttpContext ctx, int status)
    {
        ctx.Response.StatusCode = status;
        ctx.Response.Headers["X-Mandarin-Answered"] = "C#";
        return true;
    }
}
