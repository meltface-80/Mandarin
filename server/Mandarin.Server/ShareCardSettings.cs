// ShareCardSettings.cs — the share card's genres (bug list item 566, as Mallard's items 199 and 212): Settings → Setup →
// UI Settings → Genres on the share card, on until switched off (item 584; off at first before), kept here so both apps draw the same card and a backup
// carries it (Backup.SettingsKeys):
//   GET  /api/settings/share-card            { genres }
//   POST /api/settings/share-card { genres }  { ok, genres }; anything but true or false: 400
// The card reads it from its own answer, /api/album/extras (card.genres, with the album's genres: WriteUpRoutes.cs).
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    /// <summary>The setting that puts the album's genres on the share card.</summary>
    public const string ShareCardGenresKey = "shareCardGenres";

    /// <summary>Whether the share card carries the album's genres: unless switched off (item 584).</summary>
    private static bool ShareCardGenresOn()
    {
        using var c = Db.Open();
        return Setting(c, ShareCardGenresKey, true) is JsonValue v && v.TryGetValue<bool>(out var on) && on;
    }

    private static Task<bool> ShareCardSettings(HttpContext ctx, Snapshot s, LibState st) =>
        Send(ctx, new JsonObject { ["genres"] = ShareCardGenresOn() });

    private static async Task<bool> SaveShareCardSettings(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        if (b["genres"] is not JsonValue gv || !gv.TryGetValue<bool>(out var on)) return await JsError(ctx, 400, "genres must be true or false");
        using (var c = Db.Open()) SetSetting(c, ShareCardGenresKey, on);
        return await Send(ctx, new JsonObject { ["ok"] = true, ["genres"] = ShareCardGenresOn() });
    }
}
