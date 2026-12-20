// UnavailableTracks.cs — a streamed album's tracks the service doesn't stream here (bug list item 669).
//
// Qobuz and Tidal list an album's every track, marking those they won't stream in the account's country
// (Qobuz's streamable: false; Tidal's allowStreaming or streamReady false). Only the ones they stream become
// library rows, so an album with none (the owner's "NOW That's What I Call Christmas") showed no tracks and no
// length, and Play said "Nothing to play", where Qobuz's own app lists them greyed, each "Unavailable". The
// others are now kept aside here (the cache table, <service>-unavailable, by the album's key) whenever the album
// is written, and /api/album gives them as `unavailable` for the page to list greyed in their places.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Services;

using Mandarin.Server.Tags;

internal abstract partial class Catalogue
{
    /*
     * The album's tracks split (item 669): those the service streams ([streams]), each made a track ([norm]), for the
     * library; the others kept aside for the album's page. Written each time the album is, so a track the service
     * streams again leaves the list.
     */
    protected (JsObj Album, List<JsObj> Tracks) Playable(string id, JsObj album, List<object?> tracks, Func<object?, bool> streams, Func<object?, JsObj> norm)
    {
        var all = tracks.Select(t => (Streams: streams(t), Track: norm(t))).ToList();
        var gone = all.Where(x => !x.Streams).Select(x => (object?)new JsObj
        {
            ["title"] = x.Track["title"], ["artist"] = x.Track["artist"], ["track_no"] = x.Track["track_no"],
            ["disc_no"] = x.Track["disc_no"], ["duration"] = x.Track["duration"],
        }).ToList();
        try { Extras.Taste.CachePut(UnavailableTracks.Ns(Id), Key + id, gone); }
        catch (Exception e) { Server.Log($"[{Id}] couldn't keep album {id}'s unavailable tracks: {e.Message}"); }
        return (album, [.. all.Where(x => x.Streams).Select(x => x.Track)]);
    }

    /* A removed album's rows in the tables that name it by its key, and its unavailable tracks (Clean up). */
    private static void ForgetRow(Microsoft.Data.Sqlite.SqliteConnection c, string key)
    {
        foreach (var t in new[] { "album_edits", "favourites", "listen_later", "track_edits" }) Run(c, $"DELETE FROM {t} WHERE key = $k", ("$k", key));
        Run(c, "DELETE FROM cache WHERE key = $k AND ns LIKE '%-unavailable'", ("$k", key));
    }

    /* Signed out: the marks kept and every album's unavailable tracks go. */
    private void ForgetKept(Microsoft.Data.Sqlite.SqliteConnection c)
    {
        Run(c, "DELETE FROM cache WHERE ns = $ns", ("$ns", NsKept));
        Run(c, "DELETE FROM cache WHERE ns = $ns", ("$ns", UnavailableTracks.Ns(Id)));
    }
}

/// <summary>A streamed album's tracks its service doesn't stream here, for /api/album (item 669).</summary>
internal static class UnavailableTracks
{
    /// <summary>
    /// A streamed album with no tracks and nothing kept of why (written before item 669): opened from its service's
    /// browser, it is read from the service again, its unavailable tracks kept with it.
    /// </summary>
    public static bool Unread(Album al)
    {
        if (al.Service == null || al.TrackCount is > 0) return false;
        try { return Extras.Taste.CacheGet(Ns(al.Service), al.Key, 0) is not List<object?>; }
        catch (Exception) { return false; }
    }

    /// <summary>The cache table's namespace for [service]'s.</summary>
    public static string Ns(string service) => service + "-unavailable";

    /// <summary>
    /// The album's tracks its service doesn't stream, in its order ({ title, artist, track_no, disc_no, duration, at }
    /// each, [at] the place in the album's playable tracks ([playable]: each one's disc and number, in order) it goes
    /// before), or null for a local album or one whose every track plays.
    /// </summary>
    public static JsonArray? Of(Album al, IReadOnlyList<(long Disc, long? No)> playable)
    {
        if (al.Service == null) return null;
        object? kept;
        try { kept = Extras.Taste.CacheGet(Ns(al.Service), al.Key, 0); }
        catch (Exception) { return null; }
        if (kept is not List<object?> list || list.Count == 0) return null;
        var out_ = new JsonArray();
        foreach (var t in list)
        {
            var disc = Number(ServiceHttp.P(t, "disc_no")) ?? 1;
            var no = Number(ServiceHttp.P(t, "track_no"));
            out_.Add(new JsonObject
            {
                ["title"] = Js.Str(ServiceHttp.P(t, "title")),
                ["artist"] = Js.Str(ServiceHttp.P(t, "artist")),
                ["track_no"] = no,
                ["disc_no"] = disc,
                ["duration"] = Number(ServiceHttp.P(t, "duration")) ?? 0,
                ["at"] = At(playable, disc, no),
            });
        }
        return out_;
    }

    /* How many of the playable tracks come before disc [disc]'s track [no] (no number: after its disc's). */
    internal static int At(IReadOnlyList<(long Disc, long? No)> playable, long disc, long? no) =>
        playable.Count(p => p.Disc < disc || (p.Disc == disc && (no == null || (p.No ?? long.MaxValue) < no)));

    private static long? Number(object? v) => v is double d && !double.IsNaN(d) ? (long)Math.Round(d) : null;
}
