// Volume.cs — the Bridge's volume (bug list item 711). It played every track at full scale, whatever Mandarin's slider
// said: its volume was the DAC's alone, so on a DAC with no volume of its own (or one at its top) Mandarin's slider, its
// Fixed volume switch and its volume limit did nothing. Now, as Mandarin's Settings → Audio Devices has it for the Bridge:
// - software volume (on by default): Mandarin's level (SlimProto's audg) is the engine's gain, which never touches DSD's
//   bits nor an MQA track sent untouched (the engine's Untouched.cs); off (Mandarin's Fixed volume), the samples go to
//   the DAC untouched, at full scale, as before;
// - the start-up volume (10 by default): the level it starts at, until Mandarin says otherwise (Mandarin gives it the
//   same at its hello);
// - the volume limit (40 by default; none, no limit): the most it plays at, whatever it is asked. Mandarin holds its
//   slider there too; the Bridge holds it again, so nothing past it reaches the DAC.
// Mandarin tells it the three (POST /api/volume) as it connects and whenever they are changed; they are kept, and its
// page shows them beside what it plays at now, to check that they match.
using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Bridge;

internal sealed class Volume(Store store, Player player)
{
    private readonly object gate = new();
    private double? asked;   // Mandarin's level, 0–1, since it started; null until it says

    /* When Mandarin last told it its volume settings (null: not since it started). */
    public DateTime? Told { get; private set; }

    /* The level the engine plays at, 0–1: Mandarin's (or the start-up volume until it says), held at the limit; full
       scale where software volume is off, but for silence (muted). */
    public double Level
    {
        get
        {
            lock (gate)
            {
                var a = asked ?? store.StartupVolume / 100.0;
                if (!store.SoftwareVolume) return a <= 0 ? 0 : 1;
                return Math.Min(a, (store.VolumeLimit ?? 100) / 100.0);
            }
        }
    }

    /* Mandarin's level (audg), 0–1. */
    public void Asked(double level)
    {
        lock (gate) asked = Math.Clamp(level, 0, 1);
        Apply();
    }

    /* Mandarin's settings: software_volume, startup_volume (1–100), volume_limit (1–99, or null for none). Why not, or null. */
    public string? Set(JsonObject o)
    {
        bool? software = o["software_volume"] is JsonValue sv && sv.TryGetValue<bool>(out var s) ? s : null;
        int? startup = null, limit = null;
        if (o["startup_volume"] is JsonValue uv)
        {
            if (!uv.TryGetValue<double>(out var u) || u is < 1 or > 100 || Math.Floor(u) != u) return "startup_volume must be a whole number from 1 to 100";
            startup = (int)u;
        }
        var hasLimit = o.ContainsKey("volume_limit");
        if (o["volume_limit"] is JsonValue lv)
        {
            if (!lv.TryGetValue<double>(out var l) || l is < 1 or > 99 || Math.Floor(l) != l) return "volume_limit must be a whole number from 1 to 99, or null for none";
            limit = (int)l;
        }
        lock (gate)
        {
            if (software is { } sw) store.SoftwareVolume = sw;
            if (startup is { } st) store.StartupVolume = st;
            if (hasLimit) store.VolumeLimit = limit;
            Told = DateTime.UtcNow;
        }
        Apply();
        return null;
    }

    /* The level to the engine. */
    public void Apply() => player.SetGain(Level);

    /* What its page and /dac.json say of it. */
    public JsonObject Json()
    {
        var level = Level;
        return new JsonObject
        {
            ["software_volume"] = store.SoftwareVolume, ["startup_volume"] = store.StartupVolume, ["volume_limit"] = store.VolumeLimit,
            ["level"] = Math.Round(level * 100, 1),
            ["db"] = level > 0 ? Math.Round(20 * Math.Log10(level), 1) : null,
            ["told"] = Told?.ToString("o", CultureInfo.InvariantCulture),
        };
    }
}
