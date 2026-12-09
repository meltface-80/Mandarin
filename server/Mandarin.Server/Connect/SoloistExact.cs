// SoloistExact.cs — a Spotify track played by itself, carried bit for bit and proved so (bug list item 596). Soloist hands
// its sound server Spotify's 16- or 24-bit samples, and the sound server writes them to Mandarin's pipe as 32-bit
// integers: shifted (the lowest 8 bits zero) or, where it converts through floats, the float scaled by 2^31 − 1
// (SoloistProof.cs). A 24-bit FLAC made of them keeps the top 24 bits, which for a scaled one is a step below Spotify's
// own value on every positive sample: so each is put back as the shift has it, k << 8, before it is kept. Each track's
// samples are proved as they come (SoloistProof), and the signal path says what they showed (SignalPath.Spotify.cs):
// green only once half a second of sound is all on the grid.
using System.Buffers.Binary;
using System.Collections.Concurrent;

namespace Mandarin.Server.Connect;

internal static class SoloistExact
{
    private static readonly double Step = 2147483647.0 / (1 << 23);

    /* The proof of each track's latest making, by its Spotify id. */
    private static readonly ConcurrentDictionary<string, SoloistProof> Proofs = new();

    /* A new proof for track [id]'s making, kept as the track's (a making from part way in proves what it makes). */
    public static SoloistProof Proving(string id)
    {
        var p = new SoloistProof();
        Proofs[id] = p;
        return p;
    }

    /* What track [path]'s (spotify://track/<id>) samples showed: "lossless 24-bit", "lossless 16-bit", "not bit-perfect", or "" (not yet, or not made since the server started). */
    public static string Says(string path) =>
        path.StartsWith("spotify://track/", StringComparison.Ordinal) && Proofs.TryGetValue(path["spotify://track/".Length..], out var p) ? p.Says() : "";

    /*
     * Whether a stream given as a WAV ([mime] audio/wav: Spotify's samples) at [rate]/[bits] is made by [p] into FLAC
     * at its own rate and its depth or deeper with nothing else done: exact, and so not dithered, as a file only repacked
     * isn't (ffmpeg's dither moved Spotify's samples a step at random, as it does those it brings down to fewer bits).
     */
    public static bool Unchanged(string mime, double rate, double bits, ConvPlan p) =>
        mime == "audio/wav" && rate == p.Rate && p.Bits >= bits && p.Dsp == null && p.Gain == 0 && p.DsdUp == 0 && p.Lowpass == 0 && !Upsample.MadeAsPlayed.Takes(p);

    /*
     * Each S32 LE sample of [chunk] that is a 24-bit one scaled from a float written as the shift has it (k << 8), so a
     * 24-bit FLAC made of it keeps Spotify's value; samples shifted already, and those off the grid, as they came.
     */
    public static void Snap(Span<byte> chunk)
    {
        for (int i = 0; i + 3 < chunk.Length; i += 4)
        {
            var at = chunk.Slice(i, 4);
            int s = BinaryPrimitives.ReadInt32LittleEndian(at);
            if ((s & 0xFF) == 0 || !SoloistProof.OnGrid(s, 24)) continue;
            var k = Math.Clamp((long)Math.Round(s / Step), -(1L << 23), (1L << 23) - 1);
            BinaryPrimitives.WriteInt32LittleEndian(at, (int)(k << 8));
        }
    }
}
