// AlbumThumbs.cs — the server's JPEGs of an album's pictures for Extra (item 662, as Rouen's album-extra.md §3): a
// tile's, 480 pixels at most on its long side, and the viewer's, 3200 at most, never made bigger than the picture is.
// A 20 MB scan is never sent to a phone to fill a tile.
//
// Made by ffmpeg, two at once (20 seconds each for a tile, two minutes for a view: a 250 MB scan on a small server takes
// longer), and kept in data/album-thumbs and data/album-views, named by the file's id (its path, size and time), at most
// 200 MB each, the least lately shown let go first. One ffmpeg can't make is not tried again while the server runs; one
// that ran out of time is tried again next time. HEIC, HEIF, AVIF and SVG are never given to ffmpeg (AlbumFileKinds.cs).
using System.Collections.Concurrent;

namespace Mandarin.Server;

internal static class AlbumThumbs
{
    /// <summary>A tile's side, and the viewer's.</summary>
    public const int Tile = 480, View = 3200;
    // A picture a phone shows, this small or smaller, is its own tile; this or smaller, its own view.
    private const long SmallTile = 256 << 10, SmallView = 1 << 20;
    private const long KeepBytes = 200L << 20, PruneTo = 150L << 20;
    private static readonly SemaphoreSlim Making = new(2);
    private static readonly ConcurrentDictionary<string, Task<string?>> Inflight = new();
    private static readonly ConcurrentDictionary<string, bool> CantMake = new();
    private static readonly ConcurrentDictionary<string, long> PrunedAt = new();
    private static string dataDir = "";

    public static void Init(string dir) => dataDir = dir;

    /// <summary>The file a picture's tile or view is sent from: the picture itself where it will do, else the server's JPEG; null where there's none.</summary>
    public static Task<string?> For(AlbumFiles.Item item, int side)
    {
        if (item.Kind != "image") return Task.FromResult<string?>(null);
        var ext = Path.GetExtension(item.Path);
        if (AlbumFileKinds.Shown(ext) && item.Bytes <= (side == Tile ? SmallTile : SmallView)) return Task.FromResult<string?>(item.Path);
        if (!AlbumFileKinds.ForFfmpeg(ext))
            // A tile of one ffmpeg is never given: the file itself where a phone may show it (AVIF), none for HEIC or SVG.
            return Task.FromResult<string?>(side == Tile && ext.Equals(".avif", StringComparison.OrdinalIgnoreCase) ? item.Path : null);
        if (!Transcoder.FfOk) return Task.FromResult<string?>(null);
        var dir = Path.Combine(dataDir, side == Tile ? "album-thumbs" : "album-views");
        var file = Path.Combine(dir, $"{item.Id}.jpg");
        if (File.Exists(file))
        {
            try { File.SetLastWriteTimeUtc(file, DateTime.UtcNow); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* kept as it was */ }
            return Task.FromResult<string?>(file);
        }
        if (CantMake.ContainsKey(file)) return Task.FromResult<string?>(null);
        var mine = new TaskCompletionSource<string?>(TaskCreationOptions.RunContinuationsAsynchronously);
        var running = Inflight.GetOrAdd(file, mine.Task);
        if (running != mine.Task) return running;
        _ = Task.Run(async () =>
        {
            string? made = null;
            try { made = await Make(item, side, dir, file); }
            catch (Exception e) { Server.Log($"[extra] {item.Name}: {e.GetType().Name}: {e.Message}"); }
            finally { Inflight.TryRemove(file, out _); mine.TrySetResult(made); }
        });
        return mine.Task;
    }

    private static async Task<string?> Make(AlbumFiles.Item item, int side, string dir, string file)
    {
        var vf = $"format=rgba,premultiply=inplace=1,scale=w='min({side},iw)':h='min({side},ih)':force_original_aspect_ratio=decrease:flags=lanczos,format=yuvj420p";
        await Making.WaitAsync();
        try
        {
            var (code, jpg, err) = await Covers.Run(Transcoder.Bin,
                ["-v", "error", "-i", item.Path, "-vf", vf, "-frames:v", "1", "-q:v", "3", "-f", "mjpeg", "pipe:1"],
                null, 64 << 20, TimeSpan.FromSeconds(side == Tile ? 20 : 120));
            if (code != 0 || jpg.Length < 4 || jpg[0] != 0xFF || jpg[1] != 0xD8)
            {
                // Out of time on a busy server: tried again next time. Anything else: not while the server runs.
                if (err != "timed out") CantMake[file] = true;
                Server.Log($"[extra] {item.Name}: ffmpeg couldn't make its picture ({(err.Trim().Length > 0 ? err.Trim().Split('\n')[0] : "exit " + code)})");
                return null;
            }
            Directory.CreateDirectory(dir);
            var tmp = $"{file}.{Environment.ProcessId}.{Guid.NewGuid():N}.tmp";
            await File.WriteAllBytesAsync(tmp, jpg);
            try { File.Move(tmp, file, overwrite: true); }
            catch (IOException) { try { File.Delete(tmp); } catch (IOException) { /* gone */ } throw; }
            Prune(dir);
            return file;
        }
        finally { Making.Release(); }
    }

    /* Past 200 MB, the pictures least lately shown let go, down to 150; a minute apart at most. */
    private static void Prune(string dir)
    {
        var now = Environment.TickCount64;
        if (PrunedAt.TryGetValue(dir, out var at) && now - at < 60_000) return;
        PrunedAt[dir] = now;
        try
        {
            var files = new DirectoryInfo(dir).GetFiles("*.jpg");
            var total = files.Sum(f => f.Length);
            if (total <= KeepBytes) return;
            foreach (var f in files.OrderBy(f => f.LastWriteTimeUtc))
            {
                if (total <= PruneTo) break;
                try { var n = f.Length; f.Delete(); total -= n; } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* in use: next */ }
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* not ours to trim */ }
    }
}
