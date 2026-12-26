using System.Globalization;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Logging;

namespace Mandarin.StandIns;

/// <summary>
/// Spotify Soloist (bug list items 142, 501) as far as the server uses it. <c>--version</c> says a build made ten days
/// ago. Started, it writes down beside the script each start (starts.log), what the account's prefs held as it
/// started (prefs.log) and the key it was given (key.txt); says the key on a warning line (the server must take it
/// out); makes the account a phone has paired (settings/Users/tester-user); opens its WebSocket (ws.port, ws.addr
/// in --data-dir) and its zeroconf server (any address, a port the system hands out), says it is signed in, chosen and playing a track, and writes down each command (commands.log).
/// Its sound is the PulseAudio stand-in's. It runs until it is killed, as the real one does. With --single-track, one
/// track by itself (Single).
/// </summary>
public static class Soloist
{
    /// <summary>Served until killed.</summary>
    public static async Task<int> Run(string script, string[] args)
    {
        if (args.Contains("--version"))
        {
            Console.WriteLine("soloist 1.3.9 (" + DateTime.UtcNow.AddDays(-10).ToString("yyyyMMdd", CultureInfo.InvariantCulture) + ")");
            return 0;
        }
        var dir = Path.GetDirectoryName(Path.GetFullPath(script))!;
        string Arg(string name) { var i = Array.IndexOf(args, name); return i >= 0 && i + 1 < args.Length ? args[i + 1] : ""; }
        if (args.Contains("--single-track")) return await Single(dir, Arg);
        var data = Arg("--data-dir");
        var key = Arg("--api-key");
        var account = Path.Combine(data, "settings", "Users", "tester-user");
        var prefs = Path.Combine(account, "prefs");
        File.AppendAllText(Path.Combine(dir, "starts.log"), "start\n");
        File.AppendAllText(Path.Combine(dir, "prefs.log"), (File.Exists(prefs) ? File.ReadAllText(prefs).Replace("\n", " ", StringComparison.Ordinal) : "none") + "\n");
        File.WriteAllText(Path.Combine(dir, "key.txt"), key);
        Console.WriteLine("WARN: started with api key " + key);
        // Before it is signed in, as the Spotify app reaches it (item 705): logged by Mandarin, the account hidden.
        Console.WriteLine("zeroconf: addUser from 192.168.1.20 userName=tester-user");
        Directory.CreateDirectory(account);

        var b = WebApplication.CreateSlimBuilder();
        b.Logging.ClearProviders();
        b.WebHost.ConfigureKestrel(k => k.Listen(IPAddress.Loopback, 0));
        var app = b.Build();
        app.UseWebSockets();
        var commands = Path.Combine(dir, "commands.log");
        app.Run(async ctx =>
        {
            if (!ctx.WebSockets.IsWebSocketRequest) { ctx.Response.StatusCode = 400; return; }
            using var ws = await ctx.WebSockets.AcceptWebSocketAsync();
            async Task Say(JsonObject o) => await ws.SendAsync(Encoding.UTF8.GetBytes(o.ToJsonString()), WebSocketMessageType.Text, true, CancellationToken.None);
            await Say(new JsonObject { ["type"] = "auth_state", ["logged_in"] = true, ["is_active"] = true });
            // Once signed in, a line of no error: kept in soloist.log only.
            _ = Task.Run(async () => { await Task.Delay(3000); Console.WriteLine("zeroconf: getInfo after sign-in"); });
            await Say(new JsonObject
            {
                ["type"] = "playback_state", ["status"] = "playing", ["is_active"] = true, ["volume"] = 100,
                ["item"] = Track(),
                ["position"] = new JsonObject { ["position_ms"] = 1000, ["timestamp_ms"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(), ["speed"] = 1 }
            });
            var buf = new byte[1 << 16];
            while (ws.State == WebSocketState.Open)
            {
                var got = await ws.ReceiveAsync(buf, CancellationToken.None);
                if (got.MessageType == WebSocketMessageType.Close) return;
                File.AppendAllText(commands, Encoding.UTF8.GetString(buf, 0, got.Count) + "\n");
            }
        });
        await app.StartAsync();
        // Its zeroconf server, where the Spotify app reaches it (item 502): on every address, a port the system hands out.
        var zeroconf = new System.Net.Sockets.TcpListener(IPAddress.Any, 0);
        zeroconf.Start();
        var port = new Uri(app.Urls.First()).Port;
        File.WriteAllText(Path.Combine(data, "ws.addr"), "127.0.0.1");
        File.WriteAllText(Path.Combine(data, "ws.port"), port.ToString(CultureInfo.InvariantCulture));
        await Task.Delay(Timeout.Infinite);
        return 0;
    }

    /// <summary>
    /// One track by itself (item 588), as Music Assistant plays Spotify: writes down beside the script what it was started
    /// with (single.log: the track, the device name in brackets, the data dir, the account's prefs as it found them); stops at once, saying so, where no
    /// account is paired in its data dir; else silent a second and a half (starting), then the PulseAudio stand-in's tone
    /// for STANDIN_TRACK_MS (3000), then silent again, and gone; with STANDIN_DRY=1, its sound server writing nothing at
    /// all from then on, and it stays (item 593), until it is killed. Its WebSocket (--ws; ws.port in its data dir) says
    /// playing as the tone starts; a seek (item 592) is written down (seeks.log), the tone goes up an octave (880 Hz)
    /// and the rest of the track from there plays, and then it says where it is.
    /// </summary>
    private static async Task<int> Single(string dir, Func<string, string> arg)
    {
        var data = arg("--data-dir");
        var prefs = Path.Combine(data, "settings", "Users", "tester-user", "prefs");
        File.AppendAllText(Path.Combine(dir, "single.log"), $"{arg("--single-track")} [{arg("--device-name")}] {data} {(File.Exists(prefs) ? File.ReadAllText(prefs).Replace("\n", " ", StringComparison.Ordinal) : "none")}\n");
        if (!Directory.Exists(Path.Combine(data, "settings", "Users", "tester-user")))
        {
            await Console.Error.WriteLineAsync("ERROR: no account signed in");
            return 1;
        }
        var pulse = Environment.GetEnvironmentVariable("PULSE_RUNTIME_PATH") ?? dir;
        var quiet = Path.Combine(pulse, "quiet");
        File.WriteAllText(quiet, "");
        var length = int.TryParse(Environment.GetEnvironmentVariable("STANDIN_TRACK_MS"), out var ms) ? ms : 3000;
        var track = new SingleTrack();
        if (arg("--ws") != "") await SingleSocket(data, Path.Combine(dir, "seeks.log"), Path.Combine(pulse, "tone"), length, track);
        await Task.Delay(1500);
        File.Delete(quiet);
        track.Play(length);
        while (DateTime.UtcNow < track.Until) await Task.Delay(50);
        File.WriteAllText(quiet, "");
        if (Environment.GetEnvironmentVariable("STANDIN_DRY") == "1")
        {
            File.WriteAllText(Path.Combine(Path.GetDirectoryName(quiet)!, "dry"), "");
            await Task.Delay(Timeout.Infinite);
        }
        return 0;
    }

    /// <summary>Where the one track is: started when, playing until when.</summary>
    private sealed class SingleTrack
    {
        private readonly TaskCompletionSource playing = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public DateTime Until = DateTime.MaxValue;
        public Task Playing => playing.Task;
        public void Play(int ms) { Until = DateTime.UtcNow.AddMilliseconds(ms); playing.TrySetResult(); }
    }

    // The one track's WebSocket: playing once it plays; a seek written down, the tone an octave up, the rest played from there.
    private static async Task SingleSocket(string data, string seeks, string tone, int length, SingleTrack track)
    {
        var b = WebApplication.CreateSlimBuilder();
        b.Logging.ClearProviders();
        b.WebHost.ConfigureKestrel(k => k.Listen(IPAddress.Loopback, 0));
        var app = b.Build();
        app.UseWebSockets();
        app.Run(async ctx =>
        {
            if (!ctx.WebSockets.IsWebSocketRequest) { ctx.Response.StatusCode = 400; return; }
            using var ws = await ctx.WebSockets.AcceptWebSocketAsync();
            async Task Say(JsonObject o) => await ws.SendAsync(Encoding.UTF8.GetBytes(o.ToJsonString()), WebSocketMessageType.Text, true, CancellationToken.None);
            JsonObject At(long at) => new() { ["position_ms"] = at, ["timestamp_ms"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(), ["speed"] = 1 };
            await track.Playing;
            await Say(new JsonObject { ["type"] = "playback_state", ["status"] = "playing", ["is_active"] = true, ["volume"] = 100, ["position"] = At(0) });
            var buf = new byte[1 << 16];
            while (ws.State == WebSocketState.Open)
            {
                var got = await ws.ReceiveAsync(buf, CancellationToken.None);
                if (got.MessageType == WebSocketMessageType.Close) return;
                var said = Encoding.UTF8.GetString(buf, 0, got.Count);
                File.AppendAllText(seeks, said + "\n");
                if (JsonNode.Parse(said) is not JsonObject c || (string?)c["command"] != "seek") continue;
                var to = (long?)c["position_ms"] ?? 0;
                File.WriteAllText(tone + ".new", "880");
                File.Move(tone + ".new", tone, overwrite: true);
                track.Until = DateTime.UtcNow.AddMilliseconds(Math.Max(0, length - to));
                await Task.Delay(150);
                await Say(new JsonObject { ["type"] = "position_sync", ["position"] = At(to) });
            }
        });
        await app.StartAsync();
        File.WriteAllText(Path.Combine(data, "ws.addr"), "127.0.0.1");
        File.WriteAllText(Path.Combine(data, "ws.port"), new Uri(app.Urls.First()).Port.ToString(CultureInfo.InvariantCulture));
    }

    private static JsonObject Named(string name) => new() { ["entity"] = new JsonObject { ["decorations"] = new JsonObject { ["identity"] = new JsonObject { ["name"] = name } } } };

    private static JsonObject Track() => new()
    {
        ["uri"] = "spotify:track:standin",
        ["entity"] = new JsonObject
        {
            ["decorations"] = new JsonObject
            {
                ["identity"] = new JsonObject { ["name"] = "A Stand-in Song" },
                ["creators"] = new JsonArray(Named("The Stand-ins")),
                ["parent"] = Named("Stood In"),
                ["visual_identity"] = new JsonObject { ["cover"] = new JsonArray(new JsonObject { ["size"] = "large", ["url"] = "http://127.0.0.1:9/cover.jpg" }) },
                ["playback"] = new JsonObject { ["duration_ms"] = 200_000 }
            }
        }
    };
}
