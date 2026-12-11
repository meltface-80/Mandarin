// ReleaseDates.cs — a track's release date from its tags (was TagReader.ReleaseDateOf; bug list item 613): the
// original release's year, refined to the month or day by any tag of that same year: ORIGINALDATE, DATE,
// RELEASEDATE (ID3's TDRL, MP4's and Vorbis's RELEASEDATE), and ID3v2.3's TYER with its TDAT (the day as DDMM).
// A remaster's day never lands on the original's year.
namespace Mandarin.Server.Tags;

internal static class ReleaseDates
{
    /* The year and the most precise date of it the tags [c] (a file's common tags) give; none without a year. */
    internal static (object? Year, object? Date) Of(JsObj c)
    {
        var year = TagReader.YearOf(c["originaldate"]) ?? TagReader.YearOf(c["originalyear"]) ?? TagReader.YearOf(c["date"]) ?? TagReader.YearOf(c["year"]);
        if (year is not double y) return (null, null);
        var ys = Js.Num(y);
        var date = ys;
        foreach (var v in new[] { c["originaldate"], c["date"], c["releasedate"], WithDay(c) })
        {
            var d = TagReader.DateOf(v);
            if (d is not null && d.StartsWith(ys, StringComparison.Ordinal) && d.Length > date.Length) date = d;
        }
        return (y, date);
    }

    /* ID3v2.3's day: TDAT's DDMM on the year TYER (or the date) gives, as YYYY-MM-DD (DateOf checks it can be); else none. */
    private static string? WithDay(JsObj c)
    {
        var t = Js.IsNullish(c["tdat"]) || c["tdat"] is Undef ? "" : Js.Trim(Js.Str(c["tdat"]));
        if (t.Length != 4 || !t.All(char.IsAsciiDigit)) return null;
        if ((TagReader.YearOf(c["year"]) ?? TagReader.YearOf(c["date"])) is not double y) return null;
        return $"{Js.Num(y)}-{t[2..]}-{t[..2]}";
    }
}
