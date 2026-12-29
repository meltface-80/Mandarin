// SlimLevel.cs — a Mandarin Bridge's volume made here, in the stream it is played (item 725), as Roon makes it with
// DSP volume: the Bridge hands its DAC what comes and does nothing else to it. A run (SlimRuns.cs) is made 32-bit at
// the slider's level, so nothing of a quiet track is lost, and where the slider moves, the run goes on at the new
// level from where its making has got to; the Bridge is told where (mlev: the run, the frame, the level, 16.16 as
// audg's). It holds 10 s, made at the old level: it scales what it holds by the difference until what was made at the
// new level reaches its DAC, so a move is heard at once, and from then on hands the samples on untouched. Muted, a run
// goes on as it was and the Bridge is silent (audg says 0); at 0% it is made at a thousandth, so that turning it up
// is heard at once too. With its volume fixed, or an MQA track sent untouched, a run is made as it is, as before.
// Each Bridge keeps its own curve (item 727): the Pi's is straight (ServerVolume=1, the slider's share of full scale);
// Android's a loudness curve (ServerVolume=cubic: the share cubed, 10% at −60 dB, as its DAC's own volume went), worked
// out in whole numbers from audg's gain, so that the Bridge, working it out from the same gain, has the same level.
using System.Runtime.InteropServices;
using static Mandarin.Server.Renderers.Slim.SlimFrames;

namespace Mandarin.Server.Renderers.Slim;

internal sealed class SlimLevel(Action<byte[]> send, Func<bool> isFixed, double volume, bool cubic = false)
{
    public const uint Unity = 65536;
    private const uint Least = 66;   // a thousandth: the least a run is made at (straight; cubed, the least there is, 1)
    private readonly object gate = new();
    private readonly Dictionary<int, (uint Level, long Scaled)> runs = [];
    private uint level = Of(volume, cubic);

    /* Whether runs are made at the level: not where the volume is fixed. */
    public bool On => !isFixed();

    /* The level a run is made at for the slider at [v] (0–100), 16.16, as audg says a gain; [cubic]: that gain cubed. */
    public static uint Of(double v, bool cubic = false)
    {
        var g = (ulong)Math.Round(Math.Clamp(v / 100, 0, 1) * Unity);   // audg's gain
        if (!cubic) return Math.Max(Least, (uint)g);
        return (uint)Math.Max(1, (g * g * g + (1UL << 31)) >> 32);     // (g/65536)³ in 16.16, rounded, as the Bridge works it
    }

    /* Run [serial] set: to be made at the level now, which is returned (its address says it). */
    public uint Begin(int serial)
    {
        lock (gate)
        {
            runs[serial] = (level, 0);
            while (runs.Count > 8) runs.Remove(runs.Keys.Min());
            return level;
        }
    }

    /* Run [serial]'s making begun, its [first] or again (the Bridge asked for it again): from its start, at the level its
       address said where it is the first and the slider hasn't moved since, else at the level now; the Bridge told which
       (the slider may have moved between the run's being set and its being asked for). */
    public void Making(int serial, bool first)
    {
        uint at;
        lock (gate) runs[serial] = (at = first && runs.TryGetValue(serial, out var r) ? r.Level : level, 0);
        send(Mlev(serial, 0, at));
    }

    /* The level the next [frames] of run [serial] are made at, they counted as made. */
    public uint Take(int serial, long frames)
    {
        lock (gate)
        {
            if (!runs.TryGetValue(serial, out var r)) return Unity;
            runs[serial] = (r.Level, r.Scaled + frames);
            return r.Level;
        }
    }

    /* Run [serial] made to its end, or let go: nothing more of it is made. */
    public void Done(int serial) { lock (gate) runs.Remove(serial); }

    /* The slider at [v] (0–100): each run being made goes on at it from where its making has got to, the Bridge told where. */
    public void Set(double v)
    {
        var to = Of(v, cubic);
        List<byte[]> say = [];
        lock (gate)
        {
            if (to == level) return;
            level = to;
            foreach (var (s, r) in runs.ToList()) { runs[s] = (to, r.Scaled); say.Add(Mlev(s, r.Scaled, to)); }
        }
        foreach (var f in say) send(f);
    }

    /* 32-bit little-endian samples in [b] at [at], each as the Bridge's engine scales one (its Engine.Settle.cs). */
    public static void Scale(Span<byte> b, uint at)
    {
        if (at == Unity) return;
        double g = (float)(at / 65536.0);
        var s = MemoryMarshal.Cast<byte, int>(b);
        for (var i = 0; i < s.Length; i++) s[i] = (int)Math.Floor(s[i] * g + 0.5);
    }
}
