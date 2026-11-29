// Backup.Schedule.cs — one backup, the whole of it, on a schedule (item 553). A backup is always everything: the
// settings, the speakers, the collection, the keys (the Qobuz and Tidal sign-ins and whether each one's library is
// shown) and the whole database. Off unless switched on; then made each day once the time set has come, into the folder
// chosen (one on the music drive, say, to outlast a reinstall), the data folder's own where none is or it isn't there.
// The last [KeepScheduled] are kept. A restore puts back all a backup holds.
using Mandarin.Server.Tags;

namespace Mandarin.Server.Admin;

using Js = Mandarin.Server.Tags.Js;

internal static partial class Backup
{
    public const string ScheduleKey = "backupSchedule";
    public const int KeepScheduled = 7;
    private const string DefaultAt = "03:00";

    /*
     * Every part: what each backup holds, and what a restore puts back; with [device], the screen's and the app's
     * settings too, handed back to the device restoring for it to put back (a Back up now carries the device's).
     */
    public static Dictionary<string, bool> Everything(bool device = false)
    {
        var all = Parts.ToDictionary(p => p, _ => true);
        if (device) all["page"] = all["app"] = true;
        return all;
    }

    /* The schedule: whether it is on, the time of day ("HH:MM"), and the folder chosen (null: the data folder's). */
    public sealed record Schedule(bool On, string At, string? Dir);

    public static Schedule ScheduleNow()
    {
        var o = Extras.SavedSettings.Setting(ScheduleKey) as JsObj;
        var at = o?["at"] is string a && TimeOf(a) != null ? a : DefaultAt;
        var dir = o?["dir"] is string { Length: > 0 } d ? d : null;
        return new Schedule(o != null && Js.Truthy(o["on"]), at, dir);
    }

    /* "HH:MM" as minutes into the day; null where it isn't a time. */
    public static int? TimeOf(string at) =>
        at.Length == 5 && at[2] == ':' && int.TryParse(at[..2], out var h) && int.TryParse(at[3..], out var m) && h is >= 0 and < 24 && m is >= 0 and < 60 ? h * 60 + m : null;

    /* The schedule as the page shows it, with the folder backups go to now. */
    public static JsObj ScheduleJson(string dataDir)
    {
        var s = ScheduleNow();
        return new JsObj { ["on"] = s.On, ["at"] = s.At, ["dir"] = s.Dir, ["folder"] = FolderOf(dataDir), ["keep"] = (double)KeepScheduled };
    }

    /* [body]'s schedule kept ({ on, at, dir }, each optional): what is wrong with it, or null. */
    public static string? SetSchedule(JsObj body)
    {
        var now = ScheduleNow();
        var at = body.Has("at") ? Js.Str(body["at"]) : now.At;
        if (TimeOf(at) == null) return "The time is a time of day, as 03:00";
        var dir = body.Has("dir") ? (body["dir"] is string { Length: > 0 } d ? d.Trim() : null) : now.Dir;
        if (dir != null)
        {
            if (!Path.IsPathRooted(dir)) return "The folder is a whole path, as /data/Storage/Backups";
            if (!Directory.Exists(dir)) return "There's no folder " + dir;
            try { var probe = Path.Combine(dir, ".mandarin-backup-probe"); File.WriteAllText(probe, ""); File.Delete(probe); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return "Mandarin can't write in " + dir; }
        }
        var on = body.Has("on") ? Js.Truthy(body["on"]) : now.On;
        Extras.SavedSettings.SetSetting(ScheduleKey, new JsObj { ["on"] = on, ["at"] = at, ["dir"] = dir });
        return null;
    }

    /* The folder backups go to: the one chosen, where it is there; else the data folder's own. */
    public static string FolderOf(string dataDir) =>
        ScheduleNow().Dir is { } d && Directory.Exists(d) ? d : Path.Combine(dataDir, "backups");

    /* Whether [now] is past today's time and today's scheduled backup isn't made yet (those kept by [store]). */
    public static bool Due(Schedule s, DateTime now, Store store)
    {
        if (!s.On || TimeOf(s.At) is not int at || now.Hour * 60 + now.Minute < at) return false;
        var today = now.Date;
        return !store.List().Any(m => Js.StrictEq(m["kind"], "scheduled") && m["created"] is double c
            && DateTimeOffset.FromUnixTimeMilliseconds((long)c).LocalDateTime.Date == today);
    }
}
