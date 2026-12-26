// Soloist.Sound.cs — Spotify's sound (bug list item 142): the private PulseAudio Soloist plays into (SoloistPulse.cs: no sound card,
// only a pipe sink), and the pipe read and handed to the room's live stream (SoloistTap). A part of Soloist
// (Soloist.cs), sharing its state and its lock; as Mandarin DAC Bridge's SoloistSound.cs.
//
// The pipe sink waits for its reader, so whoever reads sets the pace: the clock here (SoloistPace.cs), with a lead
// while a room's or a phone's stream is open, so Soloist plays in time whoever reads. The last
// moments heard are kept (the preroll), so the room's stream starts from the first notes, not from when it asked.
using System.Runtime.InteropServices;

namespace Mandarin.Server.Connect;

internal sealed partial class Soloist
{
    private readonly Queue<byte[]> preroll = new();
    private SoloistTap? tap;
    private Thread? reader;
    private volatile bool readerStop;
    private bool saidOff;   // the sound said not bit-perfect, once a run (item 506)

    /* How far what the room has been sent is ahead of what it has played (ms): Now playing's position is set back by it (item 506). */
    public int AheadMs { get; private set; }

    /* What the samples have shown so far (SoloistProof.cs). */
    public SoloistProof Proof { get; } = new();

    private Dictionary<string, string> PrivateEnvironment() => SoloistPulse.Environment(runDir, socket, Path.GetDirectoryName(dataDir)!);

    private void StartPulse(string exe) =>
        SoloistPulse.Start(exe, socket, fifo, PrivateEnvironment(), Wait, m => new NotReady(m), p => { lock (gate) pulse = p; });

    private void StartReader()
    {
        readerStop = false;
        reader = new Thread(ReadSound) { IsBackground = true, Name = "soloist-sound", Priority = ThreadPriority.AboveNormal };
        reader.Start();
    }

    private void StopReader()
    {
        readerStop = true;
        // The reader holds the pipe open both ways, so a byte wakes it.
        if (reader is { IsAlive: true } && fifo != "")
            try { using var nudge = new FileStream(fifo, FileMode.Open, FileAccess.Write, FileShare.ReadWrite, 1); nudge.Write(new byte[FrameBytes]); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* no pipe, or no reader */ }
        reader?.Join(TimeSpan.FromSeconds(2));
        reader = null;
        Detach(null);
    }

    // What the sound server writes: to the room's stream while one is open, else let go at the speed it plays.
    private void ReadSound()
    {
        FileStream pipe;
        try { pipe = new FileStream(fifo, FileMode.Open, FileAccess.ReadWrite, FileShare.ReadWrite, 0); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { Log("sound pipe: " + e.Message); return; }
        using (pipe)
        {
            var buf = new byte[1 << 14];
            int have = 0;
            var pace = new SoloistPace();
            SoloistTap? pacedFor = null;
            while (!readerStop && !stop.IsCancellationRequested)
            {
                int n;
                try { n = pipe.Read(buf, have, buf.Length - have); }
                catch (IOException) { return; }
                if (n <= 0 || readerStop) return;
                have += n;
                int usable = have - have % FrameBytes;
                if (usable == 0) continue;
                var chunk = buf[..usable];
                Array.Copy(buf, usable, buf, 0, have - usable);
                have -= usable;
                Proof.See(chunk);
                SoloistExact.Snap(chunk);   // Spotify's own values, as a 24-bit FLAC keeps them (item 596)
                if (!saidOff && Proof.FirstOff is { } off)
                {
                    saidOff = true;
                    Log($"the sound isn't bit-perfect (a sample 0x{off:X8}, off the 24-bit grid; Soloist's volume {Volume}%): shown as the quality asked for, Lossless");
                }

                SoloistTap? t;
                lock (gate) t = tap;
                if (t != pacedFor) { pace.Reset(); pacedFor = t; }
                if (t != null && !t.Push(chunk, stop.Token)) { Detach(t); t = null; }
                if (t == null)
                    lock (gate)
                    {
                        preroll.Enqueue(chunk);
                        while (preroll.Count > 8) preroll.Dequeue();
                    }
                // At the speed it plays, a stream open or not (SoloistPace.cs): a lead while one is open.
                var wait = pace.Next(chunk.Length / FrameBytes, Environment.TickCount64, t != null ? SoloistPace.LeadMs : 0);
                AheadMs = t != null ? pace.AheadMs : 0;
                if (wait > 0) stop.Token.WaitHandle.WaitOne(wait);
            }
        }
    }

    private static bool HasSound(byte[] chunk)
    {
        foreach (var b in chunk) if (b != 0) return true;
        return false;
    }

    /* The room's stream opens: the samples from the first sound already heard, then as they come. One at a time:
       a second replaces the first, which ends. */
    public SoloistTap Open()
    {
        var t = new SoloistTap();
        lock (gate)
        {
            bool sound = false;
            foreach (var c in preroll)
            {
                sound |= HasSound(c);
                if (sound) t.Preload(c);
            }
            preroll.Clear();
            tap?.Dispose();
            tap = t;
        }
        return t;
    }

    private void Detach(SoloistTap? which)
    {
        lock (gate)
        {
            if (which != null && tap != which) return;
            tap?.Dispose();
            tap = null;
        }
    }
}

/* mkfifo(3): the pipe Soloist's sound comes through. */
internal static partial class Libc
{
    [LibraryImport("libc", EntryPoint = "mkfifo", SetLastError = true, StringMarshalling = StringMarshalling.Utf8)]
    private static partial int MkFifo(string path, uint mode);

    public static bool MakeFifo(string path) => MkFifo(path, 0x180) == 0;   // 0600: Mandarin's only
}
