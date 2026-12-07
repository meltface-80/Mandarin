using System.Diagnostics;
using System.Text.RegularExpressions;

namespace Mandarin.Tests;

/// <summary>
/// The music folders watched: a file added or removed starts one scan once the changes have gone quiet;
/// a folder that appears later is watched too, and one taken out of the library is let go. The C#
/// server's watching (Scans.cs, Watcher), its quiet and gap shortened, the scans it starts counted from
/// what it says as it starts each and the folders it watches from "[watch] watching &lt;dir&gt;"
/// (test/watch.test.js, in C#).
/// </summary>
public sealed partial class WatchTests
{
    private const int Quiet = 300, Gap = 600, Settled = 2000;

    // Until fn() holds, or ms have gone: the file system tells of a change, and the quiet is waited out.
    private static async Task Until(Func<bool> fn, int ms = 15000) { var t0 = Stopwatch.StartNew(); while (!fn() && t0.ElapsedMilliseconds < ms) await Task.Delay(20); }

    [Test]
    public async Task Changes_in_a_watched_folder_are_noticed_and_gathered_into_one_scan()
    {
        var root = Directory.CreateTempSubdirectory("musicd-watch-").FullName;
        var a = Path.Combine(root, "a"); Directory.CreateDirectory(a);
        var b = Path.Combine(root, "b");
        await using var s = await LibraryServer.Start(new Fixtures.Library(root, a, Path.Combine(root, "data")), env: new Dictionary<string, string>
        {
            ["MANDARIN_WATCH_QUIET_MS"] = Quiet.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["MANDARIN_WATCH_GAP_MS"] = Gap.ToString(System.Globalization.CultureInfo.InvariantCulture)
        });
        int Scans() => s.Server.Logs.Count(l => ScanRe().IsMatch(l));
        bool Watching(string d) => s.Server.Logs.Any(l => l.TrimEnd().EndsWith("[watch] watching " + d, StringComparison.Ordinal));

        // Both folders the library's; only the one that exists is watched (from the next refresh, after a scan).
        s.Server.SetSetting("music_folders", new[] { a, b });
        await s.Scan();
        Assert.True(Watching(a), "the folder that exists is watched");
        Assert.False(Watching(b), "only the folder that exists is watched");
        // Hearing already? A file written until it is heard, and its scan let finish: the counting starts after.
        var probe = Path.Combine(a, "probe");
        for (int i = 0; i < 100 && Scans() == 0; i++) { await File.WriteAllTextAsync(probe, i.ToString(System.Globalization.CultureInfo.InvariantCulture)); await Task.Delay(100); }
        await Until(() => Scans() >= 1);
        Assert.True(Scans() >= 1, "the watch hears a change at all");
        await Task.Delay(Settled);
        int @base = Scans();
        // Several files in quick succession: one scan, after the quiet.
        Directory.CreateDirectory(Path.Combine(a, "Artist", "Album"));
        for (int i = 0; i < 5; i++) await File.WriteAllTextAsync(Path.Combine(a, "Artist", "Album", $"0{i}.flac"), "x");
        await Until(() => Scans() >= @base + 1);
        Assert.True(Scans() == @base + 1, "one scan for the burst");
        // Quiet: no more.
        await Task.Delay(Settled);
        Assert.Equal(@base + 1, Scans());
        // A deletion counts too (after the minimum gap).
        Directory.Delete(Path.Combine(a, "Artist"), true);
        await Until(() => Scans() >= @base + 2);
        Assert.True(Scans() == @base + 2, "the removal was noticed");
        await Task.Delay(Settled);
        Assert.True(Scans() == @base + 2, "one scan for the removal");
        // The second folder appears: watched after a refresh, and heard.
        Directory.CreateDirectory(b);
        await s.Scan();
        Assert.True(Watching(b), "the folder that appeared is watched");
        await File.WriteAllTextAsync(Path.Combine(b, "new.flac"), "x");
        await Until(() => Scans() >= @base + 3);
        Assert.True(Scans() == @base + 3, "a change in it heard");
        await Task.Delay(Settled);
        // Taken out of the library: let go at the next refresh, its changes no longer heard.
        s.Server.SetSetting("music_folders", new[] { a });
        await s.Scan();
        int before = Scans();
        await File.WriteAllTextAsync(Path.Combine(b, "other.flac"), "x");
        await Task.Delay(Settled);
        Assert.True(Scans() == before, "a folder removed from the library is let go");
        NothingReadForNothing(s.Server.Logs);
    }

    [Test]
    public async Task A_long_copy_is_read_while_it_goes_on_not_only_once_it_ends()
    {
        // Item 356: a file every 100 ms, never quiet for the quiet time, until three readings have been seen while it
        // goes on (half a minute at most: on a busy runner each reading takes longer, so fewer fit into a fixed few
        // seconds). Before, each change began the wait again, so nothing was read until the copy ended, however long;
        // now it is read no later than the longest wait after its first change.
        var root = Directory.CreateTempSubdirectory("musicd-watch-").FullName;
        var a = Path.Combine(root, "a"); Directory.CreateDirectory(a);
        await using var s = await LibraryServer.Start(new Fixtures.Library(root, a, Path.Combine(root, "data")), env: new Dictionary<string, string>
        {
            ["MANDARIN_WATCH_QUIET_MS"] = "1500", ["MANDARIN_WATCH_GAP_MS"] = Gap.ToString(System.Globalization.CultureInfo.InvariantCulture)
        });
        int Scans() => s.Server.Logs.Count(l => ScanRe().IsMatch(l));
        s.Server.SetSetting("music_folders", new[] { a });
        await s.Scan();
        // Heard at all, and that scan let finish.
        var probe = Path.Combine(a, "probe");
        for (int i = 0; i < 100 && Scans() == 0; i++) { await File.WriteAllTextAsync(probe, i.ToString(System.Globalization.CultureInfo.InvariantCulture)); await Task.Delay(100); }
        await Until(() => Scans() >= 1);
        await Task.Delay(Settled);
        int @base = Scans();
        var copying = System.Diagnostics.Stopwatch.StartNew();
        for (int i = 0; Scans() - @base < 3 && copying.ElapsedMilliseconds < 30000; i++)
        {
            var album = Path.Combine(a, "Artist", "Album " + (i / 10));
            Directory.CreateDirectory(album);
            await File.WriteAllTextAsync(Path.Combine(album, $"{i % 10:00}.flac"), "x");
            await Task.Delay(100);
        }
        int during = Scans() - @base;
        Assert.True(during >= 3, $"read while the copy went on ({during} scans in {copying.ElapsedMilliseconds} ms)");
        // Once it ends, the last of it read (a scan or two more: one may have been under way as it ended), then quiet:
        // no reading on and on. Waited out until the watcher has nothing left to read (item 575: on a busy runner the
        // scan under way as the copy ended took seconds, and the change heard during it was read after a fixed wait).
        await Idle(s, Scans, 1500 + Gap + Settled);
        int after = Scans();
        Assert.True(after - (@base + during) <= 2, $"a scan or two more for the last of it ({after - @base - during})");
        await Task.Delay(Settled);
        Assert.Equal(after, Scans());
        NothingReadForNothing(s.Server.Logs);
    }

    [Test]
    public async Task A_change_heard_while_a_scan_runs_is_read_once_it_ends_and_then_nothing_more()
    {
        // Item 575: with the gap over, a change heard while a scan ran set the timer for now, again and again until the
        // scan ended (a core kept busy all the while), and one of those timers, gone off as the next was set, read the
        // library once more with nothing changed. No gap here, so each change during a scan sets that going.
        var root = Directory.CreateTempSubdirectory("musicd-watch-").FullName;
        var a = Path.Combine(root, "a"); Directory.CreateDirectory(a);
        await using var s = await LibraryServer.Start(new Fixtures.Library(root, a, Path.Combine(root, "data")), env: new Dictionary<string, string>
        {
            ["MANDARIN_WATCH_QUIET_MS"] = "100", ["MANDARIN_WATCH_GAP_MS"] = "0", ["MANDARIN_WATCH_MAX_MS"] = "0"
        });
        int Scans() => s.Server.Logs.Count(l => ScanRe().IsMatch(l));
        s.Server.SetSetting("music_folders", new[] { a });
        await s.Scan();
        var probe = Path.Combine(a, "probe");
        for (int i = 0; i < 100 && Scans() == 0; i++) { await File.WriteAllTextAsync(probe, i.ToString(System.Globalization.CultureInfo.InvariantCulture)); await Task.Delay(100); }
        await Until(() => Scans() >= 1);
        await Task.Delay(Settled);
        for (int round = 0; round < 5; round++)
        {
            int @base = Scans();
            // A change, its scan begun, and another while that scan reads.
            await File.WriteAllTextAsync(Path.Combine(a, $"first{round}.flac"), "x");
            await Until(() => Scans() >= @base + 1);
            await File.WriteAllTextAsync(Path.Combine(a, $"during{round}.flac"), "x");
            await Until(() => Scans() >= @base + 2);
            Assert.True(Scans() >= @base + 2, "the change heard during the scan is read once it ends");
            await Task.Delay(Settled);
        }
        // Then quiet: nothing more read.
        int after = Scans();
        await Task.Delay(Settled);
        Assert.Equal(after, Scans());
        NothingReadForNothing(s.Server.Logs);
    }

    [Test]
    public async Task A_folder_whose_changes_cant_be_heard_is_looked_at_an_album_added_and_one_removed_noticed()
    {
        // Item 356: a network share's changes made from another machine are never told; its folders' times are looked at
        // instead (here every 200 ms, with the notifications turned off as a share has none).
        var root = Directory.CreateTempSubdirectory("musicd-watch-").FullName;
        var a = Path.Combine(root, "a"); Directory.CreateDirectory(a);
        await using var s = await LibraryServer.Start(new Fixtures.Library(root, a, Path.Combine(root, "data")), env: new Dictionary<string, string>
        {
            ["MANDARIN_WATCH_QUIET_MS"] = Quiet.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["MANDARIN_WATCH_GAP_MS"] = Gap.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["MANDARIN_WATCH_POLL_MS"] = "200", ["MANDARIN_WATCH_NOTIFY"] = "0"
        });
        int Scans() => s.Server.Logs.Count(l => ScanRe().IsMatch(l));
        s.Server.SetSetting("music_folders", new[] { a });
        await s.Scan();
        await Until(() => s.Server.Logs.Any(l => l.Contains("[watch] looking at " + a + " every", StringComparison.Ordinal)));
        Assert.True(s.Server.Logs.Any(l => l.Contains("[watch] looking at " + a + " every", StringComparison.Ordinal)), "the folder is looked at");
        Assert.DoesNotContain(s.Server.Logs, l => l.TrimEnd().EndsWith("[watch] watching " + a, StringComparison.Ordinal));
        await Task.Delay(Settled);
        int @base = Scans();
        // An album copied in: a folder's time moves.
        var album = Path.Combine(a, "Artist", "Album");
        Directory.CreateDirectory(album);
        await File.WriteAllTextAsync(Path.Combine(album, "01.flac"), "x");
        await Until(() => Scans() >= @base + 1);
        Assert.True(Scans() >= @base + 1, "the album added was noticed");
        await Task.Delay(Settled);
        @base = Scans();
        // Nothing moved: nothing read.
        await Task.Delay(Settled);
        Assert.Equal(@base, Scans());
        // The album deleted.
        Directory.Delete(Path.Combine(a, "Artist"), true);
        await Until(() => Scans() >= @base + 1);
        Assert.True(Scans() >= @base + 1, "the album removed was noticed");
        NothingReadForNothing(s.Server.Logs);
    }

    [Test]
    public async Task A_drive_mounted_in_a_watched_folder_later_is_heard_again_and_read_and_a_share_in_it_looked_at()
    {
        // The machine slower than the server at a start: the folder's notifications were the empty mount point's, and the
        // drive's music waited for the six-hourly scan. The mount table stood in for (MANDARIN_MOUNTINFO): none can be mounted here.
        var root = Directory.CreateTempSubdirectory("musicd-watch-").FullName;
        var a = Path.Combine(root, "a"); Directory.CreateDirectory(Path.Combine(a, "drive"));
        var table = Path.Combine(root, "mountinfo");
        static string Line(int id, string point, string type) => $"{id} 1 8:{id} / {point} ro,relatime master:1 - {type} /dev/x{id} ro";
        await File.WriteAllTextAsync(table, Line(20, "/", "ext4") + "\n");
        await using var s = await LibraryServer.Start(new Fixtures.Library(root, a, Path.Combine(root, "data")), env: new Dictionary<string, string>
        {
            ["MANDARIN_WATCH_QUIET_MS"] = Quiet.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["MANDARIN_WATCH_GAP_MS"] = Gap.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["MANDARIN_WATCH_POLL_MS"] = "200", ["MANDARIN_MOUNTINFO"] = table
        });
        int Scans() => s.Server.Logs.Count(l => ScanRe().IsMatch(l));
        s.Server.SetSetting("music_folders", new[] { a });
        await s.Scan();
        await Task.Delay(Settled);
        int @base = Scans();

        // The drive mounts: heard again, and read, with nothing written.
        await File.AppendAllTextAsync(table, Line(21, Path.Combine(a, "drive"), "ext4") + "\n");
        await Until(() => Scans() >= @base + 1);
        Assert.True(Scans() >= @base + 1, "the drive mounted was read");
        Assert.Contains(s.Server.Logs, l => l.Contains("[watch] a drive mounted or let go in the music folders", StringComparison.Ordinal));
        await Task.Delay(Settled);
        @base = Scans();
        await Task.Delay(Settled);
        Assert.Equal(@base, Scans());

        // A NAS mounted inside the folder: its changes made elsewhere aren't heard, so the folder is looked at too.
        Directory.CreateDirectory(Path.Combine(a, "nas"));
        await File.AppendAllTextAsync(table, Line(22, Path.Combine(a, "nas"), "cifs") + "\n");
        await Until(() => s.Server.Logs.Any(l => l.Contains("[watch] looking at " + a + " every", StringComparison.Ordinal)));
        Assert.Contains(s.Server.Logs, l => l.Contains("[watch] looking at " + a + " every", StringComparison.Ordinal) && l.Contains("(cifs) in it", StringComparison.Ordinal));
        NothingReadForNothing(s.Server.Logs);
    }

    // Until no scan is running and none has begun for [quietMs] (a minute at most): a change heard during a scan is read
    // no later than the quiet after it ends.
    private static async Task Idle(LibraryServer s, Func<int> scans, int quietMs)
    {
        var t0 = Stopwatch.StartNew();
        while (t0.ElapsedMilliseconds < 60000)
        {
            int n = scans();
            while ((await s.Status())["scan"].Bool("running") == true && t0.ElapsedMilliseconds < 60000) await Task.Delay(100);
            await Task.Delay(quietMs);
            if (scans() == n && (await s.Status())["scan"].Bool("running") != true) return;
        }
    }

    // Item 575: a reading only for a change. A timer that had already gone off when the watcher set the next one went off
    // too, and a scan under way set the timer again and again until it ended, so the library was read once more with
    // nothing changed ("[watch] 0 changes"): a scan more than the tests counted, now and then, on a busy runner.
    private static void NothingReadForNothing(IEnumerable<string> logs) =>
        Assert.DoesNotContain(logs, l => l.Contains("[watch] 0 changes in the music folders", StringComparison.Ordinal));

    [GeneratedRegex(@"\[watch\] \d+ changes? in the music folders")]
    private static partial Regex ScanRe();
}
