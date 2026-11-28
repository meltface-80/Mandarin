// StreamPlans.Library.cs — a library row planned for a device (lib/server/playback.js's planFor), and what tells a
// streamed track's service from its path; moved out of StreamPlans.cs (item 544) so that file stays under its cap.

namespace Mandarin.Server.Playback;

internal static partial class StreamPlans
{
    private static readonly (string Id, string Name)[] Services = [("qobuz", "Qobuz"), ("tidal", "Tidal")];

    /* services.ofPath(p): "qobuz" or "tidal" for a streamed track's path, else null. */
    public static string? ServiceOf(object? path)
    {
        var s = Jv.Str(Jv.Or(path, ""));
        foreach (var (id, _) in Services) if (s.StartsWith(id + "://track/", StringComparison.Ordinal)) return id;
        return null;
    }

    /*
     * planFor(t, target, gain): a library row (path, codec, sample_rate,
     * bits, channels) planned for a device, with its ReplayGain in it. A
     * streamed track always goes through the transcode folder, as it comes.
     */
    public static object? PlanFor(object? t, object? target, object? gain)
    {
        var path = Jv.Get(t, "path");
        var svc = ServiceOf(path);
        var info = Jv.Obj(("path", svc != null ? Jv.Str(path) + ".flac" : path), ("codec", Jv.Get(t, "codec")), ("sampleRate", Jv.Get(t, "sample_rate")),
            ("bitsPerSample", Jv.Get(t, "bits")), ("channels", Jv.Get(t, "channels")));
        var tgt = Jv.T(target) ? target : null;
        object? p = Plan(info, tgt);
        if (svc != null && !Jv.T(Jv.Get(p, "transcode")))
        {
            var name = Services.First(s => s.Id == svc).Name;
            p = Jv.Obj(("transcode", true), ("mime", "audio/flac"), ("ext", "flac"), ("rate", Jv.Or(Jv.Num(Jv.Get(t, "sample_rate")), 44100)),
                ("bits", Jv.Or(Jv.Num(Jv.Get(t, "bits")), 16)), ("reason", "from " + name + ", as it comes"), ("streamed", true));
        }
        return Jv.T(gain) ? WithGain(p, info, tgt, gain) : p;
    }
}
