// CdDrives.cs — CD drives watched for an audio CD going in (CD-2 of todo.md), on Mandarin OS only (MANDARIN_OS, or
// CD_RIP=1 for the tests; CD_RIP=0 turns it off). Every 2 s each drive Linux has (/sys/class/block/sr*) is looked at in
// udev's record of it (/run/udev/data/b<major>:<minor>), which cdrom_id keeps up to date as discs go in and out (the
// image asks each drive every 2 s, 90-mandarin-cd.rules): one with audio tracks that wasn't there before, or was there
// when Mandarin started, is ripped (Ripper.cs). One rip a drive at a time. CD_SYS_DIR, CD_UDEV_DIR and CD_DEV_DIR stand
// for those folders and /dev in the tests.
namespace Mandarin.Server.Rip;

/// <summary>A CD drive: its device (/dev/sr0) and its model (vendor and model, as udev has them).</summary>
internal sealed record CdDrive(string Device, string Model);

internal static class CdDrives
{
    private static string Dir(string env, string fallback) => Environment.GetEnvironmentVariable(env) is { Length: > 0 } d ? d : fallback;

    /// <summary>Whether CD ripping is on here.</summary>
    public static bool On => Environment.GetEnvironmentVariable("CD_RIP") is { Length: > 0 } v ? v == "1" : Environment.GetEnvironmentVariable("MANDARIN_OS") is { Length: > 0 };

    private static int started;

    /// <summary>The drives watched, from now until the server stops; once.</summary>
    public static void Start()
    {
        if (!On || Interlocked.Exchange(ref started, 1) == 1) return;
        _ = Task.Run(Watch);
    }

    private static async Task Watch()
    {
        var inside = new Dictionary<string, bool>();
        var ripping = new Dictionary<string, Task>();
        Server.Log("[cd] watching CD drives for audio CDs");
        while (true)
        {
            try
            {
                foreach (var (drive, audio) in Look())
                {
                    var was = inside.GetValueOrDefault(drive.Device);
                    inside[drive.Device] = audio;
                    if (!audio || was || (ripping.TryGetValue(drive.Device, out var t) && !t.IsCompleted)) continue;
                    Server.Log($"[cd] an audio CD is in {drive.Device} ({drive.Model}): ripping");
                    ripping[drive.Device] = Task.Run(new Ripper(drive).Run);
                }
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { Server.Log($"[cd] the drives couldn't be looked at: {e.Message}", "WARN"); }
            await Task.Delay(2000);
        }
    }

    /// <summary>Each drive, and whether an audio CD is in it.</summary>
    public static IEnumerable<(CdDrive Drive, bool Audio)> Look()
    {
        var sys = Dir("CD_SYS_DIR", "/sys/class/block");
        if (!Directory.Exists(sys)) yield break;
        foreach (var dir in Directory.GetDirectories(sys, "sr*").Order(StringComparer.Ordinal))
        {
            var name = Path.GetFileName(dir);
            var devFile = Path.Combine(dir, "dev");
            if (!File.Exists(devFile)) continue;
            var record = Path.Combine(Dir("CD_UDEV_DIR", "/run/udev/data"), "b" + File.ReadAllText(devFile).Trim());
            var props = File.Exists(record)
                ? File.ReadAllLines(record).Where(l => l.StartsWith("E:", StringComparison.Ordinal)).Select(l => l[2..].Split('=', 2)).Where(p => p.Length == 2).GroupBy(p => p[0]).ToDictionary(g => g.Key, g => g.First()[1])
                : [];
            var model = string.Join(' ', new[] { props.GetValueOrDefault("ID_VENDOR"), props.GetValueOrDefault("ID_MODEL") }.Where(s => !string.IsNullOrWhiteSpace(s))).Replace('_', ' ');
            var audio = int.TryParse(props.GetValueOrDefault("ID_CDROM_MEDIA_TRACK_COUNT_AUDIO"), out var n) && n > 0;
            yield return (new CdDrive(Path.Combine(Dir("CD_DEV_DIR", "/dev"), name), model.Length > 0 ? model : "an unnamed drive"), audio);
        }
    }
}
