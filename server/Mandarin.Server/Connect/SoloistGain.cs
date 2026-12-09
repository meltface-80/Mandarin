// SoloistGain.cs — Spotify's own samples found in what Soloist's sound server wrote (bug list items 596, 601). Soloist
// hands PulseAudio Spotify's 16- or 24-bit samples, and PulseAudio writes them to Mandarin's pipe as 32-bit integers:
// shifted (the lowest 8 bits zero), or converted through floats, the float scaled by 2^31 − 1. And Soloist sets its
// stream's volume to 65535, one step under PulseAudio's 100% (65536): PulseAudio scales every sample by its cube,
// (65535/65536)^3, −0.0004 dB (the owner's box: Spotify's 16-bit −2, −131072 in 32 bits, came as −131066). Inaudible,
// but not Spotify's sample; and each 24-bit value scaled so lands on a 32-bit one of its own, so Spotify's is found back
// exactly by doing the same sums again. Each sample is taken as Spotify's only where those sums give it back to the bit.
namespace Mandarin.Server.Connect;

internal static class SoloistGain
{
    /* One step of a 24-bit sample as a float scaled by 2^31 − 1. */
    private const double Step = 2147483647.0 / (1 << 23);

    /* PulseAudio's volume 65535 as it scales: cubed (pa_sw_volume_to_linear); as a float (a float stream's); as 16.16 fixed point (an integer one's). */
    private static readonly double Linear = Math.Pow(65535.0 / 65536.0, 3);
    private static readonly float AsFloat = (float)Linear;
    private static readonly long AsFixed = (long)Math.Round(Linear * 0x10000);

    /* How a chunk's samples were written: as they came (shifted, or a float scaled), at PulseAudio's volume one step under 100%, or neither. */
    public enum Way { AsCame, Scaled, Neither }

    /*
     * How the S32 LE samples of [chunk] were written: every one of sound as they came, or every one at PulseAudio's
     * volume one step under 100% (as they came where both are so, quiet enough that the volume moves nothing). Read
     * so, a chunk at a time: one scaled sample may be another's as it came (PulseAudio's single-precision product lands
     * on the coarse grid a float keeps), but a stream is one or the other throughout, and its chunk says which.
     */
    public static Way Of(ReadOnlySpan<byte> chunk)
    {
        bool asCame = true, scaled = true;
        for (int i = 0; i + 3 < chunk.Length && (asCame || scaled); i += 4)
        {
            int s = chunk[i] | chunk[i + 1] << 8 | chunk[i + 2] << 16 | chunk[i + 3] << 24;
            if (s == 0) continue;
            asCame &= AsCame(s) is not null;
            scaled &= Unscaled(s) is not null;
        }
        return asCame ? Way.AsCame : scaled ? Way.Scaled : Way.Neither;
    }

    /*
     * Spotify's 24-bit value, as the shift puts it (k << 8), that sample [s] of a chunk written [way] is: as it came,
     * read as it came, or put back from PulseAudio's volume where its chunk was scaled throughout; null where it isn't
     * one (Ogg Vorbis, Spotify's levelling, another volume, a chunk of neither: not Spotify's sample).
     */
    public static int? Spotify(int s, Way way) => way == Way.Scaled ? Unscaled(s) : AsCame(s);

    /* Sample [s] as it came: shifted, or a float of Spotify's 24-bit value scaled by 2^31 − 1. */
    private static int? AsCame(int s)
    {
        if ((s & 0xFF) == 0) return s;
        var k = (long)Math.Round(s / Step);
        return InRange(k) && Floated(k) == s ? (int)(k << 8) : null;
    }

    /* Sample [s] at PulseAudio's volume one step under 100%, a float stream's or an integer one's, put back. */
    private static int? Unscaled(int s)
    {
        var near = (long)Math.Round(s / (Step * Linear));
        for (var c = near - 1; c <= near + 1; c++)
            if (InRange(c) && (FloatScaled(c) == s || Fixed(c << 8) == s || Fixed(Floated(c)) == s)) return (int)(c << 8);
        return null;
    }

    private static bool InRange(long k) => k >= -(1L << 23) && k < 1L << 23;

    /* Spotify's 24-bit [k] converted through a float: the float k / 2^23 scaled by 2^31 − 1 and rounded, as PulseAudio does (lrint). */
    private static long Floated(long k) => (long)Math.Round(k * Step, MidpointRounding.ToEven);

    /* [k] as a float stream's at PulseAudio's volume: the float times the volume in single precision, then scaled and rounded. */
    private static long FloatScaled(long k)
    {
        float v = (float)(k / 8388608.0) * AsFloat;
        return (long)Math.Round(Math.Clamp(v, -1f, 1f) * 2147483647.0, MidpointRounding.ToEven);
    }

    /* A 32-bit sample [x] at PulseAudio's volume as an integer stream's: times the 16.16 volume, shifted back (an arithmetic shift, as C's). */
    private static long Fixed(long x) => x * AsFixed >> 16;
}
