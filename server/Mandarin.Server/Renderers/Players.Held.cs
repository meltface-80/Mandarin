// Players.Held.cs — a list put on a renderer NOT PLAYING (bug list item 570, Playback/Handover.Moves.cs): home again,
// the phone's list waits in the home zone for Play. The renderer is stopped (paused on what it held before, Play would
// have carried that on) and told nothing else until Play, which starts the list's track at the second it was held at.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Renderers;

internal sealed partial class Players
{
    /* [items] on renderer [id] at [index], [seconds] in, stopped: Play starts them there. */
    public async Task Hold(string id, List<PlayItem> items, int index, double seconds)
    {
        NoPlayOn(id);
        var p = Get(id);
        var list = items.Take(QueueMax).Select(ToItem).ToList();
        if (list.Count == 0) throw new HubError(500, "Nothing to play");
        var at = Math.Max(0, Math.Min(list.Count - 1, index));
        ZoneState before;
        lock (zm.Gate) before = zm.State.GetValueOrDefault(id) ?? ZoneState.Blank();
        lock (gate)
        {
            p.Queue = list; p.Index = at; p.Next = null; p.Run = null; p.Successor = null;
            p.Played = p.Shuffle ? [list[at]] : [];
            p.ExpectStop = true;   // its stop is ours, no end of a track
            p.Heard = false;
            // What it still names, stopped, is what it held before: not taken for a track of this list (Players.Poll.cs).
            p.NamesBefore = before.DeviceUri.Length > 0 ? before.DeviceUri : null;
            p.Held = (at, Math.Max(0, seconds));
        }
        try { await Serially(p, RendererOf(p).Stop); } catch (RendererError) { /* stopped already */ }
        var it = list[at];
        var next = ZoneState.Blank(before.VolumeValue);
        next.State = "stopped";
        next.TrackUri = it.Uri; next.TrackId = it.TrackId; next.TrackNumber = at + 1; next.QueueLength = list.Count; next.OnQueue = true;
        next.Position = Math.Max(0, seconds); next.Duration = it.Duration; next.Sent = it.Sent;
        next.Title = it.Title; next.Artist = it.Artist; next.Album = it.Album; next.ArtUri = it.ArtUri;
        lock (gate) { next.Shuffle = p.Shuffle; next.Loop = p.Loop; }
        lock (zm.Gate) zm.State[id] = next;
        zm.Bump();
        zm.Persist(id);
    }

    /*
     * [p], an album as one stream paused, sought to [seconds] into its track (item 731): the run begun there waits for
     * Play, as Lyrion Music Server's seek while paused does: the device stopped and told nothing else, the room paused
     * on the track at [seconds].
     */
    private async Task HoldPaused(Player p, double seconds)
    {
        lock (gate)
        {
            if (p.Index < 0 || p.Index >= p.Queue.Count) return;
            p.Held = (p.Index, seconds); p.HeldPaused = true;
            p.ExpectStop = true;   // its stop is ours, no end of a track
            p.JumpedAt = Hub.Now(); p.JumpGen++;
        }
        try { await Serially(p, RendererOf(p).Stop); } catch (RendererError) { /* stopped already */ }
        Optimistic(p.Id, st => { st.State = "paused"; st.Position = seconds; });
    }

    /* Where Play starts the track a list was held at: the second it was held at, once; 0 for any other. */
    private static double HeldAt(Player p)
    {
        var h = p.Held;
        p.Held = null; p.HeldPaused = false;
        return h is { } x && x.Index == p.Index ? x.Seconds : 0;
    }
}
