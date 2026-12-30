// Covers.Kept.cs — the stats' covers (bug list item 743, Playback/StatsAlbums.cs): a picture kept in stats.db fitted
// to the size kept there, and drawn at the size a device asks for as every cover is (Images.cs).
namespace Mandarin.Server;

internal static partial class Covers
{
    /* A picture fitted inside size × size (never enlarged), upright, a JPEG; null when ffmpeg can't. */
    public static Task<byte[]?> Fitted(byte[] src, int size) =>
        Transcoder.FfOk && ProbeOk ? Fit(src, Look(src) ?? "", size, "4", "a stats cover") : Task.FromResult<byte[]?>(null);

    /* A stats cover drawn at this size into `file`. */
    public static Task<Drawn> DrawKept(byte[] src, string file, int size) =>
        Once(file, "a stats cover", async () =>
        {
            if (!ProbeOk) return Drawn.Failed;
            var jpg = await Fit(src, Look(src) ?? "", size, "4", "a stats cover");
            if (jpg == null) return Drawn.Failed;
            Write(file, jpg);
            return Drawn.Yes;
        });
}
