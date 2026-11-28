// Layout.cs — how many channels the engine gives its device (item 545). Two, as it always was, unless it is told it
// plays more (--channels: a Mandarin Bridge on HDMI to a receiver): then a track keeps its own channels up to that
// many, a mono track is spread to two and one of more than it plays is folded to the most it does (ffmpeg's aformat
// with the layouts it may choose, its resampler mixing where they differ).
namespace Mandarin.Audio;

internal static class Layout
{
    /* The most channels the device plays: 2 to 8. */
    public static int Max { get; set; } = 2;

    // ffmpeg's layouts by channels: the decoder may choose any of these up to Max.
    private static readonly string[][] Layouts = [[], [], ["stereo"], ["2.1", "3.0"], ["quad", "4.0"], ["5.0", "4.1"], ["5.1", "5.1(side)"], ["6.1"], ["7.1"]];

    /* The decoder's arguments for its channels: "-ac 2" for a device of two, else the layouts it may choose. */
    public static string[] Decode => Max <= 2 ? ["-ac", "2"]
        : ["-af", "aformat=channel_layouts=" + string.Join("|", Layouts.Take(Max + 1).SelectMany(l => l))];
}
