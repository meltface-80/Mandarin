// DeviceRoutes.Volume.cs — a device's volume settings written: its Volume levelling (Playback/Gain.cs), and its volume
// limit (bug list item 691: Playback/VolumeLimit.cs), the most it is ever set to, from 1 to 99, or null for none; and a
// SlimProto player's start-up volume (item 711). Any
// device whose volume Mandarin sets has one: a renderer or a sound device whose volume isn't fixed, a Sonos room, a
// phone. Set below the device's volume, the device is turned down to it when its volume is next read.
using Mandarin.Server.Playback;
using Mandarin.Server.Tags;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Library
{
    /* The Volume levelling a PATCH's [b] holds, written to [d]; a refusal for any other. */
    private static void LevellingInto(SqliteConnection c, DeviceRow d, object? b, List<string> changed)
    {
        var levelling = Prop(b, "levelling");
        if (levelling is Undef) return;
        JsObj next;
        try { next = Gain.LevellingPatch(d.Settings["levelling"], levelling); }
        catch (LevellingError e) { throw new DeviceRefusal(400, e.Message); }
        DeviceSettings(c, d, Jv.Obj(("levelling", next)));
        changed.Add("levelling");
    }

    /* The volume limit a PATCH's [b] holds, written to [d]; a refusal for any other, or for a device whose volume is fixed. */
    private static void LimitInto(SqliteConnection c, DeviceRow d, object? b, List<string> changed)
    {
        var limit = Prop(b, "volume_limit");
        if (limit is Undef) return;
        if (limit is not null && !VolumeLimit.IsLimit(limit)) throw new DeviceRefusal(400, "volume_limit must be a whole number from 1 to 99, or null for none");
        if (d.Kind is not ("sonos" or "phone") && !Renderers.Players.StreamerKind(d.Kind)) throw new DeviceRefusal(400, "Only a device whose volume Mandarin sets has a volume limit");
        DeviceSettings(c, d, Jv.Obj((VolumeLimit.Key, limit)));
        VolumeLimit.Forget(d.Id);
        changed.Add("volume_limit");
    }

    /* The start-up volume a PATCH's [b] holds (item 711: Renderers/BridgeVolume.cs), written to [d]: a SlimProto player's
       only, 1 to 100, or null for none (it starts where it was). */
    private static void StartupInto(SqliteConnection c, DeviceRow d, object? b, List<string> changed)
    {
        var start = Prop(b, Renderers.BridgeVolume.Key);
        if (start is Undef) return;
        if (start is not null && !Renderers.BridgeVolume.IsVolume(start)) throw new DeviceRefusal(400, "startup_volume must be a whole number from 1 to 100, or null for none");
        if (d.Kind != Renderers.Slim.SlimDevices.Kind) throw new DeviceRefusal(400, "Only a Squeezelite player or a Mandarin Bridge has a start-up volume");
        DeviceSettings(c, d, Jv.Obj((Renderers.BridgeVolume.Key, start)));
        changed.Add(Renderers.BridgeVolume.Key);
    }
}
