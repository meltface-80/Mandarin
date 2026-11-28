// PickListening.cs — what Smart Picks counts as listening (item 550), Rouen's listening runs (runs.js, store.js'
// trackPlaysAlone) worked out from Mandarin's own plays, for Smart Picks alone (Mandarin's other counts are unchanged):
//   an album played   every track of it played in one run of it on one room: its tracks with no other album's between
//                     them, none more than 12 hours after the last. Pauses, a track again and tracks out of order don't end
//                     a run; another album's track, a play of no album, or 12 hours of nothing do. Once every track has
//                     been played the album is played and the run starts again, so twice through counts two.
//   a track alone     a track played with no other track of its album played on its room within 12 hours either side
//                     (a playlist, the radio, shuffle).
// Mandarin's plays carry the album's id and the track's own id, so an album's tracks are its track ids, never matched by
// title. Pure.
namespace Mandarin.Server.Extras;

internal static class PickListening
{
    public sealed record Play(long? AlbumId, long? TrackId, string Zone, double Ts);
    public sealed record AlbumPlayed(long AlbumId, string Zone, double Ts);

    /** Every album played whole, in the order its last track was played. [tracksOf]: an album's track ids (empty: unknown). */
    public static List<AlbumPlayed> AlbumPlays(IEnumerable<Play> plays, Func<long, IReadOnlyCollection<long>> tracksOf)
    {
        var outp = new List<AlbumPlayed>();
        var runs = new Dictionary<string, (long Album, HashSet<long> Heard, double Last)>();
        foreach (var p in plays.OrderBy(x => x.Ts))
        {
            runs.TryGetValue(p.Zone, out var run);
            var has = runs.ContainsKey(p.Zone);
            if (has && (p.AlbumId != run.Album || p.Ts - run.Last > PickSeeds.RunGapMs)) { runs.Remove(p.Zone); has = false; }
            if (p.AlbumId is not long album || p.TrackId is not long track) continue;
            if (!has) run = (album, [], p.Ts);
            run.Last = p.Ts;
            run.Heard.Add(track);
            runs[p.Zone] = run;
            var list = tracksOf(album);
            if (list.Count == 0 || !list.All(run.Heard.Contains)) continue;
            outp.Add(new AlbumPlayed(album, p.Zone, p.Ts));
            runs[p.Zone] = (album, [], p.Ts);
        }
        return outp;
    }

    /** The plays of a track with no other track of its album on its room within 12 hours either side. */
    public static List<Play> TracksAlone(IReadOnlyList<Play> plays)
    {
        var byZoneAlbum = plays.Where(p => p.AlbumId != null).GroupBy(p => (p.Zone, p.AlbumId)).ToDictionary(g => g.Key, g => g.ToList());
        return plays.Where(p =>
        {
            if (p.AlbumId == null) return true;
            return !byZoneAlbum[(p.Zone, p.AlbumId)].Any(o => !ReferenceEquals(o, p) && o.TrackId != p.TrackId && Math.Abs(o.Ts - p.Ts) <= PickSeeds.RunGapMs);
        }).ToList();
    }
}
