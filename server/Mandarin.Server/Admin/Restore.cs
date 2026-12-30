// Restore.cs — a database put back from a backup goes in at the next start
// (v0.8.50, stage 7; lib/backup.js swapStaged, which the Node server ran as
// it started): the one there is kept aside in backups/, the album edits'
// copy beside it is let go (the restored database carries its own), and the
// staged file takes its place. Before the database is opened (Program.cs). The stats' own database staged with it
// (item 743) likewise: the one there kept aside as backups/stats-before-restore-<stamp>.db.
namespace Mandarin.Server.Admin;

internal static partial class Backup
{
    /* The staged database swapped in; false when none is staged. */
    public static bool SwapStaged(string dataDir, Action<string> log)
    {
        SwapStagedStats(dataDir, log);
        var staged = Path.Combine(dataDir, "restore-staged.db");
        if (!File.Exists(staged)) return false;
        var file = Path.Combine(dataDir, "musicd.db");
        // No connection of the pool's left holding the file put aside (Db.cs).
        Db.LetGo();
        var dir = Path.Combine(dataDir, "backups");
        Directory.CreateDirectory(dir);
        var aside = Path.Combine(dir, $"before-restore-{Stamp()}.db");
        foreach (var suffix in new[] { "", "-wal", "-shm" })
            if (File.Exists(file + suffix)) File.Move(file + suffix, aside + suffix, overwrite: true);
        try { File.Delete(Path.Combine(dataDir, "album-edits.json")); } catch (IOException) { /* none */ }
        File.Move(staged, file, overwrite: true);
        log($"[backup] restored the database from a backup; the one before it is kept as {aside}");
        return true;
    }

    /* The stats' database staged with a restored one (item 743) swapped in, the one there kept aside. */
    private static void SwapStagedStats(string dataDir, Action<string> log)
    {
        var staged = Path.Combine(dataDir, "restore-staged-stats.db");
        if (!File.Exists(staged)) return;
        var file = Path.Combine(dataDir, "stats.db");
        Db.LetGo();
        var dir = Path.Combine(dataDir, "backups");
        Directory.CreateDirectory(dir);
        var aside = Path.Combine(dir, $"stats-before-restore-{Stamp()}.db");
        foreach (var suffix in new[] { "", "-wal", "-shm" })
            if (File.Exists(file + suffix)) File.Move(file + suffix, aside + suffix, overwrite: true);
        File.Move(staged, file, overwrite: true);
        log($"[backup] restored the stats' albums from a backup; the ones before are kept as {aside}");
    }
}
