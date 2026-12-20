// ShareCardSettings.cs — the share card's genres (bug list item 566, as Mallard's items 199 and 212): Settings → Setup →
// UI Settings → Genres on the share card, on until switched off (item 584; off at first before), kept here so both apps draw the same card and a backup
// carries it (Backup.SettingsKeys):
// And the album's review on the card (item 663): on until switched off, beside it in UI Settings.
//   GET  /api/settings/share-card                     { genres, review }
//   POST /api/settings/share-card { genres?, review? }  { ok, genres, review }; either, or both; anything but true or false: 400
// The card reads them from its own answer, /api/album/extras (card.genres and card.review: WriteUpRoutes.cs).
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    /// <summary>The setting that puts the album's genres on the share card.</summary>
    public const string ShareCardGenresKey = "shareCardGenres";

    /// <summary>
    /// The setting that puts the album's review on the share card (item 663). Not item 336's "shareCardReview", which a
    /// server may still hold switched off from before the card always carried its review.
    /// </summary>
    public const string ShareCardReviewKey = "shareCardShowsReview";

    /// <summary>Whether the share card carries the album's genres: unless switched off (item 584).</summary>
    private static bool ShareCardGenresOn() => SwitchOn(ShareCardGenresKey);

    /// <summary>Whether the share card carries the album's review: unless switched off (item 663).</summary>
    private static bool ShareCardReviewOn() => SwitchOn(ShareCardReviewKey);

    private static bool SwitchOn(string key)
    {
        using var c = Db.Open();
        return Setting(c, key, true) is JsonValue v && v.TryGetValue<bool>(out var on) && on;
    }

    private static JsonObject ShareCardSaid() => new() { ["genres"] = ShareCardGenresOn(), ["review"] = ShareCardReviewOn() };

    private static Task<bool> ShareCardSettings(HttpContext ctx, Snapshot s, LibState st) => Send(ctx, ShareCardSaid());

    private static async Task<bool> SaveShareCardSettings(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        var changes = new List<(string Key, bool On)>();
        foreach (var (name, key) in new[] { ("genres", ShareCardGenresKey), ("review", ShareCardReviewKey) })
        {
            if (b[name] == null) continue;
            if (b[name] is not JsonValue v || !v.TryGetValue<bool>(out var on)) return await JsError(ctx, 400, name + " must be true or false");
            changes.Add((key, on));
        }
        if (changes.Count == 0) return await JsError(ctx, 400, "genres or review must be true or false");
        using (var c = Db.Open()) foreach (var (key, on) in changes) SetSetting(c, key, on);
        var said = ShareCardSaid();
        said["ok"] = true;
        return await Send(ctx, said);
    }
}
