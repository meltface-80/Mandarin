// AlbumDates.cs — an album page's dates (bug list item 664): under its cover the original release, the same whichever of
// its versions is shown; after its name, in brackets, the year this version came out, where that isn't the original's.
// GET /api/album gives both on its album:
//   original_date  the original's: the earliest year among its versions, to the day where one of them knows it
//                  ("1959-08-17", else "1959")
//   version_year   this version's own year where it differs: the pressing's year written by hand or its match's
//                  (Library.Versions.cs, ReleaseYear), else for a streamed album the day its service gives it
//                  (a reissue's: Qobuz's 2025 Kind of Blue)
using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    /// <summary>[al]'s original release date and its own year where that differs, onto its page's [album] (item 664).</summary>
    public static void AlbumDates(Snapshot s, Album al, JsonObject album)
    {
        var family = (al.Versions ?? [al.Id]).Select(id => s.ById.TryGetValue(id, out var v) ? v : null).OfType<Album>().Append(al).Distinct().ToList();
        var dated = family.Where(v => v.Year is > 0).ToList();
        if (dated.Count == 0) return;
        var first = dated.Min(v => v.Year!.Value);
        var day = dated.Where(v => v.Year == first).Select(v => v.Date ?? "").Where(d => d.StartsWith(first.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal))
            .OrderByDescending(d => d.Length).FirstOrDefault();
        album["original_date"] = string.IsNullOrEmpty(day) ? first.ToString(CultureInfo.InvariantCulture) : day;
        var own = al.ReleaseYear ?? (al.Service != null ? StreamedYear(al.Id) : null) ?? al.Year;
        if (own is > 0 && own != first) album["version_year"] = own;
    }

    /* A streamed album's year as its service gives it (Services/Rows.cs keeps it in albums.date), whatever the year written over it. */
    private static long? StreamedYear(long id)
    {
        try
        {
            using var c = Db.Open();
            var date = Rows(c, $"SELECT date FROM albums WHERE id = {id}").Select(r => Text(r[0])).FirstOrDefault();
            return date is { Length: >= 4 } && long.TryParse(date[..4], NumberStyles.None, CultureInfo.InvariantCulture, out var y) && y > 0 ? y : null;
        }
        catch (Microsoft.Data.Sqlite.SqliteException) { return null; }
    }
}
