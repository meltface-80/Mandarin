// KeptVolume.cs — the volume of a device whose volume is Mandarin's own, kept (bug list item 690). A Squeezelite
// player, a Mandarin Bridge and a sound device on this computer have no volume of their own that outlasts Mandarin: a
// Squeezelite on software volume is a gain Mandarin sends it at each hello, and a SlimPlayer began at 100% at every
// start of the server, so an update put a player at full volume. The volume last set is kept in the device's record
// and given back when the player says hello; before anything was kept (the first start after this update), the
// volume its queue was kept with (QueueStore.cs) is given back instead.
using Mandarin.Server.Playback;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Renderers;

internal static class KeptVolume
{
    /// <summary>The record's setting a SlimProto player's volume is kept in (a sound device on this computer keeps its own, "local_volume").</summary>
    public const string Key = "kept_volume";

    /// <summary>Whether a device of [kind] has its volume kept by Mandarin: a SlimProto player's or this computer's.</summary>
    public static bool Kept(string? kind) => kind is "local" or Slim.SlimDevices.Kind;

    /// <summary>[target], set on the device [id] of [kind], kept where Mandarin keeps its volume.</summary>
    public static void Keep(string id, string? kind, double target)
    {
        if (!Kept(kind)) return;
        using var c = Db.Open();
        Register.SetSettings(c, id, Jv.Obj((kind == "local" ? "local_volume" : Key, target)));
    }

    /// <summary>The volume the SlimProto player [id] was last set at (kept, else its queue's), held at its limit; null where neither is.</summary>
    public static double? Of(string id)
    {
        try
        {
            using var c = Db.Open();
            // Held at its limit (item 691), whichever it is.
            if (Register.Get(c, id)?.Settings[Key] is double v && double.IsFinite(v)) return VolumeLimit.Cap(id, Math.Clamp(v, 0, 100));
            return QueueSnapshot.Parse(id, Db.Setting(c, QueueStore.Prefix + id))?.VolumeValue?.Value is double q && double.IsFinite(q) ? VolumeLimit.Cap(id, Math.Clamp(q, 0, 100)) : null;
        }
        catch (SqliteException) { return null; }
    }
}
