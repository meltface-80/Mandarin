// Engine.Level.cs — a run of Mandarin's PCM made at the Bridge's volume by the server (item 725: the server's
// SlimLevel.cs), as Roon makes it. The engine's gain is still the level the slider says; what the server made each
// part of a run at is on the run's address to begin with (lv=, 16.16) and told as it changes ({"cmd":"made"}: from
// which frame of the run). Each part is scaled by the one over the other: where they are the same (all of it, once
// what was held at a move has played), it is handed on untouched; where the slider has moved and what is held was
// made at the old level, by the difference, so that a move is heard at once though 10 s are held.
using System.Globalization;

namespace Mandarin.Audio;

internal sealed partial class Engine
{
    // What each run was made at, by its address: from which of its frames, at which level (16.16), in order.
    private readonly Dictionary<string, List<(long From, uint Level)>> made = new(StringComparer.Ordinal);

    /* Run [uri] made at [level] (0–1) from its frame [from] on; from 0, what was said of it before no longer holds. */
    public void Made(string uri, long from, double level)
    {
        var l = (uint)Math.Round(Math.Clamp(level, 0, 1) * 65536);
        lock (gate)
        {
            var list = LevelsOf(uri) ?? [];
            list.RemoveAll(x => x.From >= Math.Max(0, from));
            list.Add((Math.Max(0, from), l));
            made[uri] = list;
            // Only the runs held, or set to come, are kept.
            foreach (var k in made.Keys.ToList()) if (k != uri && k != nextUri && !marks.Exists(m => m.Uri == k)) made.Remove(k);
        }
    }

    // What [uri] was made at (under the gate): as told, else as its address says (lv=); null for any other, made as it is.
    private List<(long From, uint Level)>? LevelsOf(string uri)
    {
        if (made.TryGetValue(uri, out var l)) return l;
        if (Lv(uri) is not { } lv) return null;
        return made[uri] = [(0, lv)];
    }

    // The lv= of [uri]'s query, 16.16; null where it has none.
    private static uint? Lv(string uri)
    {
        var q = uri.IndexOf('?', StringComparison.Ordinal);
        if (q < 0) return null;
        var end = uri.IndexOf('#', q);
        foreach (var part in (end < 0 ? uri[(q + 1)..] : uri[(q + 1)..end]).Split('&'))
            if (part.StartsWith("lv=", StringComparison.Ordinal) && uint.TryParse(part.AsSpan(3), NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return Math.Min(v, 65536u);
        return null;
    }

    // [mark]'s frame at byte [at] of the buffer.
    private static long FrameAt(Mark mark, long at) => (at - mark.Byte) / (4 * mark.Channels) + (long)Math.Round(mark.Offset * mark.Rate);

    // The gain for the [len] bytes from [from] of [mark]'s PCM: the volume over what they were made at (1: untouched);
    // NaN where that changes within them. Where the run says nothing of it, the volume as ever (an MQA track untouched).
    private float HeldGain(Mark mark, long from, int len)
    {
        lock (gate)
        {
            // An untouched stream (MQA to an MQA DAC) never scaled, whatever is said of it.
            if (Untouched.Of(mark.Uri) || LevelsOf(mark.Uri) is not { } levels) return Untouched.Gain(mark.Uri, gain);
            long f0 = FrameAt(mark, from), f1 = f0 + len / (4 * mark.Channels);
            int i = 0;
            while (i + 1 < levels.Count && levels[i + 1].From <= f0) i++;
            return i + 1 < levels.Count && levels[i + 1].From < f1 ? float.NaN : Ratio(levels[i].Level);
        }
    }

    // The volume (as audg said it, 16.16) over [level].
    private float Ratio(uint level)
    {
        var target = (uint)Math.Round(gain * 65536f);
        return target == level ? 1f : level == 0 ? 0f : (float)((double)target / level);
    }

    // The [len] bytes at [p], from [from] of [mark]'s PCM, scaled by [g], or part by part where it changes within them (NaN).
    private unsafe void ScaleHeld(byte* p, Mark mark, long from, int len, float g)
    {
        if (!float.IsNaN(g)) { ScaleBy(p, len, g); return; }
        int frame = 4 * mark.Channels;
        List<(long From, float G)> parts = [];
        long f0;
        lock (gate)
        {
            var levels = LevelsOf(mark.Uri)!;
            f0 = FrameAt(mark, from);
            foreach (var (at, level) in levels) parts.Add((at, Ratio(level)));
        }
        long f1 = f0 + len / frame;
        for (int k = 0; k < parts.Count; k++)
        {
            long a = Math.Max(f0, parts[k].From), b = Math.Min(f1, k + 1 < parts.Count ? parts[k + 1].From : f1);
            if (b > a) ScaleBy(p + (a - f0) * frame, (int)((b - a) * frame), parts[k].G);
        }
    }

    // [bytes] of 32-bit samples at [p] by [g]; above 1 (the slider turned up over what is held), held at full scale.
    private static unsafe void ScaleBy(byte* p, int bytes, float g)
    {
        if (g == 1f) return;
        if (g < 1f) { Scale(p, bytes, g); return; }
        int* s = (int*)p;
        double gd = g;
        for (int i = 0, n = bytes / 4; i < n; i++) s[i] = (int)Math.Clamp(Math.Floor(s[i] * gd + 0.5), int.MinValue, int.MaxValue);
    }
}
