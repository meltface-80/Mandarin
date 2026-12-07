// PickBuild.cs — today's Smart Picks made (item 550), Rouen's buildSmartPicksFor: your listening (PickListening: whole
// albums played, tracks played on their own) scores the library's artists (PickSeeds) as Tune says (PickTune); 24 seeds
// are chosen; ListenBrainz gives each seed's similar artists (PickSources); those you own, the famous, the ones you said
// Not for me to and the ones shown in the last 120 days are left out; the rest ranked by Adventure and dealt across the
// seeds (PickRank); the first five found on Qobuz or Tidal (PickResolve, 40 tried at most) are the picks, each with the
// sentence that says why, and the build's Why these picks kept beside them. Where each goes is Settings' (smartPicksDest):
// Library (favourited, so in the library), Listen later (favourited and on Listen later: a Qobuz or Tidal album is in the
// library only as a favourite), or Ask (left on the Smart Picks screen to add). A rebuild after Tune never adds.
using System.Globalization;
using Mandarin.Server.Scan;
using Mandarin.Server.Services;
using Mandarin.Server.Tags;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Extras;

using Js = Mandarin.Server.Tags.Js;

internal static class PickBuild
{
    public const int Seeds = 24, Pool = 150, Picks = 5, MaxTries = 40, SeenDays = 120;
    private const double Day = 86400000;
    public static readonly string[] Dests = ["library", "later", "ask"];

    public static string Canon(string name) => Names.ArtistKey(name);
    private static double NowMs => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    /** The tables: the day's picks (any album, on any service) and the artists shown, for 120 days. */
    public static void Ensure(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = @"CREATE TABLE IF NOT EXISTS smart_daily (day TEXT, rank INTEGER, artist TEXT, canon TEXT, mbid TEXT, service TEXT, album TEXT,
            title TEXT, image TEXT, reason TEXT, seeds TEXT, PRIMARY KEY(day, rank));
          CREATE TABLE IF NOT EXISTS smart_seen (canon TEXT PRIMARY KEY, ts INTEGER);";
        cmd.ExecuteNonQuery();
    }

    /** Today's build tried already, whatever it found. */
    /**
     * Whether today has been tried: built (true), or a build stopped by ListenBrainz or MusicBrainz not answering, which
     * is tried again once [RetryMs] has gone (its time kept), by the next look or the timer (item 557).
     */
    public static bool Tried(string day) => Taste.CacheGet("smart-built", day, 2 * Day) switch { true => true, double at => NowMs < at, _ => false };
    private const double RetryMs = 15 * 60000;

    /** Today's build stopped by a source not answering: said, and tried again in a while. */
    private static void Stopped(string day, string why, Action<string> log)
    {
        Taste.CachePut("smart-built", day, NowMs + RetryMs);
        log($"[smart] {why}: no picks made, tried again in {RetryMs / 60000} min");
    }

    public static PickTune.Tune Tune(Action<string>? log = null) => PickTune.Load(SavedSettings.Setting("smartPicksTune") is Undef ? null : SavedSettings.Setting("smartPicksTune"), Canon, log);
    public static string Dest() => SavedSettings.Setting("smartPicksDest") is string d && Dests.Contains(d) ? d : "ask";

    public sealed record Row(int Rank, string Artist, string Canon, string Service, string Album, string Title, string? Image, string Reason, List<string> SeedNames);

    public static List<Row> Read(string day)
    {
        var rows = new List<Row>();
        using var c = Db.Open();
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT rank, artist, canon, service, album, title, image, reason, seeds FROM smart_daily WHERE day = $d ORDER BY rank";
        cmd.Parameters.AddWithValue("$d", day);
        using var r = cmd.ExecuteReader();
        string S(int i) => r.IsDBNull(i) ? "" : Convert.ToString(r.GetValue(i), CultureInfo.InvariantCulture) ?? "";
        while (r.Read())
            rows.Add(new Row(r.GetInt32(0), S(1), S(2), S(3), S(4), S(5), r.IsDBNull(6) ? null : S(6), S(7),
                (JsJson.Parse(S(8) is { Length: > 0 } j ? j : "[]") as List<object?> ?? []).Select(x => Js.Str(x)).ToList()));
        return rows;
    }

    /** The library as the seeds see it, and the plays. */
    private static (List<PickSeeds.PAlbum> Albums, List<PickSeeds.AlbumPlay> AlbumPlays, List<PickSeeds.TrackPlay> TrackPlays) Listening(Snapshot s)
    {
        PickSeeds.Credit[] Credits(Album al) => al.ArtistNames.Select(n => new PickSeeds.Credit(Canon(n.Name), n.Name)).Where(c => c.Canon.Length > 0).ToArray();
        var albums = s.Albums.Select(al => new PickSeeds.PAlbum(al.Id.ToString(CultureInfo.InvariantCulture), al.Title, Credits(al), [.. al.Genres], al.Year)).ToList();
        var tracks = new Dictionary<long, List<long>>();
        var plays = new List<(PickListening.Play P, string Artist)>();
        using (var c = Db.Open())
        {
            using (var cmd = c.CreateCommand())
            {
                cmd.CommandText = "SELECT album_id, id FROM tracks";
                using var r = cmd.ExecuteReader();
                while (r.Read()) { var a = r.GetInt64(0); if (!tracks.TryGetValue(a, out var l)) tracks[a] = l = []; l.Add(r.GetInt64(1)); }
            }
            // Every play counts (an old one half), so all are read: by time, a page at a time (PickListening.ByTime).
            plays.AddRange(PickListening.ByTime((at, size) =>
            {
                using var cmd = c.CreateCommand();
                cmd.CommandText = "SELECT rowid, album_id, track_id, zone, ts, artist FROM plays WHERE ts >= $t ORDER BY ts LIMIT $n";
                cmd.Parameters.AddWithValue("$t", at);
                cmd.Parameters.AddWithValue("$n", size);
                var page = new List<(long Row, double Ts, (PickListening.Play P, string Artist) Item)>();
                using var r = cmd.ExecuteReader();
                while (r.Read())
                    page.Add((r.GetInt64(0), r.GetDouble(4), (new PickListening.Play(r.IsDBNull(1) ? null : r.GetInt64(1), r.IsDBNull(2) ? null : r.GetInt64(2), r.IsDBNull(3) ? "" : r.GetString(3), r.GetDouble(4)),
                        r.IsDBNull(5) ? "" : Convert.ToString(r.GetValue(5), CultureInfo.InvariantCulture) ?? "")));
                return page;
            }));
        }
        IReadOnlyCollection<long> Of(long id) => tracks.TryGetValue(id, out var l) ? l : [];
        var albumPlays = PickListening.AlbumPlays(plays.Select(x => x.P), Of)
            .Select(p => new PickSeeds.AlbumPlay(p.AlbumId.ToString(CultureInfo.InvariantCulture), p.Ts)).ToList();
        var artistOf = plays.GroupBy(x => x.P).ToDictionary(g => g.Key, g => g.First().Artist);
        var trackPlays = PickListening.TracksAlone(plays.Select(x => x.P).ToList()).Select(p =>
        {
            var al = p.AlbumId is long id ? s.Find(id) : null;
            var who = al != null ? Credits(al) : [new PickSeeds.Credit(Canon(artistOf[p]), artistOf[p])];
            return new PickSeeds.TrackPlay(al?.Id.ToString(CultureInfo.InvariantCulture), who, p.Ts);
        }).ToList();
        return (albums, albumPlays, trackPlays);
    }

    /** Each genre's and decade's part of your listening untuned (0–1), most first: what the Tune sheet offers. */
    public static (List<(string Name, double Share)> Genres, List<(string Name, double Share)> Decades) Shares(Snapshot s)
    {
        var (albums, albumPlays, trackPlays) = Listening(s);
        var scored = PickSeeds.Score(albums, albumPlays, trackPlays, new HashSet<string>(), NowMs).Values.Where(r => r.Score > 0).ToList();
        static List<(string, double)> Norm(IEnumerable<KeyValuePair<string, double>> xs)
        {
            var sum = new Dictionary<string, double>();
            foreach (var (k, v) in xs) sum[k] = sum.GetValueOrDefault(k) + v;
            var total = sum.Values.Sum();
            return total <= 0 ? [] : [.. sum.OrderByDescending(e => e.Value).ThenBy(e => e.Key, StringComparer.Ordinal).Select(e => (e.Key, e.Value / total))];
        }
        return (Norm(scored.SelectMany(r => r.Share)), Norm(scored.SelectMany(r => r.Decades)));
    }

    private static HashSet<string> Set(string sql, params (string, object)[] ps)
    {
        var set = new HashSet<string>(StringComparer.Ordinal);
        using var c = Db.Open();
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = sql;
        foreach (var (k, v) in ps) cmd.Parameters.AddWithValue(k, v);
        using var r = cmd.ExecuteReader();
        while (r.Read()) for (var i = 0; i < r.FieldCount; i++) if (!r.IsDBNull(i)) set.Add(Canon(r.GetString(i)));
        return set;
    }

    /**
     * Today's picks made. [askOnly]: a rebuild after Tune, shown and never added. What it found is kept even when a
     * service stops it part way. The build's numbers are logged.
     */
    public static async Task Run(Snapshot s, string day, PickSources src, Func<string, Catalogue?> catalogueOf, bool askOnly, Action<string> log)
    {
        // Neither Qobuz nor Tidal signed in (a library scanned before either was): nothing asked, and the day not kept, so
        // signing in to one makes it (Taste.AfterSignIn; item 558).
        var services = PickResolve.Services(catalogueOf, Discography.Default());
        if (services.Count == 0)
        {
            Taste.CachePut("smart-built", day, false);
            log("[smart] no picks: Smart Picks finds its albums on Qobuz or Tidal, and neither is signed in");
            return;
        }
        // Tried (Rouen's built:<day>): an empty day isn't made again on every look at it; one its sources didn't answer for
        // is tried again in a while (Stopped), until one is built.
        Taste.CachePut("smart-built", day, NowMs + RetryMs);
        var tune = Tune(log);
        var hubs = await src.Hubs(Canon);
        if (hubs.Count == 0) { Stopped(day, "ListenBrainz's chart of famous artists didn't come", log); return; }
        var (albums, albumPlays, trackPlays) = Listening(s);
        var picked = Read(day).Concat(Enumerable.Range(1, 30).SelectMany(i => Read(Taste.DayKey(DateTime.Now.AddDays(-i)))))
            .Select(r => s.ById.Values.FirstOrDefault(a => a.Key == r.Service + ":" + r.Album)?.Id.ToString(CultureInfo.InvariantCulture)).OfType<string>().ToHashSet();
        var scored = PickSeeds.Score(albums, albumPlays, trackPlays, hubs, NowMs, picked, tune.HalfLifeDays);
        var chosen = PickSeeds.Choose(scored, Seeds, PickTune.SeedTune(tune));
        var mbidOf = new Dictionary<string, string>();
        var noMbid = new List<string>();
        string? resting = null;
        // The ids the library holds first: MusicBrainz asked only for the artists it can't place (item 559).
        var known = PickKnown.Mbids(s, Canon);
        int fromLibrary = 0, fromPack = 0, fromKept = 0, fromListenBrainz = 0, fromMusicBrainz = 0;
        var pack = Jobs.Packs?.Get();
        foreach (var seed in chosen.Seeds)
        {
            if (known.TryGetValue(seed.S.Canon, out var own)) { mbidOf[own] = seed.S.Name; fromLibrary++; continue; }
            // The MusicBrainz pack's (item 560): by the barcodes of the artist's albums (a Qobuz or Tidal one's too), else its name.
            if (pack != null && (PickKnown.ByBarcode(seed.S.Name, pack) ?? pack.ArtistByName(seed.S.Name)?.Mbid) is { } packed)
            { mbidOf[packed] = seed.S.Name; fromPack++; continue; }
            if (src.KeptMbid(seed.S.Name, Canon) is { } kept) { mbidOf[kept] = seed.S.Name; fromKept++; continue; }
            // ListenBrainz next, by the artist and a track of theirs (item 559): MusicBrainz is the whole server's, and busy.
            if (PickKnown.TrackOf(seed.S.Name) is { } track && await src.MbidFromListenBrainz(seed.S.Name, track, Canon) is { } heard)
            { mbidOf[heard] = seed.S.Name; fromListenBrainz++; continue; }
            // MusicBrainz resting (or down): the rest aren't asked, each would be turned away; those found go on (item 557).
            if (resting != null) { noMbid.Add(seed.S.Name); continue; }
            try { if (await src.Mbid(seed.S.Name, Canon) is { } id) { mbidOf[id] = seed.S.Name; fromMusicBrainz++; } else noMbid.Add(seed.S.Name); }
            catch (PickSources.Unavailable e) { resting = e.Message; noMbid.Add(seed.S.Name); }
        }
        log($"[smart] the starting artists' MusicBrainz ids: {fromLibrary} from the library, {fromPack} from the MusicBrainz pack, {fromKept} kept from before, {fromListenBrainz} from ListenBrainz, {fromMusicBrainz} from MusicBrainz, {noMbid.Count} not found");
        if (resting != null && mbidOf.Count == 0 && chosen.Seeds.Count > 0) { Stopped(day, "MusicBrainz didn't answer (" + resting + ")", log); return; }
        if (resting != null) log($"[smart] MusicBrainz stopped answering ({resting}): going on with the {mbidOf.Count} artists found");
        Taste.CachePut("smart-built", day, true);
        var rows = await src.Similar([.. mbidOf.Keys]);
        var library = s.Albums.SelectMany(a => a.ArtistNames.Select(n => Canon(n.Name))).ToHashSet();
        var blocked = Set("SELECT canon, artist FROM smart_blocks");
        var seen = Set("SELECT canon FROM smart_seen WHERE ts >= $t", ("$t", NowMs - SeenDays * Day));
        var cands = PickRank.Collect(rows, mbidOf, Canon).Where(c => !PickRank.Excluded(c.Canon, library, hubs, blocked, seen));
        var pool = PickRank.Diversify(PickRank.Rank(cands, tune.Adventure)).Take(Pool).ToList();
        var made = new List<Row>();
        var tried = 0;
        var ask = new Ask(null);
        foreach (var c in pool)
        {
            if (made.Count >= Picks || tried >= MaxTries) break;
            if (made.Any(m => m.Canon == c.Canon)) continue;
            tried++;
            PickResolve.Found? f;
            try { f = await PickResolve.Find(c.Name, services, ask); }
            catch (PickResolve.TooMany e) { log("[smart] " + e.Message + ": the picks found so far kept"); break; }
            if (f == null) continue;
            made.Add(new Row(made.Count, c.Name, c.Canon, f.Service, f.Id, f.Title, f.Image, PickRank.Reason(c.SeedNames), c.SeedNames));
        }
        // A rebuild that finds none new (each artist shown is kept out for 120 days) keeps today's, and their Why.
        if (made.Count > 0 || Read(day).Count == 0)
        {
            Keep(day, made);
            Taste.CachePut("smart-why", "why", PickWhy.Of(day, chosen, noMbid, NowMs, tune, made));
        }
        log($"[smart] {day}: {made.Count} picks from {chosen.Seeds.Count} seed artists ({mbidOf.Count} found on MusicBrainz), {pool.Count} candidates, {tried} looked for");
        if (!askOnly) await Send(made, catalogueOf, Dest(), log);
    }

    private static void Keep(string day, List<Row> made)
    {
        using var c = Db.Open();
        Ensure(c);
        using var tx = c.BeginTransaction();
        void Exec(string sql, params (string, object?)[] ps)
        {
            using var cmd = c.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = sql;
            foreach (var (k, v) in ps) cmd.Parameters.AddWithValue(k, v ?? DBNull.Value);
            cmd.ExecuteNonQuery();
        }
        Exec("DELETE FROM smart_daily WHERE day = $d", ("$d", day));
        foreach (var m in made)
        {
            Exec("INSERT INTO smart_daily(day, rank, artist, canon, mbid, service, album, title, image, reason, seeds) VALUES($d, $r, $a, $c, NULL, $s, $al, $t, $i, $why, $seeds)",
                ("$d", day), ("$r", m.Rank), ("$a", m.Artist), ("$c", m.Canon), ("$s", m.Service), ("$al", m.Album), ("$t", m.Title), ("$i", m.Image), ("$why", m.Reason),
                ("$seeds", Js.Json(m.SeedNames.Select(x => (object?)x).ToList())));
            Exec("INSERT INTO smart_seen(canon, ts) VALUES($c, $t) ON CONFLICT(canon) DO UPDATE SET ts = excluded.ts", ("$c", m.Canon), ("$t", NowMs));
        }
        Exec("DELETE FROM smart_daily WHERE day < $d", ("$d", Taste.DayKey(DateTime.Now.AddDays(-31))));
        tx.Commit();
    }

    /** Each pick where Settings sends it: Library and Listen later favourite it (so it is in the library); Listen later marks it too. */
    private static async Task Send(List<Row> made, Func<string, Catalogue?> catalogueOf, string dest, Action<string> log)
    {
        if (dest == "ask") return;
        foreach (var m in made)
        {
            if (catalogueOf(m.Service) is not { } svc) continue;
            try
            {
                await svc.SetFavouriteThere(m.Album, true);
                await svc.SetFavouriteHere(m.Album, true);
                if (dest == "later")
                {
                    using var c = Db.Open();
                    using var cmd = c.CreateCommand();
                    cmd.CommandText = "INSERT INTO listen_later(key, added_at) VALUES($k, $t) ON CONFLICT(key) DO NOTHING";
                    cmd.Parameters.AddWithValue("$k", svc.Key + m.Album);
                    cmd.Parameters.AddWithValue("$t", NowMs);
                    cmd.ExecuteNonQuery();
                }
            }
            catch (Exception e) { log($"[smart] {m.Artist} — {m.Title} not added to {svc.Name}: {e.Message}"); }
        }
    }
}
