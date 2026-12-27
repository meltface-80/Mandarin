// ReportRoutes.cs — the year in music over HTTP (item 683, Playback/ListenReport.cs and ListenReports.cs):
//   GET  /api/stats/reports         { reports: [{ id, made, year, season, title, auto, seen }] (the newest first),
//                                   due: "Your 2026 in music" from 24 December to 6 January until a report is made
//                                   then, else null (Home's Stats tile says so; item 718) }
//   POST /api/stats/reports         a report made now: { keep: false } shown, not kept (item 718: Save keeps it); an
//                                   older app's {} kept as before; answered whole (ListenReport.cs's fields, its id once kept)
//   POST /api/stats/reports/keep    a report made with keep: false, sent back whole, kept: answered { id }
//   POST /api/stats/reports/delete  { id }: that report kept deleted; 404 when there is none
//   GET  /api/stats/report?id=N     a report kept, whole, marked opened; 404 when there is none
using System.Text.Json.Nodes;
using Mandarin.Server.Playback;

namespace Mandarin.Server;

internal static partial class Library
{
    private static Task<bool> ReportsList(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return Send(ctx, new JsonObject { ["reports"] = ListenReports.List(c), ["due"] = ListenReports.Due(c, DateTimeOffset.Now) });
    }

    private static async Task<bool> ReportMake(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var keep = b["keep"] is not JsonValue k || !k.TryGetValue<bool>(out var kv) || kv;
        using var c = Db.Open();
        return await Send(ctx, MakeReport(c, s, DateTimeOffset.Now, keep));
    }

    private static async Task<bool> ReportKeep(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        if (!ListenReport.Whole(b)) return await Send(ctx, new JsonObject { ["error"] = "Not a report" }, 400);
        b.Remove("id");
        b.Remove("auto");
        using var c = Db.Open();
        return await Send(ctx, new JsonObject { ["id"] = ListenReports.Keep(c, b) });
    }

    private static async Task<bool> ReportDelete(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        if (b["id"] is not JsonValue v || !v.TryGetValue<double>(out var id)) return await Send(ctx, new JsonObject { ["error"] = "id required" }, 400);
        using var c = Db.Open();
        return ListenReports.Delete(c, (long)id)
            ? await Send(ctx, new JsonObject { ["ok"] = true })
            : await Send(ctx, new JsonObject { ["error"] = "No such report" }, 404);
    }

    private static Task<bool> ReportOpen(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return long.TryParse(Q(ctx, "id"), out var id) && ListenReports.Open(c, id) is { } o
            ? Send(ctx, o)
            : Send(ctx, new JsonObject { ["error"] = "No such report" }, 404);
    }

    // A report made at [now] from Listening History and the library as they are, kept if [keep]; the year's report due then, due no more.
    private static JsonObject MakeReport(Microsoft.Data.Sqlite.SqliteConnection c, Snapshot s, DateTimeOffset now, bool keep)
    {
        var rows = ListenHistory.Rows(c);
        var o = ListenReport.Compute(rows, now, StatsLookup(c, s, rows));
        ListenReports.Mark(c, now);
        if (keep) ListenReports.Keep(c, o);
        return o;
    }

    /// <summary>A report made at <paramref name="now"/> and not kept, as Report makes one (the tests' /internal/jobs/year-report { make }): whether one was.</summary>
    internal static async Task<bool> MakeReportAt(DateTimeOffset now)
    {
        if (await CurrentCopy() is not { } s) return false;
        using var c = Db.Open();
        MakeReport(c, s, now, false);
        return true;
    }
}
