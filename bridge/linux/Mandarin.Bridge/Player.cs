// Player.cs — the Bridge's player: Mandarin's own audio engine (engine/, mandarin-audio), the program the server plays
// a sound device on its own computer with. It decodes each track with ffmpeg into its buffer and writes it to the DAC
// through ALSA, at the track's own rate, untouched (no mixer, no resampling; no gain but Mandarin's volume where the
// Bridge's software volume is on: Volume.cs), gapless into the next; DSF
// and DFF go as native DSD where the DAC takes it, else as DoP (item 284). It is told what to do on its stdin and
// says what happened on its stdout, a JSON object a line (Program.cs of the engine lists them); started again should
// it go.
using System.Diagnostics;
using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Bridge;

internal sealed class Player(string engine, string ffmpeg, Action<string> log)
{
    private readonly object gate = new();
    private Process? proc;
    private string device = "", dsd = "";
    private int channels = 2;

    /* What the engine last said: its state, the track it is on, where in it, and the format the DAC is open at. */
    public string State { get; private set; } = "STOPPED";
    public string Uri { get; private set; } = "";
    public double Seconds { get; private set; }
    /* The channels the DAC is open at (the engine's "format"): six for a 5.1 album on HDMI (item 546's screen says it). */
    public int Channels { get; private set; }
    public double Rate { get; private set; }
    public string Format { get; private set; } = "";
    public string? Error { get; private set; }
    // Whether the error is the track's (it couldn't be read or made) rather than the DAC's (gone, stopped): Mandarin puts
    // back an Output only for the first (SlimFrames.Failed).
    public bool TrackFailed { get; private set; }

    /* Told whenever the engine says something new (the state, the track, the format). */
    public Action? Changed;
    /* Told when a track's last sample is in the engine's buffer (its stream read: SlimProto's STMd), and when all it had is played. */
    public Action<string>? Decoded;
    public Action? Ended;
    /* Told what the engine says of a recording of what it hands the DAC (item 412: Capture.cs); null when the engine went. */
    public Action<JsonObject?>? Captured;
    /* Told whether a cut was done (item 741: CutAt), of the run it was asked of; false where it was too late. */
    public Action<string, bool>? Cut;

    /* Whether the engine records what it hands the DAC (its hello says so). */
    public bool CanCapture { get; private set; }

    /* The engine on [location] (alsa:plughw:…, alsa:hdmi:…, or file:… in the tests), with the DAC's native DSD [nativeDsd]
       ("" for DoP only) and the channels it plays (more than two: an HDMI output's, item 545). */
    public void Open(string location, string nativeDsd, int outChannels = 2)
    {
        lock (gate)
        {
            if (proc != null && !proc.HasExited && location == device && nativeDsd == dsd && outChannels == channels) return;
            Close();
            (device, dsd, channels) = (location, nativeDsd, outChannels);
            var psi = new ProcessStartInfo(engine) { RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
            // A transport for the stream Mandarin makes (item 724): 10 s held ahead of the DAC, no more.
            foreach (var a in new[] { "--device", location, "--ffmpeg", ffmpeg, "--hold-s", HoldSeconds }) psi.ArgumentList.Add(a);
            if (nativeDsd.Length > 0) { psi.ArgumentList.Add("--dsd-native"); psi.ArgumentList.Add(nativeDsd); }
            if (outChannels > 2) { psi.ArgumentList.Add("--channels"); psi.ArgumentList.Add(outChannels.ToString(System.Globalization.CultureInfo.InvariantCulture)); }
            try { proc = Process.Start(psi); }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { Error = "the audio engine couldn't start: " + e.Message; log("[player] " + Error); return; }
            var p = proc!;
            new Thread(() => ReadEvents(p)) { IsBackground = true, Name = "engine-out" }.Start();
            new Thread(() => { string? l; while ((l = p.StandardError.ReadLine()) != null) log("[engine] " + l); }) { IsBackground = true, Name = "engine-err" }.Start();
            Send(new JsonObject { ["cmd"] = "gain", ["value"] = gain });
            log($"[player] the engine on {location}, {HoldSeconds} s held" + (nativeDsd.Length > 0 ? $", native DSD {nativeDsd}" : "") + (outChannels > 2 ? $", {outChannels} channels" : ""));
        }
    }

    /* The seconds of the stream the engine holds ahead of the DAC (item 724). */
    public const string HoldSeconds = "10";

    public void Close()
    {
        lock (gate)
        {
            var p = proc;
            proc = null;
            if (p == null) return;
            try { p.StandardInput.WriteLine("{\"cmd\":\"quit\"}"); p.StandardInput.Flush(); if (!p.WaitForExit(2000)) p.Kill(true); }
            catch (Exception e) when (e is IOException or InvalidOperationException) { /* gone */ }
            p.Dispose();
            State = "STOPPED"; Rate = 0; Format = ""; device = "";
        }
    }

    /* Why a track isn't played with no DAC to play it to (the Android app's word). */
    public const string NoDac = "No USB DAC plugged in";

    /* Whether the engine is open on a DAC. */
    public bool IsOpen { get { lock (gate) return proc != null && !proc.HasExited; } }

    public void Play(string uri, double offset, bool paused = false)
    {
        Uri = uri; Seconds = offset;
        // No DAC: not played, and said (STOPPED, ERROR_OCCURRED), as the Android app says it; played when one is plugged in.
        bool none;
        lock (gate) none = device.Length == 0;
        if (none) { Error = NoDac; TrackFailed = false; State = "STOPPED"; Changed?.Invoke(); return; }
        Error = null; State = paused ? "PAUSED_PLAYBACK" : "TRANSITIONING";
        Send(new JsonObject { ["cmd"] = "play", ["uri"] = uri, ["offset"] = offset, ["paused"] = paused });
    }
    public void Next(string uri) => Send(new JsonObject { ["cmd"] = "next", ["uri"] = uri });
    /* Run [uri] made by Mandarin at [level] from its frame [from] on (item 725). */
    public void Made(string uri, long from, double level) => Send(new JsonObject { ["cmd"] = "made", ["uri"] = uri, ["from"] = from, ["level"] = level });
    /* What is held of run [uri] from its [frame] on let go, [next] gone on into from there ("": nothing follows; item 741); answered by Cut. */
    public void CutAt(string uri, long frame, string next) => Send(new JsonObject { ["cmd"] = "cut", ["uri"] = uri, ["frame"] = frame, ["next"] = next });
    public void Pause() { State = "PAUSED_PLAYBACK"; Send(new JsonObject { ["cmd"] = "pause" }); }
    public void Resume() { State = "PLAYING"; Send(new JsonObject { ["cmd"] = "resume" }); }
    public void Stop() { State = "STOPPED"; Seconds = 0; Send(new JsonObject { ["cmd"] = "stop" }); }

    private double gain = 0.1;   // until it is told (Volume.cs): never full scale before Mandarin says so

    /* The engine's gain, 0–1 (item 711: Volume.cs), kept for an engine started again. */
    public void SetGain(double g)
    {
        lock (gate) gain = Math.Clamp(g, 0, 1);
        Send(new JsonObject { ["cmd"] = "gain", ["value"] = gain });
    }

    public double Gain { get { lock (gate) return gain; } }

    /* [cmd] to the engine (a recording's: Capture.cs). */
    public void Tell(JsonObject cmd) => Send(cmd);

    private void Send(JsonObject cmd)
    {
        lock (gate)
        {
            if (proc == null || proc.HasExited) { if (device.Length > 0) { var (d, n) = (device, dsd); device = ""; Open(d, n); } }
            try { proc?.StandardInput.WriteLine(cmd.ToJsonString()); proc?.StandardInput.Flush(); }
            catch (Exception e) when (e is IOException or InvalidOperationException) { log("[player] the engine went: " + e.Message); }
        }
    }

    private void ReadEvents(Process p)
    {
        string? line;
        while ((line = p.StandardOutput.ReadLine()) != null)
        {
            if (JsonNode.Parse(line) is not JsonObject ev) continue;
            var said = Str(ev["ev"]);
            switch (said)
            {
                case "pos":
                    if (Str(ev["uri"]) is { Length: > 0 } u) Uri = u;
                    if (Str(ev["state"]) is { Length: > 0 } s) State = s;
                    Seconds = Num(ev["seconds"]);
                    if (Num(ev["rate"]) > 0) Rate = Num(ev["rate"]);
                    break;
                case "format": Rate = Num(ev["rate"]); Format = Str(ev["format"]); Channels = (int)Num(ev["channels"]); log($"[player] the DAC open at {Rate.ToString(CultureInfo.InvariantCulture)} Hz, {Format}"); break;
                case "decoded": Decoded?.Invoke(Str(ev["uri"])); continue;
                case "ended": State = "STOPPED"; Seconds = 0; Rate = 0; Format = ""; Changed?.Invoke(); Ended?.Invoke(); continue;
                case "error": Error = Str(ev["message"]); TrackFailed = Str(ev["kind"]) == "track"; State = "STOPPED"; log("[player] " + Error); break;
                case "xrun": log("[player] the DAC ran dry (xrun #" + Num(ev["count"]).ToString(CultureInfo.InvariantCulture) + ")"); break;
                case "hello": CanCapture = ev["capture"] is JsonValue c && c.TryGetValue<bool>(out var can) && can; continue;
                case "capture": Captured?.Invoke(ev); continue;
                case "cut": Cut?.Invoke(Str(ev["uri"]), ev["ok"] is JsonValue ok && ok.TryGetValue<bool>(out var done) && done); continue;
                default: continue;
            }
            Changed?.Invoke();
        }
        lock (gate) { if (proc == p) { State = "STOPPED"; Rate = 0; } }
        Captured?.Invoke(null);
        Changed?.Invoke();
    }

    private static string Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : "";
    private static double Num(JsonNode? n) => n is JsonValue v && v.TryGetValue<double>(out var d) ? d : 0;

    /* What the DAC is fed, as /dac.json's "now" says it: the rate, and for DSD the multiple (native words or DoP); null while nothing plays. */
    public (double Rate, string Kind, int Dsd)? Now()
    {
        if (State is not ("PLAYING" or "PAUSED_PLAYBACK") || Rate <= 0) return null;
        if (Format.StartsWith("DSD_U32", StringComparison.Ordinal)) return (Rate, "dsd", (int)Math.Round(Rate * 32 / 44100));
        if (Format.StartsWith("DSD_U16", StringComparison.Ordinal)) return (Rate, "dsd", (int)Math.Round(Rate * 16 / 44100));
        if (Format.Contains("(DoP)", StringComparison.Ordinal)) return (Rate, "dop", (int)Math.Round(Rate * 16 / 44100));
        return (Rate, "pcm", 0);
    }
}
