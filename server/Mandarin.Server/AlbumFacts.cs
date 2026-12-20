// AlbumFacts.cs — what is said of an album beyond its names (item 206, Rouen's
// Shelf v1.9.67 to v1.9.69-t1, kept when Shelf went with item 653):
//   - the version its title ends with ("Deluxe Edition", "2011 Remaster"),
//     taken off the end part by part while each names an edition —
//     lib/album-version.js splitVersion; anything else in brackets is the
//     record's own and stays (an album's versions, Library.Versions.cs);
//   - a sample rate as people say it (44.1, 96), for a merged copy's
//     description (Scan/MergedCopies.cs).
using System.Globalization;
using System.Text.RegularExpressions;

namespace Mandarin.Server;

internal static partial class AlbumFacts
{
    /* A sample rate as people say it: 44.1, 48, 96, 192. */
    public static string RateShort(long hz)
    {
        var k = hz / 1000.0;
        return Math.Abs(k - Math.Round(k)) < 1e-9 ? ((long)Math.Round(k)).ToString(CultureInfo.InvariantCulture)
            : (Math.Round(k * 10) / 10).ToString(CultureInfo.InvariantCulture);
    }

    // Words that make a trailing part an edition. Whole words, any case. "Live" is a kind, not a version. "Extended" too
    // (item 361): Radical Optimism (Extended), [Extended] and - Extended, versions of Radical Optimism.
    [GeneratedRegex(@"\b(deluxe|edition|editions|remaster|remastered|remasters|remastering|expanded|extended|anniversary|limited|special|collector'?s|bonus|reissue|reissued|version|mono|stereo|legacy|centenary|definitive|super|box\s+set|hi-?res|24[- ]?bit|bit|mqa|sacd|vinyl)\b", RegexOptions.IgnoreCase)]
    private static partial Regex VersionWords();
    [GeneratedRegex(@"\s*(?:\(([^()]*)\)|\[([^\[\]]*)\])\s*$")] private static partial Regex Bracketed();
    [GeneratedRegex(@"\s+[-–—]\s+([^-–—]+)$")] private static partial Regex Dashed();

    /* The title without its version, and the version ("Deluxe Edition · Remastered"), when the title ends with one:
       a trailing (…), […] or " - …" naming an edition, up to four of them; null when it names none, or is only one. */
    public static (string Base, string Version)? SplitVersion(string? title)
    {
        var rest = (title ?? "").Trim();
        var parts = new List<string>();
        for (int k = 0; k < 4; k++)
        {
            var m = Bracketed().Match(rest);
            if (!m.Success) m = Dashed().Match(rest);
            if (!m.Success) break;
            var inner = (m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value).Trim();
            if (inner.Length == 0 || !VersionWords().IsMatch(inner)) break;
            parts.Insert(0, inner);
            rest = rest[..m.Index].Trim();
        }
        return parts.Count == 0 || rest.Length == 0 ? null : (rest, string.Join(" · ", parts));
    }
}
