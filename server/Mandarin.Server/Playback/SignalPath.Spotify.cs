// SignalPath.Spotify.cs — a Spotify track of the library in the signal path (bug list item 596), as its samples showed
// when Mandarin made it (Connect/SoloistExact.cs): its source green, "bit for bit from Spotify's player", once half a
// second of its sound was all on Spotify's 24- or 16-bit grid; its output green too where it went on as it came, at
// 44.1 kHz and the depth proved or deeper, nothing done to it. Not proved yet, or shown not to be, it is said so and
// left amber or pending, as Spotify Connect's stream is (Connect/SpotifyNow.cs).
using System.Text.Json.Nodes;
using Mandarin.Server.Connect;

namespace Mandarin.Server.Playback;

internal static partial class SignalPath
{
    /* Spotify track [t]'s source step, as its samples showed; null for any other track. */
    internal static JsonObject? SpotifySource(PlayTrack t)
    {
        if (!SpotifyTracks.IsSpotify(t)) return null;
        var p = SoloistExact.Says(t.Path);
        return p switch
        {
            "lossless 24-bit" or "lossless 16-bit" => Step("source", "Source", $"Spotify · FLAC {p[9..11]}-bit 44.1 kHz, bit for bit from Spotify’s player", "lossless"),
            "not bit-perfect" => Step("source", "Source", "Spotify · Lossless, as asked of Spotify; not shown to reach Mandarin bit for bit (the log says why)", "pending"),
            _ => Step("source", "Source", "Spotify · Lossless, as asked of Spotify", "pending"),
        };
    }

    /* Whether Spotify track [t] went on as [s] as it came: proved bit for bit, at 44.1 kHz and the proved depth or deeper, nothing done to it. */
    internal static bool SpotifyAsCame(PlayTrack t, SentInfo s)
    {
        if (!SpotifyTracks.IsSpotify(t)) return false;
        var bits = SoloistExact.Says(t.Path) switch { "lossless 24-bit" => 24, "lossless 16-bit" => 16, _ => 0 };
        return bits > 0 && s.Rate == Soloist.Rate && s.Bits >= bits && s.Upsampled == 0 && s.Dsd == 0 && !s.Dsp && s.Gain == 0 && !s.Mqa;
    }
}
