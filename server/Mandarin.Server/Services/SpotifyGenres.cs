// SpotifyGenres.cs — a Spotify album's genres (bug list item 597), on its page and its share card as any album's.
// Spotify gives an album none (its "genres" is always empty), and under its rules of February 2026 an app in
// Development Mode gets no artist's genres either, so every Spotify album was without. Now each one is given its
// artist's: first those the library's own albums of that artist carry (files, Qobuz, Tidal: the most used first, three
// at most), at once and asking no one; else MusicBrainz's for the artist, asked in the background one artist at a
// time in MusicBrainz's slot (Identify/MbSlot.cs: a request a second, shared with the identification), and kept, so
// each artist is asked once (one MusicBrainz knows nothing of, again after a month). The library is told as they come
// in, every so many artists, so the pages fill as it goes. Nothing is written on the album's row: a genre the library
// has is borrowed as the library has it, and given back when it no longer does.
using System.Globalization;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Services;

using static ServiceHttp;
using Js = Mandarin.Server.Tags.Js;

internal static class SpotifyGenres
{
    /// <summary>The cache's namespace MusicBrainz's genres of an artist are kept in: key, the name folded; value, a JSON list.</summary>
    public const string Ns = "artist-genres";
    private const int Most = 3;                        // genres given an album, at most
    private const double Again = 30 * 86400e3;          // an artist MusicBrainz knew nothing of: asked again after a month
    private const int TellEvery = 25;                   // artists found between two tellings of the library

    private static Timer? timer;
    private static int running;

    /// <summary>
    /// Each Spotify album in [all] without genres given its artist's: those the library's other albums of that artist
    /// carry, the most used first, else MusicBrainz's kept for the artist. Called as the library is read ([c] open).
    /// </summary>
    public static void Fill(SqliteConnection c, List<Album> all)
    {
        var bare = all.Where(a => a.Service == "spotify" && a.Genres.Count == 0).ToList();
        if (bare.Count == 0) return;
        var own = OwnGenres(all);
        Dictionary<string, List<string>>? kept = null;
        foreach (var al in bare)
        {
            var k = Names.Fold(al.Artist);
            if (k.Length == 0) continue;
            if (own.TryGetValue(k, out var g)) { al.Genres = [.. g]; continue; }
            kept ??= Kept(c);
            if (kept.TryGetValue(k, out var mb)) al.Genres = [.. mb];
        }
    }

    /* Each artist's genres as the library's own albums (not Spotify's) carry them, by the name folded: the most used first. */
    private static Dictionary<string, List<string>> OwnGenres(List<Album> all)
    {
        var counts = new Dictionary<string, Dictionary<string, int>>(StringComparer.Ordinal);
        foreach (var al in all)
        {
            if (al.Service == "spotify" || al.Genres.Count == 0) continue;
            var k = Names.Fold(al.Artist);
            if (k.Length == 0) continue;
            if (!counts.TryGetValue(k, out var by)) counts[k] = by = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            foreach (var g in al.Genres.Where(g => g.Trim().Length > 0)) by[g.Trim()] = by.GetValueOrDefault(g.Trim()) + 1;
        }
        return counts.ToDictionary(x => x.Key, x => x.Value.OrderByDescending(g => g.Value).ThenBy(g => g.Key, StringComparer.Ordinal).Take(Most).Select(g => g.Key).ToList());
    }

    /* MusicBrainz's genres kept, by the artist's name folded (those it knew nothing of left out). */
    private static Dictionary<string, List<string>> Kept(SqliteConnection c)
    {
        var o = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT key, value FROM cache WHERE ns = $ns";
        cmd.Parameters.AddWithValue("$ns", Ns);
        using var r = cmd.ExecuteReader();
        while (r.Read())
            if (!r.IsDBNull(1) && JsonNode.Parse(r.GetString(1)) is JsonArray a && a.Count > 0)
                o[r.GetString(0)] = a.Select(x => x?.GetValue<string>() ?? "").Where(x => x.Length > 0).ToList();
        return o;
    }

    // ------------------------------------------------------------ MusicBrainz asked, in the background

    /// <summary>The asking started: two minutes after the start, then every ten (the tests' "spotify_genres_ms": both); each time, the artists not yet asked.</summary>
    public static void Start(JsonObject cfg)
    {
        double? set = cfg["spotify_genres_ms"] is JsonValue v && v.TryGetValue<double>(out var ms) && ms > 0 ? ms : null;
        timer?.Dispose();
        timer = new Timer(_ => _ = Run(), null, (long)(set ?? 120_000), (long)(set ?? 600_000));
    }

    /// <summary>The asking stopped.</summary>
    public static void Stop() { timer?.Dispose(); timer = null; }

    /// <summary>One round: each artist wanted asked of MusicBrainz, one at a time; how many were found.</summary>
    public static async Task<int> Run()
    {
        if (!Jobs.Holds("import") || Jobs.Mb is not { } mb || Interlocked.Exchange(ref running, 1) == 1) return 0;
        int found = 0, since = 0;
        try
        {
            foreach (var (key, name) in Wanted())
            {
                List<string> genres;
                try { genres = await Ask(mb, name); }
                catch (Exception e) when (e is not OutOfMemoryException) { Server.Log($"[spotify] genres of {name}: {e.Message}"); break; }
                Keep(key, genres);
                if (genres.Count == 0) continue;
                found++;
                if (++since >= TellEvery) { since = 0; await Library.Tell(new JsonObject { ["services"] = "genres" }); }
            }
            if (since > 0) await Library.Tell(new JsonObject { ["services"] = "genres" });
            if (found > 0) Server.Log($"[spotify] genres from MusicBrainz for {found} artist(s) of your Spotify albums");
        }
        finally { Interlocked.Exchange(ref running, 0); }
        return found;
    }

    /* The artists of the Spotify albums kept whose genres the library has no word of: not on its own albums, never
       asked of MusicBrainz (or a month since it knew nothing). By the name folded, with a name to ask by. */
    private static List<(string Key, string Name)> Wanted()
    {
        using var c = Db.Open();
        var own = new HashSet<string>(StringComparer.Ordinal);
        foreach (var (artist, genres) in Pairs(c, "SELECT artist, genres FROM albums WHERE key NOT LIKE 'spotify:%' AND genres IS NOT NULL AND genres NOT IN ('', '[]')"))
            if (genres.Length > 0) own.Add(Names.Fold(artist));
        var asked = new Dictionary<string, (bool Any, double At)>(StringComparer.Ordinal);
        using (var cmd = c.CreateCommand())
        {
            cmd.CommandText = "SELECT key, value, ts FROM cache WHERE ns = $ns";
            cmd.Parameters.AddWithValue("$ns", Ns);
            using var r = cmd.ExecuteReader();
            while (r.Read()) asked[r.GetString(0)] = (!r.IsDBNull(1) && r.GetString(1) != "[]", r.IsDBNull(2) ? 0 : Convert.ToDouble(r.GetValue(2), CultureInfo.InvariantCulture));
        }
        var o = new List<(string, string)>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var (artist, _) in Pairs(c, "SELECT a.artist, '' FROM albums a JOIN cache k ON k.ns = 'spotify-kept' AND k.key = a.key WHERE a.key LIKE 'spotify:%' ORDER BY a.artist"))
        {
            var k = Names.Fold(artist);
            if (k.Length == 0 || own.Contains(k) || !seen.Add(k)) continue;
            if (asked.TryGetValue(k, out var a) && (a.Any || NowMs() - a.At < Again)) continue;
            o.Add((k, artist));
        }
        return o;
    }

    private static List<(string A, string B)> Pairs(SqliteConnection c, string sql)
    {
        var o = new List<(string, string)>();
        using var cmd = c.CreateCommand();
        cmd.CommandText = sql;
        using var r = cmd.ExecuteReader();
        while (r.Read()) o.Add((r.IsDBNull(0) ? "" : Convert.ToString(r.GetValue(0), CultureInfo.InvariantCulture) ?? "", r.IsDBNull(1) ? "" : Convert.ToString(r.GetValue(1), CultureInfo.InvariantCulture) ?? ""));
        return o;
    }

    /// <summary>
    /// MusicBrainz's genres of the artist named [name]: the artist found by that name (the same name, folded, at a
    /// score of 90 or more), then its genres, the most voted first, three at most, each word capitalised as a library
    /// writes them; none where it has no such artist or no genres of it.
    /// </summary>
    internal static async Task<List<string>> Ask(Identify.MusicBrainz mb, string name)
    {
        var found = await mb.Get("artist/", ("query", $"artist:\"{Identify.MusicBrainz.Quote(name)}\""), ("limit", 5));
        var k = Names.Fold(name);
        var hit = Items(P(found, "artists")).FirstOrDefault(a => NumOr(P(a, "score"), 0) >= 90 && Names.Fold(Js.Str(Or(P(a, "name"), ""))) == k);
        if (hit == null || P(hit, "id") is not string id || id.Length == 0) return [];
        var artist = await mb.Get("artist/" + Uri.EscapeDataString(id), ("inc", "genres"));
        return Items(P(artist, "genres"))
            .Select(g => (Name: Js.Str(Or(P(g, "name"), "")).Trim(), Votes: NumOr(P(g, "count"), 0)))
            .Where(g => g.Name.Length > 0)
            .OrderByDescending(g => g.Votes).ThenBy(g => g.Name, StringComparer.Ordinal)
            .Take(Most).Select(g => Capitalised(g.Name)).ToList();
    }

    /* "heavy metal" as "Heavy Metal"; "new wave of british heavy metal" as "New Wave Of British Heavy Metal"; "r&b" "R&B". */
    internal static string Capitalised(string g) => string.Join(' ', g.Split(' ', StringSplitOptions.RemoveEmptyEntries)
        .Select(w => w.Length <= 3 && w.Contains('&') ? w.ToUpperInvariant() : char.ToUpperInvariant(w[0]) + w[1..]));

    /* An artist's genres kept (none: MusicBrainz knew nothing, asked again after a month). */
    private static void Keep(string key, List<string> genres)
    {
        using var c = Db.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "INSERT INTO cache(ns, key, value, ts) VALUES($ns, $k, $v, $ts) ON CONFLICT(ns, key) DO UPDATE SET value = excluded.value, ts = excluded.ts";
        cmd.Parameters.AddWithValue("$ns", Ns);
        cmd.Parameters.AddWithValue("$k", key);
        cmd.Parameters.AddWithValue("$v", Js.Json(genres.Cast<object?>().ToList()));
        cmd.Parameters.AddWithValue("$ts", NowMs());
        cmd.ExecuteNonQuery();
    }
}
