// SignalPath.Spotify.cs — a Spotify track of the library in the signal path (bug list item 596), as its samples showed
// when Mandarin made it (Connect/SoloistExact.cs): its source green, "bit for bit from Spotify's player", once half a
// second of its sound was all on Spotify's 24- or 16-bit grid; its output green too where it went on as it came, at
// 44.1 kHz and the depth proved or deeper, nothing done to it; 16-bit samples carried in 24-bit FLAC said 16-bit, its
// format, its output and what its DAC is fed (item 717). Not proved yet, or shown not to be, it is said so and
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

    /*
     * Spotify track [t] sent as [s], said [words] ("FLAC 24/44.1 kHz"), where its samples were proved 16-bit and go as they
     * came in deeper words (item 717): its output step, Now playing's words at their own depth ("FLAC 16/44.1 kHz"), and
     * [s] as the DAC's step says it (the 16-bit samples padded); null for anything else, said as before.
     */
    internal static (JsonObject Step, string Words, SentInfo Fed)? SpotifyDeeper(PlayTrack t, SentInfo s, string words)
    {
        if (!SpotifyAsCame(t, s) || SoloistExact.Says(t.Path) != "lossless 16-bit" || s.Bits <= 16) return null;
        return (Step("output", "Output", $"Spotify’s 16-bit samples as they came, in {words}", "lossless"), $"FLAC 16/{Khz(s.Rate)} kHz", s with { Bits = 16 });
    }
}
