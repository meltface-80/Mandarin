// Bridge.cs — this computer as a SlimProto player of Mandarin's (Slim.cs, item 316; before, a UPnP MediaRenderer; the
// Android app's DacService.kt): the DAC chosen (the one set on its web page, else the first USB DAC found), played
// through the audio engine (Player.cs) and nothing else. What the DAC takes is at /dac.json, with what plays now, and
// its highest rate is in its hello; Mandarin reads the rest from /dac.json. A DAC plugged in or taken out, or a new
// name, is a hello again, so Mandarin reads it afresh.
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text.Json.Nodes;

namespace Mandarin.Bridge;

internal sealed partial class Bridge
{
    /* What it is, as /dac.json and its hello say it. */
    public const string Model = "Mandarin Bridge";

    private readonly Options opts;
    private readonly Store store;
    private readonly Player player;
    private readonly Slim slim;
    private readonly Volume volume;
    private readonly Http http;
    private readonly Action<string> log;
    // Updated from Mandarin's Settings → Updates (item 291).
    private readonly Update update;
    // What the DAC is fed, recorded when Mandarin asks (/capture, item 412): the evidence for its bit-perfect check.
    private readonly Capture capture;
    private volatile List<Dac> dacs = [];
    private string lastCaps = "", toldFix = "";

    public Bridge(Options opts, Action<string> log)
    {
        (this.opts, this.log) = (opts, log);
        store = new Store(opts.Data);
        Kept.Who = () => store.Name;
        player = new Player(opts.Engine, opts.Ffmpeg, log);
        http = new Http(opts.Port, Route, log);
        volume = new Volume(store, player);
        volume.Apply();   // the start-up volume, until Mandarin says
        slim = new Slim(player, Capabilities, () => store.Name, store.Udn, opts.Server, log, volume.Asked);
        update = new Update(opts.UpdateApi, opts.Data, log, Program.Restart, opts.Curl);
        capture = new Capture(player, opts.Data, () => Dac != null, CaptureAbout);
    }

    /* What a recording says of where it was made, as it starts: the DAC, the DSD setting, the track and where in it. */
    private JsonObject CaptureAbout() => new()
    {
        ["device"] = DacJson()["dac"]?.DeepClone(), ["dsd_setting"] = store.DsdMode,
        ["track"] = new JsonObject { ["uri"] = slim.Current?.Uri, ["position_ms"] = Math.Round(player.Seconds * 1000) },
    };

    /* The DAC played to: the one chosen, else the first found; null with none plugged in. */
    public Dac? Dac
    {
        get
        {
            var list = dacs;
            return list.FirstOrDefault(d => d.Key == store.Dac) ?? list.FirstOrDefault();
        }
    }

    public void Start()
    {
        Look();
        http.Start();
        slim.Start();
        new Thread(Heartbeat) { IsBackground = true, Name = "heartbeat" }.Start();
        log($"[bridge] \"{store.Name}\" at {BaseUrl() ?? "(no network yet)"}");
    }

    public void Stop() { slim.Stop(); http.Stop(); player.Close(); }

    // The DACs looked at again (every few seconds): one plugged in or taken out, the engine opened on the one now played to, and the change said.
    private void Look()
    {
        dacs = Dacs.Find(opts.Asound, opts.Sys, opts.Amixer);
        var d = Dac;
        // Its native DSD held back by the kernel (item 323): said once for each DAC, with the line that offers it.
        if (d?.KernelFix is { } fix && fix != toldFix) { toldFix = fix; log($"[bridge] {d.Name} takes DSD natively (its USB descriptor says so), but this computer's kernel offers it only as DoP. To have it natively: echo \"{fix}\" | sudo tee /etc/modprobe.d/mandarin-dsd.conf, then unplug the DAC and plug it in again (or restart)"); }
        var nativeDsd = store.DsdMode == "native" ? d?.EngineDsd ?? "" : "";
        // The DAC found, played to where it is (or, given --device, there: the tests' file); none, the engine closed.
        if (d != null)
        {
            var was = player.IsOpen;
            player.Open(opts.Device.Length > 0 ? opts.Device : d.Location, nativeDsd, Channels(d));
            if (!was) slim.DacCame();
        }
        else player.Close();
        var caps = store.Name + "|" + DacJson()["dac"]?.ToJsonString();
        if (caps != lastCaps)
        {
            var first = lastCaps.Length == 0;
            lastCaps = caps;
            if (!first) { log("[bridge] the DAC changed: " + (d?.Name ?? "none")); slim.Rehello(); }
        }
    }

    private void Heartbeat()
    {
        while (true)
        {
            Thread.Sleep(5000);
            try { Look(); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { log("[bridge] " + e.Message); }
        }
    }

    /* The channels it is played (item 545): an HDMI output's as its receiver says, or as set; a USB DAC's two. */
    public int Channels(Dac d) => d.Hdmi == null ? 2 : int.TryParse(store.HdmiChannels, out var n) ? n : d.Channels;

    /* The DSD this DAC is given, as the setting says: native words where it takes them (DoP for the rest), DoP only, or none. */
    private List<int> Dsd(Dac d) => store.DsdMode switch
    {
        "pcm" => [],
        "dop" => d.Dop,
        _ => [.. d.Native.Union(d.Dop).Order()],
    };

    /* Its hello's capabilities: what it is, the DAC's highest rate, FLAC and PCM (DSD where the DAC takes it), its own web port and its UDN;
       and that it takes Mandarin's continuous PCM (item 322: Slim.cs), made at its volume (ServerVolume=1, item 725), and
       DSD's bits in it where the DAC takes DSD (ContinuousDsd=1, item 726), handed on untouched, native or DoP. */
    public string Capabilities()
    {
        var d = Dac;
        var max = d is { Rates.Count: > 0 } ? d.Rates.Max() : 48000;
        var dsd = d != null && Dsd(d).Count > 0 ? ",ContinuousDsd=1,dsf,dff" : "";
        return $"Model=mandarinbridge,ModelName={Model},Firmware={Program.Version},MaxSampleRate={max},MandarinBridge={http.Port},UDN={store.Udn},ContinuousPcm=1,CutRun=1,ServerVolume=1,flc,pcm,wav{dsd}";
    }

    /* /dac.json: the DAC, what it takes, and what it is being fed (the Android app's, the same words). */
    public JsonObject DacJson()
    {
        var d = Dac;
        var dac = new JsonObject { ["attached"] = d != null, ["permission"] = d != null };
        if (d != null)
        {
            dac["device"] = d.Name; dac["manufacturer"] = d.Maker.Length > 0 ? d.Maker : null; dac["usb_id"] = d.UsbId; dac["card"] = d.Card;
            // Mandarin's slider is its software volume (item 711: Volume.cs); fixed where that is off.
            dac["volume_control"] = true; dac["fixed"] = !store.SoftwareVolume; dac["dsd_mode"] = store.DsdMode;
            // Every depth up to the DAC's widest format: a shallower sample goes to the DAC in that format.
            var widest = d.Bits.DefaultIfEmpty(0).Max();
            dac["rates"] = new JsonArray([.. d.Rates.Select(r => (JsonNode)r)]);
            dac["bits"] = new JsonArray([.. new[] { 16, 24, 32 }.Where(b => b <= widest).Union(d.Bits).Order().Select(b => (JsonNode)b)]);
            dac["dac_bits"] = new JsonArray([.. d.Bits.Select(b => (JsonNode)b)]);
            dac["dsd"] = new JsonArray([.. Dsd(d).Select(m => (JsonNode)m)]);
            dac["dsd_native"] = new JsonArray([.. d.Native.Select(m => (JsonNode)m)]);
            dac["dsd_dop"] = new JsonArray([.. d.Dop.Select(m => (JsonNode)m)]);
            // Its USB descriptor's word on raw DSD, and where the kernel holds it back, the line that offers it (item 323).
            dac["dsd_raw"] = d.RawDsd;
            dac["dsd_kernel_fix"] = d.KernelFix;
            // An HDMI output (item 545): the channels it is played, what its receiver or TV says, and the setting.
            if (d.Hdmi != null) { dac["hdmi"] = true; dac["channels"] = Channels(d); dac["hdmi_channels_said"] = d.Channels; dac["hdmi_channels"] = store.HdmiChannels; }
        }
        var now = player.Now();
        return new JsonObject
        {
            ["model"] = Model, ["version"] = Program.Version, ["platform"] = "linux", ["name"] = store.Name, ["udn"] = store.Udn, ["dac"] = dac,
            // Which build it is, for which machine, and that Mandarin can update it (POST /update, item 291): where that is.
            ["commit"] = Program.Commit, ["arch"] = Update.Arch, ["updates"] = true, ["update"] = update.State(),
            // Its newest lines, for Mandarin's one log (Kept.cs); none named where Mandarin OS has them already (item 425).
            ["log"] = Kept.Journal ? null : "/log",
            // A recording of what the DAC is fed, made when asked (Capture.cs, item 412), a whole track in parts (item 286).
            ["capture"] = "/capture", ["capture_parts"] = true,
            // Its volume, as Mandarin set it (item 711: Volume.cs), and where it is now, for its page and Mandarin to check.
            ["volume"] = volume.Json(),
            // The engine gives the DAC every PCM track in 32-bit words, at the software volume's gain (1, untouched, where it
            // is off or at 100%; DSD never scaled): said as it is (item 287). Made by Mandarin in its stream ("server",
            // item 725): what comes is handed on, at the level the slider says.
            ["now"] = now is { } n ? new JsonObject
            {
                ["rate"] = n.Rate, ["bits"] = n.Kind == "pcm" ? 32 : 0, ["kind"] = n.Kind, ["dsd"] = n.Dsd, ["transport"] = slim.TransportState(),
                ["volume"] = !store.SoftwareVolume ? "fixed" : player.Uri.Contains("lv=", StringComparison.Ordinal) ? "server" : "software", ["level"] = Math.Round(volume.Level * 100, 1), ["untouched"] = n.Kind != "pcm" || volume.Level >= 1,
            } : null,
        };
    }

    /*
     * Where this computer is on the home network: the address it would reach the world from (its default route,
     * asked of the system by a UDP "connect", which sends nothing), so a Docker or VPN bridge (docker0, 172.17.x.x) is
     * never the one said; with no route, the first IPv4 address of an interface that is up.
     */
    public static IPAddress? LanAddress()
    {
        try
        {
            using var s = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
            s.Connect(new IPEndPoint(IPAddress.Parse("192.0.2.1"), 9));
            if (s.LocalEndPoint is IPEndPoint { Address: var a } && !IPAddress.Any.Equals(a) && !IPAddress.IsLoopback(a)) return a;
        }
        catch (SocketException) { /* no route: the interfaces, below */ }
        try
        {
            return NetworkInterface.GetAllNetworkInterfaces()
                .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback)
                .SelectMany(n => n.GetIPProperties().UnicastAddresses).Select(a => a.Address)
                .FirstOrDefault(a => a.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a));
        }
        catch (NetworkInformationException) { return null; }
    }

    public string? BaseUrl() => (opts.Address ?? LanAddress()?.ToString()) is { } a ? $"http://{a}:{http.Port}" : null;
}
