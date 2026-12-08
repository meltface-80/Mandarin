// ServiceFrom.cs — a streamed track begun part way (bug list item 592): /stream/t<id>…?ss=<seconds> for a track of
// Qobuz, Tidal or Spotify, which was refused (400). The Bridge fetches a track again from the point it is sent to (a
// SlimProto player can't seek within what it fetches, Streams.From.cs, item 313), and so does the phone where its player
// can't seek in a track still being made. Made whole already (in the transcode folder): that file, copied from there.
// Not yet: Spotify's, from its making where that has come so far, else made from there (Connect/SpotifyMakes.cs);
// Qobuz's, or Tidal's at CD, ffmpeg's from the service's own address, begun there. Tidal's hi-res (MPEG-DASH pieces) and
// a track made by Mandarin's own upsampler can't be begun part way, and stay refused.
using System.Globalization;

namespace Mandarin.Server.Services;

/// <summary>The ffmpeg arguments for a streamed track begun part way.</summary>
internal static class ServiceFrom
{
    /// <summary>
    /// ffmpeg's arguments, writing to pipe:1, for streamed track [ct] (its row [duration] seconds long) as planned [p], begun
    /// [at] seconds in; null where it can't be begun there.
    /// </summary>
    public static async Task<List<string>?> Args(ConvTrack ct, ConvPlan p, double at, double duration)
    {
        if (p.DsdUp != 0 || Upsample.MadeAsPlayed.Takes(p)) return null;
        var final = Transcoder.FinalPath(Transcoder.KeyFor(ct, p));
        if (File.Exists(final))
        {
            // Made whole: its own codec copied from there.
            var format = Path.GetExtension(final) switch { ".flac" => "flac", ".wav" => "wav", _ => null };
            if (format == null) return null;
            return Begun(["-hide_banner", "-nostdin", "-loglevel", "error", "-i", final, "-map", "0:a:0", "-vn", "-c:a", "copy", "-f", format, "pipe:1"], at);
        }
        if (ct.Path.StartsWith("spotify://track/", StringComparison.Ordinal))
        {
            // Spotify's: its address from that point (begun there already), made as planned.
            if (Connect.SpotifyTracks.Unready() is { } why) throw new ServiceError(why, 409);
            var src = Connect.SpotifyTracks.Address(ct.Path["spotify://track/".Length..], duration, ahead: false, from: at);
            return Transcoder.Args(src, Playback.Levelled.Into(ct.Id, p), "pipe:1");
        }
        var (from, plan, pieces) = await Catalogue.Source(ct, p);
        if (pieces != null) return null;
        return Begun(Transcoder.Args(from, Playback.Levelled.Into(ct.Id, plan), "pipe:1"), at);
    }

    // [args] begun [at] seconds into their input: -ss before its -i.
    private static List<string> Begun(List<string> args, double at)
    {
        var i = args.IndexOf("-i");
        if (i >= 0) args.InsertRange(i, ["-ss", at.ToString("0.###", CultureInfo.InvariantCulture)]);
        return args;
    }
}
