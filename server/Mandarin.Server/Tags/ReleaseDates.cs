// ReleaseDates.cs — an album's day from its own tags (bug list item 613), where the scan's reading has only its year.
// The scan reads a file's date as music-metadata did (TagReader.ReleaseDateOf), which misses a day written in ways it
// never read: ID3v2.3's TYER with TDAT (the day as DDMM), RELEASEDATE (ID3's TDRL, Vorbis's and MP4's own), and dates
// written short (2024-3-1). The release-days pass (Extras/ReleaseDays.Sources.cs) reads them here from one of the
// album's files and keeps the day with the days found elsewhere; the scan's own reading is left as it was.
using System.Globalization;
using System.Text.RegularExpressions;

namespace Mandarin.Server.Tags;

internal static partial class ReleaseDates
{
    // A whole day: 2024-03-01, 2024-3-1, 2024/3/1 or 2024.3.1, with a time after it or none.
    [GeneratedRegex(@"^([0-9]{4})[-/.]([0-9]{1,2})[-/.]([0-9]{1,2})(?:[T ][^\n\r]*)?\z", RegexOptions.CultureInvariant)]
    private static partial Regex WholeDay();

    /* [v] as YYYY-MM-DD where it names a day that can be; else none. */
    internal static string? DayOf(string? v)
    {
        var m = WholeDay().Match((v ?? "").Trim());
        if (!m.Success) return null;
        int y = int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture), mo = int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture),
            d = int.Parse(m.Groups[3].Value, CultureInfo.InvariantCulture);
        return y >= 1 && mo is >= 1 and <= 12 && d >= 1 && d <= DateTime.DaysInMonth(y, mo) ? $"{y:D4}-{mo:D2}-{d:D2}" : null;
    }

    /* ID3v2.3's day: TDAT's DDMM on the year [year] gives; else none. */
    internal static string? WithTdat(string? tdat, string? year)
    {
        var t = (tdat ?? "").Trim();
        var y = TagReader.YearOf(year);
        return t.Length == 4 && t.All(char.IsAsciiDigit) && y is double yy ? DayOf($"{Js.Num(yy)}-{t[2..]}-{t[..2]}") : null;
    }

    /* Every whole day [file]'s tags give, the original release's first; none where it can't be read. */
    internal static List<string> InFile(string file)
    {
        var days = new List<string>();
        try
        {
            var md = TagReader.ParseFile(file);
            var c = md.Common;
            var tags = TagReader.AllTags(md);
            string? Common(string k) => Js.IsNullish(c[k]) || c[k] is Undef ? null : Js.Str(c[k]);
            string? Native(string k) => tags[k] is List<object?> l && l.Count > 0 && !Js.IsNullish(l[0]) ? Js.Str(l[0]) : null;
            var year = Native("TYER") ?? Common("year") ?? Common("date");
            foreach (var v in new[] { DayOf(Common("originaldate")), DayOf(Common("date")), DayOf(Common("releasedate")), DayOf(Native("RELEASEDATE")),
                                      WithTdat(Native("TDAT"), year) })
                if (v != null && !days.Contains(v)) days.Add(v);
        }
        catch (Exception) { /* not read: no day from it */ }
        return days;
    }
}
