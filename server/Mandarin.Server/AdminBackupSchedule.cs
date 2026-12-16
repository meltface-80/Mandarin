// AdminBackupSchedule.cs — the scheduled backup made (item 553, Admin/Backup.Schedule.cs): looked at each minute
// (BACKUP_TICK_MS: a test's sooner), made once a day when its time has come, never while another backup or a restore is
// running. One that fails is tried again an hour later, not at each look (item 635). Its schedule is read and set by
// GET /api/backup (schedule) and POST /api/backup/schedule.
using Mandarin.Server.Admin;
using Mandarin.Server.Tags;

namespace Mandarin.Server;

internal static partial class Library
{
    private static Timer? backupTimer;
    private static DateTime backupFailedAt = DateTime.MinValue;
    private static readonly TimeSpan BackupRetry = TimeSpan.FromHours(1);
    private static readonly int BackupTickMs = int.TryParse(Environment.GetEnvironmentVariable("BACKUP_TICK_MS"), out var ms) && ms > 0 ? ms : 60_000;

    /* The schedule looked at from now on (Jobs.cs, once Tailscale is set up). */
    internal static void StartBackupSchedule()
    {
        backupTimer?.Dispose();
        backupTimer = new Timer(_ => _ = BackupTick(), null, BackupTickMs, BackupTickMs);
    }

    private static async Task BackupTick()
    {
        try
        {
            if (DateTime.Now - backupFailedAt < BackupRetry) return;
            if (Jobs.Tailscale is not { } ts || !Backup.Due(Backup.ScheduleNow(), DateTime.Now, Backups)) return;
            if (Interlocked.Exchange(ref backupBusy, 1) == 1) return;   // a backup or a restore under way: the next minute
            try
            {
                var meta = await Backup.Keep(Maker(ts), new Backup.From("Scheduled", null), Backup.Everything(), null, null, "scheduled", "Scheduled");
                Server.Log($"[backup] the scheduled backup made: {meta["id"]} ({Math.Round(Tags.Js.ToNumber(meta["bytes"]) / 1048576)} MB) in {Backups.Dir}");
            }
            finally { Interlocked.Exchange(ref backupBusy, 0); }
        }
        catch (Exception e)
        {
            backupFailedAt = DateTime.Now;
            Server.Log($"[backup] the scheduled backup: {e.Message} (tried again in an hour)");
        }
    }

    private static async Task<bool> BackupSchedule(HttpContext ctx)
    {
        var (b, answered) = await JsBody(ctx);
        if (answered) return true;
        if (Backup.SetSchedule(b as JsObj ?? new JsObj()) is { } wrong) return await JsError(ctx, 400, wrong);
        return await SendJs(ctx, new JsObj { ["ok"] = true, ["schedule"] = Backup.ScheduleJson(DataDir) });
    }
}
