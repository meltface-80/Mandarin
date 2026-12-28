// BridgeVolume.cs — a SlimProto player's start-up volume, and a Mandarin Bridge's volume settings told to it (bug list
// item 711). The Bridge for Linux and the Raspberry Pi's played at full scale whatever Mandarin's slider said, so its
// Fixed volume switch and its volume limit did nothing on it. Now it has a software volume (its Volume.cs), and:
// - its start-up volume ("startup_volume", 1–100): the volume a player is given when it has just started (its hello
//   doesn't say it is reconnecting), rather than the one it last had (KeptVolume.cs, item 690, which a reconnect, a
//   restart of Mandarin's, still gives back); held at its limit;
// - a Bridge that says it has a software volume (its /dac.json's "volume") is given, once, a start-up volume of 10 and
//   the volume limit it says it has (40, the Pi's own, where it says none; Android's 80, so that it plays no quieter at
//   its top than it did, item 727), and its volume set to the start-up volume; the owner changes either in Audio Devices;
// - its settings (software volume, which is Mandarin's Fixed volume switch off; the start-up volume; the volume limit)
//   are told to it (POST /api/volume) when it connects and whenever they change, so its page shows what Mandarin has.
// A player whose volume is fixed is given full scale (its gain 1), never the slider's level.
using Mandarin.Server.Playback;
using Mandarin.Server.Renderers.Slim;
using Mandarin.Server.Tags;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Renderers;

internal static class BridgeVolume
{
    /// <summary>The record's setting the start-up volume is kept in.</summary>
    public const string Key = "startup_volume";

    // Written once in the record, where a Bridge's defaults were given it.
    private const string Given = "volume_defaults";

    /// <summary>A Bridge's start-up volume and volume limit, given it once.</summary>
    public const double StartupDefault = 10, LimitDefault = 40;

    /// <summary>Whether [v] is a start-up volume: a whole number from 1 to 100.</summary>
    public static bool IsVolume(object? v) => v is double d && d is >= 1 and <= 100 && Math.Floor(d) == d;

    /// <summary>The device [id]'s start-up volume, held at its limit; null where it has none.</summary>
    public static double? Of(string id)
    {
        try { using var c = Db.Open(); return Register.Get(c, id)?.Settings[Key] is var v && IsVolume(v) ? VolumeLimit.Cap(id, (double)v!) : null; }
        catch (SqliteException) { return null; }
    }

    /// <summary>The volume the SlimProto player [id], just started, starts at: its start-up volume, kept as its volume; null where it has none.</summary>
    public static double? AtStart(string id)
    {
        if (Of(id) is not double v) return null;
        try { KeptVolume.Keep(id, SlimDevices.Kind, v); } catch (SqliteException) { /* given all the same */ }
        return v;
    }

    /// <summary>Whether the SlimProto player [id]'s volume is fixed: given full scale.</summary>
    public static bool Fixed(string id) => Players.FixedVolume(Players.Record(id));

    /// <summary>
    /// A Bridge [id] that says it has a software volume ([dac], its /dac.json, says its "volume"): its start-up volume and
    /// volume limit given once (true where they were just given), on [c]; the limit the one it says it has, where it says
    /// one (1–99, or null for none).
    /// </summary>
    public static bool Defaults(SqliteConnection c, string id, JsObj dac)
    {
        if (dac["volume"] is not JsObj said || Register.Get(c, id) is not { } r || Jv.T(r.Settings[Given])) return false;
        object? limit = !said.Has("volume_limit") ? LimitDefault : said["volume_limit"] is double l && l is >= 1 and <= 99 && Math.Floor(l) == l ? l : null;
        Register.SetSettings(c, id, Jv.Obj((Key, StartupDefault), (VolumeLimit.Key, limit), (Given, true)));
        VolumeLimit.Forget(id);
        return true;
    }

    /// <summary>What the Bridge [id] is told of its volume: software volume (its Fixed volume switch off), its start-up volume, its limit.</summary>
    public static JsObj Settings(DeviceRecord r) => Jv.Obj(
        ("software_volume", !Players.FixedVolume(r)),
        ("startup_volume", IsVolume(r.Settings[Key]) ? r.Settings[Key] : StartupDefault),
        ("volume_limit", VolumeLimit.Of(r.Id)));

    /// <summary>Whether the Bridge's word on its volume ([dac]'s "volume") differs from what Mandarin has for [r], or it hasn't been told since it started.</summary>
    public static bool Differs(DeviceRecord r, JsObj dac)
    {
        if (dac["volume"] is not JsObj said) return false;
        var want = Settings(r);
        return said["told"] is null || Jv.T(said["software_volume"]) != Jv.T(want["software_volume"]) || Jv.Num(said["startup_volume"]) != Jv.Num(want["startup_volume"])
            || (said["volume_limit"] is null ? null : (double?)Jv.Num(said["volume_limit"])) != (want["volume_limit"] as double?);
    }

    /// <summary>The Bridge at [baseUrl] told the volume settings of [r]; false where it didn't take them.</summary>
    public static async Task<bool> Tell(string baseUrl, DeviceRecord r) =>
        await SoapHttp.PostJson(baseUrl.TrimEnd('/') + "/api/volume", Tags.Js.Json(Settings(r)) ?? "{}") is >= 200 and < 300;

    /// <summary>
    /// The device [id]'s volume settings changed (its Fixed volume switch, its limit, its start-up volume): a SlimProto
    /// player given its gain again (full scale where fixed), and a Bridge told them.
    /// </summary>
    public static async Task Changed(Hub hub, string id)
    {
        hub.Devices.Slim?.Get(id)?.Regain();
        if (Players.Record(id) is { } r && r.Caps["mandarin"] is JsObj mu && Jv.Str(mu["base"]) is { Length: > 0 } b && Jv.T(mu["software_volume"]))
            if (!await Tell(b, r)) hub.Log($"[volume] {r.Name ?? r.NetworkName ?? id}: its volume settings couldn't be told to it");
    }
}
