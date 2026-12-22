// DiscAudio.cs — a disc's audio as read, one WAV a track as cdparanoia wrote it (CD-2 of todo.md), taken as the one
// stream it is on the disc: sample 0 is the first audio track's first. A drive reads every sample a fixed number of
// places off (its read offset), so the true track is the stream from its start plus the offset; what falls before the
// first track or after the last (the lead-in and lead-out a drive can't read) is silence, as every ripper has it, and
// AccurateRip leaves those edges out.
using System.Buffers.Binary;

namespace Mandarin.Server.Rip;

internal sealed class DiscAudio(CdToc toc, Func<int, string> rawWav)
{
    private const int Chunk = 1 << 18;

    private readonly List<CdTrack> audio = toc.Audio;

    /// <summary>Audio track <paramref name="i"/>'s number on the disc.</summary>
    public int Number(int i) => audio[i].Number;

    /// <summary>Where each audio track starts in the stream, and how many samples it has.</summary>
    public (long Start, long Length) Span(int i) => ((audio[i].Lsn - audio[0].Lsn) * CdToc.SectorSamples, toc.Sectors(audio[i]) * CdToc.SectorSamples);

    private long Total => (toc.AudioLeadout - audio[0].Lsn) * CdToc.SectorSamples;

    /// <summary>
    /// Whether track <paramref name="i"/>'s read holds what the table of contents says it has: null, or why not. More is
    /// cut off (a drive that reads an Enhanced CD's gap); less is a short read.
    /// </summary>
    public string? Check(int i)
    {
        var path = rawWav(i);
        if (!File.Exists(path)) return "nothing was read";
        using var f = File.OpenRead(path);
        var (_, size) = DataChunk(f);
        var wanted = Span(i).Length * 4;
        return size < 0 ? "what was read isn't a WAV" : size < wanted ? $"the read was short: {size / 4} samples of {wanted / 4}" : null;
    }

    /// <summary><paramref name="into"/> filled from the stream at <paramref name="from"/>, silence outside the disc.</summary>
    public void Read(long from, Span<uint> into)
    {
        into.Clear();
        var at = 0;
        while (at < into.Length)
        {
            var pos = from + at;
            if (pos >= Total) break;
            if (pos < 0) { at += (int)Math.Min(-pos, into.Length - at); continue; }
            var i = audio.Count - 1;
            while (i > 0 && Span(i).Start > pos) i--;
            var (start, length) = Span(i);
            var n = (int)Math.Min(into.Length - at, start + length - pos);
            using (var f = File.OpenRead(rawWav(i)))
            {
                var (data, _) = DataChunk(f);
                f.Position = data + (pos - start) * 4;
                var bytes = new byte[n * 4];
                f.ReadExactly(bytes);
                for (var k = 0; k < n; k++) into[at + k] = BinaryPrimitives.ReadUInt32LittleEndian(bytes.AsSpan(k * 4));
            }
            at += n;
        }
    }

    /// <summary>
    /// Track <paramref name="i"/> as it truly is (the stream from its start plus <paramref name="shift"/>) written to
    /// <paramref name="wav"/>, a 44.1 kHz 16-bit stereo WAV; its AccurateRip checksums.
    /// </summary>
    public AccurateRip.Sum Write(int i, int shift, string wav)
    {
        var (start, length) = Span(i);
        var sum = new AccurateRip.Sum(length, i == 0, i == audio.Count - 1);
        using var f = File.Create(wav);
        f.Write(Header(length * 4));
        var buf = new uint[Chunk];
        var bytes = new byte[Chunk * 4];
        for (long done = 0; done < length; done += Chunk)
        {
            var n = (int)Math.Min(Chunk, length - done);
            Read(start + shift + done, buf.AsSpan(0, n));
            sum.Add(buf.AsSpan(0, n));
            for (var k = 0; k < n; k++) BinaryPrimitives.WriteUInt32LittleEndian(bytes.AsSpan(k * 4), buf[k]);
            f.Write(bytes, 0, n * 4);
        }
        return sum;
    }

    // Where a WAV's samples start and how many bytes they are (-1: no data chunk).
    private static (long At, long Size) DataChunk(FileStream f)
    {
        var head = new byte[12];
        if (f.Read(head) < 12 || head[0] != 'R' || head[8] != 'W') return (0, -1);
        var chunk = new byte[8];
        while (f.Read(chunk) == 8)
        {
            var size = BinaryPrimitives.ReadUInt32LittleEndian(chunk.AsSpan(4));
            if (chunk[0] == 'd' && chunk[1] == 'a' && chunk[2] == 't' && chunk[3] == 'a')
                // cdparanoia writing to a pipe leaves the size unknown; the file says it.
                return (f.Position, size == 0 || size == uint.MaxValue ? f.Length - f.Position : Math.Min(size, f.Length - f.Position));
            f.Position += size + (size & 1);
        }
        return (0, -1);
    }

    private static byte[] Header(long dataBytes)
    {
        var h = new byte[44];
        void Put(int at, string s) { for (var k = 0; k < 4; k++) h[at + k] = (byte)s[k]; }
        Put(0, "RIFF"); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(4), (uint)(36 + dataBytes)); Put(8, "WAVE");
        Put(12, "fmt "); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(16), 16);
        BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(20), 1); BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(22), 2);
        BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(24), 44100); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(28), 44100 * 4);
        BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(32), 4); BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(34), 16);
        Put(36, "data"); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(40), (uint)dataBytes);
        return h;
    }
}
