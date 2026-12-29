// SlimRuns.Cut.cs — the track to follow changed when the Bridge already holds the first of the one that was to (item
// 741). A Bridge holds 10 s of its run (item 724), so the next track is in it some 10 s before the one heard ends. The
// queue edited then (that track taken out, another put next or moved before it), the track heard was given again from
// where it was heard, a run of its own with the new next after it: the music stopped a moment, mid-track. A Bridge
// whose hello says CutRun=1 is told instead where in its run the track heard ends (mcut: the run, the frame, whether a
// run follows) and given the new next as a run of its own: it lets go of what it holds from that frame, and goes on
// into the new one there, gapless, as though its stream had always ended there; only what has reached the DAC is
// heard, as with Roon's endpoints. Too late for it (that frame being played), what was to follow is played from its
// start at once; with nothing to follow, it stops there.
using static Mandarin.Server.Renderers.Slim.SlimFrames;

namespace Mandarin.Server.Renderers.Slim;

internal sealed partial class SlimRuns
{
    /* Whether the Bridge can let go of its run from a frame on (CutRun=1 in its hello, item 741): asked of its latest. */
    public Func<bool> Cuts { get; init; } = () => false;

    private Run? dropped;   // the run given after the one heard, let go of by a cut not yet answered

    // The frame of the run heard where the track heard ends, where the Bridge can be told to let go of its run from
    // there: the first of the track after it in that run, or the run's last where what follows is a run of its own
    // (under the gate). Null where it can't be: a Bridge that can't, or a file, not a run of PCM.
    private long? CutFrame()
    {
        if (!Cuts() || playing is not { Pcm: { } f } p) return null;
        var (_, i) = At(p, Elapsed());
        if (i + 1 < p.Entries.Count) return (long)Math.Round(p.Entries[i + 1].Start * f.Rate);
        return streaming != p && p.Ended ? p.Frames : null;
    }

    // The run heard let go of from [frame] on, here and by the Bridge (mcut); the track set to follow, where there is
    // one, given as a run of its own to go on into there.
    private void CutAt(long frame)
    {
        Run? r = null;
        int serial;
        lock (gate)
        {
            if (playing is not { } p) return;
            var (_, i) = At(p, Elapsed());
            p.Entries.RemoveRange(i + 1, p.Entries.Count - i - 1);
            p.Maker++; p.Frames = frame; p.Ended = true;   // its making let go: what was made after that frame is no longer its
            if (streaming != p) { dropped?.Gone.Cancel(); dropped = streaming; }
            if (next is { } n) { r = NewRun(n.Uri, n.Uri, 0); next = null; }
            streaming = r ?? p;
            serial = p.Serial;
        }
        log($"[slimproto] run {serial}: let go from frame {frame}, where the track heard ends, as what follows it changed; {(r != null ? $"run {r.Serial} on from there, {(r.Pcm is { } f ? "PCM " + f : "the file as it is")}" : "nothing after it")}");
        send(Mcut(serial, frame, r != null));
        if (r != null) send(Strm(r, '1'));
    }

    /* The Bridge's answer to mcut (MCUT): done, the run given after the one heard, where there was one, let go here too;
       too late (that frame played, or about to be), what was to follow played from its start now, or, nothing to
       follow, stopped where it is. */
    public void CutSaid(int serial, bool done)
    {
        Run? gone, r = null;
        bool late, playOn = false;
        lock (gate)
        {
            gone = dropped; dropped = null;
            late = !done && playing is { } p && p.Serial == serial;
            if (late)
            {
                var n = streaming != playing ? streaming!.Entries[0] : null;
                if (n == null) { var end = At(playing!, Elapsed()).Entry.Uri; last = (end, metas.GetValueOrDefault(end, "")); lastSeconds = 0; }
                LetGo();
                if (n != null) r = NewRun(n.Uri, n.Uri, 0);
                playing = streaming = r;
                playOn = state is "PLAYING" or "TRANSITIONING";
                if (r == null) state = "STOPPED";
                loaded = playWanted = pauseWanted = startAsked = false; fresh = r != null && !playOn; heard = -1;
                elapsedMs = 0; elapsedAt = Environment.TickCount64;
            }
        }
        gone?.Gone.Cancel();
        if (!late) return;
        log($"[slimproto] run {serial}: too late to let go of what follows; {(r != null ? $"run {r.Serial}, the next from its start, now" : "stopped, nothing after it")}");
        send(SlimFrames.Strm('q'));
        if (r != null) send(Strm(r, playOn ? '1' : '0'));
    }
}
