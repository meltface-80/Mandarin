// OpusChain.cs — how the Opus the phone plays away from home is made (bug list item 579, as Mallard's Opus.pm and
// mallarddsp, the owner's chain of 7 Dec):
//
//   the file → 64-bit float → (mono doubled, more than two channels averaged, even ones left and odd ones right, as
//   SoX's "channels 2") → −3 dB, in 64-bit float → 48 kHz by soxr at its very high quality (28-bit precision, linear
//   phase: soxr_quality_spec(SOXR_VHQ, 0), mallarddsp's), 64-bit in and out, none at 48 kHz already → 32-bit float, the
//   most Opus takes, undithered → libopus 256 kbps VBR (audio, 20 ms, complexity 10) in Ogg, tagged MANDARIN=f64 →
//   +3 dB written into the file's own header (OpusHead's output gain, Q7.8 dB), its page's CRC made again.
//
// Why the headroom: a loud master's true peaks, between the samples, come up over 0 dBFS once resampled and encoded,
// and a decoder handing integers out clips them (libopus: "samples beyond ±1.0 … will be clipped by decoders using the
// integer API"). Down 3 dB, nothing is over; the header's +3 dB, which every Opus decoder applies (the app's libopus in
// float), gives the level back with the peaks whole. Without libsoxr ffmpeg's own resampler does the 48 kHz.
using System.Globalization;

namespace Mandarin.Server;

/// <summary>The Opus away from home: its ffmpeg arguments and the header gain written after.</summary>
internal static class OpusChain
{
    /// <summary>The headroom taken before resampling and given back in the file's header, in dB.</summary>
    public const int HeadroomDb = 3;

    /// <summary>The bitrate, kbps: the one Opus there is (the owner, 7 Dec: Opus 256 or the file itself).</summary>
    public const int Kbps = 256;

    /// <summary>The tag each file made this way carries (a Vorbis comment), which the phone reads back.</summary>
    public const string Mark = "MANDARIN=f64";

    /// <summary>The header's gain, Q7.8 dB: +3 dB is 768.</summary>
    public const int RaiseQ78 = HeadroomDb * 256;

    /// <summary>
    /// The filter chain: to 64-bit float, the channels to two, −3 dB, 48 kHz, to 32-bit float. [channels] the source's
    /// (0 unknown: taken as stereo); [soxr] whether ffmpeg has libsoxr.
    /// </summary>
    public static string Filters(long channels, bool soxr)
    {
        var f = new List<string> { "aformat=sample_fmts=dbl" };
        if (Downmix(channels) is { } pan) f.Add(pan);
        f.Add($"volume=-{HeadroomDb}dB:precision=double");
        f.Add($"aresample={(soxr ? "resampler=soxr:precision=28:" : "")}internal_sample_fmt=dblp:osr=48000");
        f.Add("aformat=sample_fmts=flt:channel_layouts=stereo");
        return string.Join(",", f);
    }

    /// <summary>
    /// Mallard's two channels: a mono source doubled, more than two averaged (the even ones left, the odd ones right,
    /// as SoX's "channels 2"); null for stereo.
    /// </summary>
    public static string? Downmix(long channels)
    {
        if (channels is 0 or 2) return null;
        if (channels == 1) return "pan=stereo|c0=c0|c1=c0";
        string Side(int start)
        {
            var ins = new List<int>();
            for (var c = start; c < channels; c += 2) ins.Add(c);
            var w = (1.0 / ins.Count).ToString("R", CultureInfo.InvariantCulture);
            return string.Join("+", ins.Select(c => $"{w}*c{c}"));
        }
        return $"pan=stereo|c0={Side(0)}|c1={Side(1)}";
    }

    /// <summary>ffmpeg's arguments for [input] made into the Opus at [dest]; the header gain is <see cref="Raise"/>'s.</summary>
    public static List<string> Args(string input, long channels, bool soxr, string dest) =>
    [
        "-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-i", input,
        "-map", "0:a:0", "-vn",
        "-af", Filters(channels, soxr),
        "-ar", "48000", "-ac", "2", "-sample_fmt", "flt", "-map_metadata", "0", "-metadata", Mark,
        "-c:a", "libopus", "-b:a", Kbps + "k", "-vbr", "on", "-application", "audio", "-frame_duration", "20",
        "-compression_level", "10", "-f", "ogg", dest
    ];

    /// <summary>
    /// The file's header gain raised by [q78] (Q7.8 dB): the first Ogg page, OpusHead alone, rewritten in place with its
    /// CRC made again; false (the file untouched) when it doesn't start with an OpusHead page.
    /// </summary>
    public static bool Raise(string path, int q78 = RaiseQ78)
    {
        using var fs = new FileStream(path, FileMode.Open, FileAccess.ReadWrite);
        var page = FirstPage(fs);
        if (page == null) return false;
        var (bytes, body) = page.Value;
        var gain = (short)(bytes[body + 16] | (bytes[body + 17] << 8));
        var raised = (short)Math.Clamp(gain + q78, short.MinValue, short.MaxValue);
        bytes[body + 16] = (byte)(raised & 0xff);
        bytes[body + 17] = (byte)((raised >> 8) & 0xff);
        WriteCrc(bytes);
        fs.Position = 0;
        fs.Write(bytes, 0, bytes.Length);
        return true;
    }

    /// <summary>The file's header gain in dB (OpusHead's output gain), or null when it isn't Ogg Opus.</summary>
    public static double? HeaderGainDb(string path)
    {
        using var fs = new FileStream(path, FileMode.Open, FileAccess.Read);
        if (FirstPage(fs) is not { } page) return null;
        var (bytes, body) = page;
        return (short)(bytes[body + 16] | (bytes[body + 17] << 8)) / 256.0;
    }

    /* The first Ogg page whole and where its body starts, when it is an OpusHead page; null otherwise. */
    private static (byte[] Bytes, int Body)? FirstPage(Stream s)
    {
        var head = new byte[27];
        if (s.Read(head, 0, 27) != 27 || head[0] != 'O' || head[1] != 'g' || head[2] != 'g' || head[3] != 'S') return null;
        var n = head[26];
        var table = new byte[n];
        if (s.Read(table, 0, n) != n) return null;
        var len = table.Sum(b => (int)b);
        var bytes = new byte[27 + n + len];
        head.CopyTo(bytes, 0);
        table.CopyTo(bytes, 27);
        if (s.Read(bytes, 27 + n, len) != len || len < 19) return null;
        var body = 27 + n;
        return System.Text.Encoding.ASCII.GetString(bytes, body, 8) == "OpusHead" ? (bytes, body) : null;
    }

    /// <summary>An Ogg page's CRC (bytes 22–25) made again over the page with them nought: Ogg's CRC-32, 0x04c11db7, unreflected.</summary>
    public static void WriteCrc(byte[] page)
    {
        page[22] = page[23] = page[24] = page[25] = 0;
        var crc = Crc(page);
        page[22] = (byte)(crc & 0xff); page[23] = (byte)((crc >> 8) & 0xff);
        page[24] = (byte)((crc >> 16) & 0xff); page[25] = (byte)((crc >> 24) & 0xff);
    }

    private static readonly uint[] Table = Enumerable.Range(0, 256).Select(i =>
    {
        var r = (uint)i << 24;
        for (var k = 0; k < 8; k++) r = (r & 0x80000000) != 0 ? (r << 1) ^ 0x04c11db7 : r << 1;
        return r;
    }).ToArray();

    /// <summary>Ogg's CRC-32 of [bytes].</summary>
    public static uint Crc(byte[] bytes)
    {
        uint c = 0;
        foreach (var b in bytes) c = (c << 8) ^ Table[((c >> 24) ^ b) & 0xff];
        return c;
    }
}
