// SpotifyMakes.cs — each Spotify track made once, whoever asks for it (bug list item 591). Spotify plays one thing at a
// time for an account, and the transcoder asks for a track more than once: made ahead of play (Items.Prefetch) and as a
// device fetches it, each under a name of its own (the plan's), so each ask used to start Soloist again, and each ask
// for now stopped every other, the track playing included: the Bridge's stopped after seconds, and a phone fetching the
// next track for a gapless start stopped the one it was playing. Now a track's ask joins its making: one Soloist run
// per track, written to a file under spotify/track/made as it comes and read from its start by every ask
// (SpotifyTracks.Answer), the last few made whole kept a while for a device that asks for it in another form.
//
// One track is made at a time; asks for now go before those made ahead. A making gives way to another track only where
// nothing needs it: the play that starts another track (GiveWay, from Items), a device asking for another track while
// no device is reading this one (skipped from), or every ask for it let go. A making that ends short of the track
// (Soloist stopped, or it gave way) is never whole: its readers are cut, so that nothing short is kept as the track.
namespace Mandarin.Server.Connect;

/// <summary>One Spotify track being made, or made: its samples in <see cref="File"/>, as they come.</summary>
internal sealed class SpotifyMake(string id, double seconds)
{
    /// <summary>The track's Spotify id.</summary>
    public string Id { get; } = id;
    /// <summary>Its length as the catalogue has it, seconds (0: not known).</summary>
    public double Seconds { get; } = seconds;
    /// <summary>Where its samples are written: S32 LE stereo at 44.1 kHz, no header.</summary>
    public string File = "";
    /// <summary>Asked for by a device now, not only made ahead of play.</summary>
    public bool Now;
    /// <summary>Its asks still reading or waiting.</summary>
    public int Readers;
    /// <summary>Stopped: it gives way.</summary>
    public readonly CancellationTokenSource Stop = new();
    private long bytes;
    /// <summary>Bytes written so far.</summary>
    public long Bytes => Interlocked.Read(ref bytes);
    /// <summary>[n] more bytes written.</summary>
    public void Wrote(int n) { Interlocked.Add(ref bytes, n); Wake(); }
    /// <summary>Its making is over (whole, short or failed).</summary>
    public volatile bool Done;
    /// <summary>Made to the track's end.</summary>
    public volatile bool Whole;
    /// <summary>Why it couldn't be made at all, said to its asks; empty where it gave way.</summary>
    public string Why = "";
    private TaskCompletionSource more = new(TaskCreationOptions.RunContinuationsAsynchronously);
    /// <summary>Completes when more is written, or it is over.</summary>
    public Task More => Volatile.Read(ref more).Task;
    /// <summary>Its readers woken.</summary>
    public void Wake() => Interlocked.Exchange(ref more, new(TaskCreationOptions.RunContinuationsAsynchronously)).TrySetResult();
}

/// <summary>The makings of Spotify's tracks: one at a time, each shared by all that ask for it.</summary>
internal static class SpotifyMakes
{
    private const int Kept = 3;   // whole makings kept, newest last
    private static readonly object gate = new();
    private static readonly List<SpotifyMake> waiting = [];
    private static readonly List<SpotifyMake> made = [];
    private static SpotifyMake? running;

    /// <summary>Whether a device is reading Spotify track [id] as it is made (the transcoder's followers).</summary>
    internal static Func<string, bool> Followed = id => Transcoder.Followed("spotify://track/" + id);
    /// <summary>The making itself: [m]'s samples written to its file until its end or [stop] (SpotifyTracks.Make).</summary>
    internal static Func<SpotifyMake, CancellationToken, Task> Maker = SpotifyTracks.Make;

    /// <summary>Track [id] ([seconds] long) asked for ([ahead]: made ahead of play, else by a device now): its making, joined.</summary>
    public static SpotifyMake Join(string id, double seconds, bool ahead)
    {
        lock (gate)
        {
            var m = (running?.Id == id ? running : null) ?? waiting.Find(w => w.Id == id) ?? made.FindLast(w => w.Id == id);
            if (m == null)
            {
                m = new SpotifyMake(id, seconds);
                Place(m, ahead);
            }
            else if (!ahead && !m.Now)
            {
                m.Now = true;
                if (waiting.Remove(m)) Place(m, false);
            }
            m.Readers++;
            Prefer(m);
            Pump();
            return m;
        }
    }

    /// <summary>
    /// [m], asked for now and waiting: the track being made gives way to it where no device reads it (skipped from, or
    /// made ahead of play). Asked again as it waits, as a device lets go of the one it skipped from.
    /// </summary>
    public static void Waiting(SpotifyMake m)
    {
        lock (gate) Prefer(m);
    }

    private static void Prefer(SpotifyMake m)
    {
        if (!m.Now || m.Done || running == null || running == m || running.Stop.IsCancellationRequested || Followed(running.Id)) return;
        Server.Log($"[spotify] spotify:track:{running.Id}: no longer played; spotify:track:{m.Id} is made instead");
        running.Stop.Cancel();
    }

    // [m] in line: one asked for now after those asked for now, before those made ahead; one made ahead last.
    private static void Place(SpotifyMake m, bool ahead)
    {
        m.Now = !ahead;
        var at = ahead ? waiting.Count : waiting.FindIndex(w => !w.Now);
        waiting.Insert(at < 0 ? waiting.Count : at, m);
    }

    /// <summary>
    /// Whether the track at [path] was made whole, as its last making ended: true for any but a Spotify track, and for a
    /// Spotify track only while its whole making is kept (one ended short never is).
    /// </summary>
    public static bool Whole(string path)
    {
        if (!path.StartsWith("spotify://track/", StringComparison.Ordinal)) return true;
        var id = path["spotify://track/".Length..];
        lock (gate) return made.Any(m => m.Id == id);
    }

    /// <summary>One ask for [m] let go: with none left, it is no longer made.</summary>
    public static void Leave(SpotifyMake m)
    {
        lock (gate)
        {
            if (--m.Readers > 0 || m.Done) return;
            if (waiting.Remove(m)) Over(m);
            else if (running == m) m.Stop.Cancel();
        }
    }

    /// <summary>A play starts with Spotify track [keep]: every other being made, or waiting to be, gives way (none kept: all).</summary>
    public static void GiveWay(string? keep)
    {
        lock (gate)
        {
            foreach (var w in waiting.Where(w => w.Id != keep).ToList())
            {
                waiting.Remove(w);
                Over(w);
            }
            if (running != null && running.Id != keep) running.Stop.Cancel();
        }
    }

    // The next in line started, where none is being made.
    private static void Pump()
    {
        if (running != null || waiting.Count == 0) return;
        var m = running = waiting[0];
        waiting.RemoveAt(0);
        _ = Task.Run(async () =>
        {
            try { await Maker(m, m.Stop.Token); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidOperationException)
            {
                m.Whole = false;
                m.Why = e.Message;
                Server.Log($"[spotify] spotify:track:{m.Id}: {e.Message}");
            }
            finally { Ended(m); }
        });
    }

    private static void Ended(SpotifyMake m)
    {
        lock (gate)
        {
            if (running == m) running = null;
            if (m.Whole && !m.Stop.IsCancellationRequested)
            {
                made.Add(m);
                while (made.Count > Kept) { Forget(made[0]); made.RemoveAt(0); }
            }
            else
            {
                m.Whole = false;
                Forget(m);
            }
            Over(m);
            Pump();
        }
    }

    private static void Over(SpotifyMake m)
    {
        m.Done = true;
        m.Wake();
    }

    // Its file gone (a reader still reading it keeps it until it lets go).
    private static void Forget(SpotifyMake m)
    {
        if (m.File == "") return;
        try { System.IO.File.Delete(m.File); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* gone */ }
    }

    /// <summary>Every making stopped and forgotten (the tests' fresh start), and [folder]'s files left from before cleared.</summary>
    public static void Clear(string folder)
    {
        lock (gate)
        {
            running?.Stop.Cancel();
            foreach (var m in waiting.Concat(made)) { Forget(m); Over(m); }
            waiting.Clear();
            made.Clear();
        }
        if (!Directory.Exists(folder)) return;
        foreach (var f in Directory.EnumerateFiles(folder, "*.raw"))
            try { System.IO.File.Delete(f); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* in use */ }
    }
}
