// Engine.Cut.cs — what the buffer holds of a run from one of its frames let go, and another stream gone on into from
// there, gapless (item 741). A Mandarin Bridge holds 10 s of the continuous PCM the server makes (item 724), so the
// first seconds of the track after the one heard are in it before that one ends. The queue edited then (that track
// taken out, another put next), the server says where in its run the track heard ends (a frame) and what comes after
// it: what is held of the run from that frame is let go, whatever of it is still to come is never read, and the next
// is decoded on from there, as though the stream had always ended at that frame. Not yet read so far, it is read on
// to that frame first. Too late (that frame handed to the device, or about to be), nothing changes and it says so:
// the server then plays the track again from where it is, as before. A run of DSD (item 726) is cut the same: its
// frames, a byte of each channel, are handed on two (DoP) or four (native) to a frame of the device's, and each track
// in it begins on a whole one; DoP's markers go on alternating from the last frame kept.
namespace Mandarin.Audio;

internal sealed partial class Engine
{
    // Which cut a decoder thread is of: one begun before the last cut is let go, whatever it was reading.
    [ThreadStatic] private static int myEpoch;
    private int cutEpoch;
    private long cutAt = -1;   // the most the decoder may write to while it reads on to a cut (under the gate); -1: none

    // The decoder of play [gen] let go (under the gate): a new play, a stop, or a cut since it began.
    private bool Stale(int gen) => gen != generation || myEpoch != cutEpoch;

    /* What is held of run [uri] from its frame [frame] on let go, and [next] decoded on from there ("": it ends there).
       Said ({"ev":"cut","ok":…}) and answered: false where it was too late, or no such run is held. */
    public bool Cut(string uri, long frame, string next)
    {
        var ok = CutHere(uri, frame, next.Length > 0 ? next : null);
        emit(Json.Obj("ev", "cut", "uri", uri, "ok", ok));
        if (!ok) log($"cut: {uri} at frame {frame} too late, or not held");
        return ok;
    }

    private bool CutHere(string uri, long frame, string? next)
    {
        int gen;
        long cut;
        lock (gate)
        {
            if (state == PlayState.Stopped || frame <= 0) return false;
            Mark? m = null;
            foreach (var x in marks) if (x.Uri == uri) m = x;
            if (m == null) return false;
            // A run's frame as the device's: PCM's one to one; DSD's a byte of each channel, two or four to one of the device's.
            int per = m.Fmt == OutFormat.Pcm ? 1 : Dsd.BytesPerFrame(m.Fmt);
            if (frame % per != 0) return false;
            int frameBytes = 4 * m.Channels;
            cut = m.Byte + frame / per * frameBytes;
            // Two of the play loop's writes (a twentieth of a second each) beyond what the device has been handed.
            if (cut < readBytes + 2L * frameBytes * Math.Max(1024, m.Rate / 20)) return false;
            gen = generation;
            nextUri = null; failedNext = null;
            if (writeBytes >= cut) { GoOnFrom(gen, cut, next); return true; }
            cutAt = cut;   // read on to it: the decoder writes no further
            Monitor.PulseAll(gate);
        }
        new Thread(() =>
        {
            lock (gate)
            {
                while (gen == generation && cutAt == cut && writeBytes < cut && endBytes < 0) Monitor.Wait(gate, 100);
                if (gen != generation || cutAt != cut) return;
                GoOnFrom(gen, Math.Min(cut, writeBytes), next);   // the run ended short of it: on from its end
            }
        }) { IsBackground = true, Name = "cut" }.Start();
        return true;
    }

    // From byte [cut] (under the gate): all held after it let go, the decoder writing let go, [next] decoded on from there.
    private void GoOnFrom(int gen, long cut, string? next)
    {
        cutEpoch++;
        KillDecoder();
        cutAt = -1;
        writeBytes = cut;
        marks.RemoveAll(x => x.Byte >= cut);
        // DoP's markers on from the last frame kept: the other of the one on top of its last word.
        if (marks.Count > 0 && marks[^1].Fmt == OutFormat.Dop && cut > marks[^1].Byte) dopMarker = ring[(int)((cut - 1) % Capacity)] == Dsd.MarkerA;
        endBytes = -1; nextUri = null; failedNext = null;
        var epoch = cutEpoch;
        decodeThread = new Thread(() => { myEpoch = epoch; if (next != null) DecodeLoop(gen, next, 0); else Then(gen); }) { IsBackground = true, Name = "decoder" };
        decodeThread.Start();
        Monitor.PulseAll(gate);
    }

    // Nothing after the cut: as at any track's end, a next given while what is held plays out is gone on into; else it ends there.
    private void Then(int gen)
    {
        string uri;
        lock (gate)
        {
            while (!Stale(gen) && nextUri == null && SecondsAhead() > 0.25) Monitor.Wait(gate, 50);
            if (Stale(gen)) return;
            if (nextUri == null) { endBytes = writeBytes; Monitor.PulseAll(gate); return; }
            uri = nextUri; nextUri = null;
        }
        DecodeLoop(gen, uri, 0);
    }
}
