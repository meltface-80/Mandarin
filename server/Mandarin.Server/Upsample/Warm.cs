// Warm.cs — a making of DSD kept on after its track for the next one's (bug list item 262).
//
// A DSF made as it plays, joined to the next track on its album, is made on into the start of that track and then
// waits (UpsampleCommand.Dsds): its modulators as they were where its file ends. When the next track's making comes
// in its turn (MadeAsPlayed.Start, as the device is told of it), it is handed to this one, which goes on into it, so
// that the two files are one stream; a play of something else, or nothing for [Hold], and it is stopped. One is kept
// for each track (audit H2): another room's making, in its turn while this room's device plays on, no longer stops
// the one kept for this room's next track. At most [Most] are kept, the oldest stopped first.
using System.Diagnostics;

namespace Mandarin.Server.Upsample;

internal static class Warm
{
    /* How long a making is kept for the next track's: two minutes, as the next is begun in its turn. */
    public static readonly int Hold = int.TryParse(Environment.GetEnvironmentVariable("MANDARIN_MAKE_WARM_MS"), out var h) && h > 0 ? h : 2 * 60 * 1000;

    /* The most kept at once: one for each room's next track, a few rooms' worth. */
    public const int Most = 4;

    private sealed record Kept(Process Proc, Task<string> Trace, Timer Timer);

    private static readonly object Gate = new();
    private static readonly Dictionary<string, Kept> Kepts = [];
    private static readonly List<string> Order = [];   // the keys kept, the oldest first

    /* The making kept for the track of [key], taken; null where none is (or it has ended). */
    public static (Process, Task<string>)? Take(string key)
    {
        Kept? ended;
        lock (Gate)
        {
            if (!Kepts.TryGetValue(key, out var k)) return null;
            Forget(key, k);
            if (!k.Proc.HasExited) return (k.Proc, k.Trace);
            ended = k;
        }
        End(ended);
        return null;
    }

    /* [proc] kept for the track of [key], what it says wrong read in [trace]; any kept before it for that track stopped. */
    public static void Keep(Process proc, string key, Task<string> trace)
    {
        var gone = new List<Kept>();
        lock (Gate)
        {
            Drop(key, gone);
            while (Order.Count >= Most) Drop(Order[0], gone);
            var timer = new Timer(_ => Stop(key, proc), null, Timeout.Infinite, Timeout.Infinite);
            Kepts[key] = new Kept(proc, trace, timer);
            Order.Add(key);
            timer.Change(Hold, Timeout.Infinite);
        }
        foreach (var k in gone) End(k);
    }

    /* Those kept stopped unless kept for one of [keys] (another play: item 246). */
    public static void Unless(IReadOnlySet<string> keys)
    {
        var gone = new List<Kept>();
        lock (Gate) foreach (var key in Order.Where(k => !keys.Contains(k)).ToList()) Drop(key, gone);
        foreach (var k in gone) End(k);
    }

    // [proc], kept for [key], stopped once its time is up, unless taken or replaced by then.
    private static void Stop(string key, Process proc)
    {
        Kept? k;
        lock (Gate)
        {
            if (!Kepts.TryGetValue(key, out k) || k.Proc != proc) return;
            Forget(key, k);
        }
        End(k);
    }

    // The one kept for [key] no longer kept, its timer stopped; still running.
    private static void Forget(string key, Kept k)
    {
        k.Timer.Dispose();
        Kepts.Remove(key);
        Order.Remove(key);
    }

    // The one kept for [key] no longer kept, added to [gone] to be ended once the lock is let go.
    private static void Drop(string key, List<Kept> gone)
    {
        if (!Kepts.TryGetValue(key, out var k)) return;
        Forget(key, k);
        gone.Add(k);
    }

    // [k] told there is nothing more, and ended: outside the lock, its wait of up to two seconds holding no other
    // making up (item 643); on a timer's thread too, so whatever it meets is caught.
    private static void End(Kept k)
    {
        try { k.Proc.StandardInput.Close(); } catch (Exception e) when (e is IOException or ObjectDisposedException) { /* gone */ }
        try { if (!k.Proc.WaitForExit(2000)) k.Proc.Kill(true); }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception or AggregateException) { /* ended */ }
        Cpu.Forget(k.Proc);
        k.Proc.Dispose();
    }
}
