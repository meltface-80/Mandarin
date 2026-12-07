// Handover.cs — the queue goes with the phone, home and away, as the owner sets it (bug list item 570, after Mallard's
// items 144, 166, 168 and 219-221): Settings → Audio Devices' switches (TransferPrefs: Transfer Queue (last playing
// zone), Stop Transfer Zone Playing, Away from Home Transfer Queue, Default Home Zone), kept by the server so that the
// page and every phone share them; the LAST ZONE THAT PLAYED, kept as it plays; and each phone's trip, a list taken or
// played on it while it is away. Leaving home and coming back are Handover.Moves.cs's; the routes are PhoneRoutes.cs's
// (/api/phone/take, /api/phone/give) and TransferRoutes.cs's (/api/settings/transfer).
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Playback;

/*
 * The owner's switches (one setting, "transferQueue"), each with its default:
 *   Out       leaving home, the phone takes the queue of the last zone that played, playing or not, NOT PLAYING. On.
 *   StopHome  once the phone has it, that zone is stopped and its queue cleared; off, it plays on with its queue. Off.
 *   In        home again, the trip's list goes to the Default Home Zone, not playing, and the phone stops. On.
 *   HomeRoom  the Default Home Zone: a zone's id, or "" for the last zone that played.
 */
internal sealed record TransferPrefs(bool Out = true, bool StopHome = false, bool In = true, string HomeRoom = "")
{
    public const string Key = "transferQueue";

    public static TransferPrefs Read(SqliteConnection c) => Of(Db.Setting(c, Key) as JsonObject);

    /* As stored: a switch that isn't true or false is its default. */
    public static TransferPrefs Of(JsonObject? o)
    {
        static bool Flag(JsonNode? n, bool def) => n is JsonValue v && v.TryGetValue<bool>(out var b) ? b : def;
        var room = o?["homeRoom"] is JsonValue r && r.TryGetValue<string>(out var s) ? s : "";
        return new TransferPrefs(Flag(o?["out"], true), Flag(o?["stopHome"], false), Flag(o?["in"], true), room);
    }

    public JsonObject Json() => new() { ["out"] = Out, ["stopHome"] = StopHome, ["in"] = In, ["homeRoom"] = HomeRoom };

    /* [q] ({ out?, stopHome?, in?, homeRoom? }) laid over these: the switches then, or why not (nothing is changed). */
    public static (TransferPrefs? Prefs, string Error) Change(TransferPrefs now, JsonObject q)
    {
        var next = now;
        var any = false;
        foreach (var k in new[] { "out", "stopHome", "in" })
        {
            if (q[k] is not { } n) continue;
            if (n is not JsonValue v || !v.TryGetValue<bool>(out var on)) return (null, k + " must be true or false");
            next = k switch { "out" => next with { Out = on }, "stopHome" => next with { StopHome = on }, _ => next with { In = on } };
            any = true;
        }
        if (q.ContainsKey("homeRoom"))
        {
            var r = q["homeRoom"];
            var room = r == null ? "" : r is JsonValue rv && rv.TryGetValue<string>(out var s) && s.Length <= 200 ? s : null;
            if (room == null) return (null, "homeRoom must be a zone's id or \"\"");
            next = next with { HomeRoom = room };
            any = true;
        }
        return any ? (next, "") : (null, "nothing to change");
    }
}

internal sealed partial class Hub
{
    // The setting the last zone that played is kept in, across a restart.
    private const string LastPlayingKey = "lastPlayingZone";
    private string? lastPlaying;                     // null until read from the database
    private readonly HashSet<string> trips = [];     // phones with a list taken or played on this trip

    /* The last zone that played Mandarin's music (its group's coordinator), "" for none yet; never a phone away. */
    public string LastPlaying
    {
        get
        {
            lock (Gate) if (lastPlaying != null) return lastPlaying;
            var kept = "";
            try { using var c = Db.Open(); kept = Db.Setting(c, LastPlayingKey) is JsonValue v && v.TryGetValue<string>(out var s) ? s : ""; }
            catch (SqliteException e) { Log("[handover] the last zone that played wasn't read: " + e.Message); }
            lock (Gate) return lastPlaying ??= kept;
        }
    }

    /*
     * ApplyState's: [uid] playing now. A phone away has played on this trip (its list goes home with it); any other zone
     * that has started playing Mandarin's music, or a new track of it, is the last zone that played. Kept only when it
     * changes.
     */
    private void NotePlaying(string uid, ZoneState prev, ZoneState next)
    {
        if (next.State != "playing") return;
        if (Phones.IsPhoneId(uid) && Phones.IsAway(uid)) { Tripped(uid); return; }
        if (prev.State == "playing" && prev.TrackUri == next.TrackUri) return;
        if (!Ours(uid, next)) return;
        var id = GroupOf(uid)?.CoordinatorUid ?? uid;
        if (LastPlaying == id) return;
        lock (Gate) lastPlaying = id;
        try { using var c = Db.Open(); QueueStore.SetSetting(c, LastPlayingKey, id); }
        catch (SqliteException e) { Log("[handover] the last zone that played wasn't kept: " + e.Message); }
    }

    /* [uid], a phone, holds a list taken or played on this trip. */
    public void Tripped(string uid) { lock (Gate) trips.Add(uid); }

    /* The trip over: whether [uid] had a list taken or played on it. */
    public bool EndTrip(string uid) { lock (Gate) return trips.Remove(uid); }

    /* A zone phone [own] may take a queue from or give one to: there now, never its own, nor a phone that is away. */
    private ZoneInfo? Other(string? id, string own)
    {
        if (string.IsNullOrEmpty(id) || id == own) return null;
        if (Phones.IsPhoneId(id) && Phones.IsAway(id)) return null;
        var z = Zone(id);
        return z != null && z.ZoneId != own ? z : null;
    }

    private static TransferPrefs Prefs() { using var c = Db.Open(); return TransferPrefs.Read(c); }

    private static string NameOf(ZoneInfo z) { using var c = Db.Open(); return PlaybackRoutes.ZoneName(c, z); }

    /* An answer that moved nothing, and why. */
    private static (int, JsonObject) None(string why, bool off = false)
    {
        var o = new JsonObject { ["none"] = true, ["why"] = why };
        if (off) o["off"] = true;
        return (200, o);
    }
}
