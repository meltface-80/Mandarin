// AccurateRip.cs — a rip checked against AccurateRip's database of other people's rips of the same disc (CD-2 of
// todo.md). Each track's two checksums (v1 and v2) as AccurateRip makes them: every sample (a stereo pair read as one
// little-endian 32-bit word) times its place in the track, from 1, summed; v1 keeps the products' low 32 bits, v2 adds
// their high ones too; the first track's first five sectors less one sample (its places 1 to 2,939: from place 2,940
// on, as accuraterip-checksum.c counts, item 687) and the last track's last five are left out, as drives can't read
// the disc's very edges alike. The database answers by the disc's IDs (CdToc.cs) with one
// block per pressing it knows: each track's checksum and how many rips agreed (the confidence).
// A drive reads every sample a fixed number of places off (its read offset); the shift that undoes it is found once,
// from a disc AccurateRip knows: the checksum of a track inside the disc (not the first or last) is worked out at every
// shift within ten sectors, sliding, and the shift where it is what the database has is the drive's. Only v1 slides (v2's
// high words carry differently at every place), so the offset is found from a disc the database has a v1 for; a rip is
// checked with both once it is.
using System.Buffers.Binary;
using System.Globalization;

namespace Mandarin.Server.Rip;

internal static class AccurateRip
{
    /// <summary>Samples left out at the disc's edges: five sectors.</summary>
    public const int Edge = 5 * CdToc.SectorSamples;

    /// <summary>How far a drive's read offset is looked for, either way: ten sectors.</summary>
    public const int MaxShift = 10 * CdToc.SectorSamples;

    /// <summary>What the database has for a track: each pressing's checksum and its confidence.</summary>
    public sealed record Entry(uint Crc, int Confidence);

    /// <summary>
    /// A track's two checksums, summed as its samples (each stereo pair one little-endian 32-bit word) are given, so a
    /// track needn't be held whole: <paramref name="length"/> its samples, <paramref name="first"/> and
    /// <paramref name="last"/> whether it is the disc's first or last audio track.
    /// </summary>
    public sealed class Sum(long length, bool first, bool last)
    {
        // As AccurateRip counts (item 687): the first track from its place 2,940 (it had 2,939, one sample early: a disc
        // not silent there failed on track 1 alone), to 2,940 before the end of the last.
        private readonly long from = first ? Edge : 0, to = last ? length - Edge : length;
        private long place;
        private uint lo, hi;

        /// <summary>The next of the track's samples.</summary>
        public void Add(ReadOnlySpan<uint> samples)
        {
            foreach (var s in samples)
            {
                var mul = ++place;
                if (mul < from || mul > to) continue;
                var p = s * (ulong)mul;
                lo += (uint)p;
                hi += (uint)(p >> 32);
            }
        }

        /// <summary>v1: the products' low words.</summary>
        public uint V1 => lo;

        /// <summary>v2: their high words added in.</summary>
        public uint V2 => lo + hi;
    }

    /// <summary>The database's file for a disc: its address under <paramref name="baseUrl"/> (http://www.accuraterip.com/accuraterip).</summary>
    public static string Url(string baseUrl, CdToc toc)
    {
        var (id1, id2) = toc.AccurateRipIds();
        return string.Create(CultureInfo.InvariantCulture,
            $"{baseUrl.TrimEnd('/')}/{id1 & 0xF:x}/{(id1 >> 4) & 0xF:x}/{(id1 >> 8) & 0xF:x}/dBAR-{toc.Audio.Count:000}-{id1:x8}-{id2:x8}-{toc.FreedbId():x8}.bin");
    }

    /// <summary>
    /// The database's answer read: for each of the disc's <paramref name="tracks"/>, every pressing's checksum. A block
    /// is the track count, the three IDs, then nine bytes a track (confidence, checksum, the offset-finding checksum).
    /// </summary>
    public static List<Entry>[] Parse(ReadOnlySpan<byte> data, int tracks)
    {
        var out_ = Enumerable.Range(0, tracks).Select(_ => new List<Entry>()).ToArray();
        var at = 0;
        while (at + 13 <= data.Length)
        {
            int n = data[at];
            at += 13;
            if (at + 9 * n > data.Length) break;
            for (var i = 0; i < n; i++, at += 9)
                if (i < tracks && data[at] > 0) out_[i].Add(new Entry(BinaryPrimitives.ReadUInt32LittleEndian(data[(at + 1)..]), data[at]));
        }
        return out_;
    }

    /// <summary>How many rips agree with a track's checksums: the most of any pressing whose checksum is v1 or v2; 0 for none.</summary>
    public static int Confidence(List<Entry> entries, uint v1, uint v2) =>
        entries.Where(e => e.Crc == v1 || e.Crc == v2).Select(e => e.Confidence).DefaultIfEmpty(0).Max();

    /// <summary>
    /// The shift that undoes the drive's read offset, found from one track inside the disc: <paramref name="stream"/>
    /// holds its samples as read and <see cref="MaxShift"/> either side (<paramref name="start"/>, the track's first in
    /// it; <paramref name="length"/>, its samples), and the shift is the one, nearest nothing, where its v1 is one of
    /// <paramref name="entries"/>; null where none is.
    /// </summary>
    public static int? FindShift(ReadOnlySpan<uint> stream, int start, int length, List<Entry> entries)
    {
        if (entries.Count == 0 || length <= 0 || start - MaxShift < 0 || start + length + MaxShift > stream.Length) return null;
        var wanted = entries.Select(e => e.Crc).ToHashSet();
        // At the first shift in full; then each next one from the last: the sample that leaves goes, every other moves
        // down a place (the sum of them all taken off once), and the one that comes in is at the top place.
        var k = start - MaxShift;
        uint v1 = 0, sum = 0;
        for (var i = 0; i < length; i++) { v1 += (uint)(stream[k + i] * (ulong)(i + 1)); sum += stream[k + i]; }
        int? best = null;
        for (var shift = -MaxShift; ; shift++)
        {
            if (wanted.Contains(v1) && (best == null || Math.Abs(shift) < Math.Abs(best.Value))) best = shift;
            if (shift == MaxShift) break;
            var come = stream[k + length];
            v1 = v1 - sum + (uint)(come * (ulong)length);
            sum = sum - stream[k] + come;
            k++;
        }
        return best;
    }
}
