// SlimDsd.cs — a DSD track's bits in a Mandarin Bridge's continuous stream (item 726: SlimRuns.Dsd.cs), as Roon sends
// DSD to its endpoints. Each track of a run of DSD is fetched from this server as the device would have fetched it (a
// DSF or a DFF, as stored or made from PCM) and unpacked into the run's one shape: the channels' bytes in turn, the
// first bit of each byte its most significant. That is a DFF's own order, its bytes go as they are; a DSF holds each
// channel in blocks of its own with the first bit least significant, so its blocks are taken apart and each byte
// turned round. It is the shape Mandarin Bridge's engine and its Android player read a DFF in. Nothing else is done to
// the bits: no volume, no filter, no conversion. Each track is made up to a whole four bytes a channel with DSD's idle
// pattern (0x69), three at most (a millionth of a second at DSD64), so the next begins on a frame of native DSD's
// 32-bit words and of DoP's pairs alike, where the Bridge can be told to let go of what follows (item 741). A seek: the
// track fetched from where it is begun, where this server makes it from there; else from its start, the bits before
// let go here. A track that isn't what the run is (another rate, DST-compressed) ends the run.
using System.Buffers.Binary;

namespace Mandarin.Server.Renderers.Slim;

internal static class SlimDsd
{
    private const byte Idle = 0x69;

    private static readonly HttpClient Http = new() { Timeout = Timeout.InfiniteTimeSpan };

    // Each byte turned round: a DSF's first bit (its least significant) first.
    private static readonly byte[] Turned = [.. Enumerable.Range(0, 256).Select(b =>
    {
        int r = 0;
        for (int i = 0; i < 8; i++) if ((b & (1 << i)) != 0) r |= 0x80 >> i;
        return (byte)r;
    })];

    /* A DSD file's facts: its rate, channels, where its bits begin in the stream, how many bytes a channel, and for a DSF
       its block (bytes a channel, each in turn) and whether its bits come first-least-significant; 0 for a DFF's. */
    private sealed record Head(int Rate, int Channels, long Bytes, int Block, bool Turn);

    /* Track [e] unpacked into [body] as [f]'s bits, whole frames (a byte of each channel), [made] told each part; false
       where it couldn't be, or isn't [f]. */
    public static async Task<bool> Track(SlimRuns.Entry e, PcmFormat f, Stream body, Action<long> made, CancellationToken ct)
    {
        var name = Path.GetFileName(new Uri(e.Uri).AbsolutePath);
        // Begun part-way: from there where this server makes it so (made DSD); else from the start, the bits up to there
        // let go here, from a whole four bytes a channel.
        var begun = e.Fetch != e.Uri ? await Fetch(e.Fetch, ct) : null;
        using var res = begun ?? await Fetch(e.Uri, ct);
        if (res == null) { Server.Log($"[slimproto] {name}: couldn't be fetched; the run ends here"); return false; }
        long skip = begun != null ? 0 : (long)(e.Offset * f.Rate / 8) / 4 * 4;
        await using var input = await res.Content.ReadAsStreamAsync(ct);
        var head = await ReadHead(input, ct);
        if (head == null || head.Rate != f.Rate || head.Channels != f.Channels)
        {
            var why = head == null ? "no DSD this run can carry (a DSF or an uncompressed DFF)" : $"{new PcmFormat(head.Rate, 1, head.Channels)}, not the run's {f}";
            Server.Log($"[slimproto] {name}: {why}; the run ends here");
            return false;
        }
        var ch = head.Channels;
        long written = 0;
        // A DSF a block group at a time (each channel's block in turn); a DFF in pieces of whole frames.
        int piece = head.Block > 0 ? head.Block : 4096;
        var buf = new byte[piece * ch];
        var outBuf = new byte[piece * ch + 4 * ch];
        if (head.Block > 0)
        {
            // Whole groups before the start let go; within its group, from its byte.
            long groups = skip / head.Block;
            for (long g = 0; g < groups; g++) if (await Fill(input, buf, buf.Length, ct) < buf.Length) return true;
            int from = (int)(skip % head.Block);
            long perChannel = head.Bytes - groups * head.Block;
            while (perChannel > 0)
            {
                int got = await Fill(input, buf, buf.Length, ct);
                // Of each channel's block: what the track still has of it, and only what came of the last channel's.
                int valid = (int)Math.Min(Math.Min(head.Block, perChannel), Math.Max(0, got - (ch - 1) * head.Block));
                int o = 0;
                for (int i = from; i < valid; i++)
                    for (int c = 0; c < ch; c++) outBuf[o++] = head.Turn ? Turned[buf[c * head.Block + i]] : buf[c * head.Block + i];
                written += await Put(body, outBuf, o, ch, made, ct);
                perChannel -= head.Block;
                from = 0;
                if (got < buf.Length) break;
            }
        }
        else
        {
            for (long n = Math.Min(skip, head.Bytes) * ch; n > 0;) { int got = await Fill(input, buf, (int)Math.Min(buf.Length, n), ct); if (got <= 0) return true; n -= got; }
            // Only the DSD chunk's own bytes: a chunk after it (ID3) is never sent.
            for (long left = Math.Max(0, head.Bytes - skip) * ch; left > 0;)
            {
                int want = (int)Math.Min(buf.Length, left);
                int got = await Fill(input, buf, want, ct);
                int whole = got - got % ch;
                Buffer.BlockCopy(buf, 0, outBuf, 0, whole);
                written += await Put(body, outBuf, whole, ch, made, ct);
                left -= got;
                if (got < want) break;
            }
        }
        // Up to a whole four bytes a channel, with DSD's silence.
        int pad = (int)((4 - written % 4) % 4);
        if (pad > 0) { outBuf.AsSpan(0, pad * ch).Fill(Idle); await Put(body, outBuf, pad * ch, ch, made, ct); }
        await body.FlushAsync(ct);
        return true;
    }

    // [n] bytes of [b] written, whole frames of [ch] channels: the frames.
    private static async Task<long> Put(Stream body, byte[] b, int n, int ch, Action<long> made, CancellationToken ct)
    {
        if (n <= 0) return 0;
        await body.WriteAsync(b.AsMemory(0, n), ct);
        made(n / ch);
        return n / ch;
    }

    // [address] from this server; null where it isn't answered.
    private static async Task<HttpResponseMessage?> Fetch(string address, CancellationToken ct)
    {
        try
        {
            var res = await Http.GetAsync(SlimStream.Local(address), HttpCompletionOption.ResponseHeadersRead, ct);
            if (res.IsSuccessStatusCode) return res;
            res.Dispose();
        }
        catch (HttpRequestException) { /* not answered */ }
        return null;
    }

    // As much of [n] bytes as there are, into [b]: how many.
    private static async Task<int> Fill(Stream s, byte[] b, int n, CancellationToken ct)
    {
        int got = 0;
        while (got < n) { int r = await s.ReadAsync(b.AsMemory(got, n - got), ct); if (r <= 0) break; got += r; }
        return got;
    }

    // A DSF's header ("DSD ", "fmt ", "data") or a DFF's (FRM8 of DSD: PROP's rate, channels and compression, then
    // its DSD chunk), read up to the first of its bits; null where it is neither, or is DST-compressed.
    private static async Task<Head?> ReadHead(Stream s, CancellationToken ct)
    {
        var b = new byte[16];
        if (await Fill(s, b, 4, ct) < 4) return null;
        if (b.AsSpan(0, 4).SequenceEqual("DSD "u8))
        {
            var h = new byte[24 + 52];
            if (await Fill(s, h, h.Length, ct) < h.Length || !h.AsSpan(24, 4).SequenceEqual("fmt "u8)) return null;
            long fmtSize = BinaryPrimitives.ReadInt64LittleEndian(h.AsSpan(28));
            int format = BinaryPrimitives.ReadInt32LittleEndian(h.AsSpan(24 + 16)), channels = BinaryPrimitives.ReadInt32LittleEndian(h.AsSpan(24 + 24));
            int rate = BinaryPrimitives.ReadInt32LittleEndian(h.AsSpan(24 + 28)), bits = BinaryPrimitives.ReadInt32LittleEndian(h.AsSpan(24 + 32));
            long samples = BinaryPrimitives.ReadInt64LittleEndian(h.AsSpan(24 + 36));
            int block = BinaryPrimitives.ReadInt32LittleEndian(h.AsSpan(24 + 44));
            if (format != 0 || bits is not (1 or 8) || channels < 1 || block <= 0 || fmtSize < 52) return null;
            // Past the rest of fmt, to data's own header.
            for (long n = fmtSize - 52; n > 0; n--) if (await Fill(s, b, 1, ct) < 1) return null;
            if (await Fill(s, b, 12, ct) < 12 || !b.AsSpan(0, 4).SequenceEqual("data"u8)) return null;
            return new Head(rate, channels, (samples + 7) / 8, block, bits == 1);
        }
        if (!b.AsSpan(0, 4).SequenceEqual("FRM8"u8) || await Fill(s, b, 12, ct) < 12 || !b.AsSpan(8, 4).SequenceEqual("DSD "u8)) return null;
        int r = 0, chs = 0;
        bool dst = false;
        for (;;)
        {
            if (await Fill(s, b, 12, ct) < 12) return null;
            var id = System.Text.Encoding.ASCII.GetString(b, 0, 4);
            long size = BinaryPrimitives.ReadInt64BigEndian(b.AsSpan(4));
            if (id == "DSD ") return r > 0 && chs > 0 && !dst ? new Head(r, chs, size / chs, 0, false) : null;
            if (id == "DST ") return null;
            if (size < 0 || size > 1 << 24) return null;
            var body = new byte[size + (size & 1)];
            if (await Fill(s, body, body.Length, ct) < body.Length) return null;
            if (id != "PROP" || size < 4) continue;
            // PROP's SND sub-chunks: FS (the rate), CHNL (the channels), CMPR (DSD, or DST).
            for (int at = 4; at + 12 <= size;)
            {
                var sub = System.Text.Encoding.ASCII.GetString(body, at, 4);
                long n = BinaryPrimitives.ReadInt64BigEndian(body.AsSpan(at + 4));
                if (n < 0 || at + 12 + n > size) break;
                if (sub == "FS  " && n >= 4) r = (int)BinaryPrimitives.ReadUInt32BigEndian(body.AsSpan(at + 12));
                if (sub == "CHNL" && n >= 2) chs = BinaryPrimitives.ReadUInt16BigEndian(body.AsSpan(at + 12));
                if (sub == "CMPR" && n >= 4) dst = !body.AsSpan(at + 12, 4).SequenceEqual("DSD "u8);
                at += 12 + (int)n + (int)(n & 1);
            }
        }
    }
}
