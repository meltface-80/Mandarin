// Slim.cs — Mandarin Bridge for Linux as a SlimProto player (item 316; the Android app's Slim.kt, item 315): how
// Mandarin plays it, where before it was a UPnP renderer. SlimProto is Squeezebox's and Squeezelite's, open; Mandarin is
// its server (Renderers/Slim/ on the server). The Bridge finds Mandarin by a UDP broadcast to port 3483 ('e', answered
// 'E'), or is pointed at it (--server), connects to TCP 3483, says hello (HELO: its id, what it plays, its own web port
// so Mandarin reads /dac.json, updates it and reads its log, and its UDN, the UPnP device it was) and does what
// Mandarin's strm says through the audio engine (Player.cs): 's' a track (to wait for 'u', or to start; given while
// one plays, the next, gapless), 'q' stop, 'p' pause, 'u' go on, 't' how are you. It says what happens (STAT): STMs a
// track begun, STMd its last sample decoded (Mandarin then gives the next), STMl buffered, waiting for Play, STMp,
// STMr, STMu all played, STMn a track it couldn't play, STMt with how far in. audg, Mandarin's volume, is its software
// volume's level (item 711: Volume.cs). A hello after its first since it started says it is reconnecting (as Squeezelite's
// does), so Mandarin gives it the volume it had then, and its start-up volume only when it has just started.
// Its hello says it takes Mandarin's continuous PCM (item 322): a strm s of PCM ('p') is a run, one stream of samples
// alone, track on into track, its format said in the strm and handed to the engine on its address ("#pcm=s24le:96000:2",
// the engine's RawPcm.cs); Mandarin tells it each track it comes to in the run (mtrk), for its page. It holds 10 s of
// it (item 724), so the queue edited in a track's last seconds finds the first of the old next held: Mandarin says
// where in the run the track heard ends (mcut, item 741) and gives the new next, and the engine lets go of what it
// holds from there and goes on into the new one, gapless (CutRun=1 in its hello).
//
// A frame from the server: 2 bytes of length, four letters, the rest; one to it: four letters, 4 bytes of length.
using System.Buffers.Binary;
using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Mandarin.Bridge;

internal sealed class Slim
{
    public const int Port = 3483;

    /* A track: its address, and what Mandarin said of it in its request's headers (its page and Now Playing screen show them):
       its cover's signed address and its length in seconds too (item 546). */
    public sealed record Item(string Uri, string Title, string Artist, string Album, string Art = "", double Duration = 0);

    private readonly Player player;
    private readonly Func<string> capabilities, name;
    private readonly byte[] mac;
    private readonly IPEndPoint? pointed;
    private readonly Action<string> log;
    private readonly object gate = new(), sending = new();
    private volatile bool running;
    private volatile NetworkStream? net;
    private Socket? sock;

    /* The Mandarin it is played by, while connected, and when it last said anything (a 't' every second). */
    public IPAddress? Server { get; private set; }
    public DateTime LastHeard { get; private set; }

    // What it is told and has said (under gate).
    public Item? Current { get; private set; }
    public Item? Next { get; private set; }
    private bool flushed = true, waiting, paused, sentEnded;
    private string? startedUri, decodedUri, sentDecoded, erred;
    private (string Uri, long Frame)? cutting;   // a cut told (mcut), the stream to go on into still to come (item 741)

    /* How many tracks the engine has gone on to by itself, gapless (its page's details). */
    public int Joined { get; private set; }

    /* Played by [player]; its hello's [capabilities], its [name] (setd), its id from [udn]; Mandarin at [server] ("ip[:port]"), else found. */
    private readonly Action<double> level;
    private bool helloed;   // a hello said since it started: the next says it reconnects

    public Slim(Player player, Func<string> capabilities, Func<string> name, string udn, string? server, Action<string> log, Action<double>? level = null)
    {
        (this.player, this.capabilities, this.name, this.log) = (player, capabilities, name, log);
        this.level = level ?? (_ => { });
        var h = SHA256.HashData(Encoding.UTF8.GetBytes(udn));
        mac = h[..6];
        mac[0] = (byte)((mac[0] & 0xFC) | 0x02);   // locally administered: the same every time
        if (server is { Length: > 0 }) pointed = IPEndPoint.TryParse(server.Contains(':') ? server : server + ":" + Port, out var ep) ? ep : null;
        player.Changed += Changed;
        player.Decoded += Decoded;
        player.Cut += (uri, ok) => { if (Regex.Match(uri, @"/(\d+)\.pcm\?") is { Success: true } m) Cut(int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture), ok); };
        player.Ended += () => { bool say; lock (gate) { say = !sentEnded && Current != null && Next == null; sentEnded |= say; } if (say) Stat("STMu"); };
    }

    public void Start()
    {
        if (running) return;
        running = true;
        new Thread(Loop) { IsBackground = true, Name = "slimproto" }.Start();
    }

    public void Stop()
    {
        running = false;
        try { sock?.Dispose(); } catch (ObjectDisposedException) { /* gone */ }
    }

    // Found, connected and played, until stopped; found again whenever the connection ends.
    private void Loop()
    {
        while (running)
        {
            var at = pointed ?? Discover();
            if (at == null) { Thread.Sleep(5000); continue; }
            try { Connect(at); }
            catch (Exception e) when (e is IOException or SocketException or ObjectDisposedException or EndOfStreamException) { log($"[slimproto] the connection to {at} ended: {e.Message}"); }
            (Server, net) = (null, null);
            if (running) Dropped();
            if (running) Thread.Sleep(3000);
        }
    }

    // Mandarin gone (an update, a restart, switched off): what is held is dropped and the DAC goes silent at once, as
    // a transport's does (item 724); what plays is Mandarin's to say again once it is back.
    private void Dropped()
    {
        bool was;
        lock (gate) { was = Current != null; flushed = true; waiting = paused = false; startedUri = decodedUri = sentDecoded = null; Current = Next = null; cutting = null; }
        player.Stop();
        if (was) log("[slimproto] stopped: Mandarin is gone");
    }

    // Mandarin's address: its answer to a broadcast 'e' on port 3483, or null after three seconds of none.
    private static IPEndPoint? Discover()
    {
        try
        {
            using var u = new UdpClient { EnableBroadcast = true };
            u.Client.ReceiveTimeout = 3000;
            u.Send("e"u8.ToArray(), new IPEndPoint(IPAddress.Broadcast, Port));
            var from = new IPEndPoint(IPAddress.Any, 0);
            var got = u.Receive(ref from);
            return got.Length > 0 && got[0] == (byte)'E' ? new IPEndPoint(from.Address, Port) : null;
        }
        catch (SocketException) { return null; }
    }

    private void Connect(IPEndPoint at)
    {
        using var s = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true, ReceiveTimeout = 35_000 };
        sock = s;
        s.Connect(at);
        using var stream = new NetworkStream(s);
        (Server, net) = (at.Address, stream);
        log($"[slimproto] connected to Mandarin at {at}");
        Hello();
        var head = new byte[2];
        while (running)
        {
            stream.ReadExactly(head);
            var len = BinaryPrimitives.ReadUInt16BigEndian(head);
            if (len < 4) throw new IOException("a short frame");
            var frame = new byte[len];
            stream.ReadExactly(frame);
            LastHeard = DateTime.UtcNow;
            Frame(Encoding.ASCII.GetString(frame, 0, 4), frame.AsSpan(4).ToArray());
        }
    }

    private void Send(string op, byte[] body)
    {
        var n = net;
        if (n == null) return;
        var b = new byte[8 + body.Length];
        Encoding.ASCII.GetBytes(op, b);
        BinaryPrimitives.WriteUInt32BigEndian(b.AsSpan(4), (uint)body.Length);
        body.CopyTo(b, 8);
        try { lock (sending) n.Write(b); }
        catch (Exception e) when (e is IOException or ObjectDisposedException) { log($"[slimproto] send {op}: {e.Message}"); }
    }

    /* Mandarin told again what it plays (a DAC plugged in or taken out, a new name): a hello again, where connected. */
    public void Rehello() { if (net != null) Hello(); }

    private void Hello()
    {
        var caps = Encoding.UTF8.GetBytes(capabilities());
        var b = new byte[36 + caps.Length];
        b[0] = 12;   // a Squeezelite's device id
        mac.CopyTo(b, 2);
        if (helloed) b[24] = 0x40;   // reconnecting (SlimProto's 0x4000 of its wlan word): not just started
        helloed = true;
        caps.CopyTo(b, 36);
        Send("HELO", b);
    }

    /* A STAT: [ev], with how far into the track it is. */
    private const ushort DeviceStopped = 1;

    private void Stat(string ev, uint timestamp = 0, ushort error = 0)
    {
        double seconds;
        lock (gate) seconds = Current != null && player.Uri == Current.Uri && !flushed ? player.Seconds : 0;
        var ms = (uint)Math.Max(0, seconds * 1000);
        var b = new byte[53];
        Encoding.ASCII.GetBytes(ev, b);
        BinaryPrimitives.WriteUInt32BigEndian(b.AsSpan(37), ms / 1000);
        BinaryPrimitives.WriteUInt32BigEndian(b.AsSpan(43), ms);
        BinaryPrimitives.WriteUInt32BigEndian(b.AsSpan(47), timestamp);
        BinaryPrimitives.WriteUInt16BigEndian(b.AsSpan(51), error);
        Send("STAT", b);
    }

    private void Frame(string op, byte[] b)
    {
        switch (op)
        {
            case "strm": Strm(b); break;
            case "setd" when b.Length == 1 && b[0] == 0: Send("SETD", [0, .. Encoding.UTF8.GetBytes(name() + "\0")]); break;
            case "mtrk": Told(Encoding.ASCII.GetString(b)); break;
            case "mcut" when b.Length >= 13: Cut((int)BinaryPrimitives.ReadUInt32BigEndian(b), BinaryPrimitives.ReadInt64BigEndian(b.AsSpan(4)), b[12] == 1); break;
            case "mlev" when b.Length >= 16: Made((int)BinaryPrimitives.ReadUInt32BigEndian(b), BinaryPrimitives.ReadInt64BigEndian(b.AsSpan(4)), BinaryPrimitives.ReadUInt32BigEndian(b.AsSpan(12)) / 65536.0); break;
            case "audg" when b.Length >= 18: level(BinaryPrimitives.ReadUInt32BigEndian(b.AsSpan(10)) / 65536.0); break;   // the new gain, 16.16
            case "audg" when b.Length >= 4: level(BinaryPrimitives.ReadUInt32BigEndian(b) / 65536.0); break;
            case "audg" or "aude" or "serv" or "setd": break;
            default: log("[slimproto] unhandled " + op); break;
        }
    }

    private void Strm(byte[] b)
    {
        if (b.Length < 24) return;
        switch ((char)b[0])
        {
            case 't': Stat("STMt", BinaryPrimitives.ReadUInt32BigEndian(b.AsSpan(14))); break;
            case 'q':
                lock (gate) { flushed = true; waiting = paused = false; startedUri = decodedUri = sentDecoded = null; Current = Next = null; cutting = null; }
                player.Stop();
                Stat("STMf");
                break;
            case 'p': lock (gate) paused = true; player.Pause(); Stat("STMp"); break;
            case 'u': lock (gate) { waiting = paused = false; } player.Resume(); Stat("STMr"); break;
            case 's': Track(b); break;
        }
    }

    // mlev (item 725): run [serial] of Mandarin's PCM made at [level] from its frame [from] on; to the engine, which scales
    // what it holds of it made at another level by the difference, so the slider is heard at once.
    private void Made(int serial, long from, double level)
    {
        string? uri;
        lock (gate) uri = RunUri(serial);
        if (uri != null) player.Made(uri, from, level);
    }

    // The address of Mandarin's run [serial] (under the gate): the track it plays, or the next.
    private string? RunUri(int serial) => new[] { Current?.Uri, Next?.Uri }.FirstOrDefault(u => u != null && u.Contains($"/{serial}.pcm?", StringComparison.Ordinal));

    // mcut (item 741): the queue edited after the first of the track that was to follow was held: what is held of run
    // [serial] from its [frame] on let go, and the stream given now (its strm s follows, where [follows]) gone on into
    // from there, gapless. Answered (MCUT: the run, whether it was done), by the engine where it was asked.
    private void Cut(int serial, long frame, bool follows)
    {
        string? uri;
        lock (gate)
        {
            uri = RunUri(serial);
            if (uri != null && follows) cutting = (uri, frame);
            else if (uri != null) Next = null;
        }
        if (uri == null) Cut(serial, false);
        else if (!follows) player.CutAt(uri, frame, "");
    }

    private void Cut(int serial, bool done)
    {
        var b = new byte[5];
        BinaryPrimitives.WriteUInt32BigEndian(b, (uint)serial);
        b[4] = (byte)(done ? 1 : 0);
        Send("MCUT", b);
        log($"[slimproto] run {serial}: {(done ? "let go from where the track heard ends, gapless" : "too late to let go of what follows")}");
    }

    // strm s: the track, or (given while one plays, not after a stop) the next, gapless.
    private void Track(byte[] b)
    {
        var autostart = (char)b[1];
        var port = BinaryPrimitives.ReadUInt16BigEndian(b.AsSpan(18));
        var ip = BinaryPrimitives.ReadUInt32BigEndian(b.AsSpan(20));
        var host = ip == 0 ? Server?.ToString() : new IPAddress(b.AsSpan(20, 4)).ToString();
        if (host == null || ItemOf($"http://{host}:{port}", Encoding.Latin1.GetString(b, 24, b.Length - 24)) is not { } item) return;
        if (Raw(b) is { } raw) item = item with { Uri = item.Uri + raw };   // a run of Mandarin's PCM: what its samples are
        Stat("STMc");
        bool asNext;
        (string Uri, long Frame)? cut;
        lock (gate)
        {
            asNext = !flushed && Current != null;
            cut = asNext ? cutting : null;
            cutting = null;
            if (asNext) Next = item;
            else { Current = item; Next = null; flushed = false; waiting = autostart == '0'; paused = false; sentEnded = false; startedUri = decodedUri = sentDecoded = erred = null; }
        }
        if (cut is { } c) player.CutAt(c.Uri, c.Frame, item.Uri);   // gone on into from where the track heard ends (item 741)
        else if (asNext) player.Next(item.Uri);
        else
        {
            player.Play(item.Uri, 0, paused: autostart == '0');
            if (autostart == '0') Stat("STMl");   // the engine fills its buffer while it waits: Play is had at once
        }
    }

    /* The track a strm s asks for: its address from the request's path, and what Mandarin said of it in its headers. */
    public static Item? ItemOf(string origin, string request)
    {
        var lines = request.Split("\r\n");
        if (lines[0].Split(' ') is not [_, var path, ..]) return null;
        return new Item(origin + path, Header(lines, "X-Mandarin-Title"), Header(lines, "X-Mandarin-Artist"), Header(lines, "X-Mandarin-Album"),
            Header(lines, "X-Mandarin-Art"), Clock(Header(lines, "X-Mandarin-Duration")));
    }

    /* "0:04:12.000" (H:MM:SS, a DIDL's duration) in seconds; 0 for none. */
    public static double Clock(string s) =>
        s.Split(':') is { Length: 3 } p && int.TryParse(p[0], out var h) && int.TryParse(p[1], out var m)
            && double.TryParse(p[2], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var sec) ? h * 3600 + m * 60 + sec : 0;

    private static string Header(string[] lines, string h) =>
        lines.FirstOrDefault(l => l.StartsWith(h + ":", StringComparison.OrdinalIgnoreCase)) is { } l ? Uri.UnescapeDataString(l[(h.Length + 1)..].Trim()) : "";

    /* The rates a strm can name, each by its place as a character from '0' (the server's SlimFrames.cs). */
    private static readonly int[] Rates = [11025, 22050, 32000, 44100, 48000, 8000, 12000, 16000, 24000, 96000, 88200, 176400, 192000, 352800, 384000, 0, 705600, 768000, 1411200, 1536000, 2822400, 3072000];

    /* A strm s of PCM ('p', item 322): its samples' format as the engine is told it ("#pcm=s24le:96000:2"); of DSD's bits
       ('d' of one bit, item 726), their DSD rate (eight times the bytes a channel strm names) and channels ("#dsd=2822400:2");
       null for any other stream (a file, DSD's too). */
    public static string? Raw(byte[] b)
    {
        if (b.Length >= 7 && b[2] == 'd' && b[3] == '1' && b[4] - '0' is var d and >= 0 && d < Rates.Length && Rates[d] != 0 && b[5] - '0' is var dc and >= 1 and <= 8)
            return $"#dsd={Rates[d] * 8}:{dc}";
        if (b.Length < 7 || b[2] != 'p') return null;
        int bits = b[3] switch { (byte)'1' => 16, (byte)'2' => 24, (byte)'3' => 32, _ => 0 }, r = b[4] - '0', channels = b[5] - '0';
        if (bits == 0 || r < 0 || r >= Rates.Length || Rates[r] == 0 || channels is < 1 or > 8 || b[6] is not ((byte)'0' or (byte)'1')) return null;
        return $"#pcm=s{bits}{(b[6] == '1' ? "le" : "be")}:{Rates[r]}:{channels}";
    }

    /* Mandarin told it the track it has come to in the run it plays (mtrk, item 322): what it is, for its page; gone on to it gapless. */
    private void Told(string headers)
    {
        var lines = headers.Split("\r\n");
        lock (gate)
        {
            if (Current is not { } c) return;
            Current = c with { Title = Header(lines, "X-Mandarin-Title"), Artist = Header(lines, "X-Mandarin-Artist"), Album = Header(lines, "X-Mandarin-Album"),
                Art = Header(lines, "X-Mandarin-Art"), Duration = Clock(Header(lines, "X-Mandarin-Duration")) };
            Joined++;
        }
    }

    /* A DAC plugged in while a track waited for one (Player.NoDac): played from its start, as the Android app does. */
    public void DacCame()
    {
        Item? c, n;
        lock (gate) { (c, n) = (Current, Next); if (c == null || flushed || player.Error != Player.NoDac) return; }
        player.Play(c.Uri, 0, paused: false);
        if (n != null) player.Next(n.Uri);
    }

    /* As /dac.json and its page say it: NO_MEDIA_PRESENT, STOPPED, or the engine's. */
    public string TransportState()
    {
        lock (gate)
        {
            if (Current == null) return "NO_MEDIA_PRESENT";
            if (waiting || player.Error != null) return "STOPPED";
            return player.State;
        }
    }

    // The engine said something new: what Mandarin needs to hear of it, said once.
    private void Changed()
    {
        var say = new List<string>();
        lock (gate)
        {
            // Gone on to the next track by itself: it is the current one now.
            if (Next != null && player.Uri == Next.Uri && Current?.Uri != Next.Uri) { Current = Next; Next = null; Joined++; sentEnded = false; }
            var c = Current;
            if (c != null && player.State == "PLAYING" && player.Uri == c.Uri && c.Uri != startedUri) { startedUri = c.Uri; erred = null; say.Add("STMs"); }
            if (startedUri != null && decodedUri == startedUri && sentDecoded != startedUri) { sentDecoded = startedUri; say.Add("STMd"); }
            // Paused or gone on by itself (its page): Mandarin follows.
            var nowPaused = player.State == "PAUSED_PLAYBACK" && startedUri != null;
            if (nowPaused != paused && startedUri != null) { paused = nowPaused; say.Add(nowPaused ? "STMp" : "STMr"); }
            if (player.Error is { } e && e != erred && c != null) { erred = e; say.Add(player.TrackFailed ? "STMn" : "STMn!"); }
        }
        // STMn with its error (Mandarin's SlimFrames.Failed): 1 the DAC, none the track.
        foreach (var ev in say) if (ev == "STMn!") Stat("STMn", error: DeviceStopped); else Stat(ev);
    }

    // A track's last sample is in the engine's buffer: its stream read, said once it has begun (the next then comes).
    private void Decoded(string uri)
    {
        lock (gate) decodedUri = uri;
        Changed();
    }
}
