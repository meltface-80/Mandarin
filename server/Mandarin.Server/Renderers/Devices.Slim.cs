// Devices.Slim.cs — SlimProto players among the devices (bug list item 312): the SlimProto server started with the
// rest (Slim/SlimServer.cs), and each player that says hello, is named or goes kept in the register (Slim/SlimDevices.cs)
// — on the network while it is connected. A Mandarin Bridge says where its own web service is in its hello (item 315):
// its DAC read from there (/dac.json) as a UPnP Bridge's was, so its rates are its DAC's, its ✓ is its word, and it
// is updated and its log read from Settings → Updates as before. Met first over SlimProto, a Bridge that was a UPnP
// renderer (before 0.3.0) keeps what it was given then: its name and its settings, from the device its UDN names. A
// Bridge whose app was installed again (a new UDN, so a new id) takes over the device it was (item 321).
using Mandarin.Server.Playback;
using Mandarin.Server.Renderers.Slim;
using Mandarin.Server.Tags;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Renderers;

internal sealed partial class Devices
{
    /* The SlimProto server, where its port could be had (SLIMPROTO_PORT, 3483; 0 none). */
    public SlimServer? Slim { get; private set; }

    private void StartSlim()
    {
        var port = SlimServer.PortFromEnvironment;
        if (port == 0) return;
        Slim = SlimServer.Start(port, "Mandarin", hub.Config.Port, hub.Log, SlimSeen, KeptVolume.Of, BridgeVolume.AtStart, BridgeVolume.Fixed);
    }

    private void SlimSeen(SlimPlayer p) => _ = SlimSeenAsync(p);

    // What a player is, written one at a time: its hello and its name come close together, and each is a write.
    private readonly object slimWrites = new();

    private async Task SlimSeenAsync(SlimPlayer p)
    {
        try
        {
            // A Mandarin Bridge: its DAC, as its app says it (MandarinBridge.cs), where it answers. Asked first, unlocked.
            var bridge = p.Connected ? SlimDevices.BridgeBase(p) : null;
            var dac = bridge != null ? await MandarinBridge.Probe(bridge) : null;
            DeviceRecord? tell;
            lock (slimWrites)
            {
                // What it is now (its name may have come while its DAC was asked), written once, after the write before.
                var info = SlimDevices.InfoOf(p);
                if (bridge != null && dac != null && info.Caps!["advertised"] is JsObj advertised)
                {
                    MandarinBridge.Advertise(advertised, dac);
                    info.Caps!["mandarin"] = MandarinBridge.Said(bridge, dac);
                }
                using var c = Db.Open();
                var fresh = Register.Get(c, p.Id) == null;
                Register.Seen(c, info);
                if (fresh && SlimDevices.UpnpIdOf(p) is { } was && Register.Get(c, was) is { } before) CarriedOver(c, p.Id, before);
                if (bridge != null && dac != null) Earlier(c, p.Id, bridge);
                // A Bridge with a software volume (item 711): its start-up volume and limit given once, and it set to it.
                if (dac != null && BridgeVolume.Defaults(c, p.Id, dac))
                {
                    p.SetVolume(BridgeVolume.StartupDefault);
                    KeptVolume.Keep(p.Id, SlimDevices.Kind, BridgeVolume.StartupDefault);
                    hub.Log($"[volume] {p.Name}: a Mandarin Bridge with a software volume, given a start-up volume of {BridgeVolume.StartupDefault} and a volume limit of {BridgeVolume.LimitDefault}");
                }
                tell = bridge != null && dac != null && Register.Get(c, p.Id) is { } r && BridgeVolume.Differs(r, dac) ? r : null;
            }
            // Told its volume settings where what it says of them isn't what Mandarin has (item 711).
            if (tell != null && !await BridgeVolume.Tell(bridge!, tell)) hub.Log($"[volume] {p.Name}: its volume settings couldn't be told to it");
            hub.Bump();
        }
        catch (Exception e) when (e is SqliteException or IOException) { hub.Log($"[slimproto] {p.Name}: {e.Message}"); }
    }

    /* The same Bridge as it was before (item 321): a device gone from the network whose own web service was where this
       one's is now, its app since installed again and so another device to Mandarin. What it was given is kept on
       this one (where nothing is yet), the newest first, and it is forgotten: one Bridge, one device. */
    private void Earlier(SqliteConnection c, string id, string bridge)
    {
        var earlier = Register.All(c).Where(r => r.Id != id && !Online(r) && r.Caps["mandarin"] is JsObj mu
            && string.Equals(Jv.Str(mu["base"]).TrimEnd('/'), bridge.TrimEnd('/'), StringComparison.OrdinalIgnoreCase)).OrderByDescending(r => r.LastSeen).ToList();
        foreach (var r in earlier)
        {
            if (Register.Get(c, id) is { Name: null, Settings.Count: 0 }) CarriedOver(c, id, r);
            Register.Forget(c, r.Id);
            Discovery.Forget(r.Id);
            hub.Upnp.Drop(r.Id);
            hub.Log($"[slimproto] {id}: {r.Id}, this Bridge before it was installed again, forgotten");
        }
    }

    /* What a Bridge was given as a UPnP renderer, kept on it now: the name it was given and its settings. */
    private void CarriedOver(SqliteConnection c, string id, DeviceRecord before)
    {
        if (before.Name is { Length: > 0 } name) Register.Rename(c, id, name);
        if (before.Settings.Count > 0) Register.SetSettings(c, id, before.Settings);
        hub.Log($"[slimproto] {id}: the settings of {before.Id} carried over");
    }
}
