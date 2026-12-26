// Bridge.Routes.cs — what the Bridge answers over HTTP: /dac.json for Mandarin, /update and /log (Update.cs, Kept.cs:
// item 291; dev's builds only for the Mandarin it plays for, item 637: Guard.cs), /capture (Capture.cs, item 412), and its own web page (Web.cs) with what that page reads and sets. Mandarin plays it over SlimProto
// (Slim.cs, item 316): the UPnP description, control and eventing it answered before are gone.
using System.Text.Json.Nodes;

namespace Mandarin.Bridge;

internal sealed partial class Bridge
{
    private const string Json = "application/json";

    private Http.Response Route(Http.Request r)
    {
        var p = r.Path;
        // Only JSON, and only from its own page or no page at all, may change it (item 352: Guard.cs).
        if (Guard.Refused(r) is { } refused) return Http.Response.Text(403, new JsonObject { ["error"] = refused }.ToJsonString(), Json);
        if (p == "/dac.json" && r.Method == "GET") return Http.Response.Text(200, DacJson().ToJsonString(new System.Text.Json.JsonSerializerOptions { WriteIndented = true }), Json);
        // Headless (the Raspberry Pi image, item 706): no Now Playing page, and its own page the short one (item 711:
        // WebShort.cs), its volume as Mandarin set it, to check.
        if (opts.Headless && p == "/now") return Http.Response.Text(404, "");
        if (opts.Headless && p == "/" && r.Method is "GET" or "HEAD") return Http.Response.Text(200, WebShort.Page, "text/html; charset=\"utf-8\"");
        // Its volume, from Mandarin (item 711: Volume.cs).
        if (p == "/api/volume" && r.Method == "POST") return VolumeSet(r);
        if (p == "/" && r.Method is "GET" or "HEAD") return Http.Response.Text(200, Web.Page, "text/html; charset=\"utf-8\"");
        if (p == "/api/state" && r.Method == "GET") return Http.Response.Text(200, State().ToJsonString(), Json);
        // Its Now Playing screen, full screen on the HDMI output's screen (item 546: NowScreen.cs), and what it reads.
        if (p == "/now" && r.Method is "GET" or "HEAD") return Http.Response.Text(200, NowScreen.Page, "text/html; charset=\"utf-8\"");
        if (p == "/api/now" && r.Method == "GET") return Http.Response.Text(200, NowJson().ToJsonString(), Json);
        if (p == "/api/settings" && r.Method == "POST") return Settings(r);
        if (p == "/update" && r.Method == "POST") return Updated(r);
        if (p == "/log" && r.Method == "GET") return Http.Response.Text(200, Kept.Text(), "text/plain; charset=utf-8");
        if (Capture.Is(p)) return capture.Route(r);
        return Http.Response.Text(404, "");
    }

    // Updated to Mandarin's release {tag} (Update.cs): begun, or why not.
    private Http.Response Updated(Http.Request r)
    {
        string tag;
        try { tag = (string?)(JsonNode.Parse(r.Text) as JsonObject)?["tag"] ?? ""; }
        catch (System.Text.Json.JsonException) { tag = ""; }
        if (tag == "test-bridge" && Guard.NotDev(r, slim.Server) is { } notDev)
        {
            log($"[update] dev's builds asked for from {r.From}, not the Mandarin it plays for ({slim.Server?.ToString() ?? "none"}): refused");
            return Http.Response.Text(409, new JsonObject { ["error"] = notDev }.ToJsonString(), Json);
        }
        var (ok, why) = update.Start(tag);
        return Http.Response.Text(ok ? 202 : 409, (ok ? update.State() : new JsonObject { ["error"] = why }).ToJsonString(), Json);
    }

    /* What the web page shows: the Bridge, the DACs and the one played to, what plays, and the Mandarin it is played by. */
    private JsonObject State()
    {
        var d = Dac;
        var c = slim.Current;
        var now = player.Now();
        var line = d == null ? "No USB DAC plugged in" : player.Error ?? slim.TransportState() switch
        {
            "PLAYING" => "Playing" + (now is { } n ? " · " + Describe(n) : ""),
            "PAUSED_PLAYBACK" => "Paused",
            "TRANSITIONING" => "Loading…",
            _ => "Ready",
        };
        return new JsonObject
        {
            ["name"] = store.Name, ["version"] = Program.Version + " (" + Program.Commit + ")", ["address"] = BaseUrl(), ["status"] = line, ["dsd_mode"] = store.DsdMode, ["dsd_fix"] = d?.KernelFix,
            ["hdmi"] = d?.Hdmi != null, ["hdmi_channels"] = store.HdmiChannels, ["hdmi_channels_said"] = d?.Hdmi != null ? d.Channels : null,
            ["dac"] = d?.Key, ["dacs"] = new JsonArray([.. dacs.Select(x => (JsonNode)new JsonObject
            {
                ["key"] = x.Key, ["name"] = x.Name, ["maker"] = x.Maker,
                ["takes"] = (x.Rates.Count > 0 ? $"{x.Rates.Min() / 1000.0:0.#}–{x.Rates.Max() / 1000.0:0.#} kHz" : "no PCM rates") + (x.Bits.Count > 0 ? $", up to {x.Bits.Max()}-bit" : "") + (x.Hdmi != null ? $", {x.Channels} channels" : "")
                    + (x.Native.Count > 0 ? ", native DSD" + x.Native.Max() : x.Dop.Count > 0 ? ", DSD" + x.Dop.Max() + " as DoP" : "")
                    + (x.KernelFix != null ? " (native DSD held back by this computer's kernel)" : ""),
            })]),
            ["track"] = c == null ? null : new JsonObject { ["title"] = c.Title, ["artist"] = c.Artist, ["album"] = c.Album, ["state"] = slim.TransportState() },
            ["joined"] = slim.Joined,
            ["mandarin"] = slim.Server is { } at ? new JsonObject { ["at"] = at.ToString(), ["seconds_ago"] = (int)(DateTime.UtcNow - slim.LastHeard).TotalSeconds } : null,
            ["volume"] = volume.Json(),
            ["dac_json"] = DacJson(),
        };
    }

    // Its volume settings, as Mandarin has them (item 711): kept, played at once.
    private Http.Response VolumeSet(Http.Request r)
    {
        JsonObject? o;
        try { o = JsonNode.Parse(r.Text is { Length: > 0 } t ? t : "{}") as JsonObject; }
        catch (System.Text.Json.JsonException) { o = null; }
        if (o == null) return Http.Response.Text(400, "{\"error\":\"not JSON\"}", Json);
        var software = store.SoftwareVolume;
        if (volume.Set(o) is { } why) return Http.Response.Text(400, new JsonObject { ["error"] = why }.ToJsonString(), Json);
        log($"[volume] from Mandarin: software volume {(store.SoftwareVolume ? "on" : "off")}, start-up {store.StartupVolume}, limit {store.VolumeLimit?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "none"}");
        if (software != store.SoftwareVolume) { lastCaps = "-"; Look(); slim.Rehello(); }   // its fixed (or not) said again
        return Http.Response.Text(200, volume.Json().ToJsonString(), Json);
    }

    private static string Describe((double Rate, string Kind, int Dsd) n) => n.Kind switch
    {
        "dsd" => $"native DSD{n.Dsd}",
        "dop" => $"DSD{n.Dsd} as DoP",
        _ => $"{n.Rate / 1000:0.#} kHz",
    };

    // The web page's settings: the name on the network, the DAC played to, and how DSD goes. Each change a hello again.
    private Http.Response Settings(Http.Request r)
    {
        if (JsonNode.Parse(r.Text is { Length: > 0 } t ? t : "{}") is not JsonObject o) return Http.Response.Text(400, "{\"error\":\"not JSON\"}", Json);
        if (o["name"] is JsonValue n && n.TryGetValue<string>(out var name))
        {
            if (name.Trim().Length is 0 or > 64) return Http.Response.Text(400, "{\"error\":\"a name of 1 to 64 characters\"}", Json);
            store.Name = name;
        }
        if (o["dac"] is JsonValue dv && dv.TryGetValue<string>(out var key)) store.Dac = key;
        if (o["dsd_mode"] is JsonValue mv && mv.TryGetValue<string>(out var mode)) store.DsdMode = mode;
        if (o["hdmi_channels"] is JsonValue hv && hv.TryGetValue<string>(out var hc)) store.HdmiChannels = hc;
        lastCaps = "-";   // said again, whatever changed
        Look();
        slim.Rehello();
        return Http.Response.Text(200, State().ToJsonString(), Json);
    }
}
