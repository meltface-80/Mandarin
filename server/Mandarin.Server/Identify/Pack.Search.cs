// Pack.Search.cs — releases found by their title in the MusicBrainz pack (item 560b). The pack carries every release
// now, not only those with a barcode, and each one by its title's words (tools/mbpack/words.js: folded, sorted, each
// once): an album whose files carry no barcode is looked for here first, by its title and artist, as musicbrainz.org's
// search would find it, and the releases come from the pack too (MbPack.Release). musicbrainz.org's one request a
// second is the whole server's, and a library being identified kept it too busy to answer (503) all night. What the
// pack doesn't have (a release added since its dump, a title written otherwise) is still asked of musicbrainz.org,
// and so is the loose search (the title's words in any order, with others besides), which the pack can't answer.
using System.Text;
using System.Text.RegularExpressions;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Identify;

using Js = Mandarin.Server.Tags.Js;

internal sealed partial class MbPack
{
    // The most rows read for one title: "Greatest Hits" is thousands of releases, and the nearest by tracks are wanted.
    private const int SearchRows = 2000;

    [GeneratedRegex(@"\p{M}+")] private static partial Regex Marks();
    [GeneratedRegex(@"[^\p{L}\p{N}]+")] private static partial Regex NotWord();

    /* The key of a title as tools/mbpack/words.js makes it: its words, folded and sorted, each once; "" for none. */
    public static string WordsKey(object? title)
    {
        var s = Js.IsNullish(title) ? "" : Js.Str(title);
        var folded = Marks().Replace(s.Normalize(NormalizationForm.FormKD), "").ToLowerInvariant();
        var words = NotWord().Split(folded).Where(w => w.Length > 0).Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal);
        return string.Join(' ', words);
    }

    /* Whether this pack can be searched by title (one built before item 560b can't). */
    public bool Searchable => Js.Truthy(Meta("title_index"));

    /*
     * Releases titled [title] (its words, in any order and case) and, where [artist] is given, credited to it (its
     * words all in the credit, or the credit's in it): as MusicBrainz.Search gives them, its nearest-first left to the
     * caller. null where the pack can't be searched.
     */
    public List<JsObj>? Search(object? title, object? artist)
    {
        if (!Searchable) return null;
        var key = WordsKey(title);
        if (key.Length == 0) return [];
        var by = Js.Truthy(artist) ? WordsKey(artist).Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet(StringComparer.Ordinal) : null;
        const string sql = @"SELECT r.gid, r.title, r.artist, r.tracks, r.date, g.first FROM title_words w JOIN releases r ON r.id = w.rel
                               LEFT JOIN groups g ON g.id = r.grp WHERE w.key = $1 LIMIT $2";
        var found = new List<JsObj>();
        foreach (var r in Query(sql, key, SearchRows))
        {
            double score = 100;
            if (by != null)
            {
                var credit = WordsKey(r[2]).Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet(StringComparer.Ordinal);
                if (credit.SetEquals(by)) score = 100;
                else if (credit.IsSupersetOf(by) || (credit.Count > 0 && by.IsSupersetOf(credit))) score = 90;
                else continue;
            }
            var o = new JsObj();
            o["mbid"] = GidText(r[0]);
            o["title"] = Or(r[1], "");
            o["artist"] = Or(r[2], "");
            o["year"] = YearOf(Js.Truthy(r[5]) ? r[5] : r[4]);
            o["track_count"] = Length(r[3]);
            o["score"] = score;
            found.Add(o);
        }
        return found;
    }

    /*
     * The releases of the release group [mbid] (its other pressings), as MusicBrainz.GroupReleases gives them; null
     * where the pack can't say them all: one of the releases with a barcode alone, or a group it doesn't have.
     */
    public List<JsObj>? GroupReleases(object? mbid)
    {
        if (Js.Str(Meta("barcodes_only")) != "0" || GidBlob(mbid) is not { } b) return null;
        var group = Query("SELECT id FROM groups WHERE gid = $1", b);
        if (group.Count == 0) return null;
        return Query("SELECT gid, title, date, tracks FROM releases WHERE grp = $1", group[0][0]!).Select(r =>
        {
            var o = new JsObj();
            o["mbid"] = GidText(r[0]);
            o["title"] = Or(r[1], "");
            o["date"] = DateText(r[2]) ?? "";
            o["track_count"] = Length(r[3]);
            o["score"] = 0.0;
            return o;
        }).ToList();
    }
}

/* Searches: the pack's first (item 560b), musicbrainz.org's where it can't answer, or found nothing. */
internal sealed partial class PackFirst
{
    public int PackSearches;

    public async Task<List<JsObj>> Search(object? title, object? artist, object? tracks = null, double limit = 10, bool loose = false)
    {
        if (!loose && Pack is { } k && k.Search(title, artist) is { Count: > 0 } found)
        {
            Interlocked.Increment(ref PackSearches);
            return found;
        }
        return await Mb.Search(title, artist, tracks, limit, loose);
    }

    /* A record's other pressings: the pack's, where it has every release; else musicbrainz.org's. */
    public async Task<List<JsObj>> GroupReleases(object? mbid) => Pack?.GroupReleases(mbid) ?? await Mb.GroupReleases(mbid);
}
