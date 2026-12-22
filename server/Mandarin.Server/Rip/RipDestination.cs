// RipDestination.cs — where ripped CDs are filed (CD-4 of todo.md): "CD rips go to" in Settings → Music folders. By
// default the internal storage drive's CD Rips folder (/data/Storage/Internal/CD Rips), never the system disk; or a
// folder chosen, on a USB drive or in any music folder, kept with the drive it was chosen on. With no storage drive and
// none chosen, the chosen folder's drive not there, or the folder full or not writable, a disc is ejected unread and the
// log says why (the owner's choice).
using System.Text.Json.Nodes;

namespace Mandarin.Server.Rip;

internal static class RipDestination
{
    private const string Key = "cdRipsTo";

    /// <summary>The internal storage drive's mount point (CD_INTERNAL_DIR in its place for the tests).</summary>
    public static string Internal => Environment.GetEnvironmentVariable("CD_INTERNAL_DIR") is { Length: > 0 } d ? d : "/data/Storage/Internal";

    // Room for a disc: a full CD is about 500 MB as FLAC, and it is made in the data folder first (CD_RIP_MIN_FREE_MB
    // for the tests).
    private static long MinFree => (long.TryParse(Environment.GetEnvironmentVariable("CD_RIP_MIN_FREE_MB"), out var mb) ? mb : 1024) * 1024 * 1024;

    /// <summary>Where rips go unless another folder is chosen.</summary>
    public static string Default => Path.Combine(Internal, "CD Rips");

    // The folder chosen and the mount point it was chosen on; null for the default.
    private static (string To, string On)? Chosen()
    {
        using var c = Db.Open();
        return Db.Setting(c, Key) is JsonObject o && o["to"] is JsonValue t && t.TryGetValue<string>(out var to) && to.Length > 0
            ? (to, o["on"] is JsonValue n && n.TryGetValue<string>(out var on) ? on : "/") : null;
    }

    // The deepest mount point [dir] is on (Mounts.Read lists the deepest first).
    private static string MountOf(List<(string Point, string Type)> mounts, string dir)
    {
        foreach (var (point, _) in mounts)
            if (dir == point || point == "/" || dir.StartsWith(point.TrimEnd('/') + "/", StringComparison.Ordinal)) return point;
        return "/";
    }

    /// <summary>The folder the next disc goes into (made if need be), or null and why a disc can't be ripped now.</summary>
    public static (string? Folder, string Why) Where()
    {
        var mounts = Mounts.Read();
        if (Chosen() is { } c)
        {
            if (MountOf(mounts, c.To) != c.On || !Directory.Exists(c.To))
                return (null, $"CD rips go to {c.To}, which isn't there: is its drive plugged in? (Settings → Music folders)");
            return Unusable(c.To) is { } no ? (null, no) : (c.To, "");
        }
        if (!mounts.Any(m => m.Point == Internal))
            return (null, "there's no storage drive in the box, and no other folder chosen for CD rips (Settings → Music folders → CD rips go to)");
        try { Directory.CreateDirectory(Default); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return (null, $"{Default} couldn't be made: {e.Message}"); }
        return Unusable(Default) is { } why ? (null, why) : (Default, "");
    }

    // Why [folder] can't take a disc now: full, or not writable. Null where it can.
    private static string? Unusable(string folder)
    {
        try
        {
            var free = new DriveInfo(folder).AvailableFreeSpace;
            if (free < MinFree) return $"{folder} is full ({free / (1024 * 1024)} MB free)";
            var probe = Path.Combine(folder, ".mandarin-write-check");
            File.WriteAllText(probe, "");
            File.Delete(probe);
            return null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException) { return $"{folder} can't be written to"; }
    }

    /// <summary>What Settings → Music folders shows of it: the folder, whether it was chosen, and why it can't be used now.</summary>
    public static JsonObject Json()
    {
        var c = Chosen();
        var (folder, why) = Where();
        return new JsonObject { ["to"] = c?.To ?? Default, ["chosen"] = c != null, ["ready"] = folder != null, ["why"] = folder == null ? why : null };
    }

    /// <summary><paramref name="to"/> chosen (made if need be), or the default again for "". Null, or why not.</summary>
    public static string? Choose(string to)
    {
        if (to.Length == 0) { Save(null); return null; }
        try
        {
            Directory.CreateDirectory(to);
            var probe = Path.Combine(to, ".mandarin-write-check");
            File.WriteAllText(probe, "");
            File.Delete(probe);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return $"Can't write in {to}"; }
        Save(new JsonObject { ["to"] = to, ["on"] = MountOf(Mounts.Read(), to) });
        return null;
    }

    private static void Save(JsonObject? value)
    {
        using var c = Db.Open();
        using var cmd = c.CreateCommand();
        if (value == null)
        {
            cmd.CommandText = "DELETE FROM settings WHERE key = $k";
        }
        else
        {
            cmd.CommandText = "INSERT INTO settings(key, value) VALUES($k, $v) ON CONFLICT(key) DO UPDATE SET value = excluded.value";
            cmd.Parameters.AddWithValue("$v", value.ToJsonString());
        }
        cmd.Parameters.AddWithValue("$k", Key);
        cmd.ExecuteNonQuery();
    }
}
