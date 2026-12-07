// HomeSectionRoutes.cs — a Qobuz or Tidal section added to Home from its browser (item 568, HomeSections.cs; Mallard's
// POST /api/home/apps/add):
//   POST /api/home/services/add  { service, tab, title } → { ok, id, added, rows }: the section's row at the top of the
//                                owner's rows (under the app's own two), switched on; one there already stays where it
//                                is (added false); 400 for what isn't a section, 409 with [HomeSections.Max] already.
// Its rows are Home's layout (/api/settings/home-rows), where it is moved, and switched off to be forgotten.
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    private static async Task<bool> AddHomeSection(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        if (HomeSections.Parse(b) is not { } sec) return await Send(ctx, new JsonObject { ["error"] = "service, tab and title required" }, 400);
        bool added, full = false;
        JsonArray? rows = null;
        lock (HomeRowsLock)
        {
            using var c = Db.Open();
            var layout = HomeRows(c);
            added = !layout.Any(r => r.Id == sec.Id);
            if (added && layout.Count(r => r.Sec != null) >= HomeSections.Max) full = true;
            else
            {
                if (added) layout.Insert(layout.TakeWhile(r => r.Id is "downloads" or "phone").Count(), (sec.Id, true, sec));
                SetSetting(c, "homeRows", RowsJson(layout));
                rows = HomeRowsAnswer(c);
            }
        }
        if (full) return await Send(ctx, new JsonObject { ["error"] = "Home has room for " + HomeSections.Max + " sections" }, 409);
        return await Send(ctx, new JsonObject { ["ok"] = true, ["id"] = sec.Id, ["added"] = added, ["rows"] = rows });
    }
}
