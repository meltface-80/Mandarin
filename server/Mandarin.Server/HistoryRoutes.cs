// HistoryRoutes.cs — Listening History's routes (item 552, Playback/ListenHistory.cs):
//   GET  /api/history?q=&sort=newest|oldest|artist|title&count=N → { entries: [{ ids, kind: "album"|"track", at, from,
//        tracks, title, artist, album, offset, track_index, image_key, zone }], share }: an album heard through is one entry
//        (offset: the album to play again), a track heard alone is one (offset and track_index: that track, where the
//        library still has it); searched by title, artist and album, newest first unless sorted otherwise. An album the
//        library no longer has is named, and its cover given, from the stats' own entry for it (item 743, Playback/StatsAlbums.cs).
//   POST /api/history/remove { ids } → { ok, removed }: the tracks behind an entry taken off.
//   GET|POST /api/settings/history { share } → { share }: the percent of a track heard that counts it (50 to 100, 90).
using System.Text.Json.Nodes;
using Mandarin.Server.Playback;

namespace Mandarin.Server;

internal static partial class Library
{
    private static Task<bool> HistoryList(HttpContext ctx, Snapshot s, LibState st)
    {
        List<List<ListenHistory.Row>> entries;
        using (var c = Db.Open()) entries = ListenHistory.Entries(ListenHistory.Rows(c));
        var q = Names.Fold(Q(ctx, "q") ?? "").Trim();
        if (q.Length > 0)
            entries = entries.Where(e => e.Any(r => Names.Fold(r.Title).Contains(q, StringComparison.Ordinal) || Names.Fold(r.Artist).Contains(q, StringComparison.Ordinal)
                || Names.Fold(r.AlbumTitle).Contains(q, StringComparison.Ordinal))).ToList();
        string Title(List<ListenHistory.Row> e) => e.Count > 1 ? e[0].AlbumTitle : e[0].Title;
        IEnumerable<List<ListenHistory.Row>> sorted = (Q(ctx, "sort") ?? "newest") switch
        {
            "oldest" => entries,
            "artist" => entries.OrderBy(e => Names.Fold(e[0].Artist), StringComparer.Ordinal).ThenByDescending(e => e[^1].Ts),
            "title" => entries.OrderBy(e => Names.Fold(Title(e)), StringComparer.Ordinal).ThenByDescending(e => e[^1].Ts),
            _ => Enumerable.Reverse(entries),
        };
        var count = IntOr(Q(ctx, "count"), 0);
        if (count > 0) sorted = sorted.Take((int)count);
        var list = new JsonArray();
        var kept = StatsAlbums.All();
        StatsAlbumsKeeper.Nudge();
        using (var c = Db.Open())
            foreach (var e in sorted)
            {
                var first = e[0];
                var (al, was) = StatsAlbums.Resolve(s, kept, first, first.Album is long id ? () => Playback.Tracks.OfAlbum(c, s, id).Select(t => t.Id).ToHashSet() : null);
                var o = new JsonObject
                {
                    ["ids"] = new JsonArray([.. e.Select(r => (JsonNode)JsonValue.Create(r.Id))]),
                    ["kind"] = e.Count > 1 ? "album" : "track",
                    ["at"] = e[^1].Ts,
                    ["from"] = first.Ts,
                    ["tracks"] = e.Count,
                    ["title"] = Title(e),
                    ["artist"] = e.Count > 1 && (al?.Artist ?? was?.Artist) is { } artist ? artist : first.Artist,
                    ["album"] = first.AlbumTitle,
                    ["offset"] = al != null ? al.Id : null,
                    ["image_key"] = al?.ImageKey ?? was?.ImageKey,
                    ["zone"] = first.Zone,
                };
                if (e.Count == 1 && al != null && first.Track is long tid)
                {
                    var i = Playback.Tracks.OfAlbum(c, s, al.Id).FindIndex(t => t.Id == tid);
                    if (i >= 0) o["track_index"] = i;
                }
                list.Add(o);
            }
        return Send(ctx, new JsonObject { ["entries"] = list, ["share"] = Math.Round(ListenHistory.Share * 100) });
    }

    private static async Task<bool> HistoryRemove(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        var ids = (b["ids"] as JsonArray ?? []).Select(n => n is JsonValue v && v.TryGetValue<double>(out var d) && double.IsInteger(d) ? (long?)d : null).OfType<long>().ToList();
        if (ids.Count == 0) return await Send(ctx, new JsonObject { ["error"] = "ids required" }, 400);
        int n;
        using (var c = Db.Open()) n = ListenHistory.Remove(c, ids);
        return await Send(ctx, new JsonObject { ["ok"] = true, ["removed"] = n });
    }

    private static Task<bool> HistorySettings(HttpContext ctx, Snapshot s, LibState st) =>
        Send(ctx, new JsonObject { ["share"] = Math.Round(ListenHistory.Share * 100) });

    private static async Task<bool> SaveHistorySettings(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;
        if (b["share"] is not JsonValue v || !v.TryGetValue<double>(out var p) || !double.IsFinite(p))
            return await Send(ctx, new JsonObject { ["error"] = "share required, a percent from 50 to 100" }, 400);
        return await Send(ctx, new JsonObject { ["share"] = ListenHistory.SetShare(p) });
    }

}
