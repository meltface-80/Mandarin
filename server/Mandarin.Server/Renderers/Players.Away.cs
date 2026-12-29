// Players.Away.cs — a Mandarin Bridge gone from the network (an update of its own, its power cut) is told nothing until
// it is back, but its room still takes Pause, Stop and the queue's edits that play nothing (add, play next, remove, move,
// clear), as Lyrion Music Server's playlist does for a player away (item 736). Any of them asked of it cancels its playing
// on by itself when it is back (item 729): it waits for Play. Play, Next, Previous and a seek are still refused while it
// is away. A Squeezelite away is refused all of them, as before.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Renderers;

internal sealed partial class Players
{
    /* [r] a Bridge met since the start and gone: let in for one of the asks above, its playing on when back cancelled. */
    private bool AwayBridge(DeviceRecord r)
    {
        if (r.Kind != Slim.SlimDevices.Kind || zm.Devices.Slim?.Known(r.Id) is not { Connected: false, Runs: { } runs }) return false;
        runs.NoPlayOnBack();
        return true;
    }
}
