// BookmarkRoutes.cs — the Library's bookmarks over HTTP (item 567, Bookmarks.cs; Mallard's lib/bookmark-routes.js, in
// its shapes and words):
//   GET  /api/bookmarks          { bookmarks: [{ id, name, view, at }], max }
//   POST /api/bookmarks          { id?, name, view } → { ok, bookmark }: made, renamed or changed ([id]), or saved over (a
//                                name it has already); 400 with no name, 409 when there are [Bookmarks.Max] already
//   POST /api/bookmarks/delete   { id } → { ok }; 404 when there is none
// Kept in the setting "bookmarks", read and written under one lock so two devices saving at once both keep theirs.
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Library
{
    private static readonly object BookmarksLock = new();

    private static List<JsonObject> BookmarkRows(SqliteConnection c) =>
        Bookmarks.RowsOf(Setting(c, "bookmarks", null), Bookmarks.NewId, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());

    private static JsonArray BookmarksJson(IEnumerable<JsonObject> rows) => new([.. rows.Select(r => (JsonNode)r.DeepClone())]);

    private static Task<bool> BookmarksList(HttpContext ctx, Snapshot s, LibState st)
    {
        List<JsonObject> rows;
        lock (BookmarksLock) { using var c = Db.Open(); rows = BookmarkRows(c); }
        return Send(ctx, new JsonObject { ["bookmarks"] = BookmarksJson(rows), ["max"] = Bookmarks.Max });
    }

    private static string? BodyText(JsonNode? n) => n is JsonValue v && v.GetValueKind() == JsonValueKind.String ? v.GetValue<string>() : null;

    private static async Task<bool> SaveBookmark(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        if ((BodyText(b["name"]) ?? "").Trim().Length == 0) return await Send(ctx, new JsonObject { ["error"] = "name required" }, 400);
        JsonObject? rec;
        lock (BookmarksLock)
        {
            using var c = Db.Open();
            var made = Bookmarks.Put(BookmarkRows(c), BodyText(b["id"]), b["name"], b["view"], Bookmarks.NewId, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
            rec = made.Rec;
            if (rec != null) SetSetting(c, "bookmarks", BookmarksJson(made.Rows));
        }
        if (rec == null) return await Send(ctx, new JsonObject { ["error"] = "You can have at most " + Bookmarks.Max + " bookmarks" }, 409);
        return await Send(ctx, new JsonObject { ["ok"] = true, ["bookmark"] = rec.DeepClone() });
    }

    private static async Task<bool> DeleteBookmark(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var id = BodyText(b["id"]);
        if (string.IsNullOrEmpty(id)) return await Send(ctx, new JsonObject { ["error"] = "id required" }, 400);
        bool gone;
        lock (BookmarksLock)
        {
            using var c = Db.Open();
            var kept = Bookmarks.Remove(BookmarkRows(c), id);
            gone = kept != null;
            if (kept != null) SetSetting(c, "bookmarks", BookmarksJson(kept));
        }
        if (!gone) return await Send(ctx, new JsonObject { ["error"] = "Unknown bookmark" }, 404);
        return await Send(ctx, new JsonObject { ["ok"] = true });
    }
}
