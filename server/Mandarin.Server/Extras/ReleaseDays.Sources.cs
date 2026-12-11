// ReleaseDays.Sources.cs — the days had without a search (bug list item 613). Before an album is searched for by its
// title, its day is taken, in turn, from what is already known of it: its own tags, read again for a day the scan's
// reading doesn't take (Tags/ReleaseDates.cs), the release group of the match Identify applied (its first release's
// day), the same album on Qobuz or Tidal (their own release day), and the release group its tags name
// (MUSICBRAINZ_RELEASEGROUPID), asked of MusicBrainz by that id. Each is used only where it is of the album's own
// year and says more than the album has; each is kept in the database as a found day is (cache, ns "mbday").
using System.Text.Json.Nodes;
using Mandarin.Server.Identify;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Extras;

using Js = Mandarin.Server.Tags.Js;

internal sealed partial class ReleaseDays
{
    /* [day] if it is of [al]'s year and more precise than the date [al] has; else none. */
    internal static string? Fits(Album al, string? day)
    {
        if (string.IsNullOrEmpty(day) || al.Year is not { } y || y == 0) return null;
        var ys = YearText(al);
        return day.StartsWith(ys, StringComparison.Ordinal) && day.Length > (al.Date ?? ys).Length ? day : null;
    }

    /* Each album's release group as its tags name it, or as Identify's applied match does, and that match's day. */
    private static Dictionary<string, (string? Group, string? Day)> Ids()
    {
        var outMap = new Dictionary<string, (string?, string?)>();
        using var c = Db.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = @"SELECT a.key, a.mb_group, m.candidate FROM albums a
                              LEFT JOIN album_matches m ON m.key = a.key AND m.status = 'applied'
                             WHERE a.mb_group IS NOT NULL OR m.candidate IS NOT NULL";
        using var r = cmd.ExecuteReader();
        while (r.Read())
        {
            string? group = r.IsDBNull(1) ? null : r.GetString(1), day = null;
            if (!r.IsDBNull(2))
            {
                try
                {
                    if (JsonNode.Parse(r.GetString(2)) is JsonObject m)
                    {
                        day = m["date"] is JsonValue d && d.TryGetValue<string>(out var ds) ? ds : null;
                        if (string.IsNullOrEmpty(group) && m["group_mbid"] is JsonValue g && g.TryGetValue<string>(out var gs)) group = gs;
                    }
                }
                catch (System.Text.Json.JsonException) { /* not a match's */ }
            }
            outMap[r.GetString(0)] = (string.IsNullOrEmpty(group) ? null : group, day);
        }
        return outMap;
    }

    /* A title as twins are matched by: folded, without its editions (QueryTitle), "(Live)" and the like kept. */
    private static string TwinTitle(string title) => Normalize(QueryTitle(title));

    /* [al]'s day from its own tags: one of its files read for a day the scan's reading doesn't take. */
    private static string? TagDay(Album al)
    {
        if (al.Service != null) return null;
        using var c = Db.Open();
        var file = Library.Rows(c, "SELECT path FROM tracks WHERE album_id = $1 ORDER BY disc_no, track_no, path LIMIT 1", al.Id).Select(r => r[0] as string).FirstOrDefault();
        return file == null ? null : ReleaseDates.InFile(file).Select(d => Fits(al, d)).FirstOrDefault(d => d != null);
    }

    /* The Qobuz and Tidal albums Mandarin has (kept, or only opened or played) known to the day, by TwinTitle. */
    private static Dictionary<string, List<Album>> Twins(Snapshot s)
    {
        var outMap = new Dictionary<string, List<Album>>();
        foreach (var a in s.ById.Values)
        {
            if (a.Service == null || a.Date is not { Length: >= 10 }) continue;
            var t = TwinTitle(a.Title);
            if (!outMap.TryGetValue(t, out var l)) outMap[t] = l = [];
            l.Add(a);
        }
        return outMap;
    }

    /* [al]'s day from the same album on Qobuz or Tidal: its title and artist, and of its year. */
    private static string? TwinDay(Dictionary<string, List<Album>> twins, Album al) =>
        al.Service != null || !twins.TryGetValue(TwinTitle(al.Title), out var l) ? null
            : l.Where(t => Similar.NamesOverlap(t.Artist, al.Artist)).Select(t => Fits(al, t.Date)).FirstOrDefault(d => d != null);

    /* A release group's first release day, asked of MusicBrainz by its id. */
    private async Task<string?> GroupDay(string mbid)
    {
        var j = await MusicBrainz.Ask(baseUrl, baseUrl + "/release-group/" + Uri.EscapeDataString(mbid) + "?fmt=json", [("User-Agent", userAgent)], 10000);
        return (j as JsObj)?["first-release-date"] is { } d && Js.Truthy(d) ? Js.Str(d) : null;
    }

    /* The days of [list] had without a search, kept. → the albums still wanting one, and how many were found. */
    private async Task<(List<Album> Left, int Found)> Known(Snapshot s, List<Album> list)
    {
        var ids = Ids();
        var twins = Twins(s);
        var days = new Dictionary<string, string?>();
        var rest = new List<Album>();
        var failures = 0;
        foreach (var al in list)
        {
            ids.TryGetValue(al.Key, out var id);
            var day = TagDay(al) ?? Fits(al, id.Day) ?? TwinDay(twins, al);
            if (day == null && id.Group != null && failures < 3 && !stopped && Ready())
            {
                try { day = Fits(al, await GroupDay(id.Group)); failures = 0; }
                catch (Exception) { failures++; }   // MusicBrainz not answering: the search may yet find it
            }
            if (day != null) days[al.Key] = day; else rest.Add(al);
        }
        if (days.Count > 0) await Keep(list.Where(a => days.ContainsKey(a.Key)).ToList(), days);
        return (rest, days.Count);
    }
}
