// Offsets.cs — each CD drive's read offset, once found (CD-2 of todo.md), kept by its model in cd-drives.json in the
// data folder, so a disc AccurateRip doesn't know is still read right by a drive it has seen before.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Rip;

internal static class Offsets
{
    private static readonly object Gate = new();

    private static string File_ => Path.Combine(Server.DataDir, "cd-drives.json");

    /// <summary>The offset kept for <paramref name="model"/>, or null.</summary>
    public static int? Of(string model)
    {
        lock (Gate) return Read()[model]?["offset"]?.GetValue<int>();
    }

    /// <summary><paramref name="offset"/> kept for <paramref name="model"/>.</summary>
    public static void Keep(string model, int offset)
    {
        lock (Gate)
        {
            var all = Read();
            all[model] = new JsonObject { ["offset"] = offset };
            File.WriteAllText(File_, all.ToJsonString());
        }
    }

    private static JsonObject Read()
    {
        try { return File.Exists(File_) && JsonNode.Parse(File.ReadAllText(File_)) is JsonObject o ? o : []; }
        catch (System.Text.Json.JsonException) { return []; }
    }
}
