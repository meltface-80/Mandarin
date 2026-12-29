// SlimPcm.cs — what a track is as PCM, for the continuous stream a Mandarin Bridge is played (item 322: SlimRuns.cs):
// its rate, depth and channels, read from the DIDL the device is given with it (Playback/Items.cs says there what the
// stream carries: the file's own, or what Mandarin makes of it), and said to the player in strm as SlimProto's PCM
// ('p', its depth, rate, channels and byte order, as Squeezelite's pcm.c reads them). A DSD track (a DSF or DFF, as
// stored or made from PCM) is no PCM: to a Bridge that takes it (ContinuousDsd=1, item 726) it goes as its bits in a
// run of its own (SlimDsd.cs), one bit at its DSD rate ([Bits] 1, [Rate] 2822400 for DSD64), said in strm as 'd' of
// one bit with the rate of its bytes a channel; to any other, as the file. Also here, the WAV header ffmpeg writes
// ahead of a track's samples, read so that the samples alone go on into the stream, and only where they are what the
// stream is.
using System.Buffers.Binary;
using System.Globalization;
using System.Text.RegularExpressions;

namespace Mandarin.Server.Renderers.Slim;

internal sealed partial record PcmFormat(int Rate, int Bits, int Channels)
{
    [GeneratedRegex("<res\\b([^>]*)>")]
    private static partial Regex Res();

    [GeneratedRegex("\\.d[0-9]+\\.dsf$", RegexOptions.IgnoreCase)]
    private static partial Regex MadeDsd();

    private static int Attr(string attrs, string name) =>
        Regex.Match(attrs, "\\b" + name + "=\"([0-9.]+)\"") is { Success: true } m && double.TryParse(m.Groups[1].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var v) ? (int)v : 0;

    /* What the track at [uri] is as PCM, by its DIDL [meta]; null for DSD, or where its rate isn't one strm can name.
       Its channels as the DIDL says where it is more than two (a multichannel track kept for a device that plays it,
       item 544), else two (a mono file too, as the Bridge's DAC is opened); a depth other than 16, 24 or 32, 24. */
    public static PcmFormat? Of(string uri, string meta)
    {
        var path = Uri.TryCreate(uri, UriKind.Absolute, out var u) ? u.AbsolutePath : uri;
        if (path.EndsWith(".dsf", StringComparison.OrdinalIgnoreCase) || path.EndsWith(".dff", StringComparison.OrdinalIgnoreCase)) return null;
        if (Res().Match(meta) is not { Success: true } res) return null;
        var attrs = res.Groups[1].Value;
        var rate = Attr(attrs, "sampleFrequency");
        var bits = Attr(attrs, "bitsPerSample");
        if (bits == 1 || SlimFrames.RateCode(rate) == null) return null;
        var channels = Attr(attrs, "nrAudioChannels");
        return new PcmFormat(rate, bits is 16 or 24 or 32 ? bits : 24, channels is > 2 and <= 8 ? channels : 2);
    }

    /* What the track at [uri] is as DSD, by its DIDL [meta] (one bit at its DSD rate), for a run of its bits (item
       726); null for PCM, for more than two channels (a multichannel SACD's goes as its file), for a rate strm can't
       name, and for DSD made from PCM (".d64.dsf", item 243: its DIDL names the 44.1 kHz family whichever it is made in),
       which goes as its file. */
    public static PcmFormat? DsdOf(string uri, string meta)
    {
        var path = Uri.TryCreate(uri, UriKind.Absolute, out var u) ? u.AbsolutePath : uri;
        if (!path.EndsWith(".dsf", StringComparison.OrdinalIgnoreCase) && !path.EndsWith(".dff", StringComparison.OrdinalIgnoreCase) || MadeDsd().IsMatch(path)) return null;
        if (Res().Match(meta) is not { Success: true } res) return null;
        var attrs = res.Groups[1].Value;
        var rate = Attr(attrs, "sampleFrequency");
        var channels = Attr(attrs, "nrAudioChannels") is 0 ? 2 : Attr(attrs, "nrAudioChannels");
        if (Attr(attrs, "bitsPerSample") != 1 || rate % (64 * 44100) != 0 && rate % (64 * 48000) != 0 || SlimFrames.RateCode(rate / 8) == null || channels is < 1 or > 2) return null;
        return new PcmFormat(rate, 1, channels);
    }

    /* DSD's bits, not PCM's samples (item 726). */
    public bool IsDsd => Bits == 1;

    /* As strm says it: PCM, its depth ('1' 16 bits, '2' 24, '3' 32), its rate, its channels, little-endian ('1'); DSD,
       one bit ('1'), the rate of its bytes a channel (an eighth of its DSD rate), its channels, the first bit first ('0'). */
    public SlimFrames.Format Strm => IsDsd ? new('d', '1', SlimFrames.RateCode(Rate / 8)!.Value, (char)('0' + Channels), '0')
        : new('p', (char)('0' + Bits / 8 - 1), SlimFrames.RateCode(Rate)!.Value, (char)('0' + Channels), '1');

    /* ffmpeg's codec for these samples. */
    public string Codec => "pcm_s" + Bits.ToString(CultureInfo.InvariantCulture) + "le";

    /* A frame of the run: a sample of each channel; for DSD, a byte of each (eight of its bits). */
    public int FrameBytes => IsDsd ? Channels : Bits / 8 * Channels;

    /* The run's frames a second: its rate; for DSD, an eighth of it. */
    public int FrameRate => IsDsd ? Rate / 8 : Rate;

    /* "24/96 kHz", or "DSD64", as the log says it. */
    public override string ToString() => IsDsd ? (Rate % 44100 == 0 ? $"DSD{Rate / 44100}" : $"DSD{Rate / 48000} (48 kHz)")
        : $"{Bits}/{(Rate / 1000.0).ToString(CultureInfo.InvariantCulture)} kHz";

    /* "PCM 24/96 kHz", or "DSD64" (its bits as they are), as the log says what a run is. */
    public string Said => IsDsd ? ToString() + " as it is" : "PCM " + ToString();

    /* A WAV header at the start of [b]: what its samples are, and where they begin; null until there is all of it (or it is none). */
    public static (PcmFormat Format, int Start)? FromWav(ReadOnlySpan<byte> b)
    {
        if (b.Length < 12 || !b[..4].SequenceEqual("RIFF"u8) || !b[8..12].SequenceEqual("WAVE"u8)) return null;
        PcmFormat? f = null;
        for (var at = 12; at + 8 <= b.Length;)
        {
            var id = b.Slice(at, 4);
            var size = BinaryPrimitives.ReadUInt32LittleEndian(b[(at + 4)..]);
            if (id.SequenceEqual("data"u8)) return f is null ? null : (f, at + 8);
            if (at + 8 + size > b.Length) return null;
            if (id.SequenceEqual("fmt "u8) && size >= 16)
                f = new PcmFormat((int)BinaryPrimitives.ReadUInt32LittleEndian(b[(at + 12)..]), BinaryPrimitives.ReadUInt16LittleEndian(b[(at + 22)..]), BinaryPrimitives.ReadUInt16LittleEndian(b[(at + 10)..]));
            at += 8 + (int)size + (int)(size & 1);
        }
        return null;
    }
}
