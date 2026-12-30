// StatsRoutes.cs — the stats page's route (item 681, Playback/ListenStats.cs):
//   GET /api/stats?period=year|all → { period, year, since, minutes, albums, albums_through, genres, top_albums:
//       [{ offset, title, artist, image_key, plays, minutes, sittings }] (the ten most played, item 682), genre_shares: [{ key, title, minutes, percent }] }:
//       this year's (from 1 January, the server's clock; the default) or all of Listening History's; since is when the
//       numbers start (1 January, or the first track heard), null with nothing heard. An album the library no longer
//       has, or has since given its id to another, is named from the stats' own entry for it (item 743,
//       Playback/StatsAlbums.cs): its cover's image_key "st-…", no offset.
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

    // The library's word on the history's albums and tracks: each album's names, cover and genres, each track's length, each
    // album's tracks; for an album it no longer has, the stats' entry for it (item 743), the entries kept up after.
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
        var kept = StatsAlbums.All();
        StatsAlbumsKeeper.Nudge();
        return new ListenStats.Lookup(id => s.Find(id) is { } al ? LibraryInfo(al) : null, secs, tracks)
        {
            Heard = r => StatsAlbums.Resolve(s, kept, r, r.Album is long id ? () => tracks.GetValueOrDefault(id) : null) switch
            {
                ({ } al, _) => LibraryInfo(al),
                (_, { } e) => StatsAlbums.Info(e),
                _ => null,
            },
        };
    }

    private static ListenStats.AlbumInfo LibraryInfo(Album al) => new(al.Id, al.Title, al.Artist, al.ImageKey.Length > 0 ? al.ImageKey : null, al.Genres);
}
