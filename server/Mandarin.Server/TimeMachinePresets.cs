// TimeMachinePresets.cs — Audio Time Machine's six presets (bug list item 614): the settings page's settings kept under
// a number, 1 to 6, and a name if the owner gives one, to come back to with one tap. A preset holds every setting
// (TimeMachineSettings) but where Time Drift has got to: loading one leaves the clock where it is, even where the
// preset's Time Drift starts in another year. The preset in use is the one whose settings are the settings now, the
// genres left out in any order; none when they are no preset's.
//
//   POST /api/settings/time-machine/preset { slot: 1–6, save?: true, name?: "…" }
//        save: the settings now kept in the slot, under the name (blank: none, the box shows its number);
//        else the slot's settings made the settings now (404 when it holds none). Answers as GET /api/settings/time-machine.
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Library
{
    /// <summary>The setting the presets are kept under: a list of six, each null or { name, settings }.</summary>
    internal const string TimeMachinePresetsKey = "timeMachinePresets";

    private const int PresetCount = 6, PresetNameMax = 24;

    private static JsonNode?[] PresetsOf(SqliteConnection c)
    {
        var kept = Setting(c, TimeMachinePresetsKey, null) as JsonArray;
        return Enumerable.Range(0, PresetCount).Select(i => kept != null && i < kept.Count && kept[i] is JsonObject o && o["settings"] is JsonObject ? o.DeepClone() : null).ToArray();
    }

    // The settings as compared: as kept, the genres left out in one order.
    private static JsonObject Compared(TimeMachineSettings cfg) =>
        TimeMachine.Json(cfg with { LeaveOut = cfg.LeaveOut.Order(StringComparer.OrdinalIgnoreCase).ToList() });

    /// <summary>The six boxes as the page and the app draw them, and which is in use (1–6), null when none.</summary>
    private static (JsonArray Boxes, int? InUse) PresetsJson(SqliteConnection c, TimeMachineSettings cfg)
    {
        var now = Compared(cfg);
        int? inUse = null;
        var boxes = new JsonArray();
        foreach (var (p, i) in PresetsOf(c).Select((p, i) => (p, i)))
        {
            if (p is null) { boxes.Add(null); continue; }
            if (inUse == null && JsonNode.DeepEquals(Compared(TimeMachine.Read(p["settings"])), now)) inUse = i + 1;
            boxes.Add(new JsonObject { ["name"] = p["name"]?.DeepClone() });
        }
        return (boxes, inUse);
    }

    private static async Task<bool> TimeMachinePreset(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        if (b is not JsonObject ask || ask["slot"] is not JsonValue sv || !sv.TryGetValue<double>(out var sd) || sd != Math.Floor(sd) || sd is < 1 or > PresetCount)
            return await JsError(ctx, 400, "slot must be 1 to 6");
        var slot = (int)sd;
        using var c = Db.Open();
        var presets = PresetsOf(c);
        var cfg = TimeMachineSettingsOf(c);
        if (ask["save"] is JsonValue save && save.TryGetValue<bool>(out var saving) && saving)
        {
            var name = ask["name"] is JsonValue nv && nv.TryGetValue<string>(out var n) ? n.Trim() : "";
            if (name.Length > PresetNameMax) return await JsError(ctx, 400, $"name must be at most {PresetNameMax} letters");
            presets[slot - 1] = new JsonObject { ["name"] = name.Length > 0 ? name : null, ["settings"] = TimeMachine.Json(cfg) };
            SetSetting(c, TimeMachinePresetsKey, new JsonArray(presets));
        }
        else
        {
            if (presets[slot - 1] is not JsonObject p) return await JsError(ctx, 404, $"Preset {slot} holds no settings");
            var at = DriftAt(c, cfg);   // where Time Drift has got to, kept whatever year the preset's starts in
            var loaded = TimeMachine.Read(p["settings"]);
            SetSetting(c, TimeMachine.Key, TimeMachine.Json(loaded));
            SetDriftAt(c, loaded, at);
        }
        return await Send(ctx, TimeMachineState(c, s));
    }
}
