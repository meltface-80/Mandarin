// Store.cs — what the Bridge keeps (the Android app's Store.kt): its name on the network, its UDN (made once, kept
// for good: its SlimProto id is made from it, so Mandarin knows it after a restart), the DAC chosen where more than one
// is plugged in, how DSD goes (native where it can, DoP only, or none), and its volume as Mandarin set it. One JSON file in its data folder.
using System.Text.Json.Nodes;

namespace Mandarin.Bridge;

internal sealed class Store(string dir)
{
    private readonly object gate = new();
    private string FilePath => Path.Combine(dir, "settings.json");
    private JsonObject? data;

    private JsonObject Data
    {
        get
        {
            if (data != null) return data;
            try { data = JsonNode.Parse(File.ReadAllText(FilePath)) as JsonObject; }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Text.Json.JsonException) { /* none yet */ }
            return data ??= [];
        }
    }

    private string Get(string key, string fallback) { lock (gate) return Data[key] is JsonValue v && v.TryGetValue<string>(out var s) && s.Length > 0 ? s : fallback; }

    private void Set(string key, string value)
    {
        lock (gate)
        {
            Data[key] = value;
            Directory.CreateDirectory(dir);
            var tmp = FilePath + ".tmp";
            File.WriteAllText(tmp, Data.ToJsonString(new System.Text.Json.JsonSerializerOptions { WriteIndented = true }));
            File.Move(tmp, FilePath, true);
        }
    }

    public string Udn
    {
        get
        {
            var u = Get("udn", "");
            if (u.Length == 0) { u = "uuid:" + Guid.NewGuid(); Set("udn", u); }
            return u;
        }
    }

    public string Name { get => Get("name", "Mandarin Bridge (" + Environment.MachineName + ")"); set => Set("name", value.Trim()); }

    /* The DAC chosen (its Key), "" for the first one found. */
    public string Dac { get => Get("dac", ""); set => Set("dac", value); }

    /* An HDMI output's channels: "auto" (as the receiver or TV says), or 2, 6 or 8 whatever it says (a TV that says two
       with a soundbar behind it that plays more, item 545). */
    public string HdmiChannels { get => Get("hdmi_channels", "auto"); set => Set("hdmi_channels", value is "2" or "6" or "8" ? value : "auto"); }

    /* Its volume, as Mandarin's Settings → Audio Devices has it (item 711: Volume.cs): software volume on or off (on by
       default), the start-up volume (10 by default), the volume limit (40 by default; none, no limit). */
    public bool SoftwareVolume { get => Get("software_volume", "on") != "off"; set => Set("software_volume", value ? "on" : "off"); }
    public int StartupVolume { get => int.TryParse(Get("startup_volume", ""), out var v) && v is >= 1 and <= 100 ? v : 10; set => Set("startup_volume", Math.Clamp(value, 1, 100).ToString(System.Globalization.CultureInfo.InvariantCulture)); }
    public int? VolumeLimit
    {
        get => Get("volume_limit", "40") is var v && int.TryParse(v, out var l) && l is >= 1 and <= 99 ? l : null;
        set => Set("volume_limit", value is int l and >= 1 and <= 99 ? l.ToString(System.Globalization.CultureInfo.InvariantCulture) : "none");
    }

    /* "native" (natively where the DAC takes it, else DoP), "dop" (DoP only), or "pcm" (no DSD: the server makes it PCM). */
    public string DsdMode { get => Get("dsd", "native"); set => Set("dsd", value is "dop" or "pcm" ? value : "native"); }
}
