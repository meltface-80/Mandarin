// StallSink.cs — the tests' DAC slow to start (bug list item 716): a device addressed "stall:N:<device>" takes half a
// second of samples and plays none of them, then fails as Linux says a device that takes nothing for a while does
// (EIO), N times; thrown away when it is started again (Drop); after that, the device behind it as it is.
namespace Mandarin.Audio;

internal sealed class StallSink(ISink inner, int stalls) : ISink
{
    private int left = stalls;
    private long held;   // frames taken and never played

    public int Rate => inner.Rate;
    public int Channels => inner.Channels;
    public OutFormat Format => inner.Format;
    public long Xruns => inner.Xruns;
    public void Open(int rate, int channels, OutFormat format = OutFormat.Pcm) => inner.Open(rate, channels, format);

    public unsafe int Write(byte* data, int frames)
    {
        if (left <= 0) return inner.Write(data, frames);
        long room = Math.Max(1, inner.Rate / 2) - held;
        if (room <= 0)
        {
            left--;
            throw new DeviceException("the device stopped: Input/output error", stalled: true);
        }
        int n = (int)Math.Min(room, frames);
        held += n;
        return n;
    }

    public long Delay() => held + inner.Delay();
    public bool Pause(bool on) => inner.Pause(on);
    public void Drop() { held = 0; inner.Drop(); }
    public void Drain() { held = 0; inner.Drain(); }
    public void Release() { held = 0; inner.Release(); }
    public void Dispose() => inner.Dispose();
}
