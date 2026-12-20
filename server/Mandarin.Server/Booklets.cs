// Booklets.cs — an album's booklets: the PDFs that came with it (v0.8.33),
// found in its folder, and their pages drawn as pictures for the album page's
// book button (BookletRoutes.cs). Drawn here because the Android app's page
// can't show a PDF itself; a phone fetches only the pages it shows.
//
// Where a booklet is looked for: as for every file of the album's Extra
// (AlbumFiles.cs, item 662), its folder and every folder inside it that is no
// other album's, a set's folder above its discs. Twenty at most.
//
// Drawn with poppler (pdfinfo for the page count, pdftoppm for a page), as
// covers are drawn with ffmpeg: two at a time, in the background's place
// (Cpu.cs), each page at a width kept in data/booklets, the least lately
// shown let go past half a gigabyte. Where poppler isn't installed nothing is
// offered (the album page shows no button), and it's looked for again every
// five minutes, so a server given it later needn't be restarted.
using System.Collections.Concurrent;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Mandarin.Server;

internal static partial class Booklets
{
    public sealed record Booklet(string Id, string Name, string Path, int Pages);

    // The widths a page is drawn at: a phone's, a tablet's, a desktop's.
    private static readonly int[] Widths = [480, 720, 960, 1280, 1600, 2048];
    private const int Most = 20;
    // A booklet's pages, at most (item 645): the album page makes a picture for each, so a PDF that says it has a
    // hundred thousand (a catalogue, a broken count) shows its first five hundred.
    private const int MostPages = 500;
    private const long KeepBytes = 512L << 20, PruneTo = 384L << 20;
    private static long prunedAt;
    private static readonly SemaphoreSlim Drawing = new(2);
    private static readonly ConcurrentDictionary<string, Task<string?>> Inflight = new();
    // A PDF's page count, by its path, size and time: asked once.
    private static readonly ConcurrentDictionary<string, int> PageCounts = new();
    private static string dir = "";

    public static void Init(string dataDir) => dir = System.IO.Path.Combine(dataDir, "booklets");

    [GeneratedRegex(@"^Pages:\s+(\d+)\s*$", RegexOptions.Multiline)]
    private static partial Regex PagesLine();

    /* poppler's two programs, where they are: PDFTOPPM_PATH, beside ffmpeg, the PATH, /usr/local/bin;
       when they aren't anywhere, looked for again five minutes on. */
    private static (string Draw, string Info)? tools;
    private static long toolsAt;   // 0: not looked for yet
    private static (string Draw, string Info)? Tools
    {
        get
        {
            var now = Environment.TickCount64;
            if (tools == null && (toolsAt == 0 || now - toolsAt > 300_000)) { toolsAt = Math.Max(1, now); tools = FindTools(); }
            return tools;
        }
    }
    private static (string Draw, string Info)? FindTools()
    {
        var tried = new List<string>();
        if (Environment.GetEnvironmentVariable("PDFTOPPM_PATH") is { Length: > 0 } env) tried.Add(env);
        if (Environment.GetEnvironmentVariable("FFMPEG_PATH") is { Length: > 0 } ff && System.IO.Path.IsPathRooted(ff))
            tried.Add(System.IO.Path.Combine(System.IO.Path.GetDirectoryName(ff)!, "pdftoppm"));
        tried.AddRange(["pdftoppm", "/usr/local/bin/pdftoppm"]);
        foreach (var draw in tried)
        {
            var info = draw.Contains('/') ? System.IO.Path.Combine(System.IO.Path.GetDirectoryName(draw)!, "pdfinfo") : "pdfinfo";
            if (Runs(draw) && Runs(info)) return (draw, info);
        }
        return null;
    }

    private static bool Runs(string bin)
    {
        try
        {
            var psi = new System.Diagnostics.ProcessStartInfo(bin, "-v") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
            using var p = System.Diagnostics.Process.Start(psi)!;
            _ = p.StandardOutput.ReadToEndAsync();
            _ = p.StandardError.ReadToEndAsync();
            if (!p.WaitForExit(10000)) { try { p.Kill(); } catch (Exception) { /* gone */ } return false; }
            return p.ExitCode == 0;
        }
        catch (Exception) { return false; }
    }

    /* Whether pages can be drawn here at all. */
    public static bool Ready => Tools != null;

    /* An album's booklets: the PDFs of its Extra (AlbumFiles.cs, item 662), so the book button and Extra list the same. */
    public static async Task<List<Booklet>> Of(Album al, IEnumerable<string> roots)
    {
        if (!Ready || al.Service != null) return [];
        return [.. (await AlbumFiles.Of(al, roots)).Where(f => f.Kind == "pdf").Take(Most).Select(f => new Booklet(f.Id, f.Name, f.Path, f.Pages))];
    }

    /* A PDF's pages as poppler counts them (at most 500); 0 where it can't be read, or there's no poppler here. */
    public static int Pages(FileInfo f) => Ready ? PageCount(f).GetAwaiter().GetResult() : 0;

    private static async Task<int> PageCount(FileInfo f)
    {
        var key = $"{f.FullName}\n{f.Length}\n{f.LastWriteTimeUtc.Ticks}";
        if (PageCounts.TryGetValue(key, out var n)) return n;
        var (code, output, _) = await Covers.Run(Tools!.Value.Info, [f.FullName], null, 1 << 20, TimeSpan.FromSeconds(20));
        n = code == 0 && PagesLine().Match(Encoding.UTF8.GetString(output)) is { Success: true } m
            && int.TryParse(m.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var p) ? Math.Min(p, MostPages) : 0;
        // A PDF poppler can't read counts as none (0), and is asked again only once it changes.
        PageCounts[key] = n;
        return n;
    }

    /* The width a page is drawn at: the first kept width at least as wide as asked, else the widest. */
    public static int Snap(double asked) => Widths.FirstOrDefault(w => w >= asked, Widths[^1]);

    /* A page (1 on) of a booklet at a width, drawn if it isn't yet: its file, or null when it can't be drawn. */
    public static Task<string?> Page(Booklet b, int page, int width)
    {
        var file = System.IO.Path.Combine(dir, $"{b.Id}-{page}@{width}.jpg");
        if (File.Exists(file))
        {
            // Shown again: the last to be let go when the folder is trimmed.
            try { File.SetLastWriteTimeUtc(file, DateTime.UtcNow); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* kept as it was */ }
            return Task.FromResult<string?>(file);
        }
        var mine = new TaskCompletionSource<string?>(TaskCreationOptions.RunContinuationsAsynchronously);
        var running = Inflight.GetOrAdd(file, mine.Task);
        if (running != mine.Task) return running;
        _ = Task.Run(async () =>
        {
            string? made = null;
            try { made = await Draw(b, page, width, file); }
            catch (Exception e) { Server.Log($"[booklet] {b.Name} page {page}: {e.GetType().Name}: {e.Message}"); }
            finally { Inflight.TryRemove(file, out _); mine.TrySetResult(made); }
        });
        return mine.Task;
    }

    private static async Task<string?> Draw(Booklet b, int page, int width, string file)
    {
        await Drawing.WaitAsync();
        try
        {
            var p = page.ToString(CultureInfo.InvariantCulture);
            var (code, jpg, err) = await Covers.Run(Tools!.Value.Draw,
                ["-f", p, "-l", p, "-scale-to-x", width.ToString(CultureInfo.InvariantCulture), "-scale-to-y", "-1", "-jpeg", "-jpegopt", "quality=85", b.Path],
                null, 32 << 20, TimeSpan.FromSeconds(60));
            if (code != 0 || jpg.Length < 4 || jpg[0] != 0xFF || jpg[1] != 0xD8)
            {
                Server.Log($"[booklet] {b.Name} page {page}: pdftoppm couldn't draw it ({(err.Trim().Length > 0 ? err.Trim().Split('\n')[^1] : "exit " + code)})");
                return null;
            }
            Directory.CreateDirectory(dir);
            var tmp = $"{file}.{Environment.ProcessId}.{Guid.NewGuid():N}.tmp";
            await File.WriteAllBytesAsync(tmp, jpg);
            try { File.Move(tmp, file, overwrite: true); }
            catch (IOException) { try { File.Delete(tmp); } catch (IOException) { /* gone */ } throw; }
            Prune();
            return file;
        }
        finally { Drawing.Release(); }
    }

    /* Past half a gigabyte, the pages least lately shown let go, down to three eighths; a minute apart at most. */
    private static void Prune()
    {
        var now = Environment.TickCount64;
        if (now - Interlocked.Read(ref prunedAt) < 60_000) return;
        Interlocked.Exchange(ref prunedAt, now);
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
