// SmartPicksRoutes.cs — Smart Picks' Why and Tune (item 550), as Rouen's routes (smart-picks-why.js, smart-picks-actions.js):
//   GET  /api/smart-picks/why          { why }: the last build's Why these picks (PickWhy.cs), null before the first
//   GET  /api/smart-picks/tune         { tune, genres: [{ name, share }], decades: [{ name, share }], windows, adventures,
//                                      states }: the genres are the top ten of your listening untuned, and any set before;
//                                      the decades every one listened to; share, each one's part of it (0–1); with
//                                      ?names=[…] (a pick's starting artists, a JSON list) states says each one's more, never
//                                      or none as the server matches names ("The Beatles" is "Beatles"), so a sheet never guesses
//   POST /api/smart-picks/tune         { tune } saved ({} is Reset), checked whole, and today's picks made again, shown and
//                                      never added: { ok, tune, note }
//   POST /api/smart-picks/tune/artist  { name, as: more | never | none, names }: one artist moved, the same way
using Mandarin.Server.Extras;
using Mandarin.Server.Tags;

namespace Mandarin.Server;

using TJs = Mandarin.Server.Tags.Js;

internal static partial class Library
{
    private const double WhyKeptMs = 30 * 86400000.0;

    private static Task<bool> SmartPicksWhy(HttpContext ctx, Snapshot s, LibState st)
    {
        var o = new JsObj();
        o["why"] = Taste.CacheGet("smart-why", "why", WhyKeptMs) is JsObj w ? w : null;
        ctx.Response.Headers.CacheControl = "no-store";
        return SendJs(ctx, o);
    }

    private static List<object?> Shares(IEnumerable<(string Name, double Share)> xs) =>
        xs.Select(x => { var o = new JsObj(); o["name"] = x.Name; o["share"] = Math.Round(x.Share * 1000) / 1000; return (object?)o; }).ToList();

    private static JsObj TuneJs(Snapshot s, PickTune.Tune t, object? names = null)
    {
        var (genres, decades) = PickBuild.Shares(s);
        var o = new JsObj();
        // The sheet's view (Rouen's): More from and Never start from as names; the stored form keeps each one's canon too.
        var tune = PickTune.ToJs(t);
        tune["more"] = t.More.Select(a => (object?)a.Name).ToList();
        tune["never"] = t.Never.Select(a => (object?)a.Name).ToList();
        o["tune"] = tune;
        o["genres"] = Shares(genres.Take(10).Concat(t.Genres.Keys.Where(g => genres.Take(10).All(x => x.Name != g)).Select(g => (g, genres.FirstOrDefault(x => x.Name == g).Share))));
        o["decades"] = Shares(decades.Concat(t.Decades.Keys.Where(d => decades.All(x => x.Name != d)).Select(d => (d, 0.0))));
        o["windows"] = PickTune.WindowLabels.Select(x => (object?)x).ToList();
        o["adventures"] = PickTune.AdventureLabels.Select(x => (object?)x).ToList();
        var states = new JsObj();
        foreach (var n in (names as List<object?> ?? []).OfType<string>().Take(20))
        {
            var c = PickBuild.Canon(n);
            if (c.Length > 0) states[n] = t.More.Any(a => a.Canon == c) ? "more" : t.Never.Any(a => a.Canon == c) ? "never" : "none";
        }
        o["states"] = states;
        return o;
    }

    private static Task<bool> SmartPicksTune(HttpContext ctx, Snapshot s, LibState st)
    {
        object? names = null;
        if (Q(ctx, "names") is { Length: > 0 } q)
        {
            try { names = FromNode(System.Text.Json.Nodes.JsonNode.Parse(q)); }
            catch (System.Text.Json.JsonException) { names = null; }
            if (names is not List<object?>) return JsError(ctx, 400, "names must be a JSON list");
        }
        return SendJs(ctx, TuneJs(s, PickBuild.Tune(), names));
    }

    /* A Tune kept, and today's picks made again: shown, never added. What is said back. */
    private static async Task<bool> KeepTune(HttpContext ctx, Snapshot s, PickTune.Tune t, object? names = null)
    {
        using (var c = Db.Open())
        using (var cmd = c.CreateCommand())
        {
            cmd.CommandText = "INSERT INTO settings(key, value) VALUES('smartPicksTune', $v) ON CONFLICT(key) DO UPDATE SET value = excluded.value";
            cmd.Parameters.AddWithValue("$v", TJs.Json(PickTune.ToJs(t)) ?? "{}");
            cmd.ExecuteNonQuery();
        }
        var (enabled, _) = Taste.SmartSettings();
        string note;
        if (!TJs.Truthy(enabled)) note = "Saved. Smart Picks is switched off, so nothing is rebuilt until it is on.";
        else if (HeldTaste is not { } taste || PickResolve.Services(taste.Catalogues, "").Count == 0) note = "Saved. Smart Picks finds its albums on Qobuz or Tidal: sign in to one to see them.";
        else { taste.Kick(s, true, askOnly: true); note = "Saved. Today's picks are being rebuilt: they appear on the Smart Picks screen in a minute or two."; }
        var o = TuneJs(s, t, names);
        o["ok"] = true;
        o["note"] = note;
        return await SendJs(ctx, o);
    }

    private static async Task<bool> SaveSmartPicksTune(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        try { return await KeepTune(ctx, s, PickTune.Parse((FromNode(b) as JsObj ?? new JsObj())["tune"], PickBuild.Canon)); }
        catch (PickTune.Refused e) { return await JsError(ctx, 400, e.Message); }
    }

    private static async Task<bool> SaveSmartPicksTuneArtist(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var o = FromNode(b) as JsObj ?? new JsObj();
        try { return await KeepTune(ctx, s, PickTune.WithArtist(PickBuild.Tune(), o["name"] as string ?? "", o["as"] as string ?? "", PickBuild.Canon), o["names"]); }
        catch (PickTune.Refused e) { return await JsError(ctx, 400, e.Message); }
    }
}
