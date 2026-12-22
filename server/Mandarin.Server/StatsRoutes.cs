// StatsRoutes.cs — the stats page's route (item 681, Playback/ListenStats.cs):
//   GET /api/stats?period=year|all → { period, year, since, minutes, albums, albums_through, genres, top_albums:
//       [{ offset, title, artist, image_key, plays, minutes, sittings }] (the ten most played, item 682), genre_shares: [{ key, title, minutes, percent }] }:
//       this year's (from 1 January, the server's clock; the default) or all of Listening History's; since is when the
//       numbers start (1 January, or the first track heard), null with nothing heard.
using System.Text.Json.Nodes;
using Mandarin.Server.Playback;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Library
{
    private static Task<bool> StatsRoute(HttpContext ctx, Snapshot s, LibState st)
    {
        var all = Q(ctx, "period") == "all";
        var now = DateTimeOffset.Now;
        var yearStart = new DateTimeOffset(now.Year, 1, 1, 0, 0, 0, now.Offset).ToUnixTimeMilliseconds();
        JsonObject o;
        using (var c = Db.Open())
        {
            var rows = ListenHistory.Rows(c);
            var from = all ? 0 : yearStart;
            o = ListenStats.Compute(rows, from, StatsLookup(c, s, rows));
            var first = rows.FirstOrDefault(r => r.Ts >= from);
            o["since"] = first == null ? null : all ? first.Ts : yearStart;
        }
        o["period"] = all ? "all" : "year";
        o["year"] = now.Year;
        return Send(ctx, o);
    }

    // The library's word on the history's albums and tracks: each album's names, cover and genres, each track's length, each album's tracks.
    private static ListenStats.Lookup StatsLookup(SqliteConnection c, Snapshot s, List<ListenHistory.Row> rows)
    {
        var secs = new Dictionary<long, double>();
        var tracks = new Dictionary<long, HashSet<long>>();
        var albumIds = rows.Select(r => r.Album).OfType<long>().ToHashSet();
        using (var cmd = c.CreateCommand())
        {
            cmd.CommandText = "SELECT id, album_id, duration FROM tracks";
            using var r = cmd.ExecuteReader();
            while (r.Read())
            {
                var id = r.GetInt64(0);
                if (!r.IsDBNull(2)) secs[id] = r.GetDouble(2);
                if (r.IsDBNull(1) || !albumIds.Contains(r.GetInt64(1))) continue;
                var album = r.GetInt64(1);
                if (!tracks.TryGetValue(album, out var set)) tracks[album] = set = [];
                set.Add(id);
            }
        }
        return new ListenStats.Lookup(id => s.Find(id) is { } al
            ? new ListenStats.AlbumInfo(al.Id, al.Title, al.Artist, al.ImageKey.Length > 0 ? al.ImageKey : null, al.Genres) : null, secs, tracks);
    }
}
