// Screen.cs — `mandarin-bridge --screen` (item 548): the Bridge's Now Playing drawn on the screen on its HDMI port, with
// no browser: what /api/now says (its own Now Playing, Bridge.Now.cs), read every second, drawn by ffmpeg (ScreenFrame.cs)
// whenever what is said changes, onto Linux's framebuffer (Fb.cs); the progress bar and the times drawn here over it,
// four times a second, only their rows written again. Its own service (mandarin-now.service) runs it, as its own user,
// on a console it puts in graphics mode. With no screen yet (nothing on the port at boot), it tries again.
using System.Globalization;
using System.Text.Json.Nodes;

namespace Mandarin.Bridge;

internal static class Screen
{
    private const string Chars = "0123456789:";
    private static readonly Dictionary<int, string> Layouts = new() { [1] = "Mono", [2] = "Stereo", [3] = "2.1", [4] = "4.0", [5] = "5.0", [6] = "5.1", [7] = "6.1", [8] = "7.1" };

    public static int Run(string[] args)
    {
        string fbPath = "/dev/fb0", ffmpeg = "ffmpeg";
        string? size = null, url = null;
        int port = 49494;
        bool once = false;
        for (var i = 0; i < args.Length; i++)
        {
            string Next() => i + 1 < args.Length ? args[++i] : throw new ArgumentException(args[i] + " needs a value");
            switch (args[i])
            {
                case "--fb": fbPath = Next(); break;
                case "--fb-size": size = Next(); break;   // a file standing in for the framebuffer (the tests')
                case "--ffmpeg": ffmpeg = Next(); break;
                case "--port": port = int.Parse(Next(), CultureInfo.InvariantCulture); break;
                case "--url": url = Next(); break;
                case "--once": once = true; break;        // one frame drawn, then it stops (the tests')
                default: Console.Error.WriteLine("unknown argument " + args[i]); return 2;
            }
        }
        url ??= $"http://127.0.0.1:{port.ToString(CultureInfo.InvariantCulture)}/api/now";
        static void Log(string line) => Console.Error.WriteLine(line);
        var dir = Directory.CreateTempSubdirectory("mandarin-screen").FullName;
        ScreenFrame.Words = ScreenFrame.Has(ffmpeg, "drawtext");
        if (!ScreenFrame.Words) Log("[screen] this ffmpeg can't draw text (no drawtext): the cover and the bar are drawn without the words");
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(3) };
        var stop = new ManualResetEventSlim();
        AppDomain.CurrentDomain.ProcessExit += (_, _) => stop.Set();
        Console.CancelKeyPress += (_, e) => { e.Cancel = true; stop.Set(); };
        Fb? fb = null;
        ScreenLayout? l = null;
        byte[]? glyphs = null, shown = null, work = null;
        JsonObject? now = null;
        bool answered = false;
        string key = "", told = "";
        var read = DateTime.MinValue;
        (List<string> Title, int TitleY, int ArtistY, int AlbumY, int HowY, int BarY, int TimesY) place = default;
        while (!stop.IsSet)
        {
            if (fb == null)
            {
                try { fb = Fb.Open(fbPath, size); l = new ScreenLayout(fb.Width, fb.Height); glyphs = ScreenFrame.Glyphs(ffmpeg, l, dir, Log); Log($"[screen] {fbPath}: {fb.Width}x{fb.Height}, {fb.PixFmt}"); }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    if (told != e.Message) { told = e.Message; Log("[screen] no screen yet (" + e.Message + "): tried again every 10 s"); }
                    stop.Wait(10000);
                    continue;
                }
            }
            if (DateTime.UtcNow - read >= TimeSpan.FromSeconds(1))
            {
                try { now = JsonNode.Parse(http.GetStringAsync(url).GetAwaiter().GetResult()) as JsonObject; answered = true; }
                catch (Exception e) when (e is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException) { now = null; answered = false; }
                read = DateTime.UtcNow;
            }
            string S(string k) => now?[k] is JsonValue v && v.TryGetValue<string>(out var s) ? s : "";
            double D(string k) => now?[k] is JsonValue v && v.TryGetValue<double>(out var d) ? d : 0;
            var state = S("state");
            var playing = state is "playing" or "paused" && S("title").Length > 0;
            var how = How(now);
            var name = S("name") is { Length: > 0 } n ? n : "Mandarin Bridge";
            var waiting = !answered ? "The Bridge isn't answering" : now?["mandarin"] is JsonValue m && m.GetValue<bool>()
                ? (S("output") is { Length: > 0 } o ? "Ready on " + o : "No output: plug in a DAC or a screen") : "Looking for Mandarin on the network…";
            var clock = DateTime.Now.ToString("HH:mm", CultureInfo.InvariantCulture);
            var want = playing ? string.Join("|", "p", S("title"), S("artist"), S("album"), S("art"), how) : string.Join("|", "i", clock, name, waiting);
            if (want != key)
            {
                var frame = playing
                    ? ScreenFrame.Playing(ffmpeg, l!, fb.PixFmt, dir, S("art") is { Length: > 0 } a ? a : null, S("title"), S("artist"), S("album"), how, Log)
                    : ScreenFrame.Idle(ffmpeg, l!, fb.PixFmt, dir, clock, name, waiting, Log);
                if (frame != null) { shown = frame; work = (byte[])frame.Clone(); fb.Write(frame); key = want; place = l!.Place(S("title")); }
                else if (once) break;   // the tests': one try
            }
            if (playing && key == want && shown != null && work != null)
            {
                double length = D("duration"), at = D("seconds") + (state == "playing" ? (DateTime.UtcNow - read).TotalSeconds : 0);
                if (length > 0) at = Math.Min(at, length);
                int from = place.BarY, to = place.TimesY + l!.TimeRow;
                Buffer.BlockCopy(shown, from * l.W * fb.Bytes, work, from * l.W * fb.Bytes, (to - from) * l.W * fb.Bytes);
                Overlay(work, fb.Bytes, l, place.BarY, place.TimesY, glyphs, at, length, state == "paused");
                fb.Write(work, from, to);
            }
            if (once && shown != null) break;
            stop.Wait(250);
        }
        fb?.Dispose();
        try { Directory.Delete(dir, true); } catch (IOException) { /* gone with the machine's next start */ }
        return 0;
    }

    /* How it goes out, as the page says it: "5.1 · 24-bit / 96 kHz · DENON-AVR (HDMI)". */
    public static string How(JsonObject? n)
    {
        int I(string k) => n?[k] is JsonValue v && v.TryGetValue<double>(out var d) ? (int)d : 0;
        var parts = new List<string>();
        if (I("channels") is > 0 and var c) parts.Add(Layouts.TryGetValue(c, out var name) ? name : c + " channels");
        var kind = n?["kind"] is JsonValue k ? k.ToString() : "";
        if (kind is "dsd" or "dop") parts.Add("DSD" + I("dsd") + (kind == "dop" ? " (DoP)" : ""));
        else if (I("rate") is > 0 and var r) parts.Add((I("bits") > 0 ? I("bits") + "-bit / " : "") + (r % 1000 == 0 ? (r / 1000).ToString(CultureInfo.InvariantCulture) : (r / 1000.0).ToString("0.0", CultureInfo.InvariantCulture)) + " kHz");
        if (n?["output"] is JsonValue o && o.ToString() is { Length: > 0 } output) parts.Add(output);
        return string.Join("  ·  ", parts);
    }

    /* "4:12", or "1:02:15" past the hour. */
    public static string Clock(double seconds)
    {
        var s = (int)Math.Max(0, seconds);
        return s >= 3600 ? $"{s / 3600}:{s / 60 % 60:00}:{s % 60:00}" : $"{s / 60}:{s % 60:00}";
    }

    // The bar (its track faint, what has played in brass, or dim while paused) and the times under it, onto [f].
    private static void Overlay(byte[] f, int bytes, ScreenLayout l, int barY, int timesY, byte[]? glyphs, double at, double length, bool paused)
    {
        (int R, int G, int B) ink = (0xF4, 0xEF, 0xE6), brass = (0xD4, 0xAD, 0x62);
        int x0 = l.TextX, w = l.TextW, filled = length > 0 ? (int)(w * at / length) : 0;
        for (int y = barY; y < barY + l.BarH; y++)
            for (int x = x0; x < x0 + w; x++)
                Blend(f, bytes, l.W, x, y, x < x0 + filled ? (paused ? ink : brass) : ink, x < x0 + filled ? (paused ? 0.62 : 1) : 0.16);
        if (glyphs == null) return;   // no drawtext: the bar alone
        Text(f, bytes, l, glyphs, Clock(at), x0, timesY);
        if (length > 0) { var total = Clock(length); Text(f, bytes, l, glyphs, total, x0 + w - total.Length * l.Cell, timesY); }
        void Text(byte[] f2, int b2, ScreenLayout lay, byte[] g, string s, int x, int y)
        {
            int atlasW = Chars.Length * lay.Cell;
            for (int i = 0; i < s.Length; i++)
            {
                int c = Chars.IndexOf(s[i]);
                if (c < 0) continue;
                for (int gy = 0; gy < lay.TimeRow && y + gy < lay.H; gy++)
                    for (int gx = 0; gx < lay.Cell; gx++)
                        if (g[gy * atlasW + c * lay.Cell + gx] is var a and > 0) Blend(f2, b2, lay.W, x + i * lay.Cell + gx, y + gy, ink, a / 255.0 * 0.62);
            }
        }
    }

    // [colour] laid over the pixel at [x], [y] with [alpha]: XRGB8888 (bgra in memory) or RGB565.
    private static void Blend(byte[] f, int bytes, int width, int x, int y, (int R, int G, int B) c, double alpha)
    {
        int i = (y * width + x) * bytes;
        if (i < 0 || i + bytes > f.Length) return;
        int Mix(int under, int over) => (int)Math.Round(under + (over - under) * alpha);
        if (bytes == 4) { f[i] = (byte)Mix(f[i], c.B); f[i + 1] = (byte)Mix(f[i + 1], c.G); f[i + 2] = (byte)Mix(f[i + 2], c.R); return; }
        int v = f[i] | f[i + 1] << 8;
        int r = Mix((v >> 11 & 31) * 255 / 31, c.R), g = Mix((v >> 5 & 63) * 255 / 63, c.G), b = Mix((v & 31) * 255 / 31, c.B);
        v = (r * 31 / 255) << 11 | (g * 63 / 255) << 5 | b * 31 / 255;
        f[i] = (byte)v; f[i + 1] = (byte)(v >> 8);
    }
}
