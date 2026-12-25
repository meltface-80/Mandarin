// SoloistSeek.cs — a Spotify track begun part way (bug list item 592), as Music Assistant begins one: Soloist started on
// the track by itself (SoloistSingle.cs), told by its WebSocket to go to that point once it plays, and its sound left
// out until it says it is there. A seek past what has been made: the Bridge asks for the track again from that point,
// and so does the phone where its player can't seek in a track still being made.
//
// Soloist plays into a pipe that holds a little of what came before the seek, so a moment more is left out after it
// says it is there. It is told again every two seconds until it says so, five times at most; then, or where its
// WebSocket can't be reached, it is said (Why), and the track isn't played from its start in its place.
using System.Globalization;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;

namespace Mandarin.Server.Connect;

/// <summary>A Soloist run of one track sent to [from] seconds into it: its sound before that left out.</summary>
internal sealed class SoloistSeek(string dataDir, double from, Action<string> log) : IDisposable
{
    // The pipe's worth of sound left out after Soloist says it is there: 0.3 s of S32 LE stereo at 44.1 kHz.
    private const int After = Soloist.Rate * 8 * 3 / 10;
    private const int Tries = 5;
    private readonly CancellationTokenSource stop = new();
    private readonly long target = (long)Math.Round(from * 1000);
    private volatile bool playing, there, sent;   // sent: the seek has gone to Soloist (a position before it is the track's start)
    private int after = After;
    private volatile string why = "";

    /// <summary>Why it couldn't be begun there (said, the run stopped); empty while it can.</summary>
    public string Why => why;

    /// <summary>Soloist's WebSocket reached ([data-dir]/ws.port), and the seek sent once it plays, in the background.</summary>
    public void Start() => _ = Task.Run(Run);

    /// <summary>How many of [bytes] just read (whole frames) are left out: all of them until it is there, then a pipe's worth.</summary>
    public int Drop(int bytes)
    {
        if (!there) return bytes;
        var n = Math.Min(bytes, after);
        after -= n;
        return n;
    }

    private async Task Run()
    {
        try
        {
            var portFile = Path.Combine(dataDir, "ws.port");
            var until = Environment.TickCount64 + SoloistSingle.StartMs;
            while (!File.Exists(portFile))
            {
                if (Environment.TickCount64 > until) { Fail("Soloist didn't open its WebSocket"); return; }
                await Task.Delay(100, stop.Token);
            }
            await Task.Delay(100, stop.Token);
            var port = (await File.ReadAllTextAsync(portFile, stop.Token)).Trim();
            using var ws = new ClientWebSocket();
            using (var reach = CancellationTokenSource.CreateLinkedTokenSource(stop.Token))
            {
                reach.CancelAfter(10_000);
                await ws.ConnectAsync(new Uri($"ws://127.0.0.1:{port}"), reach.Token);
            }
            var telling = Tell(ws);
            await Hear(ws);
            await telling;
        }
        catch (OperationCanceledException) { /* stopped */ }
        catch (Exception e) when (e is WebSocketException or IOException or UnauthorizedAccessException) { Fail("couldn't reach Soloist's WebSocket: " + e.Message); }
    }

    // The seek sent once it plays, and again every two seconds until it is there.
    private async Task Tell(ClientWebSocket ws)
    {
        var json = Encoding.UTF8.GetBytes("{\"type\":\"command\",\"command\":\"seek\",\"position_ms\":" + target.ToString(CultureInfo.InvariantCulture) + "}");
        var told = 0;
        long last = 0;
        while (!there && !stop.IsCancellationRequested && ws.State == WebSocketState.Open)
        {
            if (playing && (told == 0 || Environment.TickCount64 - last > 2000))
            {
                if (told == Tries) { Fail($"Soloist didn't go to {from.ToString("0.#", CultureInfo.InvariantCulture)} s"); return; }
                sent = true;
                await ws.SendAsync(json, WebSocketMessageType.Text, true, stop.Token);
                told++;
                last = Environment.TickCount64;
                if (told == 1) log($"begun at {from.ToString("0.###", CultureInfo.InvariantCulture)} s");
            }
            await Task.Delay(100, stop.Token);
        }
    }

    // What Soloist says: playing (then the seek is sent), and where it is (there once at the point, give or take).
    private async Task Hear(ClientWebSocket ws)
    {
        var buf = new byte[1 << 16];
        using var msg = new MemoryStream();
        while (!there && !stop.IsCancellationRequested && ws.State == WebSocketState.Open)
        {
            var got = await ws.ReceiveAsync(buf, stop.Token);
            if (got.MessageType == WebSocketMessageType.Close) return;
            msg.Write(buf, 0, got.Count);
            if (!got.EndOfMessage) continue;
            try
            {
                using var doc = JsonDocument.Parse(msg.ToArray());
                Heard(doc.RootElement);
            }
            catch (JsonException) { /* not JSON: skipped */ }
            msg.SetLength(0);
        }
    }

    /// <summary>One of Soloist's messages taken in (the tests' way in too).</summary>
    internal void Heard(JsonElement m)
    {
        if (m.ValueKind != JsonValueKind.Object) return;
        var type = m.TryGetProperty("type", out var t) && t.ValueKind == JsonValueKind.String ? t.GetString() : "";
        if (type is "playback_state" or "playback_changed" && m.TryGetProperty("status", out var s) && s.ValueKind == JsonValueKind.String && s.GetString() == "playing") playing = true;
        // Where it is, once told: there within a second and a half of the point (it says where it is as it goes on).
        if (playing && type is "playback_state" or "position_sync" && m.TryGetProperty("position", out var p) && p.ValueKind == JsonValueKind.Object
            && p.TryGetProperty("position_ms", out var ms) && ms.ValueKind == JsonValueKind.Number && ms.GetDouble() >= target - 1500 && sent)
            there = true;
    }

    private void Fail(string message)
    {
        if (there) return;
        why = message;
        log(message);
    }

    /// <summary>Stopped with its run (left undisposed: its WebSocket may be finishing with it).</summary>
    public void Dispose() => stop.Cancel();
}
