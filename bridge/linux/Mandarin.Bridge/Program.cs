// Program.cs — mandarin-bridge, Mandarin Bridge for Linux (item 282): this computer and the USB DAC on it as a
// SlimProto player that Mandarin plays to (item 316; a UPnP renderer before), played by Mandarin's own audio engine.
// Set up and watched from its own web page.
//
//   mandarin-bridge [--port 49494] [--data DIR] [--engine PATH] [--ffmpeg PATH]
//   mandarin-bridge --screen [--fb /dev/fb0] [--port 49494] [--ffmpeg PATH]   (its Now Playing on the HDMI screen: Screen.cs)
//                   [--asound /proc/asound] [--device alsa:…|file:…] [--address IP]
//                   [--update-api https://api.github.com] [--curl PATH] [--server IP[:PORT]] [--sys /sys] [--headless]
//   mandarin-bridge --version
//
// Updated from Mandarin (item 291, Update.cs): the update is in DIR/app, and the program installed hands over to it as
// it starts (back to itself where it fails as it starts, never to one older than itself). --update-api is where
// Mandarin's releases are asked for; --curl, the curl it fetches with where .NET can't connect securely (item 385).
//
// --device plays to a given device in place of the DAC found (the tests' file:…); --address is the address it says it
// is at (else its first on the home network); --server is the Mandarin to be played by (its SlimProto port, 3483 where none is given), else the one found on the network. Logs go to stderr.
// --headless (the Raspberry Pi image, item 706): no Now Playing page, and its own page the short one (item 711:
// WebShort.cs), nothing on it to set: its volume as Mandarin set it, to check; the rest is what Mandarin reads and sets.
using System.Globalization;
using System.Reflection;

namespace Mandarin.Bridge;

/* How the Bridge was started. */
internal sealed record Options(int Port, string Data, string Engine, string Ffmpeg, string Asound, string Device, string? Address,
    string UpdateApi = "https://api.github.com", string? Server = null, string Sys = "/sys", string Curl = "curl", string Amixer = "amixer", bool Headless = false);

internal static class Program
{
    // Stamped by build.sh (-p:Version): Mandarin's version, the source revision a build may add after + left off.
    public static readonly string Version =
        (typeof(Program).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "").Split('+')[0].Trim() is { Length: > 0 } v
            ? v : (typeof(Program).Assembly.GetName().Version ?? new Version(0, 0, 0)).ToString(3);

    // The commit it was built from (build.sh stamps it after the version's +), "local" where it wasn't: which build this
    // is, as Mandarin's Settings → Updates compares it with the one released (item 291).
    public static readonly string Commit =
        (typeof(Program).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "").Split('+') is { Length: > 1 } parts
            && parts[1].Trim() is { Length: > 0 } c ? c[..Math.Min(7, c.Length)] : "local";

    // Set when the update is asked to start the Bridge again (Update.cs): Main returns, and systemd starts it.
    private static readonly ManualResetEventSlim done = new();

    private static int Main(string[] args)
    {
        // Its Now Playing drawn on the screen on its HDMI port (item 548: Screen.cs), as mandarin-now.service runs it.
        if (args.Length > 0 && args[0] == "--screen") return Screen.Run(args[1..]);
        int port = 49494;
        string? data = null, engine = null, address = null;
        string ffmpeg = "ffmpeg", asound = "/proc/asound", device = "", sys = "/sys", amixer = "amixer";
        string? server = null;
        var updateApi = "https://api.github.com";
        var curl = "curl";
        var headless = false;
        for (var i = 0; i < args.Length; i++)
        {
            string Next() => i + 1 < args.Length ? args[++i] : throw new ArgumentException(args[i] + " needs a value");
            switch (args[i])
            {
                case "--version": Console.WriteLine("mandarin-bridge " + Version + " (" + Commit + ")"); return 0;
                case "--port": port = int.Parse(Next(), CultureInfo.InvariantCulture); break;
                case "--data": data = Next(); break;
                case "--engine": engine = Next(); break;
                case "--ffmpeg": ffmpeg = Next(); break;
                case "--asound": asound = Next(); break;
                case "--device": device = Next(); break;
                case "--address": address = Next(); break;
                // The Pi's Wi-Fi, no longer the Bridge's (item 637: a Pi on a cable): a Pi flashed before still passes these.
                case "--wifi": break;
                case "--nmcli" or "--setup-after": Next(); break;
                case "--update-api": updateApi = Next(); break;
                case "--curl": curl = Next(); break;
                case "--server": server = Next(); break;
                case "--sys": sys = Next(); break;   // where each DAC's USB descriptor is read (the tests' own, item 323)
                case "--amixer": amixer = Next(); break;
                case "--headless": headless = true; break;   // no pages (item 706)   // how an HDMI output's ELD is read (Hdmi.cs; the tests' own, item 545)
                default: Console.Error.WriteLine("unknown argument " + args[i]); return 2;
            }
        }
        data ??= Environment.UserName == "root" ? "/var/lib/mandarin-bridge"
            : Path.Combine(Environment.GetEnvironmentVariable("XDG_CONFIG_HOME") is { Length: > 0 } x ? x : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".config"), "mandarin-bridge");
        Homed(data);
        // An update put in place (Update.cs): it runs, this program's arguments its own, its engine beside it.
        if (HandOver(args, data) is { } code) return code;
        // Its log kept from here in [data]/Logs (Kept.cs); an exception nothing caught, a line before it stops (item 389).
        Kept.Start(data);
        AppDomain.CurrentDomain.UnhandledException += (_, e) => Log("[crash] an exception nothing caught; the Bridge stops: " + e.ExceptionObject, "ERROR");
        TaskScheduler.UnobservedTaskException += (_, e) => Log("[crash] a task failed with no one waiting on it: " + e.Exception, "WARN");
        engine ??= FindEngine();
        if (engine == null) { Console.Error.WriteLine("mandarin-audio (Mandarin's audio engine) isn't here: pass --engine"); return 3; }
        var bridge = new Bridge(new Options(port, data, engine, ffmpeg, asound, device, address, updateApi, server, sys, curl, amixer, headless), Log);
        bridge.Start();
        AppDomain.CurrentDomain.ProcessExit += (_, _) => { bridge.Stop(); done.Set(); };
        Console.CancelKeyPress += (_, e) => { e.Cancel = true; done.Set(); };
        done.Wait();
        bridge.Stop();
        return 0;
    }

    /*
     * A home for .NET where it has none (item 391): systemd's DynamicUser (the Linux installer's service) gives the
     * Bridge no HOME, and .NET then can't open its certificate stores (PersistedFiles_NoHomeDirectory), so an update
     * couldn't connect to GitHub securely and fell back on curl. Its data folder is its home then; what it runs (an
     * update, the engine) is given the same.
     */
    private static void Homed(string data)
    {
        var home = Environment.GetEnvironmentVariable("HOME");
        if (home is { Length: > 0 } && Directory.Exists(home)) return;
        try { Directory.CreateDirectory(data); } catch (IOException) { return; } catch (UnauthorizedAccessException) { return; }
        Environment.SetEnvironmentVariable("HOME", data);
    }

    /* The Bridge started again: this program returns, and systemd starts it (Restart=always), into the update. */
    public static void Restart() => done.Set();

    /*
     * The update in [data]/app run in this program's place, with [args] and its own engine: its exit code, or null where
     * there's none (or this is it). One that fails within 20 seconds of starting is let go, and this program runs on.
     */
    private static int? HandOver(string[] args, string data)
    {
        var app = Update.AppDir(data);
        var next = Path.Combine(app, "mandarin-bridge");
        var self = Environment.ProcessPath ?? "";
        if (Environment.GetEnvironmentVariable("MANDARIN_BRIDGE_UPDATED") == "1" || !File.Exists(next) || Path.GetFullPath(self) == Path.GetFullPath(next)) return null;
        // Never one older than this (item 385): installed again by hand, a newer Bridge ran an older update left here.
        if (Update.VersionOf(next) is { } held && Guard.Older("mandarin-bridge-v" + held, Version))
        {
            Log($"update: app/ holds {held}, older than this Bridge ({Version}); let go");
            try { Directory.Delete(app, true); } catch (IOException) { /* left: tried again next time */ }
            return null;
        }
        var psi = new System.Diagnostics.ProcessStartInfo(next) { UseShellExecute = false };
        for (var i = 0; i < args.Length; i++)
        {
            if (args[i] == "--engine" && i + 1 < args.Length) { i++; continue; }
            psi.ArgumentList.Add(args[i]);
        }
        psi.ArgumentList.Add("--engine");
        psi.ArgumentList.Add(Path.Combine(app, "mandarin-audio"));
        psi.Environment["MANDARIN_BRIDGE_UPDATED"] = "1";
        var began = DateTime.UtcNow;
        System.Diagnostics.Process? child;
        try { child = System.Diagnostics.Process.Start(psi); }
        catch (System.ComponentModel.Win32Exception e) { child = null; Log("update: couldn't start it (" + e.Message + ")"); }
        if (child != null)
        {
            Log($"update: running {next}");
            // Stopped (systemd's SIGTERM, a Ctrl-C): the update stopped with it, never left running on its own.
            void Stop(System.Runtime.InteropServices.PosixSignalContext _)
            {
                try { if (!child.HasExited) { child.Kill(true); child.WaitForExit(5000); } }
                catch (InvalidOperationException) { /* gone */ }
            }
            using var term = System.Runtime.InteropServices.PosixSignalRegistration.Create(System.Runtime.InteropServices.PosixSignal.SIGTERM, Stop);
            using var stop = System.Runtime.InteropServices.PosixSignalRegistration.Create(System.Runtime.InteropServices.PosixSignal.SIGINT, Stop);
            child.WaitForExit();
            if (child.ExitCode == 0 || DateTime.UtcNow - began > TimeSpan.FromSeconds(20)) return child.ExitCode;
            Log($"update: it stopped as it started (exit {child.ExitCode}); let go, the program installed runs on");
        }
        try { Directory.Delete(app, true); } catch (IOException) { /* left: tried again next time */ }
        return null;
    }

    private static readonly object logLock = new();

    // A line in journald (standard error) and the Bridge's own log (Kept.cs) alike: dated in UTC, with its level (item 389);
    // on Mandarin OS, with where it came from, for the box's one log (item 425).
    public static void Log(string line) => Log(line, "INFO");

    public static void Log(string line, string level)
    {
        lock (logLock) Console.Error.WriteLine(Kept.Said(level, line));
        Kept.Add(line, level);
    }

    // The engine beside this program (as packaged), where the package puts it, or the repository's own build.
    private static string? FindEngine()
    {
        var here = AppContext.BaseDirectory;
        foreach (var p in new[] { Path.Combine(here, "mandarin-audio"), "/usr/lib/mandarin-bridge/mandarin-audio", Path.Combine(here, "..", "..", "..", "engine", "bin", "mandarin-audio") })
            if (File.Exists(p)) return Path.GetFullPath(p);
        return null;
    }
}
