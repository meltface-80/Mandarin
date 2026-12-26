namespace Mandarin.StandIns;

/// <summary>
/// The private PulseAudio Soloist plays into (bug list items 142, 501), as far as the server sees it: its socket made
/// (module-native-protocol-unix socket=…), and Spotify's sound written into the pipe sink's pipe (module-pipe-sink
/// file=…) as the real one writes what Soloist plays: S32 LE stereo at 44.1 kHz, here a 440 Hz tone of 24-bit
/// samples (the lowest byte zero), as Spotify's lossless 24-bit is carried; silence while a file "quiet" is beside the
/// socket (Soloist's stand-in playing one track by itself, item 588); at the pitch in a file "tone" beside it where there is
/// one (Soloist's stand-in sent part way into its track, item 592: what comes after the seek told from what came before);
/// nothing at all while a file "dry" is (item 593: a sound server that writes nothing once nothing plays); with
/// MANDARIN_STANDIN_FLOATS=1, each sample as a sound server converting through floats writes it (item 596); and with
/// MANDARIN_STANDIN_VOLUME=n as well, at the stream volume n Soloist sets (65535, one step under 100%: item 601), the
/// float times its cube in single precision, as PulseAudio scales a float stream. Until it is killed.
/// </summary>
public static class PulseAudio
{
    /// <summary>Played until killed, or the pipe's reader has gone.</summary>
    public static async Task<int> Run(string[] args)
    {
        string Option(string name) => args.SelectMany(a => a.Split(' ')).FirstOrDefault(w => w.StartsWith(name + "=", StringComparison.Ordinal))?[(name.Length + 1)..] ?? "";
        var socket = Option("socket");
        var fifo = Option("file");
        if (socket == "" || fifo == "") { await Console.Error.WriteLineAsync("E: no socket or pipe"); return 1; }
        await File.WriteAllTextAsync(socket, "");
        await using var pipe = new FileStream(fifo, FileMode.Open, FileAccess.Write, FileShare.ReadWrite, 0);
        const int Rate = 44100, Frames = 4410;
        var buf = new byte[Frames * 8];
        var quiet = Path.Combine(Path.GetDirectoryName(socket)!, "quiet");
        var tone = Path.Combine(Path.GetDirectoryName(socket)!, "tone");
        // A run of one track (SoloistSingle's folder) is silent until Soloist plays, as the real one is: nothing of the
        // tone before Soloist's stand-in has started (item 592: else what comes before a seek seems the track's start).
        if (socket.Contains("mandarin-track-", StringComparison.Ordinal)) await File.WriteAllTextAsync(quiet, "");
        var dry = Path.Combine(Path.GetDirectoryName(socket)!, "dry");
        long n = 0;
        var floats = Environment.GetEnvironmentVariable("MANDARIN_STANDIN_FLOATS") == "1";
        var volume = int.TryParse(Environment.GetEnvironmentVariable("MANDARIN_STANDIN_VOLUME"), out var v) ? (float)Math.Pow(v / 65536.0, 3) : 1f;
        try
        {
            for (; ; )
            {
                if (File.Exists(dry)) { await Task.Delay(100); continue; }
                // Nothing playing (Soloist's stand-in says so by the file "quiet" beside the socket): silence, as the real one writes.
                if (File.Exists(quiet))
                {
                    Array.Clear(buf);
                    await pipe.WriteAsync(buf);
                    continue;
                }
                var hz = 440.0;
                try { if (File.Exists(tone)) hz = double.Parse(File.ReadAllText(tone), System.Globalization.CultureInfo.InvariantCulture); }
                catch (Exception e) when (e is IOException or FormatException) { /* being written */ }
                for (int i = 0; i < Frames; i++, n++)
                {
                    // Through floats at full scale: below half scale a scaled sample rounds back to the shifted one.
                    int s24 = (int)Math.Round(Math.Sin(2 * Math.PI * hz * n / Rate) * (floats ? 0x7FFFFF : 0x3FFFFF));
                    // As a sound server converting through floats writes it (item 596): the float scaled by 2^31 − 1.
                    int s32 = floats ? (int)Math.Round((float)(s24 / 8388608.0) * volume * 2147483647.0) : s24 << 8;
                    BitConverter.TryWriteBytes(buf.AsSpan(i * 8), s32);
                    BitConverter.TryWriteBytes(buf.AsSpan(i * 8 + 4), s32);
                }
                await pipe.WriteAsync(buf);
            }
        }
        catch (IOException) { return 0; }
    }
}
