// SoloistRoom.cs — the private sound server a Spotify track is made in (bug list items 588, 714): its run folder, the
// pipe Mandarin reads, PulseAudio writing into it (SoloistPulse.cs) and the pipe's read end open. Started fresh for each
// track it was; now one is kept ready (SoloistSpare), so a making starts Soloist at once and only Soloist's own start
// is waited for. It writes silence until Soloist plays, and everything before a track's first sound is left out
// (SoloistCut.cs), so the silence a ready one has written is never part of a track.
using System.Diagnostics;

namespace Mandarin.Server.Connect;

/// <summary>A private PulseAudio, its pipe open to be read: Soloist's sound for one track.</summary>
internal sealed class SoloistRoom : IDisposable
{
    private const UnixFileMode OwnerOnly = UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute;
    private Process? pulse;

    /// <summary>The run's folder (its PulseAudio's and Soloist's runtime folder).</summary>
    public string RunDir { get; private set; } = "";
    /// <summary>The pipe's read end; null once let go.</summary>
    public FileStream? Pipe { get; private set; }
    /// <summary>What Soloist runs with to play into it.</summary>
    public Dictionary<string, string> Env { get; private set; } = [];
    /// <summary>Its PulseAudio program and Soloist's home ([home]) it was started for: a ready one is taken only for the same.</summary>
    public string For { get; private set; } = "";

    /// <summary>
    /// One started: PulseAudio [exe] on a run folder of its own, Soloist's home [home], its pipe open to be read. Thrown,
    /// as [cantRun] makes it, where it can't be; nothing of it left behind then.
    /// </summary>
    [System.Runtime.Versioning.SupportedOSPlatform("linux")]
    public static SoloistRoom Open(string exe, string home, Func<string, Exception> cantRun)
    {
        var r = new SoloistRoom { For = exe + "\n" + home };
        try
        {
            r.RunDir = Directory.CreateTempSubdirectory("mandarin-track-").FullName;
            var fifo = Path.Combine(r.RunDir, "sound");
            var socket = Path.Combine(r.RunDir, "pulse", "native");
            Directory.CreateDirectory(Path.GetDirectoryName(socket)!, OwnerOnly);
            if (!Libc.MakeFifo(fifo)) throw new IOException("couldn't make the pipe " + fifo);
            r.Env = SoloistPulse.Environment(r.RunDir, socket, home);
            try { SoloistPulse.Start(exe, socket, fifo, r.Env, ms => Thread.Sleep(ms), cantRun, p => r.pulse = p); }
            catch (InvalidOperationException e) { throw cantRun(e.Message); }
            r.Pipe = OpenPipe(fifo, cantRun);
            return r;
        }
        catch
        {
            r.Dispose();
            throw;
        }
    }

    // Read only: the sound server is its one writer, so a read ends (0) once it has gone. Opening waits for it to have
    // the pipe open (the real one has from the start), five seconds at most: then the open is let go by opening it once
    // to write, and it is said.
    private static FileStream OpenPipe(string fifo, Func<string, Exception> cantRun)
    {
        var open = Task.Run(() => new FileStream(fifo, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, 0));
        if (open.Wait(5000)) return open.Result;
        try { using var _ = new FileStream(fifo, FileMode.Open, FileAccess.Write, FileShare.ReadWrite, 1); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* gone */ }
        try { open.Result.Dispose(); } catch (AggregateException) { /* never opened */ }
        throw cantRun("Soloist's sound server didn't open its pipe");
    }

    /// <summary>Whether its PulseAudio still runs (a ready one gone meanwhile is never handed out).</summary>
    public bool Running
    {
        get { try { return pulse is { HasExited: false }; } catch (InvalidOperationException) { return false; } }
    }

    /// <summary>Its PulseAudio stopped, its pipe let go and its folder taken away.</summary>
    public void Dispose()
    {
        var p = Interlocked.Exchange(ref pulse, null);
        if (p != null)
        {
            try { if (!p.HasExited) p.Kill(entireProcessTree: true); p.WaitForExit(2000); }
            catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) { /* gone */ }
            p.Dispose();
        }
        Pipe?.Dispose();
        Pipe = null;
        if (RunDir != "")
            try { Directory.Delete(RunDir, recursive: true); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* temporary */ }
        RunDir = "";
    }
}

/// <summary>
/// One private sound server kept ready (bug list item 714): taken by the next Spotify track's making, so that making
/// starts Soloist at once; another made ready as each is taken, and as a Spotify album's page opens. One left unused
/// for ten minutes is stopped, so nothing runs for Spotify while it isn't played.
/// </summary>
internal static class SoloistSpare
{
    /// <summary>How long a ready one is kept unused: ten minutes (MANDARIN_SPARE_KEEP_MS, the tests' shorter while).</summary>
    private static readonly int KeepMs = int.TryParse(Environment.GetEnvironmentVariable("MANDARIN_SPARE_KEEP_MS"), out var k) && k > 0 ? k : 10 * 60_000;
    private static readonly object gate = new();
    private static SoloistRoom? ready;
    private static bool making;
    private static Timer? expiry;

    /// <summary>The ready one for PulseAudio [exe] and Soloist's home [home], taken; null where there is none (or it has gone).</summary>
    public static SoloistRoom? Take(string exe, string home)
    {
        SoloistRoom? r;
        lock (gate)
        {
            r = ready;
            if (r == null || r.For != exe + "\n" + home) return null;
            ready = null;
            expiry?.Dispose();
            expiry = null;
        }
        if (r.Running) return r;
        r.Dispose();
        return null;
    }

    /// <summary>One made ready for PulseAudio [exe] and Soloist's home [home], in the background, where none is or is being made.</summary>
    public static void Prepare(string exe, string home, Action<string> log)
    {
        if (exe == "" || !OperatingSystem.IsLinux()) return;
        lock (gate)
        {
            if (making || (ready != null && ready.For == exe + "\n" + home)) return;
            making = true;
        }
        _ = Task.Run(() =>
        {
            SoloistRoom? r = null;
            if (OperatingSystem.IsLinux())
                try { r = SoloistRoom.Open(exe, home, m => new InvalidOperationException(m)); }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidOperationException) { log("[spotify] a sound server made ready: " + e.Message); }
            SoloistRoom? old;
            lock (gate)
            {
                making = false;
                if (r == null) return;
                old = ready;
                ready = r;
                expiry?.Dispose();
                expiry = new Timer(_ => Clear(), null, KeepMs, Timeout.Infinite);
            }
            old?.Dispose();
        });
    }

    /// <summary>The ready one stopped (unused for its while, the server stopping, or the tests' fresh start).</summary>
    public static void Clear()
    {
        SoloistRoom? r;
        lock (gate)
        {
            r = ready;
            ready = null;
            expiry?.Dispose();
            expiry = null;
        }
        r?.Dispose();
    }

}
