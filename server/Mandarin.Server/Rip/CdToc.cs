// CdToc.cs — an audio CD's table of contents and CD-Text as cd-info (libcdio-utils) says them (CD-2 of todo.md), and
// the identities worked out from it: MusicBrainz's disc ID and the TOC its lookup takes, AccurateRip's two disc IDs and
// the freedb ID its address carries. A track's place is its LSN (sectors from the disc's start, 2 s after the lead-in);
// a sector is 588 stereo samples. An Enhanced CD's data track, after the audio, is no track of the album: its audio ends
// 11,400 sectors before it (the gap a second session leaves), as MusicBrainz and AccurateRip both count it.
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Mandarin.Server.Rip;

/// <summary>A track of the disc: its <paramref name="Number"/>, where it starts (<paramref name="Lsn"/>), whether it is audio, and whether it was mastered with pre-emphasis.</summary>
internal sealed record CdTrack(int Number, long Lsn, bool Audio, bool PreEmphasis);

/// <summary>A disc's table of contents and CD-Text.</summary>
internal sealed partial class CdToc
{
    /// <summary>Samples (stereo, 16-bit) in a sector.</summary>
    public const int SectorSamples = 588;

    /// <summary>Every track, data ones too, in order.</summary>
    public List<CdTrack> Tracks { get; } = [];

    /// <summary>Where the disc ends (the lead-out's LSN).</summary>
    public long Leadout { get; set; }

    /// <summary>The disc's CD-Text title and performer, where it has them.</summary>
    public string? Title { get; set; }

    /// <inheritdoc cref="Title"/>
    public string? Performer { get; set; }

    /// <summary>Each track's CD-Text title and performer, by its number.</summary>
    public Dictionary<int, (string? Title, string? Performer)> TrackText { get; } = [];

    /// <summary>The audio tracks, the album's.</summary>
    public List<CdTrack> Audio => [.. Tracks.Where(t => t.Audio)];

    /// <summary>Where the audio ends: the lead-out, or 11,400 sectors before a data track after it.</summary>
    public long AudioLeadout
    {
        get
        {
            var last = Tracks.FindLastIndex(t => t.Audio);
            return last >= 0 && last + 1 < Tracks.Count && !Tracks[last + 1].Audio ? Tracks[last + 1].Lsn - 11400 : Leadout;
        }
    }

    /// <summary>How many sectors an audio track has: to the next track, or to the end of the audio.</summary>
    public long Sectors(CdTrack t)
    {
        var audio = Audio;
        var i = audio.IndexOf(t);
        return (i + 1 < audio.Count ? audio[i + 1].Lsn : AudioLeadout) - t.Lsn;
    }

    /// <summary>
    /// The table of contents in <paramref name="info"/> (cd-info's answer), or null without one: each line of its track
    /// list ("  3: 07:41:12  034437 audio  false  no    2        no"), the lead-out (170), and the CD-Text after it.
    /// </summary>
    public static CdToc? Parse(string info)
    {
        var toc = new CdToc();
        int? textTrack = null;
        var inText = false;
        foreach (var raw in info.Split('\n'))
        {
            var line = raw.TrimEnd('\r');
            if (TrackLine().Match(line) is { Success: true } m)
            {
                var n = int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
                var lsn = long.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture);
                var kind = m.Groups[3].Value;
                if (kind == "leadout") toc.Leadout = lsn;
                else toc.Tracks.Add(new CdTrack(n, lsn, kind == "audio", kind == "audio" && Regex.IsMatch(m.Groups[4].Value, @"\byes\s*$")));
                inText = false;
                continue;
            }
            if (TextHead().Match(line) is { Success: true } h)
            {
                inText = true;
                textTrack = h.Groups[1].Success ? int.Parse(h.Groups[1].Value, CultureInfo.InvariantCulture) : null;
                continue;
            }
            if (!inText || TextLine().Match(line) is not { Success: true } t) { if (line.Trim().Length == 0) inText = false; continue; }
            var key = t.Groups[1].Value;
            var value = t.Groups[2].Value.Trim();
            if (value.Length == 0 || (key != "TITLE" && key != "PERFORMER")) continue;
            // The first language's, where a disc has CD-Text in more than one.
            if (textTrack is int tn)
            {
                var was = toc.TrackText.GetValueOrDefault(tn);
                toc.TrackText[tn] = key == "TITLE" ? (was.Title ?? value, was.Performer) : (was.Title, was.Performer ?? value);
            }
            else if (key == "TITLE") toc.Title ??= value;
            else toc.Performer ??= value;
        }
        return toc.Audio.Count > 0 && toc.Leadout > 0 ? toc : null;
    }

    /// <summary>
    /// MusicBrainz's disc ID: SHA-1 of the first and last audio track's numbers, the audio's end and each track's start
    /// (each 150 sectors on, the lead-in), in hex, base64 with "._-" for "+/=".
    /// </summary>
    public string MusicBrainzId()
    {
        var audio = Audio;
        var sb = new StringBuilder();
        sb.Append(CultureInfo.InvariantCulture, $"{audio[0].Number:X2}{audio[^1].Number:X2}{AudioLeadout + 150:X8}");
        for (var n = 1; n <= 99; n++) sb.Append(CultureInfo.InvariantCulture, $"{(audio.Find(t => t.Number == n) is { } t ? t.Lsn + 150 : 0):X8}");
        return Convert.ToBase64String(Fingerprint.Sha1(Encoding.ASCII.GetBytes(sb.ToString()))).Replace('+', '.').Replace('/', '_').Replace('=', '-');
    }

    /// <summary>The TOC MusicBrainz's fuzzy lookup takes: "1 N end start1 … startN", in sectors from the lead-in.</summary>
    public string MusicBrainzToc() =>
        string.Join(' ', new long[] { Audio[0].Number, Audio[^1].Number, AudioLeadout + 150 }.Concat(Audio.Select(t => t.Lsn + 150)));

    /// <summary>AccurateRip's two disc IDs, from the audio tracks' starts and the audio's end.</summary>
    public (uint Id1, uint Id2) AccurateRipIds()
    {
        uint id1 = 0, id2 = 0;
        var audio = Audio;
        for (var i = 0; i < audio.Count; i++)
        {
            id1 += (uint)audio[i].Lsn;
            id2 += (uint)Math.Max(audio[i].Lsn, 1) * (uint)audio[i].Number;
        }
        id1 += (uint)AudioLeadout;
        id2 += (uint)AudioLeadout * (uint)(audio[^1].Number + 1);
        return (id1, id2);
    }

    /// <summary>The freedb (CDDB) disc ID: its digit sums of every track's start in seconds, the disc's length, how many tracks.</summary>
    public uint FreedbId()
    {
        static int Digits(long n) { var s = 0; for (; n > 0; n /= 10) s += (int)(n % 10); return s; }
        var n = Tracks.Sum(t => Digits((t.Lsn + 150) / 75));
        var length = (Leadout + 150) / 75 - (Tracks[0].Lsn + 150) / 75;
        return (uint)((n % 0xFF) << 24 | (int)length << 8 | Tracks.Count);
    }

    [GeneratedRegex(@"^\s*(\d+):\s+\d+:\d+:\d+\s+(\d+)\s+(audio|data|leadout)\b(.*)$")]
    private static partial Regex TrackLine();

    [GeneratedRegex(@"^\s*CD-TEXT for (?:Disc|Track\s+(\d+)):")]
    private static partial Regex TextHead();

    [GeneratedRegex(@"^\s+([A-Z_]+):\s?(.*)$")]
    private static partial Regex TextLine();
}
