// PickRank.cs — Smart Picks' candidates (item 550), Rouen's rank.js rule for rule: folded from the similar-artist rows
// (each candidate keeping every seed it was reached from: that count is the distance), ranked by distance from the
// library (Adventure, Tune §5, moving between Far and Close), dealt round-robin over the seeds so one loud seed can't
// take every pick, what excludes one, and the sentence under a pick, built from the chain that produced it so it is
// always true. Pure.
namespace Mandarin.Server.Extras;

internal static class PickRank
{
    /** A similar artist as ListenBrainz gives it, and the seed (its MBID) it came from. */
    public sealed record Row(string Mbid, string Name, double Score, string? Seed);

    public sealed class Candidate
    {
        public string Mbid = "", Name = "", Canon = "";
        public double Score;
        public List<string> Seeds = [], SeedNames = [];
    }

    private static int Ord(string a, string b) => string.CompareOrdinal(a, b);

    /** One entry per candidate, remembering every seed it was reached from, in arrival order (strongest first). */
    public static List<Candidate> Collect(IEnumerable<Row> rows, IReadOnlyDictionary<string, string> seedNameByMbid, Func<string, string> canon)
    {
        var byMbid = new Dictionary<string, Candidate>();
        var order = new List<Candidate>();
        foreach (var r in rows)
        {
            if (string.IsNullOrEmpty(r.Mbid) || string.IsNullOrEmpty(r.Name)) continue;
            var c = canon(r.Name);
            if (c.Length == 0) continue;
            if (!byMbid.TryGetValue(r.Mbid, out var rec)) { byMbid[r.Mbid] = rec = new Candidate { Mbid = r.Mbid, Name = r.Name, Canon = c }; order.Add(rec); }
            if (r.Score > rec.Score) rec.Score = r.Score;
            if (r.Seed != null && !rec.Seeds.Contains(r.Seed))
            {
                rec.Seeds.Add(r.Seed);
                if (seedNameByMbid.TryGetValue(r.Seed, out var sn)) rec.SeedNames.Add(sn);
            }
        }
        return order;
    }

    /**
     * Ranked by distance from the library: Far (stop 4) fewest seeds first then score, Close (stop 0) most seeds first
     * then score; between, each candidate's places in the two blended, Far's weighing stop/4, ties to Far.
     */
    public static List<Candidate> Rank(IEnumerable<Candidate> cands, int adventure = 4)
    {
        var far = cands.ToList();
        far.Sort((a, b) => a.Seeds.Count != b.Seeds.Count ? a.Seeds.Count - b.Seeds.Count : b.Score != a.Score ? b.Score.CompareTo(a.Score) : Ord(a.Canon, b.Canon));
        if (adventure >= 4) return far;
        var close = far.ToList();
        close.Sort((a, b) => b.Seeds.Count != a.Seeds.Count ? b.Seeds.Count - a.Seeds.Count : b.Score != a.Score ? b.Score.CompareTo(a.Score) : Ord(a.Canon, b.Canon));
        if (adventure <= 0) return close;
        var w = adventure / 4.0;
        var atFar = new Dictionary<Candidate, int>();
        for (var i = 0; i < far.Count; i++) atFar[far[i]] = i;
        var atClose = new Dictionary<Candidate, int>();
        for (var i = 0; i < close.Count; i++) atClose[close[i]] = i;
        double Place(Candidate c) => w * atFar[c] + (1 - w) * atClose[c];
        var blended = far.ToList();
        blended.Sort((a, b) => Place(a) != Place(b) ? Place(a).CompareTo(Place(b)) : atFar[a] - atFar[b]);
        return blended;
    }

    /** Dealt round-robin by each candidate's first (strongest) seed: rank order kept within a seed. */
    public static List<Candidate> Diversify(IEnumerable<Candidate> ranked)
    {
        var bySeed = new Dictionary<string, List<Candidate>>();
        var queues = new List<List<Candidate>>();
        foreach (var c in ranked)
        {
            var key = c.Seeds.Count > 0 ? c.Seeds[0] : "";
            if (!bySeed.TryGetValue(key, out var q)) { bySeed[key] = q = []; queues.Add(q); }
            q.Add(c);
        }
        var outp = new List<Candidate>();
        for (var round = 0; ; round++)
        {
            var moved = false;
            foreach (var q in queues) if (round < q.Count) { outp.Add(q[round]); moved = true; }
            if (!moved) break;
        }
        return outp;
    }

    /** Everything a candidate must not be: in the library, famous (the hub chart), Not for me, or shown recently. */
    public static bool Excluded(string canon, ISet<string> library, ISet<string> hubs, ISet<string> blocked, ISet<string> seen) =>
        canon.Length == 0 || library.Contains(canon) || hubs.Contains(canon) || blocked.Contains(canon) || seen.Contains(canon);

    /** The sentence under a pick: "Because you play A", "… A and B", or "Close to what you already listen to". */
    public static string Reason(IReadOnlyList<string> seedNames)
    {
        var names = seedNames.Where(n => !string.IsNullOrEmpty(n)).ToList();
        return names.Count switch
        {
            0 => "Close to what you already listen to",
            1 => "Because you play " + names[0],
            _ => "Because you play " + names[0] + " and " + names[1]
        };
    }
}
