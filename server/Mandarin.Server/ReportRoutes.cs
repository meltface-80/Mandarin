// ReportRoutes.cs — the year in music over HTTP (item 683, Playback/ListenReport.cs and ListenReports.cs):
//   GET  /api/stats/reports        { reports: [{ id, made, year, season, title, auto, seen }] (the newest first),
//                                  ready: the id of the report made by itself on 24 December not opened yet, while the
//                                  Christmas look lasts, else null (Home's Stats tile says so) }
//   POST /api/stats/reports        a report made now and kept: answered whole (ListenReport.cs's fields and its id)
//   GET  /api/stats/report?id=N    a report kept, whole, marked opened; 404 when there is none
using System.Text.Json.Nodes;
using Mandarin.Server.Playback;

namespace Mandarin.Server;

internal static partial class Library
{
    private static Task<bool> ReportsList(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return Send(ctx, new JsonObject { ["reports"] = ListenReports.List(c), ["ready"] = ListenReports.Ready(c, DateTimeOffset.Now) });
    }

    private static Task<bool> ReportMake(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return Send(ctx, MakeReport(c, s, DateTimeOffset.Now, false));
    }

    private static Task<bool> ReportOpen(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return long.TryParse(Q(ctx, "id"), out var id) && ListenReports.Open(c, id) is { } o
            ? Send(ctx, o)
            : Send(ctx, new JsonObject { ["error"] = "No such report" }, 404);
    }

    // A report made at [now] from Listening History and the library as they are, kept.
    private static JsonObject MakeReport(Microsoft.Data.Sqlite.SqliteConnection c, Snapshot s, DateTimeOffset now, bool auto)
    {
        var rows = ListenHistory.Rows(c);
        var o = ListenReport.Compute(rows, now, StatsLookup(c, s, rows));
        ListenReports.Keep(c, o, auto);
        return o;
    }

    /// <summary>The year's report made by itself (ListenReports.Start, the tests' /internal/jobs/year-report): its id.</summary>
    internal static async Task<long?> MakeYearReport(DateTimeOffset now)
    {
        if (await CurrentCopy() is not { } s) return null;
        using var c = Db.Open();
        return (long?)MakeReport(c, s, now, true)["id"];
    }
}
