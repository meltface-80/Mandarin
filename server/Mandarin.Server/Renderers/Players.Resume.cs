// Players.Resume.cs — a Squeezelite's or Mandarin Bridge's room that was playing when the server stopped (an update, a
// restart) plays on by itself once both are back (item 735), as Lyrion Music Server resumes its own players at power-on:
// they lose their stream with the server. A UPnP renderer keeps its own state: found stopped, it was stopped there, and
// stays so (item 184). Its track, from where it was last kept (every ten seconds, so a few seconds may be heard again;
// none are passed over), only where the player is found silent. Within ten minutes, as a Bridge back (item 729);
// anything asked of the room before then (play, pause, stop, a seek, a queue edit) is what it does instead.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Renderers;

internal sealed partial class Players
{
    private const long PlayOnWithinMs = 10 * 60 * 1000;
    // Under the gate: the room's track and where in it, and until when (Environment.TickCount64).
    private readonly Dictionary<string, (int Index, double Seconds, long Until)> playOn = new(StringComparer.Ordinal);

    /* [snap] put back (Restore); a room that was playing then, to play on once it is back. */
    public bool RestoreAndPlayOn(QueueSnapshot snap, List<PlayItem> items)
    {
        if (!Restore(snap, items)) return false;
        if (snap.State == "playing" && Record(snap.Id)?.Kind == Slim.SlimDevices.Kind)
            lock (gate)
                if (map.GetValueOrDefault(snap.Id) is { Index: >= 0 } p)
                    playOn[p.Id] = (p.Index, Math.Max(0, snap.Seconds), Environment.TickCount64 + PlayOnWithinMs);
        return true;
    }

    /* Anything asked of room [id]: it plays on by itself no longer. */
    private void NoPlayOn(string id) { lock (gate) playOn.Remove(id); }

    /* At a read of [p] ([state], as the room says it): played on, where it is to and is found silent. True: begun. */
    private bool PlayedOn(Player p, string state)
    {
        (int Index, double Seconds, long Until) o;
        lock (gate)
        {
            if (!playOn.TryGetValue(p.Id, out o)) return false;
            if (state == "loading") return false;   // still starting by itself: its next read says
            playOn.Remove(p.Id);
            if (state != "stopped" || Environment.TickCount64 > o.Until || o.Index >= p.Queue.Count) return false;
        }
        Log($"[renderers] {p.Id}: playing when the server stopped; played on from track {o.Index + 1}, {Math.Round(o.Seconds)} s in");
        _ = Jump(p, o.Index, o.Seconds).ContinueWith(t => Fail(p, t.Exception?.InnerException?.Message ?? "failed"), TaskContinuationOptions.OnlyOnFaulted);
        return true;
    }
}
