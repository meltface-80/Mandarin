// PhoneHeard.cs — what the phone says it received and how it plays it, checked against what the server sent (bug list
// item 582). Mallard's phone says its signal path back to the server and the server ticks it; its tick never looked at
// what the phone received. Here the app reports, per track, the file it holds (its length, and its SHA-256 once the
// whole file is on the phone), the decoder Android chose, what the decoder gives out, the header gain its decoder
// applies to an Opus file and the chain's mark in what it holds, its own volume levelling, and where the samples go (Android's audio or
// the app's own USB driver, at what rate and depth). The server finds the file it sent for that track (the library's
// own, or one it made: the download cache's Opus and FLAC, the transcode folder's), by its length and its SHA-256, and
// keeps the answer for the signal path (PhonePath.cs). Nothing the phone says is taken as checked unless the bytes are.
// Since item 585 the app's libopus doesn't apply an Opus file's header gain: the phone says where it gave it back (in
// float, or by a USB DAC's volume, its own or the software one, or nowhere: fixed volume) and how many dB of it, and
// the samples held at full scale on the way to a USB DAC this track.
using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

/* One phone's report for one track, with the server's check of it: [Sent] the file of the server's whose bytes it is, null where none is. */
internal sealed record PhoneReport(long TrackId, string Form, long Bytes, string? Sha256, string? Decoder, string? Pcm, double Rate, int Channels,
    double? HeaderGainDb, string? Made, double GainDb, string? Out, double OutRate, double OutBits, bool Dsp, string? Sent, double? SentGainDb, bool SentMarked,
    string? GainBy = null, double? GainBackDb = null, long Clipped = 0);

internal static class PhoneHeard
{
    private static readonly ConcurrentDictionary<string, PhoneReport> ByPhone = new();
    // A file's SHA-256 once worked out, by its path, length and time: a hi-res file is hashed once, not at every report.
    private static readonly ConcurrentDictionary<string, string> Hashes = new();

    /* The phone [uid]'s last report, where it is of track [trackId]. */
    public static PhoneReport? Of(string uid, long trackId) => ByPhone.TryGetValue(uid, out var h) && h.TrackId == trackId ? h : null;

    /* Forgotten (a test's new server; a phone gone). */
    public static void Forget(string uid) => ByPhone.TryRemove(uid, out _);

    /* The report [body] of the phone [uid], read and checked against the files sent for its track; false where it doesn't read. */
    public static async Task<bool> Take(string uid, JsonObject body, string? libraryPath, string downloads, string transcodes)
    {
        if (Num(body["track_id"]) is not { } idd || idd <= 0 || !double.IsInteger(idd)) return false;
        var id = (long)idd;
        var form = Text(body["form"]) is "opus" ? "opus" : "original";
        var bytes = (long)(Num(body["bytes"]) ?? 0);
        var sha = Text(body["sha256"]) is { Length: 64 } s && s.All(Uri.IsHexDigit) ? s.ToLowerInvariant() : null;
        string? sent = null;
        if (sha != null && bytes > 0)
            sent = await Task.Run(() => Candidates(id, libraryPath, downloads, transcodes).FirstOrDefault(f => Length(f) == bytes && Sha(f) == sha));
        double? sentGain = null;
        var marked = false;
        if (sent != null && form == "opus" && IsOgg(sent))
        {
            sentGain = OpusChain.HeaderGainDb(sent);
            marked = Contains(sent, OpusChain.Mark);
        }
        ByPhone[uid] = new PhoneReport(id, form, bytes, sha, Text(body["decoder"]), Text(body["pcm"]), Num(body["rate"]) ?? 0, (int)(Num(body["channels"]) ?? 0),
            Num(body["header_gain_db"]), Text(body["made"]), Num(body["gain_db"]) ?? 0, Text(body["out"]) is "usb" ? "usb" : "android",
            Num(body["out_rate"]) ?? 0, Num(body["out_bits"]) ?? 0, body["dsp"] is JsonValue dv && dv.TryGetValue<bool>(out var dsp) && dsp, sent, sentGain, marked,
            Text(body["gain_by"]) is "float" or "dac" or "software" or "none" ? Text(body["gain_by"]) : null, Num(body["gain_back_db"]),
            (long)Math.Max(0, Num(body["clipped"]) ?? 0));
        return true;
    }

    /* Track [id]'s path in the library (a service's address for a streamed one), or null. */
    public static string? PathOf(Microsoft.Data.Sqlite.SqliteConnection c, long id)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT path FROM tracks WHERE id = $id";
        cmd.Parameters.AddWithValue("$id", id);
        return cmd.ExecuteScalar() as string;
    }

    /* The files the server could have sent for track [id]: the library's own, and every one made of it (each cache names its files "<id>-…"). */
    private static IEnumerable<string> Candidates(long id, string? libraryPath, string downloads, string transcodes)
    {
        if (libraryPath != null && !libraryPath.Contains("://", StringComparison.Ordinal) && File.Exists(libraryPath)) yield return libraryPath;
        foreach (var dir in new[] { downloads, transcodes })
        {
            if (dir.Length == 0 || !Directory.Exists(dir)) continue;
            foreach (var f in Directory.EnumerateFiles(dir, id + "-*"))
                if (!f.EndsWith(".part", StringComparison.Ordinal)) yield return f;
        }
    }

    private static long Length(string f) { try { return new FileInfo(f).Length; } catch (IOException) { return -1; } }

    private static string? Sha(string f)
    {
        try
        {
            var info = new FileInfo(f);
            var key = $"{f}|{info.Length}|{info.LastWriteTimeUtc.Ticks}";
            if (Hashes.TryGetValue(key, out var known)) return known;
            using var s = File.OpenRead(f);
            var h = Convert.ToHexString(SHA256.HashData(s)).ToLowerInvariant();
            if (Hashes.Count > 2000) Hashes.Clear();
            Hashes[key] = h;
            return h;
        }
        catch (IOException) { return null; }
    }

    private static bool IsOgg(string f) => f.EndsWith(".opus", StringComparison.OrdinalIgnoreCase) || f.EndsWith(".ogg", StringComparison.OrdinalIgnoreCase);

    /* Whether the file's first pages (its tags) hold [text]. */
    private static bool Contains(string f, string text)
    {
        try
        {
            using var s = File.OpenRead(f);
            var buf = new byte[Math.Min(64 * 1024, s.Length)];
            var n = s.ReadAtLeast(buf, buf.Length, false);
            return buf.AsSpan(0, n).IndexOf(System.Text.Encoding.ASCII.GetBytes(text)) >= 0;
        }
        catch (IOException) { return false; }
    }

    private static double? Num(JsonNode? v) => v is JsonValue jv && jv.TryGetValue<double>(out var d) && double.IsFinite(d) ? d : null;
    private static string? Text(JsonNode? v) => v is JsonValue jv && jv.TryGetValue<string>(out var s) && s.Length is > 0 and <= 200 ? s : null;
}
