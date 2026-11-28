// StreamPlans.Channels.cs — multichannel as it is (item 544): a track of more than two channels goes to a device that
// plays that many (a Mandarin Bridge on HDMI to a receiver, a multichannel Squeezelite) with its channels kept, the
// file itself where nothing else is to be done, else converted with them; its DSP and upsampling, made for two
// channels (a headphone's EQ, a convolution, the upsamplers), are left off. Anything else is folded to stereo, as
// it always was: a device says nothing of its channels, and two is what it plays.

namespace Mandarin.Server.Playback;

internal static partial class StreamPlans
{
    /* The most channels [target] plays (its "channels": what a Bridge or a Squeezelite said), 2 to 8; two where it said none. */
    public static double ChannelsOf(object? target)
    {
        var n = Jv.Num(Jv.Get(target, "channels"));
        return double.IsFinite(n) && n >= 2 && n <= 8 ? Math.Floor(n) : 2;
    }

    /* A track of [channels] kept as it is for [target]: more than two, whole, and no more than it plays. */
    public static bool KeepsChannels(double channels, object? target) =>
        channels > 2 && channels == Math.Floor(channels) && channels <= ChannelsOf(target);

    /* The channels plan [p] writes: its own where it keeps more than two, else two. */
    public static double OutChannels(object? p)
    {
        var n = Jv.Num(Jv.Get(p, "channels"));
        return double.IsFinite(n) && n > 2 ? n : 2;
    }
}
