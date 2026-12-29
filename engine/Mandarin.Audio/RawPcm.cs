// RawPcm.cs — a stream of raw PCM (item 322): Mandarin's continuous stream to a Mandarin Bridge, the samples and
// nothing else, no header to say what they are. Its address carries what they are after "#pcm=": the sample format
// as ffmpeg names it (s16le, s24le, s32le, or their big-endian twins), the rate and the channels, as in
// "http://…/slim/SLIM_0A…/3.pcm?s=…#pcm=s24le:96000:2". Its DSD (item 726) is a stream of DSD's bits alone, the
// channels' bytes in turn, the first bit first (a DFF's order), its DSD rate and channels after "#dsd=", as in
// "…/4.pcm?s=…#dsd=2822400:2". The engine reads such a stream itself (Engine.Raw.cs, Engine.RawDsd.cs); the part after
// '#' never goes to the server. Any other address is read as ever.
using System.Globalization;

namespace Mandarin.Audio;

internal static class RawPcm
{
    private const string Mark = "#pcm=", DsdMark = "#dsd=";
    private static readonly string[] Formats = ["s16le", "s24le", "s32le", "s16be", "s24be", "s32be"];

    /* What [uri] says its raw samples are (ffmpeg's format, the rate, the channels), and the address without it; null for any other. */
    public static (string Format, int Rate, int Channels, string Address)? Of(string uri)
    {
        var at = uri.LastIndexOf(Mark, StringComparison.Ordinal);
        if (at < 0) return null;
        var parts = uri[(at + Mark.Length)..].Split(':');
        if (parts.Length != 3 || !Formats.Contains(parts[0])) return null;
        if (!int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var rate) || rate is < 8000 or > 1536000) return null;
        if (!int.TryParse(parts[2], NumberStyles.None, CultureInfo.InvariantCulture, out var channels) || channels is < 1 or > 8) return null;
        return (parts[0], rate, channels, uri[..at]);
    }

    /* What [uri] says its DSD is (its DSD rate, 2822400 for DSD64, and channels), and the address without it; null for any other. */
    public static (int Rate, int Channels, string Address)? DsdOf(string uri)
    {
        var at = uri.LastIndexOf(DsdMark, StringComparison.Ordinal);
        if (at < 0) return null;
        var parts = uri[(at + DsdMark.Length)..].Split(':');
        if (parts.Length != 2 || !int.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var rate) || rate % (64 * 44100) != 0 && rate % (64 * 48000) != 0 || rate > 1024 * 48000) return null;
        if (!int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var channels) || channels is < 1 or > 8) return null;
        return (rate, channels, uri[..at]);
    }

    /* Whether [uri] is a raw stream of either kind. */
    public static bool IsRaw(string uri) => Of(uri) != null || DsdOf(uri) != null;
}
