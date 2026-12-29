// SlimRuns.Away.cs — a Bridge gone (to update itself, say) and back (items 728, 729, 736): its place kept where it was
// heard, and played on from there by itself where it was playing when it went and is back within ten minutes.
namespace Mandarin.Server.Renderers.Slim;

internal sealed partial class SlimRuns
{
    /*
     * The Bridge has gone (to update itself, say): what was being made for it let go, and it paused where it was
     * heard, that track and how far into it kept as its place (item 728), played on from when it is back (Back). Its run is no longer its: back, a new program,
     * it says it is 0 s into nothing, which once put its place back at the run's first track, an album early where the
     * run had gone on from one into the next, and the queue was kept there for the server's restart.
     */
    public void Gone()
    {
        lock (gate)
        {
            if (playing != null && At(playing, Elapsed()) is var (e, _))
            {
                last = (e.Uri, metas.GetValueOrDefault(e.Uri, ""));
                lastSeconds = e.Offset + Math.Max(0, Elapsed() - e.Start);
            }
            LetGo();
            playing = streaming = null;
            // Playing when it went: played on from there when it is back (Back), unless that is more than ten minutes on.
            playOnBackUntil = last != null && (state is "PLAYING" or "TRANSITIONING" || playWanted) ? Environment.TickCount64 + OnBackWithin : 0;
            // Paused there, not stopped: a stop at a track's end has the room start the next (Players.Poll.cs). Play
            // goes on from the place.
            state = last != null && state is "PLAYING" or "TRANSITIONING" or "PAUSED_PLAYBACK" ? "PAUSED_PLAYBACK" : "STOPPED";
            loaded = playWanted = pauseWanted = startAsked = fresh = false; elapsedMs = 0;
        }
    }

    private const long OnBackWithin = 10 * 60 * 1000;   // ms: back later (a power cut overnight, say), it waits for Play

    /* The Bridge is back (its hello): where it went while playing, it plays on from there by itself (item 729). */
    public void Back()
    {
        bool on;
        lock (gate) on = HeldAfterGoing && playOnBackUntil != 0 && Environment.TickCount64 <= playOnBackUntil;
        if (on) Resume();
    }

    /* Asked something while it is away (item 736): back, it waits for Play. */
    public void NoPlayOnBack() { lock (gate) playOnBackUntil = 0; }

    // Paused where the Bridge went (Gone): its place is [last], [lastSeconds] in, and no run is its.
    private bool HeldAfterGoing => playing == null && last != null && state == "PAUSED_PLAYBACK";

    /* Play where the Bridge went: [last] made again from [lastSeconds] in, a run of its own, played at once. */
    private void Resume()
    {
        Run r;
        lock (gate)
        {
            var (uri, _) = last!.Value;
            var at = lastSeconds;
            playOnBackUntil = 0;
            LetGo();
            r = NewRun(uri, SlimPlayer.From(uri, at), at);
            playing = streaming = r;
            loaded = playWanted = pauseWanted = startAsked = fresh = false; heard = -1;
            state = "TRANSITIONING"; elapsedMs = 0; elapsedAt = setAt = Environment.TickCount64;
        }
        log($"[slimproto] run {r.Serial}: on from {r.Entries[0].Offset.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)} s, where the Bridge went, {(r.Pcm is { } f ? "PCM " + f : "the file as it is")}");
        send(SlimFrames.Strm('q'));
        send(Strm(r, '1'));
    }
}
