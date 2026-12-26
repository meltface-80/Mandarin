// Engine.Stall.cs — a DAC slow to start taking samples (bug list item 716). Linux says so as EIO: the device took
// nothing for about a buffer's length and a tenth, and a write fails. It was taken as the DAC gone, and the track
// stopped a second into it, on a USB DAC that played the same track at the next press. Now the device is started again:
// what it held and never played is handed over again (nothing lost, nothing twice, the position where it was), after a
// pause a little longer each time; three times at most within ten seconds, then the track stops as before.
using System.Diagnostics;

namespace Mandarin.Audio;

internal sealed partial class Engine
{
    private const int StallTries = 3;
    private int stalls;
    private long stalledAt;

    /* [e] from the device while play [gen] was written: true where it was a stall and the device was started again, false where the play fails. */
    private bool Stalled(int gen, DeviceException e)
    {
        if (!e.Stalled) return false;
        if (stalls > 0 && Stopwatch.GetElapsedTime(stalledAt).TotalSeconds > 10) stalls = 0;
        if (++stalls > StallTries) { stalls = 0; return false; }
        stalledAt = Stopwatch.GetTimestamp();
        lock (gate)
        {
            if (gen != generation) return true;
            // From what it last said it had played: what it held since is written again.
            readBytes = Math.Max(Math.Max(0, writeBytes - (Capacity - History)), playedBytes);
            Monitor.PulseAll(gate);
        }
        try { sink.Drop(); }
        catch (DeviceException) { return false; }
        log($"the DAC took nothing for a while ({e.Message}): started again ({stalls} of {StallTries})");
        Thread.Sleep(250 * stalls);
        return true;
    }
}
