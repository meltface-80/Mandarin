// SoloistSingle.cs — one Spotify track by itself (bug list item 588), as Music Assistant plays Spotify: Soloist started
// with --single-track on the track, on a copy of Spotify Connect's sign-in (the account paired once in the Spotify
// app: Soloist.cs keeps it), Lossless asked for and Spotify's own normalisation off (Mandarin levels it as it levels any
// track), into a private PulseAudio of its own (SoloistPulse.cs). Its pipe is read a little faster than it plays
// (1.1×, after a second at once), which is as fast as Soloist then plays: Spotify's 24-bit carried exactly as S32 LE
// at 44.1 kHz, cut to the track (SoloistCut.cs). Nothing playing within thirty seconds, or Soloist gone before it
// played, is said (Failed), with Soloist's own word where it gave one; the key never in it. It plays as a device of its
// own (TrackName), as Music Assistant's has, never under Spotify Connect's name: two players on one account under one
// name, its tracks stopped part way through, sooner while the Spotify app was open (item 591). The pipe is waited on a
// while at a time, never read blindly (PipeWait.cs, item 593): nothing from it for two seconds after the track is its end.
// Begun part way ([from] seconds in, item 592): sent there once it plays, its sound before that left out (SoloistSeek.cs).
using System.Diagnostics;

namespace Mandarin.Server.Connect;

internal sealed class SoloistSingle(SoloistSetup setup, string connectData, string root, string uri, double seconds, Action<string> log, double from = 0) : IDisposable
{
    public const int StartMs = 30_000;

    /* The name a track played by itself goes by on the account: never Spotify Connect's own ([connect]). */
    public static string TrackName(string connect) => connect + " (tracks)";
    private const int Frame = 8;
    private const UnixFileMode OwnerOnly = UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute;

    /* Why the track couldn't be played, to be said. */
    public sealed class Failed(string message) : Exception(message);

    private readonly SoloistCut cut = new(from > 0 && seconds > from ? seconds - from : seconds);   // begun part way: what is left of it
    private SoloistSeek? seek;
    private readonly object gate = new();
    private string runDir = "", fifo = "";
    private Process? pulse, soloist;
    private FileStream? pipe;
    private readonly byte[] raw = new byte[1 << 14];
    private int have;   // bytes read and not yet a whole frame
    private string said = "";
    private byte[] pending = [];
    private int pendingAt;
    private long startedAt, paceFrom, paceFrames, dryFrom;
    private const int DryMs = 2000;   // nothing from the pipe this long after the track has played: its end
    private bool playing;

    /* Spotify Connect's own folder under [dataRoot] (Soloist.cs), where the sign-in is. */
    public static string ConnectData(string dataRoot) => Path.Combine(dataRoot, "spotify", "data");

    /* Whether an account is paired in [connectData]: Soloist writes one down as the Spotify app signs it in. */
    public static bool Paired(string connectData)
    {
        var users = Path.Combine(connectData, "settings", "Users");
        return Directory.Exists(users) && Directory.GetDirectories(users, "*-user").Length > 0;
    }

    private void Log(string m) => log("[spotify] " + Soloist.Clean(m, setup.ApiKey));

    /* Soloist and its sound server started on the track; Failed where it can't be. */
    public void Start()
    {
        if (!OperatingSystem.IsLinux()) throw new Failed("Spotify Soloist runs on Linux only");
        if (setup.ApiKey == "") throw new Failed("Playing Spotify needs Spotify Connect set up: Settings → Services → Spotify → Spotify Connect");
        if (setup.Soloist == "" || !File.Exists(setup.Soloist)) throw new Failed("Playing Spotify needs Spotify Soloist: Download it in Settings → Services → Spotify");
        if (setup.PulseAudio == "") throw new Failed("Playing Spotify needs PulseAudio for Soloist's sound (Mandarin OS has it from 0.1.18; elsewhere: apt install pulseaudio)");
        if (!Paired(connectData)) throw new Failed($"Spotify isn't signed in yet: at home, choose {setup.DeviceName} once in the Spotify app's devices");

        var data = Path.Combine(root, "data");
        var cache = Path.Combine(root, "cache");
        Copy(connectData, data);
        Directory.CreateDirectory(cache, OwnerOnly);
        try { Soloist.AskQuality(data, setup.Quality, normalise: false); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { Log("couldn't ask for lossless: " + e.Message); }

        runDir = Directory.CreateTempSubdirectory("mandarin-track-").FullName;
        fifo = Path.Combine(runDir, "sound");
        var socket = Path.Combine(runDir, "pulse", "native");
        Directory.CreateDirectory(Path.GetDirectoryName(socket)!, OwnerOnly);
        if (!Libc.MakeFifo(fifo)) throw new IOException("couldn't make the pipe " + fifo);
        var env = SoloistPulse.Environment(runDir, socket, root);
        try
        {
            SoloistPulse.Start(setup.PulseAudio, socket, fifo, env, ms => Thread.Sleep(ms), m => new Failed(m), p => { lock (gate) pulse = p; });
        }
        catch (InvalidOperationException e) { throw new Failed(e.Message); }
        pipe = OpenPipe(fifo);
        StartSoloist(data, cache, env);
        if (from > 0) { seek = new SoloistSeek(data, from, m => Log($"{uri}: {m}")); seek.Start(); }   // begun part way (item 592)
        startedAt = paceFrom = Environment.TickCount64;
        Log($"{uri}: playing it by itself (Soloist)");
    }

    // Read only: the sound server is its one writer, so a read ends (0) once it has gone. Opening waits for it to have
    // the pipe open (the real one has from the start), five seconds at most: then the open is let go by opening it once
    // to write, and it is said.
    private static FileStream OpenPipe(string fifo)
    {
        var open = Task.Run(() => new FileStream(fifo, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, 0));
        if (open.Wait(5000)) return open.Result;
        try { using var _ = new FileStream(fifo, FileMode.Open, FileAccess.Write, FileShare.ReadWrite, 1); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* gone */ }
        try { open.Result.Dispose(); } catch (AggregateException) { /* never opened */ }
        throw new Failed("Soloist's sound server didn't open its pipe");
    }

    private void StartSoloist(string data, string cache, Dictionary<string, string> env)
    {
        var psi = new ProcessStartInfo(setup.Soloist) { RedirectStandardError = true, RedirectStandardOutput = true, UseShellExecute = false };
        // As Music Assistant starts it: the one track, its volume at 100% (bit-perfect), its WebSocket on a port of its own.
        foreach (var a in new[] { "--single-track", uri, "--device-name", TrackName(setup.DeviceName), "--api-key", setup.ApiKey, "--data-dir", data, "--cache-dir", cache,
                     "--cache-size", "512", "--initial-volume", "100", "--ws", "127.0.0.1:0" })
            psi.ArgumentList.Add(a);
        foreach (var (k, v) in env) psi.Environment[k] = v;
        Process p;
        try { p = Process.Start(psi) ?? throw new Failed("Soloist didn't start"); }
        catch (System.ComponentModel.Win32Exception e) { throw new Failed($"can't run Soloist: {e.Message}"); }
        void Line(string? l)
        {
            if (l == null) return;
            l = Soloist.Clean(l, setup.ApiKey);
            if (l.Contains("GLIBC_", StringComparison.Ordinal) || l.Contains("error while loading shared libraries", StringComparison.Ordinal)) said = SoloistDownload.Explain(l);
            else if (l.Contains("rror", StringComparison.Ordinal) || l.Contains("WARN", StringComparison.Ordinal) || l.Contains("arning", StringComparison.Ordinal)) said = l.Length > 200 ? l[..200] : l;
        }
        p.ErrorDataReceived += (_, e) => Line(e.Data);
        p.OutputDataReceived += (_, e) => Line(e.Data);
        p.BeginErrorReadLine();
        p.BeginOutputReadLine();
        lock (gate) soloist = p;
    }

    /* What Soloist said as it stopped before playing anything. */
    private string WhyStopped()
    {
        Process? p;
        lock (gate) p = soloist;
        if (p is { HasExited: true } && p.ExitCode == Soloist.ExitExpired) return "this Soloist build has expired (Spotify's builds last 90 days): Download it again in Settings → Services → Spotify";
        var code = p is { HasExited: true } ? $" ({p.ExitCode})" : "";
        return $"Soloist stopped{code} before {uri} played" + (said != "" ? ": " + said : "");
    }

    /* Frames of the track come so far, the quiet held back at its end included (SoloistCut.Through). */
    public long Through => cut.Through;

    /* How the track ended, where it ended short: whether Soloist had stopped (and its code) and its last word. */
    public string Ending()
    {
        Process? p;
        lock (gate) p = soloist;
        var how = p is { HasExited: true } ? $"Soloist stopped ({p.ExitCode})" : SoloistGone() ? "Soloist gone" : "Soloist's sound stopped";
        return how + (said != "" ? ": " + said : "");
    }

    private bool SoloistGone()
    {
        lock (gate) return soloist is null or { HasExited: true };
    }

    /* The track's samples into [buf], as they come: how many bytes; 0 at its end (or [ct] cancelled). Failed where it never played. */
    public int Read(byte[] buf, CancellationToken ct)
    {
        while (true)
        {
            if (pendingAt < pending.Length)
            {
                int n = Math.Min(buf.Length, pending.Length - pendingAt);
                Array.Copy(pending, pendingAt, buf, 0, n);
                pendingAt += n;
                return n;
            }
            if (cut.Ended || ct.IsCancellationRequested || pipe == null) return 0;
            // Nothing written for a while (item 593): before the track, said where Soloist stopped or it never played;
            // after it, its end where nothing has come for two seconds (PulseAudio writes nothing once it stops).
            if (!Libc.Readable(pipe.SafeFileHandle, 250))
            {
                if (dryFrom == 0) dryFrom = Environment.TickCount64;
                if (!cut.Started)
                {
                    if (SoloistGone()) throw new Failed(WhyStopped());
                    if (Environment.TickCount64 - startedAt > StartMs) throw new Failed($"{uri} didn't start playing within {StartMs / 1000} seconds" + (said != "" ? ": " + said : ""));
                }
                else if (Environment.TickCount64 - dryFrom >= DryMs) return 0;
                continue;
            }
            dryFrom = 0;
            int got;
            try { got = pipe.Read(raw, have, raw.Length - have); }
            catch (IOException) { return 0; }
            if (got <= 0)
            {
                // The sound server gone: the end, or, before anything played, said.
                if (!cut.Started) throw new Failed("Soloist's sound server stopped" + (said != "" ? ": " + said : ""));
                return 0;
            }
            have += got;
            int usable = have - have % Frame;
            var stopped = SoloistGone();
            if (seek is { Why: { Length: > 0 } no }) throw new Failed(no);
            var left = seek?.Drop(usable) ?? 0;   // begun part way: its sound before the point left out
            pending = cut.Take(raw.AsSpan(left, usable - left), stopped);
            pendingAt = 0;
            Array.Copy(raw, usable, raw, 0, have - usable);
            have -= usable;
            if (!cut.Started)
            {
                if (stopped) throw new Failed(WhyStopped());
                if (Environment.TickCount64 - startedAt > StartMs) throw new Failed($"{uri} didn't start playing within {StartMs / 1000} seconds" + (said != "" ? ": " + said : ""));
            }
            if (cut.Started && !playing)
            {
                playing = true;   // the pace starts again with the track: its second at once
                paceFrom = Environment.TickCount64;
                paceFrames = 0;
            }
            Pace(usable / Frame, ct);
        }
    }

    // A second at once, then 1.1 times as fast as it plays: Soloist plays as fast as its pipe is read.
    private void Pace(int frames, CancellationToken ct)
    {
        paceFrames += frames;
        var due = (long)((paceFrames * 1000.0 / Soloist.Rate - 1000) / 1.1);
        var wait = due - (Environment.TickCount64 - paceFrom);
        if (wait > 0) ct.WaitHandle.WaitOne((int)Math.Min(wait, 2000));
    }

    // Spotify Connect's sign-in copied afresh for the run (Soloist writes into its folder as it plays), Mandarin's only.
    [System.Runtime.Versioning.SupportedOSPlatform("linux")]
    private static void Copy(string from, string to)
    {
        if (Directory.Exists(to)) Directory.Delete(to, recursive: true);
        Directory.CreateDirectory(to, OwnerOnly);
        foreach (var dir in Directory.GetDirectories(from, "*", SearchOption.AllDirectories))
            Directory.CreateDirectory(Path.Combine(to, Path.GetRelativePath(from, dir)), OwnerOnly);
        foreach (var file in Directory.GetFiles(from, "*", SearchOption.AllDirectories))
        {
            if (Path.GetFileName(file) is "ws.port" or "ws.addr") continue;   // Connect's own WebSocket, not this run's
            try { File.Copy(file, Path.Combine(to, Path.GetRelativePath(from, file)), overwrite: true); }
            catch (IOException) { /* written to just then: Soloist keeps the sign-in in more than one */ }
        }
    }

    public void Dispose()
    {
        Process? s, p;
        lock (gate) { s = soloist; p = pulse; soloist = null; pulse = null; }
        foreach (var x in new[] { s, p })
        {
            if (x == null) continue;
            try { if (!x.HasExited) x.Kill(entireProcessTree: true); x.WaitForExit(2000); }
            catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) { /* gone */ }
            x.Dispose();
        }
        seek?.Dispose();
        pipe?.Dispose();
        pipe = null;
        if (runDir != "")
            try { Directory.Delete(runDir, recursive: true); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* temporary */ }
        fifo = runDir = "";
    }
}
