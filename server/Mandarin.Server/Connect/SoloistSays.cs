// SoloistSays.cs — what Soloist says while it isn't signed in, put in Mandarin's log (bug list item 705). Choosing
// Mandarin in the Spotify app's devices did nothing on a fresh Mandarin OS, and Mandarin's log couldn't say why: it
// kept only Soloist's errors and warnings, its every other line went to soloist.log alone, which a box with no login
// can't hand over. Until Soloist is signed in, each line it says (the Spotify app reaching it, its sign-in) is logged
// too, up to Most a run, any account a line names hidden (user, username, userName); once signed in, only errors again.
using System.Text.RegularExpressions;

namespace Mandarin.Server.Connect;

internal static partial class SoloistSays
{
    /* The most of Soloist's lines one run logs before it is signed in. */
    public const int Most = 200;

    /* [line] as logged, its account hidden. */
    public static string Hidden(string line) => Account().Replace(line, "$1" + Diagnostics.Withheld);

    [GeneratedRegex(@"(\buser(?:_?name)?\b[""']?\s*[=:]\s*[""']?)[^\s""',}]+", RegexOptions.IgnoreCase)]
    private static partial Regex Account();
}
