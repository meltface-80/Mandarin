// PickJson.cs — today's Smart Picks as the screens read them (item 550; GET /api/smart-picks), and Not for me:
//   { day, enabled, hour, dest, service_ready, auto_add, building, picks: [{ artist, album, image, reason, service,
//     album_id, canon, seeds, added, offset, library_title, library_subtitle, image_key }] }
// A pick is an album on Qobuz or Tidal by an artist the library hasn't: "added" once it is in the library (favourited),
// and then "offset" opens it there; until then the card's + adds it (POST /api/{service}/favorite). "seeds" are the
// artists of yours it was found from, for its Tune sheet (More from, Never start from).
using Mandarin.Server.Identify;
using Mandarin.Server.Services;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

internal static class PickJson
{
    private static double NowMs => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    public static JsObj Of(Snapshot s, string day, bool building, Func<string, Catalogue?> catalogues)
    {
        var rows = PickBuild.Read(day);
        var (enabled, hour) = Taste.SmartSettings();
        var dest = PickBuild.Dest();
        var o = new JsObj();
        o["day"] = day;
        o["enabled"] = enabled;
        o["hour"] = hour;
        o["dest"] = dest;
        o["service_ready"] = PickResolve.Services(catalogues, "").Count > 0;
        o["auto_add"] = dest != "ask";
        o["building"] = rows.Count == 0 && building;
        // Every album, a service's hidden ones too (its "show my library" switch off, Library.cs): a pick favourited is
        // added, and opens, whether or not the walls show that service's albums.
        var byKey = s.ById.Values.GroupBy(a => a.Key).ToDictionary(g => g.Key, g => g.First());
        var picks = new List<object?>();
        foreach (var r in rows)
        {
            var p = new JsObj();
            p["artist"] = r.Artist;
            p["album"] = r.Title;
            p["image"] = r.Image;
            p["reason"] = r.Reason;
            p["service"] = r.Service;
            p["album_id"] = r.Album;
            p["canon"] = r.Canon;
            p["seeds"] = r.SeedNames.Select(x => (object?)x).ToList();
            var al = byKey.GetValueOrDefault(r.Service + ":" + r.Album);
            p["added"] = al != null;
            if (al != null)
            {
                p["offset"] = (double)al.Id;
                p["library_title"] = al.Title;
                p["library_subtitle"] = al.Artist;
                p["image_key"] = al.ImageKey;
                p["image"] = $"/api/image/{Lookups.Encode(al.ImageKey)}?size=400";
            }
            picks.Add(p);
        }
        o["picks"] = picks;
        return o;
    }

    /** Never this artist again in Smart Picks (any day's candidates), and today's pick of theirs taken off. */
    public static void Block(string artist)
    {
        var canon = PickBuild.Canon(artist);
        if (canon.Length == 0) throw new JsError("unrecognisable artist name");
        using var c = Db.Open();
        PickBuild.Ensure(c);
        using (var cmd = c.CreateCommand())
        {
            cmd.CommandText = "INSERT OR REPLACE INTO smart_blocks(canon, artist, ts) VALUES($c, $a, $t)";
            cmd.Parameters.AddWithValue("$c", canon);
            cmd.Parameters.AddWithValue("$a", artist);
            cmd.Parameters.AddWithValue("$t", NowMs);
            cmd.ExecuteNonQuery();
        }
        using var del = c.CreateCommand();
        del.CommandText = "DELETE FROM smart_daily WHERE day = $d AND canon = $c";
        del.Parameters.AddWithValue("$d", Taste.DayKey());
        del.Parameters.AddWithValue("$c", canon);
        del.ExecuteNonQuery();
    }
}
