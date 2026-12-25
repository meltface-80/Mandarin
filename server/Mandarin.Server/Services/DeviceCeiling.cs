// DeviceCeiling.cs — a Qobuz or Tidal track asked for at what the device takes as it is (item 561b). A hi-res track for
// a device that can't take it as it is (a Sonos room's 24/48, a DAC of 16/44.1) was asked for at hi-res and converted
// down; the services give a track at its own hi-res or at CD, nothing between, so it is asked for at CD and passed on
// untouched instead. Where Mandarin works the samples anyway for the device (its upsampling, DSD made from PCM, the
// DSP, its dither), the best the setting allows is still asked for: what goes out is made from it.
using Mandarin.Server.Tags;

namespace Mandarin.Server.Services;

internal static class DeviceCeiling
{
    /* Whether a track of [trackRate]/[trackBits] goes to the device of plan [p] as it is: its rate and depth both taken. */
    public static bool TakesAsIs(double trackRate, double trackBits, ConvPlan p)
    {
        if (p.Dsp != null || p.DsdUp != 0 || Upsample.MadeAsPlayed.Takes(p)) return true;
        if (p.Rate <= 0) return true;   // nothing said of the device: as before
        return p.Rate >= (trackRate > 0 ? trackRate : 44100) && p.Bits >= (trackBits > 0 ? trackBits : 16);
    }

    /* The plan as the service is told it ([p].ToJs()), with whether the track goes as it is (as_is) for its ask, and whether it is made ahead of play (item 588). */
    public static JsObj For(StreamTrack t, ConvPlan p, bool ahead = false)
    {
        var o = p.ToJs();
        o["as_is"] = TakesAsIs(t.SampleRate, t.Bits, p);
        if (ahead) o["ahead"] = true;
        return o;
    }

    /* A plan told the service: false where the track doesn't go to its device as it is (CD asked for, as it comes). */
    public static bool AsIs(JsObj p) => p["as_is"] is not false;
}
