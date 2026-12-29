// Engine.RawDsd.cs — DSD in Mandarin's continuous stream (item 726), as Roon sends DSD to its endpoints: the bits
// alone, out of their files (the server's SlimDsd.cs), the channels' bytes in turn with the first bit of each byte its
// most significant (a DFF's order), their DSD rate and channels on the address (RawPcm.cs: "#dsd=2822400:2"), one
// track on into the next while they are of one rate. Handed on as native DSD where the DAC takes it at that rate, else
// as DoP (Dsd.cs), as a DFF is, the DoP markers alternating on from one track into the next, and the device never let
// go between them; nothing is done to the bits. Each track comes made up to a whole four bytes a channel, so whole
// frames of either kind are handed on and what is left of a read waits for the rest. A read that waits (the server
// holds the run open until it is told the next track) lets go at once for a new play, a stop or a cut.
namespace Mandarin.Audio;

internal sealed partial class Engine
{
    // A raw stream of DSD into the buffer from [offset] s: true when read to its end.
    private bool DecodeRawDsd(int gen, string uri, (int Rate, int Channels, string Address) raw, double offset)
    {
        var fmt = DsdFormat(raw.Rate);
        int per = Dsd.BytesPerFrame(fmt), ch = raw.Channels;
        using var cancel = new CancellationTokenSource();
        using var input = OpenDsf(raw.Address);
        if (offset > 0) Skip(input, (long)(offset * raw.Rate / 8) / per * per * ch);
        lock (gate)
        {
            if (Stale(gen)) return false;
            marks.Add(new Mark(writeBytes, uri, offset, Dsd.FrameRate(raw.Rate, fmt), ch, fmt));
            Monitor.PulseAll(gate);
        }
        const int block = 4096;   // bytes a channel
        var buf = new byte[block * ch];
        var frames = new byte[block / per * 4 * ch];
        int have = 0;
        long wrote = 0;
        for (;;)
        {
            int n = ReadHeld(gen, input, buf.AsMemory(have), cancel, wrote > 0);
            if (n < 0) return false;
            if (n == 0) break;
            have += n;
            // Whole frames: [per] bytes of each channel.
            int whole = have / (per * ch) * per;
            int bytes = Dsd.Pack(fmt, buf, ch, block, whole, frames, ref dopMarker, interleaved: true);
            if (Put(gen, frames.AsSpan(0, bytes)) < 0) return false;
            wrote += whole;
            int used = whole * ch;
            Buffer.BlockCopy(buf, used, buf, 0, have - used);
            have -= used;
        }
        return true;
    }
}
