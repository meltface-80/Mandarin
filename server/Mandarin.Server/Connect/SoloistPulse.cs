// SoloistPulse.cs — the private PulseAudio Soloist plays into (bug list items 142, 588): no sound card in it, only a pipe
// sink at Spotify's 44.1 kHz writing into a named pipe Mandarin reads, its socket in a folder made for the run. Started
// for Spotify Connect (Soloist.Sound.cs) and for each Spotify track played by itself (SoloistSingle.cs).
using System.Diagnostics;
using System.Text;

namespace Mandarin.Server.Connect;

internal static class SoloistPulse
{
    /* What Soloist and its PulseAudio run with: only the private server, no PipeWire to be found; [home] Soloist's home. */
    public static Dictionary<string, string> Environment(string runDir, string socket, string home) => new()
    {
        ["XDG_RUNTIME_DIR"] = runDir,
        ["PIPEWIRE_RUNTIME_DIR"] = runDir,
        ["PULSE_RUNTIME_PATH"] = Path.GetDirectoryName(socket)!,
        ["PULSE_STATE_PATH"] = Path.Combine(runDir, "state"),
        ["PULSE_SERVER"] = "unix:" + socket,
        ["HOME"] = home
    };

    /*
     * PulseAudio [exe] started on [socket], its pipe sink writing into [fifo], and waited for until its socket is there
     * (five seconds at most, [wait] between looks). [cantRun] makes what is thrown where the program can't be run at all.
     * It is handed to [started] as soon as it runs, so that it is stopped with the rest whatever happens next.
     */
    public static void Start(string exe, string socket, string fifo, Dictionary<string, string> env, Action<int> wait, Func<string, Exception> cantRun, Action<Process> started)
    {
        var psi = new ProcessStartInfo(exe) { RedirectStandardError = true, RedirectStandardOutput = true, UseShellExecute = false };
        // No resampling (the sink is at Spotify's 44.1 kHz) and no volume of its own (flat): the samples as Soloist gave them.
        foreach (var a in new[]
                 {
                     "-n", "--daemonize=no", "--exit-idle-time=-1", "--use-pid-file=no", "--disable-shm=yes", "--log-target=stderr",
                     "--system=no", "--high-priority=no", "--realtime=no",
                     $"--load=module-native-protocol-unix socket={socket} auth-anonymous=1",
                     $"--load=module-pipe-sink file={fifo} sink_name=mandarin format=s32le rate={Soloist.Rate} channels=2"
                 })
            psi.ArgumentList.Add(a);
        foreach (var (k, v) in env) psi.Environment[k] = v;
        var errors = new StringBuilder();
        Process p;
        try { p = Process.Start(psi) ?? throw new InvalidOperationException("PulseAudio didn't start"); }
        catch (System.ComponentModel.Win32Exception e) { throw cantRun($"can't run {exe}: {e.Message}"); }
        p.ErrorDataReceived += (_, e) => { if (e.Data is { } l && l.StartsWith("E:", StringComparison.Ordinal)) lock (errors) errors.AppendLine(l); };
        p.OutputDataReceived += (_, _) => { };
        p.BeginErrorReadLine();
        p.BeginOutputReadLine();
        started(p);
        for (int i = 0; i < 100 && !File.Exists(socket); i++)
        {
            if (p.HasExited) break;
            wait(50);
        }
        if (File.Exists(socket)) return;
        string said;
        lock (errors) said = errors.ToString().Trim().Split('\n').LastOrDefault() ?? "";
        throw new InvalidOperationException("Soloist's sound server didn't start" + (said != "" ? ": " + said : ""));
    }
}
