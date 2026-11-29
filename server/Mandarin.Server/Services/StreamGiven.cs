// StreamGiven.cs — what a Qobuz or Tidal stream really was when it was fetched, and whether it was passed on as it came
// (item 561). A device's plan is made before the service is asked, from what its lists say of the track ("hi-res"),
// and the service may give something else (Tidal gave CD for every hi-res ask of a sign-in by the link and code): the
// signal path said the list's format as the source, and a stream copied untouched as converted (amber, no "as it is").
// Now it says what came, and as it came, or what it was converted from.
using System.Collections.Concurrent;

namespace Mandarin.Server.Services;

internal static class StreamGiven
{
    /* The stream a track was given at, and whether it went on to the device as it came. */
    internal sealed record Given(double Rate, double Bits, bool Copied);

    // Kept by the track and by whether its run was promised a rate (hq): a promised run converts what came below it, one
    // as it is copies it, and the two of one track can be made at once (one played, the other made ready) — the one a
    // device reads is said, never whichever was made last (item 561b).
    private static readonly ConcurrentDictionary<(long, bool), Given> ByTrack = new();

    /* Track [trackId]'s stream as fetched last for a run [promised] a rate or not (made ready ahead, or played). */
    public static void Record(long trackId, bool promised, double rate, double bits, bool copied) => ByTrack[(trackId, promised)] = new Given(rate, bits, copied);

    /* What track [trackId]'s stream was for such a run; null where none has been fetched since the server started. */
    public static Given? Of(long? trackId, bool promised) => trackId is long id && ByTrack.TryGetValue((id, promised), out var g) ? g : null;

    /* What a device is really sent of a streamed track planned at [rate]/[bits]: what came, where it was passed on as it
       came (below the plan: CD where hi-res was listed), else the plan's. */
    public static (double Rate, double Bits) Sent(long? trackId, bool promised, double rate, double bits) =>
        Of(trackId, promised) is { Copied: true } g ? (g.Rate, g.Bits) : (rate, bits);
}
