// Devices.cs — every player as one list: the Audio Devices page's model
// (lib/renderers/devices.js, v0.8.49, stage 6 parts 3 and 5). Sonos rooms
// come from the household the hub reads, phones from the app's hello (both
// into the register by Hub.Register.cs), UPnP renderers from Discovery.cs
// here, every minute, and at once when one says it has come (SsdpListen.cs)
// or a sound device is plugged in (v1.0.7), and every 20 s while the Audio
// Devices page is open. Each lands in the register (Playback/Register.cs) so
// it has a durable identity, a network name, the name you gave it, and its
// capabilities in layers (Profiles.cs). Here too: whether a device is on, on
// the network, playing, and the device as its page shows it.
using Mandarin.Server.Local;
using Mandarin.Server.Renderers.Slim;
using Mandarin.Server.Playback;
using Mandarin.Server.Tags;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Renderers;

internal sealed partial class Devices
{
    private const int ScanMs = 60000, LocalMs = 30000;
    private readonly Hub hub;
    private readonly double offlineMs;
    private readonly object gate = new();
    private Task? scanning, scanningLocal;
    private SsdpListen? announcements;
    private FileSystemWatcher? plugged;
    private readonly Soon roundSoon, localSoon;
    private readonly Func<Task<LocalList>> localList;
    public readonly RendererDiscovery Discovery;
    public double LastScan;
    /* This computer's sound devices (Local/LocalDevices.cs): the platform, how many, how many hidden, whether they are turned off. */
    public JsObj Local = Jv.Obj(("platform", "linux"), ("hidden", 0.0), ("count", 0.0));

    public Devices(Hub hub)
    {
        this.hub = hub;
        offlineMs = hub.Config.UpnpOfflineMs;
        // Renderers on the network within the hour: checked directly when they miss a search round.
        Discovery = new RendererDiscovery(hub.Config.ServerIp is { Length: > 0 } ip ? ip : null, hub.Config.UpnpHosts, hub.Config.UpnpMulticast, hub.Log, () =>
        {
            using var c = Db.Open();
            return Register.All(c).Where(r => r.Kind == "upnp" && r.Location.Length > 0 && Hub.Now() - r.LastSeen < 3600000).Select(r => r.Location).ToList();
        });
        // This computer's sound devices: lib/local/devices.js's list, or a test's stand-in from the hand-over.
        var given = hub.Config.LocalDevices;
        localList = given != null ? () => Task.FromResult(given) : () => LocalDevices.List(hub.Config.LocalAudio);
        roundSoon = new Soon(Scan, hub.Log);
        localSoon = new Soon(ScanLocal, hub.Log);
    }

    public void Start()
    {
        hub.Loop("scan", ScanMs, Scan, 2000);
        hub.Loop("local", LocalMs, ScanLocal, 500);
        StartSlim();   // SlimProto players: Squeezelite, a Squeezebox, a Mandarin Bridge (item 312)
        // A renderer that says it has come, and a sound device plugged in, are read now, not at the next round.
        if (hub.Config.UpnpMulticast) announcements = SsdpListen.Start(hub.Config.ServerIp, Wanted, loc => { Discovery.Heard(loc); roundSoon.Ask(); }, hub.Log);
        if (hub.Config.LocalDevices == null && Directory.Exists("/dev/snd"))
        {
            try
            {
                plugged = new FileSystemWatcher("/dev/snd");
                FileSystemEventHandler changed = (_, _) => localSoon.Ask();
                plugged.Created += changed;
                plugged.Deleted += changed;
                plugged.EnableRaisingEvents = true;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException) { plugged?.Dispose(); plugged = null; }
        }
    }

    public void Stop()
    {
        announcements?.Dispose();
        plugged?.Dispose();
        Slim?.Dispose();
    }

    /* A round in a moment, one however often it's asked for meanwhile (a device's burst of announcements, a DAC's several device files). */
    private sealed class Soon(Func<Task> round, Action<string> log)
    {
        private const int AfterMs = 1500;
        private int queued;

        public void Ask()
        {
            if (Interlocked.Exchange(ref queued, 1) == 1) return;
            _ = Task.Run(async () =>
            {
                await Task.Delay(AfterMs);
                Interlocked.Exchange(ref queued, 0);
                try { await round(); }
                catch (Exception e) when (e is not OperationCanceledException) { log($"[renderers] {e.Message}"); }
            });
        }
    }

    /* An announcement worth a round: from a place not read, or from a player the network hasn't seen lately. */
    private bool Wanted(string location)
    {
        if (Discovery.Known(location) is not { } id) return true;
        using var c = Db.Open();
        return Register.Get(c, id) is not { } r || !Online(r);
    }
    public bool Scanning { get { lock (gate) return scanning != null; } }

    /* One discovery round now (the page's "Look again" waits for it). */
    public Task Scan()
    {
        lock (gate)
        {
            if (scanning != null) return scanning;
            var round = Round();
            scanning = Running(round);
            return round;
        }
    }

    // [round] kept as under way only while it is: one over before it was kept (its finally already run, as a Linux
    // server's local round is with nothing to list) would be kept for ever, and no round would run again (item 329).
    private static Task? Running(Task round) => round.IsCompleted ? null : round;

    private async Task Round()
    {
        try
        {
            // This computer's devices alongside the network's, not before them: Look again waits for both.
            var local = ScanLocal();
            var found = await Discovery.Scan();
            try { await local; } catch (Exception e) when (e is SqliteException or IOException) { hub.Log($"[local] {e.Message}"); }
            using (var c = Db.Open()) foreach (var rec in found) Register.Seen(c, rec);
            LastScan = Hub.Now();
            if (found.Count > 0) hub.Bump();
        }
        catch (Exception e) when (e is SqliteException or IOException) { hub.Log($"[renderers] {e.Message}"); }
        finally { lock (gate) scanning = null; }
    }

    /*
     * This computer's sound devices, every half minute: each into the register
     * as it is found, so a DAC unplugged goes offline as a renderer that left
     * the network does.
     */
    public Task ScanLocal()
    {
        lock (gate)
        {
            if (scanningLocal != null) return scanningLocal;
            var round = LocalRound();
            scanningLocal = Running(round);
            return round;
        }
    }

    private async Task LocalRound()
    {
        try
        {
            var r = await localList();
            var offered = r.Devices;
            var forgot = 0;
            using (var c = Db.Open())
            {
                foreach (var rec in offered) Register.Seen(c, rec);
                // This computer's sound cards, as the server played them on Linux before item 324: forgotten, a Mandarin Bridge's to play now.
                foreach (var gone in Register.All(c).Where(x => x.Kind == "local" && (x.Location ?? "").StartsWith("alsa:", StringComparison.Ordinal) && !offered.Any(o => o.Id == x.Id)).ToList())
                {
                    Register.Forget(c, gone.Id);
                    hub.Upnp.Drop(gone.Id);
                    forgot++;
                    hub.Log($"[local] {gone.Name ?? gone.NetworkName}: this computer's sound card, forgotten: Mandarin no longer plays it itself; Mandarin Bridge for Linux, beside it, does");
                }
            }
            var before = Jv.Num(Local["count"]);
            Local = Jv.Obj(("platform", r.Platform.Length > 0 ? r.Platform : Local["platform"]), ("hidden", (double)r.Hidden), ("count", (double)offered.Count),
                ("off", r.Off));
            if (offered.Count > 0 || before > 0 || forgot > 0) hub.Bump();
        }
        finally { lock (gate) scanningLocal = null; }
    }

    /*
     * The switch on each device. A renderer found on the network is OFF until
     * you turn it on; a Sonos room is on unless you turn it off. Phones have
     * no switch. The state lives in the register, so it survives restarts.
     */
    public static bool Enabled(DeviceRecord? r)
    {
        if (r == null || r.Kind == "phone") return true;
        var v = r.Settings["enabled"];
        return Players.StreamerKind(r.Kind) ? v is true : v is not false;
    }
    public static bool Shared(DeviceRecord? r) => r == null || r.Kind != "phone" || r.Settings["shared"] is not false;
    public static bool Hidden(DeviceRecord? r) => r?.Settings["hidden"] is true;

    public bool Online(DeviceRecord r)
    {
        if (r.Kind == "sonos") return hub.Sonos.Member(r.Id) is { Invisible: false } m && m.Ip.Length > 0;
        if (r.Kind == "phone") return hub.Phones.Has(r.Id);
        if (r.Kind == SlimDevices.Kind) return Slim?.Get(r.Id) != null;   // connected
        return Hub.Now() - r.LastSeen < offlineMs;
    }

    private string StateOf(DeviceRecord r)
    {
        ZoneState? st;
        if (r.Kind == "sonos") { var g = hub.GroupOf(r.Id); st = g == null ? null : hub.StateOf(g.CoordinatorUid); }
        else st = hub.StateOf(r.Id);
        return st?.State is { Length: > 0 } s ? s : "stopped";
    }

    /* The row as devices.js gives it to profiles.js: its fields, caps and settings as objects, and playable (from its caps) beside them. */
    public static JsObj RecordJs(DeviceRecord r) =>
        Jv.Obj(("playable", Jv.T(r.Caps["playable"])), ("id", r.Id), ("kind", r.Kind), ("family", r.Family), ("name", r.Name), ("network_name", r.NetworkName),
            ("manufacturer", r.Manufacturer), ("model", r.Model), ("model_number", r.ModelNumber), ("firmware", r.Firmware), ("ip", r.Ip), ("location", r.Location),
            ("caps", r.Caps), ("settings", r.Settings), ("first_seen", r.FirstSeen), ("last_seen", r.LastSeen));

    /* devices.js json(r, full): the device as its page shows it. */
    public JsObj Json(SqliteConnection c, DeviceRecord r, bool full)
    {
        var online = Online(r);
        var caps = Profiles.Effective(RecordJs(r));
        // A phone with a USB DAC in use has a streamer's Output, for the DAC (item 265).
        var usb = r.Kind == "phone" ? hub.Phones.UsbChips(r.Id, "rates") : null;
        var streamer = Players.StreamerKind(r.Kind) || usb != null;
        var o = Jv.Obj(
            ("id", r.Id), ("kind", r.Kind), ("family", r.Family),
            ("name", r.Name ?? r.NetworkName), ("network_name", r.NetworkName), ("renamed", r.Name != null),
            ("manufacturer", r.Manufacturer), ("model", r.Model), ("model_number", r.ModelNumber), ("firmware", r.Firmware), ("ip", r.Ip),
            ("online", online), ("state", online ? StateOf(r) : "offline"),
            ("enabled", Enabled(r)), ("can_toggle", r.Kind != "phone"), ("hidden", Hidden(r)));
        if (r.Kind == "phone") o["shared"] = Shared(r);
        o["output"] = streamer ? Jv.Obj(
            ("mode", r.Settings["mode"] is string mode && mode is "original" or "x2" or "x4" or "max" ? mode : "original"),
            ("bits", r.Settings["bits"] is double b && b is 24 or 32 ? (object)b : "auto"),
            ("flac32", Transcoder.Flac32)) : null;
        // A filter other than the standard one (minimum phase, gentle: items 248, 259), said only where it is set (a
        // device left at Whole track, scrapped, is the standard filter's); made as it plays, and how fast that went.
        // "minphase" from before Phase was its own choice (item 318) said as what it is now: the standard filter, Phase minimum.
        var hires = r.Settings["filter_hires"] is "minphase" ? "standard" : r.Settings["filter_hires"] as string;   // the filter for hi-res sources (item 298), said where set
        var filter = r.Settings["filter"] is "minphase" ? null : r.Settings["filter"];
        var minimum = Upsample.Shape.MinimumOf(r.Settings);
        if (streamer && (Upsample.Shape.OfFilter(filter, minimum) != null || Upsample.Shape.OfFilter(hires, minimum) != null))
        {
            var output = (JsObj)o["output"]!;
            if (Upsample.Shape.OfFilter(filter) != null) output["filter"] = filter;
            if (hires != null) output["filter_hires"] = hires;
            if (minimum) output["phase"] = "minimum";
            output["making"] = Upsample.MadeAsPlayed.Note(0);
        }
        else if (streamer && hires != null) ((JsObj)o["output"]!)["filter_hires"] = hires;
        // The highest rate its owner allows (item 240), said only where it is set: Auto by its absence.
        if (streamer && RateCap.Of(r.Settings["max_rate"]) is { } cap) ((JsObj)o["output"]!)["max_rate"] = cap;
        // DSD as PCM, low-passed (item 241), said only where it is set: Off by its absence.
        if (streamer && DsdLowpass.Of(r.Settings["dsd_lowpass"]) is { } cut) ((JsObj)o["output"]!)["dsd_lowpass"] = cut;
        // PCM as DSD (item 243), said only where it is set, with how fast it was made as it played (259): Off by its absence.
        if (streamer && Upsample.DsdPlan.Of(r.Settings["dsd_out"]) is { } up)
        {
            ((JsObj)o["output"]!)["dsd_out"] = (double)up;
            ((JsObj)o["output"]!)["making"] = Upsample.MadeAsPlayed.Note(up);
            if (Upsample.DsdOut.Of(r.Settings["dsd_mod"]) is { } mod) ((JsObj)o["output"]!)["dsd_mod"] = mod;   // its modulator (item 303): the seventh order by its absence
        }
        if (streamer && Upsample.Headroom.Off(r.Settings)) ((JsObj)o["output"]!)["headroom"] = "off";   // no headroom when upsampling (item 348): auto by its absence
        // Chosen again, an Output that failed before says so (item 346: Players.Safety.cs).
        if (streamer && Players.FailedBefore(r.Settings, Players.OutputOf(r.Settings)) is { } before)
            ((JsObj)o["output"]!)["making"] = (((JsObj)o["output"]!)["making"] is string m ? m + " " : "") + before;
        // Its dither and the DAC's real bits (item 301), said only where set: flat, and as sent, by their absence.
        if (streamer && Upsample.Dither.Of(r.Settings["dither"]) is { } dn) ((JsObj)o["output"]!)["dither"] = dn;
        if (streamer && Upsample.Dither.BitsOf(r.Settings["real_bits"]) is var rb and > 0) ((JsObj)o["output"]!)["real_bits"] = (double)rb;
        // An album as one stream (item 300), said only where it is on.
        if (streamer && r.Settings["album_stream"] is true) ((JsObj)o["output"]!)["album_stream"] = true;
        if (streamer && r.Settings["mqa_dac"] is true) ((JsObj)o["output"]!)["mqa_dac"] = true;   // This DAC decodes MQA (item 418), said only where it is on
        // Its own player (MPD, item 306): where it was found, and whether it is played through (UPnP by its absence).
        if (streamer && r.Caps["mpd"] is JsObj found && found["address"] is string mpd) { o["mpd"] = mpd; if (Jv.Same(r.Settings["player"], "mpd")) ((JsObj)o["output"]!)["player"] = "mpd"; }
        o["first_seen"] = r.FirstSeen; o["last_seen"] = r.LastSeen;
        o["profile"] = caps["profile"]; o["editable"] = caps["editable"];
        o["playable"] = r.Kind != "upnp" || Jv.T(caps["playable"]);
        if (r.Kind == "local") o["location"] = System.Text.RegularExpressions.Regex.Replace(r.Location, "^(alsa|file):", "");
        o["rates"] = caps["rates"]; o["bits"] = caps["bits"]; o["dsd"] = caps["dsd"]; o["containers"] = caps["containers"];
        if (usb != null) { o["rates"] = usb; o["bits"] = hub.Phones.UsbChips(r.Id, "bits"); o["dsd"] = hub.Phones.UsbChips(r.Id, "dsd"); }
        o["levelling"] = Items.LevellingFor(c, r.Id);
        if (r.Kind != "sonos")
        {
            var dsp = PlaybackRoutes.DspFor(c, r.Id);
            o["dsp"] = dsp;
            var bands = Biquad.BandsOf(dsp);
            o["dsp_info"] = Jv.Obj(("active", Biquad.Active(dsp)), ("bands", (double)bands.Count), ("headroom", Biquad.Headroom(dsp, 48000.0)),
                ("peak", Math.Round(Biquad.PeakDb(bands, 48000) * 10, MidpointRounding.AwayFromZero) / 10));
        }
        if (full)
        {
            if (r.Kind != "local") o["location"] = r.Location;
            o["caps"] = r.Caps; o["settings"] = r.Settings;
            o["found_by"] = r.Kind == "sonos" ? "The Sonos household" : r.Kind == "phone" ? "The Mandarin app"
                : r.Kind == "local" ? "This computer (ALSA)"
                : r.Kind == SlimDevices.Kind ? "It connected to Mandarin" : "UPnP discovery";   // a SlimProto player finds Mandarin (item 313)
            var err = streamer ? hub.Upnp.ErrorOf(r.Id) : null;
            o["last_error"] = err is { } e ? Jv.Obj(("at", e.At), ("message", e.Message)) : r.Settings[Players.PutBackSetting] is JsObj back ? back : null;   // its Output put back (item 346)
            o["openhome"] = Jv.T(r.Caps["openhome"]);
            o["events"] = r.Kind == "upnp" ? hub.Upnp.EventsOf(r.Id) : null;
            // Volume: set on the device itself, or Mandarin's slider. Renderers only; never a Sonos room.
            o["volume_fixed"] = streamer && Players.FixedVolume(r);
            o["can_fix_volume"] = streamer && Jv.T(r.Caps["playable"]);
            // Its volume limit (item 691): any device whose volume Mandarin sets, a fixed one's aside.
            o["can_limit_volume"] = r.Kind is "sonos" or "phone" || (streamer && !Players.FixedVolume(r));
            o["volume_limit"] = VolumeLimit.Of(r.Id);
            // A SlimProto player's start-up volume (item 711): where it isn't fixed.
            o["can_startup_volume"] = r.Kind == SlimDevices.Kind && !Players.FixedVolume(r);
            o["startup_volume"] = BridgeVolume.IsVolume(r.Settings[BridgeVolume.Key]) ? r.Settings[BridgeVolume.Key] : null;
            o["takes_flac"] = r.Kind is not ("upnp" or SlimDevices.Kind) || Players.TakesFlac(r);
            o["continuous_pcm"] = r.Kind == SlimDevices.Kind && SlimDevices.Continuous(r.Caps);   // a Mandarin Bridge played continuous PCM (item 322)
        }
        return o;
    }

    /* The list, the playing first, then those online, by name. */
    public List<JsObj> List(SqliteConnection c)
    {
        static int Rank(JsObj d) => Jv.Same(d["state"], "playing") || Jv.Same(d["state"], "loading") ? 0 : Jv.T(d["online"]) ? 1 : 2;
        var list = Register.All(c).Select(r => Json(c, r, false)).ToList();
        list.Sort((a, b) => Rank(a) - Rank(b) is var d && d != 0 ? d : Library.Lc(Jv.Str(a["name"]), Jv.Str(b["name"])));
        return list;
    }

    public JsObj? Get(SqliteConnection c, string id) => Register.Get(c, id) is { } r ? Json(c, r, true) : null;

    /* api-devices.js withRadio: the zone a device plays in, and its Random Album Radio switch. */
    public JsObj WithRadio(SqliteConnection c, JsObj d, string id)
    {
        var zone = ZoneIdOf(id);
        d["zone_id"] = zone;
        d["radio"] = History.RadioEnabled(c, zone);
        return d;
    }
    public string ZoneIdOf(string id) => hub.Zone(id)?.ZoneId ?? id;

    /* A phone's page is there within ten seconds of its hello; asked sooner than that, it is brought up to date now. */
    public string? OwnPhone(SqliteConnection c, Device? dev)
    {
        if (dev == null || dev.Kind != "android") return null;
        var id = Phones.UidFor(dev.Id);
        if (Register.Get(c, id) == null) hub.SyncKnown();
        return Register.Get(c, id) != null ? id : null;
    }
}
