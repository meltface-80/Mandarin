// SoloistCut.cs — what of the pipe's samples one Spotify track is (bug list item 588). Soloist's private PulseAudio
// writes silence for as long as nothing plays (SoloistPulse.cs), before Soloist starts the track and after it stops,
// so the track is cut from it: everything up to the first sound left out; silence after sound held back, and sent
// only when sound comes again (a quiet passage is the track's own); the end where Soloist has stopped and half a
// second of silence has come (or three seconds of anything), or the track's length has played and half a second of
// silence has come, or ten seconds more than its length have come. Silence is digital silence: every sample zero.
namespace Mandarin.Server.Connect;

internal sealed class SoloistCut(double seconds)
{
    private const int Rate = Soloist.Rate, Frame = 8;   // S32 LE, two channels
    private long held;        // frames of silence held back
    private long afterStop;   // frames read since Soloist stopped

    /* The first sound has come. */
    public bool Started { get; private set; }
    /* The track is over: nothing more is sent. */
    public bool Ended { get; private set; }
    /* Frames sent so far. */
    public long Sent { get; private set; }
    /* Frames of the track come so far: those sent and the silence after them held back (item 591: a track that ends quiet). */
    public long Through => Sent + held;

    /* [chunk] (whole frames) as read from the pipe, [stopped]: Soloist has gone. What of it is sent (perhaps none). */
    public byte[] Take(ReadOnlySpan<byte> chunk, bool stopped)
    {
        if (Ended) return [];
        if (stopped) afterStop += chunk.Length / Frame;
        if (!Started)
        {
            var first = Sounding(chunk, fromEnd: false);
            if (first < 0)
            {
                Ended = stopped && afterStop >= Rate * 3L;
                return [];
            }
            Started = true;
            chunk = chunk[(first * Frame)..];
        }
        byte[] send = [];
        var last = Sounding(chunk, fromEnd: true);
        if (last >= 0)
        {
            send = new byte[held * Frame + (last + 1) * Frame];
            chunk[..((last + 1) * Frame)].CopyTo(send.AsSpan((int)(held * Frame)));
            Sent += held + last + 1;
            held = chunk.Length / Frame - (last + 1);
        }
        else held += chunk.Length / Frame;
        var quiet = held >= Rate / 2;
        if ((stopped && (quiet || afterStop >= Rate * 3L)) || (seconds > 0 && ((quiet && Sent >= (seconds - 0.5) * Rate) || Sent + held >= (seconds + 10) * Rate)))
            Ended = true;
        return send;
    }

    /* The first (or last) frame in [chunk] with a sample not zero; -1 for none. */
    private static int Sounding(ReadOnlySpan<byte> chunk, bool fromEnd)
    {
        int frames = chunk.Length / Frame;
        for (int k = 0; k < frames; k++)
        {
            int i = fromEnd ? frames - 1 - k : k;
            foreach (var b in chunk.Slice(i * Frame, Frame))
                if (b != 0) return i;
        }
        return -1;
    }
}
