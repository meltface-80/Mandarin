// OrderSink.cs — 5.1 and 7.1 put in the order ALSA plays them (item 545). A file, and every stream Mandarin makes,
// holds them as WAV and FLAC do: FL FR FC LFE then the rears (BL BR, or SL SR) and for 7.1 the sides; ALSA's own order
// for six and eight channels, an HDMI output's, is FL FR RL RR FC LFE (SL SR): without this the centre and the LFE
// would come from the rears. Each frame's 32-bit words are moved, nothing else touched; any other count goes as it is.
// It sits under the tap (TapSink.cs), so a recording of what is played (the bit-perfect check) is the stream's order.
namespace Mandarin.Audio;

internal sealed class OrderSink(ISink inner) : ISink
{
    // Where each of ALSA's channels is in the stream's frame.
    private static readonly int[] Six = [0, 1, 4, 5, 2, 3];
    private static readonly int[] Eight = [0, 1, 4, 5, 2, 3, 6, 7];
    private byte[] scratch = [];

    /* ALSA's channel [k] of [channels] is the stream's channel at this place. */
    public static int[]? Map(int channels) => channels switch { 6 => Six, 8 => Eight, _ => null };

    public int Rate => inner.Rate;
    public int Channels => inner.Channels;
    public OutFormat Format => inner.Format;
    public long Xruns => inner.Xruns;
    public void Open(int rate, int channels, OutFormat format = OutFormat.Pcm) => inner.Open(rate, channels, format);

    public unsafe int Write(byte* data, int frames)
    {
        var map = inner.Format == OutFormat.Pcm ? Map(inner.Channels) : null;
        if (map == null || frames <= 0) return inner.Write(data, frames);
        int frame = 4 * map.Length, bytes = frames * frame;
        if (scratch.Length < bytes) scratch = new byte[bytes];
        fixed (byte* s = scratch)
        {
            uint* from = (uint*)data, to = (uint*)s;
            for (int f = 0; f < frames; f++, from += map.Length, to += map.Length)
                for (int k = 0; k < map.Length; k++) to[k] = from[map[k]];
            return inner.Write(s, frames);
        }
    }

    public long Delay() => inner.Delay();
    public bool Pause(bool on) => inner.Pause(on);
    public void Drop() => inner.Drop();
    public void Drain() => inner.Drain();
    public void Release() => inner.Release();
    public void Dispose() => inner.Dispose();
}
