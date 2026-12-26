// ImportProgress.cs — an import's progress, said while it runs, and the library filled as it goes (bug list item 594).
// The owner's 17,631 saved Spotify albums took 47 minutes to bring in: 353 pages of the saved list read two seconds
// apart, then each album written. Nothing said how far it was ("Bringing your Spotify albums into the library…" for
// the whole of it), and nothing was on the walls until the very end, so it looked as if nothing was happening. Now the
// status says where it is: the list being read (its albums so far, of how many), then the albums being brought in (so
// many of so many); and the library is told every couple of minutes while albums come in, so the walls fill as it goes.
using Mandarin.Server.Tags;

namespace Mandarin.Server.Services;

using static ServiceHttp;

internal abstract partial class Catalogue
{
    /// <summary>How often the library is told of an import's albums while it runs, ms (the tests' "service_told_ms").</summary>
    public static double ToldEveryMs { get; set; } = 120_000;

    /* Where an import is: "reading" (the list: albums so far, of how many; 0 while it isn't known) or "bringing". */
    private sealed record Progress(string Phase, int Done, int Of);
    private volatile Progress? progressNow;
    private double toldAt;

    /// <summary>The list of what is wanted being read: [done] albums so far, of [of] (0 when not yet known).</summary>
    protected void Reading(int done, int of) => progressNow = new Progress("reading", done, of);

    /* An album brought in, [done] of [of]: said, and the library told once ToldEveryMs has passed since it last was. */
    private async Task Brought(double done, int of)
    {
        progressNow = new Progress("bringing", (int)done, of);
        if (toldAt == 0) toldAt = NowMs();
        if (NowMs() - toldAt < ToldEveryMs) return;
        toldAt = NowMs();
        await Changed();
    }

    /* An import begun or ended: nothing said, the library's telling counted from now. */
    private void ProgressReset() { progressNow = null; toldAt = 0; }

    /* The status's "progress" ({ phase, done, of }) while an import runs. */
    private void ProgressInto(JsObj o)
    {
        if (progressNow is { } p) o["progress"] = Obj(("phase", p.Phase), ("done", (double)p.Done), ("of", (double)p.Of));
    }
}
