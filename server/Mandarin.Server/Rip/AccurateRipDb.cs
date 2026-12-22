// AccurateRipDb.cs — AccurateRip's database asked about a disc (CD-2 of todo.md), and the drive's read offset found
// from it: http://www.accuraterip.com, or where ACCURATERIP_URL says (the tests' own). A disc it doesn't know (404),
// or a database that can't be reached, leaves the rip unverified, never failed.
using Mandarin.Server.Identify;

namespace Mandarin.Server.Rip;

internal static class AccurateRipDb
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };

    private static string Base => Environment.GetEnvironmentVariable("ACCURATERIP_URL") is { Length: > 0 } u ? u : "http://www.accuraterip.com/accuraterip";

    /// <summary>What the database has for each audio track, or null and why there is nothing.</summary>
    public static async Task<(List<AccurateRip.Entry>[]? Entries, string Why)> Fetch(CdToc toc)
    {
        try
        {
            Lookups.Allowed(Base);
            using var r = await Http.GetAsync(AccurateRip.Url(Base, toc));
            if (r.StatusCode == System.Net.HttpStatusCode.NotFound) return (null, "AccurateRip doesn't know the disc");
            if (!r.IsSuccessStatusCode) return (null, $"AccurateRip answered {(int)r.StatusCode}");
            var entries = AccurateRip.Parse(await r.Content.ReadAsByteArrayAsync(), toc.Audio.Count);
            return entries.All(e => e.Count == 0) ? (null, "AccurateRip has no rips of it") : (entries, "");
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or LookupError)
        {
            return (null, "AccurateRip couldn't be reached: " + e.Message);
        }
    }

    /// <summary>
    /// The drive's read offset, in samples, from a track inside the disc (the shortest of up to ten minutes, of those
    /// the database has): where, slid either way, its checksum is one of the database's. Null if none is.
    /// </summary>
    public static int? FindOffset(DiscAudio disc, CdToc toc, List<AccurateRip.Entry>[] entries)
    {
        var tracks = toc.Audio.Count;
        var inner = Enumerable.Range(1, Math.Max(0, tracks - 2))
            .Where(i => entries[i].Count > 0 && disc.Span(i).Length <= 10 * 60 * 44100L)
            .OrderBy(i => disc.Span(i).Length).Take(3);
        foreach (var i in inner)
        {
            var (start, length) = disc.Span(i);
            var stream = new uint[length + 2 * AccurateRip.MaxShift];
            disc.Read(start - AccurateRip.MaxShift, stream);
            if (AccurateRip.FindShift(stream, AccurateRip.MaxShift, (int)length, entries[i]) is { } shift) return shift;
        }
        return null;
    }
}
