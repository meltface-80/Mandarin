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
//
// A device's ask from a point (a seek, item 592) reads a making from there where it has come that far (one made whole,
// or the one being made); else the track is made from there, a making of its own, never kept as the track. Read from a
// point, a making is a device's: it never gives way to another track asked for now (the next, fetched for a gapless
// start) while the device reads it.
namespace Mandarin.Server.Connect;

/// <summary>One Spotify track being made, or made: its samples in <see cref="File"/>, as they come.</summary>
internal sealed class SpotifyMake(string id, double seconds, double from = 0)
{
    /// <summary>The track's Spotify id.</summary>
    public string Id { get; } = id;
    /// <summary>Its length as the catalogue has it, seconds (0: not known).</summary>
    public double Seconds { get; } = seconds;
    /// <summary>Begun this far into the track, seconds (a seek past what was made, item 592); 0: from its start.</summary>
    public double From { get; } = from;
    /// <summary>Where its samples are written: S32 LE stereo at 44.1 kHz, no header.</summary>
    public string File = "";
    /// <summary>Made because its album's page was opened (item 713), not yet asked for by a play.</summary>
    public bool Opened;
    /// <summary>Asked for by a device now, not only made ahead of play.</summary>
    public bool Now;
    /// <summary>Its asks still reading or waiting.</summary>
    public int Readers;
    /// <summary>Of those, a device's own read from a point (item 592): while one reads, it never gives way.</summary>
    public int Devices;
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

    /// <summary>Whether a device is reading Spotify track [id] as it is made (the transcoder's followers, or the phone's Opus away, item 605).</summary>
    internal static Func<string, bool> Followed = id => Transcoder.Followed("spotify://track/" + id) || SpotifyOpus.Reading(id);
    /// <summary>The making itself: [m]'s samples written to its file until its end or [stop] (SpotifyTracks.Make).</summary>
    internal static Func<SpotifyMake, CancellationToken, Task> Maker = SpotifyTracks.Make;

    /// <summary>
    /// Track [id] ([seconds] long) asked for ([ahead]: made ahead of play, else by a device now; [from]: by a device from
    /// that point, seconds): its making, joined, and where in its file the ask reads from (bytes).
    /// </summary>
    public static (SpotifyMake M, long Offset) Join(string id, double seconds, bool ahead, double? from = null)
    {
        lock (gate)
        {
            long offset = 0;
            SpotifyMake? m;
            if (from is { } at)
            {
                (m, offset) = Reaching(id, at);
                if (m == null)
                {
                    // Not made that far: made from there, before any other.
                    m = new SpotifyMake(id, seconds, at) { Now = true };
                    waiting.Insert(0, m);
                }
                m.Devices++;
            }
            else
            {
                m = (running?.Id == id && running.From == 0 ? running : null) ?? waiting.Find(w => w.Id == id && w.From == 0) ?? made.FindLast(w => w.Id == id);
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
            }
            m.Readers++;
            Prefer(m);
            Pump();
            return (m, offset);
        }
    }

    // Track [id]'s making that has come [at] seconds into it (made whole, or being made), and where that is in its file.
    private static (SpotifyMake?, long) Reaching(string id, double at)
    {
        foreach (var m in made.AsEnumerable().Reverse().Prepend(running))
        {
            if (m == null || m.Id != id || m.From > at || m.Stop.IsCancellationRequested) continue;
            var offset = (long)Math.Round((at - m.From) * Soloist.Rate) * 8;
            if (m.Bytes > offset) return (m, offset);
        }
        return (null, 0);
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
        if (!m.Now || m.Done || running == null || running == m || running.Stop.IsCancellationRequested || running.Devices > 0 || Followed(running.Id)) return;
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

    /// <summary>
    /// Spotify track [id] ([seconds] long), the first of an album whose page was just opened (item 713): made ahead, so a
    /// play of it starts at once, where nothing else is being made. One made so for another page, which no play has asked
    /// for, gives way to it; anything asked for by a play goes before it. What came of it: "made" (made already),
    /// "making" (being made, or in line), "busy" (another track is being made for a play) or "started".
    /// </summary>
    public static string Opened(string id, double seconds)
    {
        lock (gate)
        {
            if (made.Any(m => m.Id == id && m.From == 0)) return "made";
            if ((running is { From: 0 } r && r.Id == id && !r.Stop.IsCancellationRequested) || waiting.Any(w => w.Id == id && w.From == 0)) return "making";
            static bool OnlyOpened(SpotifyMake m) => m.Opened && m.Readers == 0;
            if (running != null && !OnlyOpened(running) && !running.Stop.IsCancellationRequested) return "busy";
            foreach (var w in waiting.Where(OnlyOpened).ToList()) { waiting.Remove(w); Over(w); }
            if (waiting.Count > 0) return "busy";
            if (running != null && OnlyOpened(running)) running.Stop.Cancel();   // another page's, no play having asked for it
            Place(new SpotifyMake(id, seconds) { Opened = true }, ahead: true);
            Pump();
            return "started";
        }
    }

    /// <summary>One ask for [m] let go ([device]: one read from a point): with none left, it is no longer made.</summary>
    public static void Leave(SpotifyMake m, bool device = false)
    {
        lock (gate)
        {
            if (device) m.Devices--;
            if (--m.Readers > 0) return;
            if (m.Done)
            {
                if (m.From > 0) Forget(m);   // made from a point: read by its device alone
                return;
            }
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
        bool whole;
        lock (gate)
        {
            if (running == m) running = null;
            if (m.Stop.IsCancellationRequested) m.Whole = false;
            if (m.Whole && m.From == 0)
            {
                made.Add(m);
                while (made.Count > Kept) { Forget(made[0]); made.RemoveAt(0); }
            }
            else
            {
                // Made from a point: never kept as the track, read to its end (whole) by its device.
                if (m.From == 0) m.Whole = false;
                if (m.From == 0 || m.Readers == 0) Forget(m);
            }
            whole = m.Whole && m.From == 0;
            Over(m);
            Pump();
        }
        if (whole) _ = Task.Run(() => SpotifyNext.After(m.Id));   // the next of the room playing it made ahead (item 710)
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
        SoloistSpare.Clear();
        if (!Directory.Exists(folder)) return;
        foreach (var f in Directory.EnumerateFiles(folder, "*.raw"))
            try { System.IO.File.Delete(f); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* in use */ }
    }
}
