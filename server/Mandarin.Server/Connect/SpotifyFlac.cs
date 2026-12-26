// SpotifyFlac.cs — a Spotify track being made, as FLAC, heard as soon as it is made (bug list item 715).
//
// Soloist's sound comes as it plays (SoloistSingle.cs: a second at once, then 1.1 times as fast as it plays), and the
// FLAC made of it is read as it is written: by a room's continuous stream (Renderers/Slim/SlimStream.cs), a device or
// the phone. Two waits lay between them, 3.5 s before a Bridge heard a track whose first sound had come:
//   ffmpeg's file      written in blocks of 256 KB, so nothing was there to read until that much was made, two to four
//                      seconds of music; now written as each frame is made, as away's Opus is (SpotifyOpus.cs).
//   the frames         ffmpeg reading FLAC as it comes checks ten frames ahead before it hands on the first: 1.04 s at
//                      the 4608 samples a frame it makes by default; 0.26 s at 1152, a size of FLAC's own.
//   the input          ffmpeg 7 (Mandarin OS's, the tests') read five megabytes of Soloist's sound before it began, to learn
//                      what it is: it is told (the WAV SpotifyTracks.cs sends, S32 stereo, its header 44 bytes).
// The samples are the same either way (FLAC keeps every one), the file a little larger; every other track as it was.
namespace Mandarin.Server.Connect;

internal static class SpotifyFlac
{
    /* ffmpeg's [args] for track [path] by [plan], its output last: a Spotify track's input said, its output written frame by frame, FLAC's small. */
    public static List<string> Args(string path, ConvPlan plan, List<string> args)
    {
        if (!path.StartsWith("spotify://track/", StringComparison.Ordinal)) return args;
        var i = args.FindIndex(a => a.Contains(SpotifyTracks.Prefix, StringComparison.Ordinal));
        if (i > 0 && args[i - 1] == "-i") args.InsertRange(i - 1, ["-f", "wav", "-probesize", "32"]);
        var flac = !plan.Wav && plan.DsdUp == 0;
        args.InsertRange(args.Count - 1, flac ? ["-flush_packets", "1", "-frame_size", "1152"] : ["-flush_packets", "1"]);
        return args;
    }
}
