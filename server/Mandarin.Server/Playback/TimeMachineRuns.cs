// TimeMachineRuns.cs — a Time Machine tile playing on in a room (bug list item 621). A tap of Spin a Year, Time Drift,
// A Year Ago or Turning plays the album the tile's rule chooses (TimeMachineRun.cs) at once, and the room keeps the run:
// when its queue comes to the last seconds of its last track (the hub's OnQueueLow, as Random Album Radio is topped up),
// the tile's next album goes on its end. The run ends when the room is stopped, when something else is played there
// (the queue replaced), or when the tile has no album left (a spun year's every album played; A Year Ago's day played
// through). Spin a Year tapped again spins another year. Random Album Radio waits while a run is on.
//
// The runs are kept in the setting timeMachineRuns, { zone: { tile, year?, played: [album ids] } }, so a restart
// carries them on.
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Playback;

/// <summary>Time Machine runs: started by a tile's tap, topped up as the queue runs low, ended by Stop or another play.</summary>
internal static class TimeMachineRuns
{
    private const string Key = "timeMachineRuns";
    private static readonly HashSet<string> busy = [];
    private static readonly object gate = new();

    private static JsonObject All(SqliteConnection c) => Db.Setting(c, Key) as JsonObject ?? new JsonObject();

    /// <summary>The run kept for [zone], or null.</summary>
    public static TimeMachineRunState? Of(SqliteConnection c, string zone)
    {
        if (All(c)[zone] is not JsonObject o || o["tile"] is not JsonValue tv || !tv.TryGetValue<string>(out var tile) || !Library.RunTiles.Contains(tile)) return null;
        int? year = o["year"] is JsonValue yv && yv.TryGetValue<int>(out var y) ? y : null;
        var played = o["played"] is JsonArray a ? a.Select(x => x is JsonValue v && v.TryGetValue<long>(out var id) ? id : -1).Where(id => id >= 0).ToList() : [];
        return new TimeMachineRunState(tile, year, played);
    }

    /// <summary>Whether [zone] has a run on.</summary>
    public static bool On(SqliteConnection c, string zone) => Of(c, zone) != null;

    private static void Put(SqliteConnection c, string zone, TimeMachineRunState? run)
    {
        lock (gate)
        {
            var all = All(c);
            if (run == null) { if (!all.Remove(zone)) return; }
            else all[zone] = new JsonObject
            {
                ["tile"] = run.Tile, ["year"] = run.Year,
                ["played"] = new JsonArray(run.Played.Select(id => (JsonNode)id).ToArray()),
            };
            QueueStore.SetSetting(c, Key, all);
        }
    }

    /// <summary>The hub's hooks: a run topped up as the queue runs low, ended by Stop or by something else played.</summary>
    public static void Wire(Hub hub)
    {
        hub.OnQueueLow += (zone, st) => _ = TopUp(hub, zone).ContinueWith(t => hub.Log($"[time machine] {t.Exception?.InnerException?.Message}"), TaskContinuationOptions.OnlyOnFaulted);
        hub.OnReplaced += zone => End(hub, zone, "something else played");
        hub.OnStopped += zone => End(hub, zone, "stopped");
    }

    private static void End(Hub hub, string zone, string why)
    {
        using var c = Db.Open();
        var run = Of(c, zone);
        if (run == null) return;
        Put(c, zone, null);
        hub.Log($"[time machine] {zone}: {Name(run.Tile)} ended ({why})");
    }

    private static string Name(string tile) => tile switch { "spin" => "Spin a Year", "drift" => "Time Drift", "ago" => "A Year Ago", _ => "Turning" };

    /// <summary>
    /// A tile tapped in a zone: its first album played now and the run kept; { tile, album, line, year? }, or album null
    /// with `said` (why) when the tile has nothing to play, the room left as it was.
    /// </summary>
    public static async Task<JsonObject> Start(Hub hub, string zoneOrOutput, string tile)
    {
        var zone = hub.Zone(zoneOrOutput)?.ZoneId ?? zoneOrOutput;
        TimeMachineRunState? was;
        using (var c = Db.Open()) was = Of(c, zone);
        var next = await Library.TimeMachineNext(tile, was, started: true);
        if (next.Album == null) return new JsonObject { ["tile"] = tile, ["album"] = null, ["said"] = next.Said };
        await Items.PlayAlbum(hub, zoneOrOutput, next.Album.Id, "play_now");   // the run before it, if any, ends here (OnReplaced)
        using (var c = Db.Open()) Put(c, zone, next.Run);
        hub.Log($"[time machine] {zone}: {Name(tile)} played \"{next.Album.Title}\" by {next.Album.Artist} ({next.Line})");
        return new JsonObject
        {
            ["tile"] = tile, ["album"] = Library.AlbumJson(next.Library!, next.Album), ["line"] = next.Line, ["year"] = next.Run.Year,
        };
    }

    /// <summary>The run in [zone], if any, given its next album on the end of the queue; ended when it has none.</summary>
    public static async Task TopUp(Hub hub, string zone)
    {
        TimeMachineRunState? run;
        using (var c = Db.Open()) run = Of(c, zone);
        if (run == null) return;
        lock (gate) { if (!busy.Add(zone)) return; }
        try
        {
            var next = await Library.TimeMachineNext(run.Tile, run, started: false);
            if (next.Album == null)
            {
                using var c = Db.Open();
                Put(c, zone, null);
                hub.Log($"[time machine] {zone}: {Name(run.Tile)} ended ({next.Said})");
                return;
            }
            await Items.PlayAlbum(hub, zone, next.Album.Id, "queue");
            using (var c = Db.Open()) { if (Of(c, zone) != null) Put(c, zone, next.Run); }   // not if ended meanwhile
            hub.Log($"[time machine] {zone}: {Name(run.Tile)} queued \"{next.Album.Title}\" by {next.Album.Artist} ({next.Line})");
        }
        finally { lock (gate) busy.Remove(zone); }
    }
}
