// SlimPlayer.cs — one SlimProto player connected (bug list item 312): who it is, and the stream it is playing, told
// to it by strm and followed by what it says (STAT). A track set is the player's stream stopped and that track's
// started, to wait until Play; the next, started once the player has read the last of the one before (STMd) — it plays
// into it from its own buffer, one stream on into the next, as Lyrion Music Server plays a Squeezebox gapless. It
// says when the next has begun playing (STMs), when it is paused and goes on (STMp, STMr), when all it had is played
// (STMu); how far into the track it is, in each STAT, asked for every second (strm 't'). A Mandarin Bridge that takes
// Mandarin's continuous PCM (ContinuousPcm=1 in its hello, item 322) is played by SlimRuns.cs instead.
using System.Net.Sockets;
using static Mandarin.Server.Renderers.Slim.SlimFrames;

namespace Mandarin.Server.Renderers.Slim;

internal sealed class SlimPlayer
{
    public static string IdOf(string mac) => "SLIM_" + mac.Replace(":", "", StringComparison.Ordinal).ToUpperInvariant();

    private readonly object gate = new();
    private readonly Action<string> log;
    private NetworkStream? net;
    private Timer? heartbeat;
    private string? named;

    public string Id { get; }
    public Helo Helo { get; private set; }
    public string Ip { get; private set; }
    public bool Connected { get; private set; } = true;

    /* Its transport where it takes Mandarin's continuous PCM (item 322: SlimRuns.cs), else null (a track's file at a time, here). */
    public SlimRuns? Runs => Helo.Caps().Pairs.TryGetValue("ContinuousPcm", out var v) && v == "1"
        ? runs ??= new SlimRuns(Id, Send, log, e => { lock (gate) lastError = $"{Name} {e}"; }, () => Playback.Hub.Current?.Upnp?.OnNotify(Id, new Tags.JsObj()))
        {
            // Its volume made here, in its stream, where its hello says it takes it so (item 725: SlimLevel.cs), on its
            // own curve: straight (1, the Pi's) or cubed (cubic, Android's: item 727).
            Levels = Helo.Caps().Pairs.TryGetValue("ServerVolume", out var sv) && sv is "1" or "cubic" ? new SlimLevel(Send, isFixed, Volume, sv == "cubic") : null,
            Cuts = () => Helo.Caps().Pairs.TryGetValue("CutRun", out var cut) && cut == "1",   // item 741, of its latest hello (an update says it again)
            Dsds = () => Helo.Caps().Pairs.TryGetValue("ContinuousDsd", out var dsd) && dsd == "1",   // item 726, the same
        } : null;
    private SlimRuns? runs;

    /* Its name: as it was named (setd 0), else its model's. */
    public string Name => named is { Length: > 0 } n ? n : Helo.Caps().Pairs.TryGetValue("ModelName", out var m) && m.Length > 0 ? m : "Squeezelite";

    // What it is playing: the track playing, the stream it was last given (that track, or the next once given), the next.
    private string current = "", streaming = "", next = "";
    // What each track is, as its request says it to the player (item 315): a Mandarin Bridge shows it on its screen.
    private readonly Dictionary<string, string> said = new(StringComparer.Ordinal);
    private bool streamRead, loaded, playWanted, startAsked, pauseWanted;   // told to go on, not yet said so; paused then (item 739)
    // A decision and what it sends, one at a time (item 739): a go-on decided before a pause reaches the player before it.
    private readonly object order = new();
    // When it was told to stop (strm q), until it says it has (STMf): what it says till then is of the stream stopped (item 739).
    private long stopAsked;
    private bool Stopping => stopAsked != 0 && Environment.TickCount64 - stopAsked < 5000;
    private string state = "STOPPED";
    private uint elapsedMs;
    private long elapsedAt;
    private double offset;   // where in the track its stream began: 0, or a seek's point (item 313)
    private double volume = 100;
    private bool muted;
    private string? lastError;

    /* What went wrong since last asked (a track it couldn't play), said once. */
    public string? TakeError() { lock (gate) { var e = lastError; lastError = null; return e; } }

    private readonly Func<bool> isFixed;

    /* [volume]: as it was last set (item 690), given it at its hello; 100 for a player never set. [isFixed]: whether its
       volume is fixed, so given full scale (item 711). */
    public SlimPlayer(string id, Helo helo, string ip, NetworkStream net, Action<string> log, double volume = 100, Func<bool>? isFixed = null)
    {
        Id = id; Helo = helo; Ip = ip; this.net = net; this.log = log; this.volume = Math.Clamp(volume, 0, 100); this.isFixed = isFixed ?? (() => false);
    }

    /* Just started (its hello doesn't say it reconnects): at its start-up volume [v] (item 711: BridgeVolume.cs), given it at its hello. */
    public void StartAt(double v) { lock (gate) volume = Math.Clamp(v, 0, 100); runs?.Levels?.Set(v); }

    /* Its gain given again (its volume made fixed, or not: item 711). */
    public void Regain() => Send(Audg(Gain()));

    /* Connected again (the same player, by its MAC): this connection now. */
    public SlimPlayer Reconnected(Helo helo, string ip, NetworkStream stream)
    {
        lock (gate) { Helo = helo; Ip = ip; net = stream; Connected = true; }
        return this;
    }

    /* Said hello: asked its name, its outputs on, its volume as it was, and asked how it is every second; a Mandarin
       Bridge back where it went while playing plays on from there. */
    public void Hello()
    {
        Send(Setd(0));
        Send(Aude(true, true));
        Send(Audg(Gain()));
        heartbeat?.Dispose();
        heartbeat = new Timer(_ => Send(Strm('t', interval: (uint)Environment.TickCount)), null, 1000, 1000);
        log($"[slimproto] {Name} ({Ip}) connected: {Helo.Capabilities}");
        runs?.Back();   // back where it went while playing: played on from there (item 729)
    }

    public void Named(string name) { if (name.Trim().Length > 0) named = name.Trim(); }

    public void Disconnected(byte reason) { lock (gate) { if (reason != 0) lastError = $"{Name} lost the stream (disconnect {reason})"; } }

    /* The connection on [socket] ended: gone, unless it has connected again since (true where gone). */
    public bool Gone(Socket socket)
    {
        lock (gate)
        {
            if (net != null && !ReferenceEquals(net.Socket, socket)) return false;
            Connected = false; net = null;
            heartbeat?.Dispose(); heartbeat = null;
            runs?.Gone();
            if (state == "PLAYING") state = "STOPPED";
            return true;
        }
    }

    public void Halt() { heartbeat?.Dispose(); heartbeat = null; }

    private void Send(byte[] frame)
    {
        NetworkStream? n;
        lock (gate) n = net;
        if (n == null) return;
        try { lock (n) n.Write(frame); }
        catch (Exception e) when (e is IOException or ObjectDisposedException or SocketException) { /* its connection ends, and Gone says so */ }
    }

    /* What it says of itself. */
    public void Heard(Stat s)
    {
        if (Runs is { } r) { r.Heard(s); return; }
        lock (order) HeardInOrder(s);
    }

    private void HeardInOrder(Stat s)
    {
        string? nextToSend = null;
        bool sendUnpause = false, gain = false;
        lock (gate)
        {
            if (s.Event == "STMf") stopAsked = 0;
            else if (Stopping) return;   // of the stream it was told to stop
            if (s.Event != "STMf") { elapsedMs = s.ElapsedMs; elapsedAt = Environment.TickCount64; }
            switch (s.Event)
            {
                case "STMs":   // a track has begun playing: the next, where it was given
                    if (streaming != current && streaming.Length > 0) { current = streaming; offset = 0; if (next == current) next = ""; }
                    startAsked = false;
                    if (!pauseWanted) state = "PLAYING";   // paused while its start was on its way: its pause still to come
                    gain = true;   // its gain for this track: unity for one untouched (item 418)
                    if (streamRead && next.Length > 0 && streaming == current && Plays) nextToSend = next;   // held while it waited
                    break;
                case "STMl":   // buffered enough to start: started, where Play was asked for
                    loaded = true;
                    if (playWanted) { playWanted = false; sendUnpause = startAsked = true; }
                    break;
                case "STMd":   // the last of its stream read: the next started, where there is one and it plays
                    streamRead = true;
                    if (next.Length > 0 && streaming == current && Plays) nextToSend = next;
                    break;
                case "STMp": if (state == "PLAYING" || pauseWanted) state = "PAUSED_PLAYBACK"; pauseWanted = startAsked = false; break;
                case "STMr":
                    startAsked = false;
                    if (!pauseWanted && (state == "PAUSED_PLAYBACK" || loaded)) state = "PLAYING";
                    if (streamRead && next.Length > 0 && streaming == current && Plays) nextToSend = next;   // held while it was paused
                    break;
                case "STMu":   // all it had is played: the end, where nothing more was given
                    if (streamRead && streaming == current) state = "STOPPED";
                    break;
                case "STMn": lastError = $"{Name} {SlimFrames.Failed(s.Error)}"; state = "STOPPED"; break;
            }
            if (nextToSend != null) { streaming = nextToSend; streamRead = false; }
        }
        if (nextToSend != null) Send(StreamOf(nextToSend, autostart: '1'));
        if (sendUnpause) Send(Strm('u'));
        if (gain) Send(Audg(Gain()));
    }

    /* The track [uri] set: what it played stopped and forgotten, this one fetched, to wait until Play. */
    public void SetUri(string uri, string meta = "")
    {
        if (Runs is { } r) { r.SetUri(uri, meta); return; }
        lock (order)
        {
            lock (gate) { said.Clear(); said[uri] = Headers(meta); }
            lock (gate) { current = streaming = uri; next = ""; streamRead = loaded = playWanted = startAsked = pauseWanted = false; state = "STOPPED"; elapsedMs = 0; elapsedAt = stopAsked = Environment.TickCount64; offset = 0; }
            Send(Strm('q'));
            if (uri.Length > 0) Send(StreamOf(uri, autostart: '0'));
        }
    }

    /* The next after the one playing: started now where the one playing has been read to its end, else once it has.
       Where another was given already (the queue edited since), the one playing is fetched again from where it is,
       and this one follows it (item 723): what it was given it plays, from its buffer. */
    public void SetNextUri(string uri, string meta = "")
    {
        if (Runs is { } r) { r.SetNextUri(uri, meta); return; }
        lock (order) SetNextInOrder(uri, meta);
    }

    private void SetNextInOrder(string uri, string meta)
    {
        bool now, again, flush;
        lock (gate)
        {
            if (uri.Length > 0) said[uri] = Headers(meta);
            next = uri;
            again = streaming != current && streaming.Length > 0 && streaming != uri && state != "STOPPED";
            // What it holds after the track playing dropped, the track itself untouched, as LMS's flushStreamingSong
            // (item 733): a Squeezelite that flushes only that (2.0 on); one before, the track given again from where it is.
            flush = again && FlushesNext;
            if (flush) { streaming = current; streamRead = true; again = false; }
            // Given only while it plays: one given to start at once while it is paused or waits for Play would start it.
            now = !again && uri.Length > 0 && streamRead && streaming == current && Plays;
            if (now) { streaming = uri; streamRead = false; }
        }
        if (flush) Send(Strm('f'));
        if (again) SeekTime(Position.Seconds);
        else if (now) Send(StreamOf(uri, autostart: '1'));
    }

    // Playing, no pause on its way (under the gate): a track given now, to start at once, only goes on after the one playing.
    private bool Plays => state == "PLAYING" && !pauseWanted;

    // A Squeezelite whose flush (strm f) drops only what follows the track playing: 2.0 on (Firmware=2.0.0-1613); the
    // full flush of those before stopped the track playing too.
    private bool FlushesNext => Helo.Caps().Pairs.TryGetValue("Model", out var m) && m == "squeezelite"
        && Helo.Caps().Pairs.TryGetValue("Firmware", out var f) && int.TryParse(f.TrimStart('v').Split('.')[0], out var major) && major >= 2;

    public void Play()
    {
        if (Runs is { } r) { r.Play(); return; }
        lock (order) PlayInOrder();
    }

    private void PlayInOrder()
    {
        bool unpause = false, again = false;
        string uri;
        lock (gate)
        {
            uri = current;
            if (state == "PAUSED_PLAYBACK") { unpause = startAsked = true; pauseWanted = false; }
            else if (state == "STOPPED" && loaded) { unpause = startAsked = true; loaded = false; }
            else if (state == "STOPPED" && streaming == current && !streamRead) playWanted = true;   // still buffering: on STMl
            else if (state == "STOPPED" && uri.Length > 0) again = true;   // played to its end: from the start again
        }
        if (again) { SetUri(uri); lock (gate) playWanted = true; }
        else if (unpause) Send(Strm('u'));
    }

    /* Paused while its track still buffers, it is not started once buffered (item 737): Play starts it. Paused once told
       to go on, before it says so (its STMr and STMs on their way), the room is paused at once, and what it says of
       going on is not taken for playing until its pause is heard (item 739). */
    public void Pause()
    {
        if (Runs is { } r) { r.Pause(); return; }
        lock (order)
        {
            Send(Strm('p'));
            lock (gate)
            {
                playWanted = false;
                if (state == "PLAYING" || startAsked) { state = "PAUSED_PLAYBACK"; pauseWanted = startAsked; }
            }
        }
    }

    public void Stop()
    {
        if (Runs is { } r) { r.Stop(); return; }
        lock (order)
        {
            lock (gate) { state = "STOPPED"; streaming = current; streamRead = loaded = playWanted = startAsked = pauseWanted = false; elapsedMs = 0; offset = 0; stopAsked = Environment.TickCount64; }
            Send(Strm('q'));
        }
    }

    /* A seek (item 313): it can't seek within a stream, so the track playing is fetched again from [seconds] in
       (?ss=, Streams.From.cs), playing on where it played, waiting where it was paused; the next after it kept. */
    public void SeekTime(double seconds)
    {
        if (Runs is { } r) { r.SeekTime(seconds); return; }
        lock (order) SeekInOrder(seconds);
    }

    private void SeekInOrder(double seconds)
    {
        string uri;
        bool playing;
        lock (gate)
        {
            uri = current;
            if (uri.Length == 0) return;
            // Told to play and not yet begun (a track set, played and sought at once: Players.Jump) plays from there too (item 735).
            playing = state == "PLAYING" || (playWanted || startAsked) && !pauseWanted && state == "STOPPED";
            offset = Math.Max(0, seconds);
            streaming = current; streamRead = loaded = playWanted = startAsked = pauseWanted = false;
            elapsedMs = 0; elapsedAt = stopAsked = Environment.TickCount64;
        }
        var from = From(uri, seconds);
        lock (gate) said[from] = said.GetValueOrDefault(uri, "");   // what the track is, said of it from there too
        Send(Strm('q'));
        Send(StreamOf(from, autostart: playing ? '1' : '0'));
    }

    /* [uri] begun [seconds] in. */
    public static string From(string uri, double seconds) =>
        uri + (uri.Contains('?', StringComparison.Ordinal) ? "&" : "?") + "ss=" + Math.Max(0, seconds).ToString("0.###", System.Globalization.CultureInfo.InvariantCulture);

    /* As AVTransport says it: PLAYING, PAUSED_PLAYBACK, STOPPED; NO_MEDIA_PRESENT with no track. */
    public string State { get { if (Runs is { } r) return r.State; lock (gate) return current.Length == 0 ? "NO_MEDIA_PRESENT" : state; } }

    /* The track playing, and how far into it (from its last STAT, on from there while it plays). */
    public (string Uri, double Seconds) Position
    {
        get
        {
            if (Runs is { } r) return r.Position;
            lock (gate)
            {
                var ms = (double)elapsedMs + (state == "PLAYING" ? Environment.TickCount64 - elapsedAt : 0);
                return (current, offset + Math.Max(0, ms) / 1000);
            }
        }
    }

    public double Volume { get { lock (gate) return volume; } }
    public bool Muted { get { lock (gate) return muted; } }

    public void SetVolume(double v) { lock (gate) volume = Math.Clamp(v, 0, 100); runs?.Levels?.Set(v); Send(Audg(Gain())); }
    public void SetMute(bool m) { lock (gate) muted = m; Send(Audg(Gain())); }

    /* Squeezelite's volume is a gain on the samples: unity while it plays a track sent untouched to an MQA DAC (item 418)
       or where its volume is fixed (item 711), else the volume; muted (or at 0%), silence either way. */
    private double Gain()
    {
        var fix = isFixed();
        lock (gate) return muted || volume <= 0 ? 0 : fix || Mqa.MqaPlan.Untouched(current) ? 1 : volume / 100;
    }

    /* strm s for [uri]: its codec by its kind, fetched from where it is (the server it is connected to, where the
       address names no other), as an HTTP request. */
    private byte[] StreamOf(string uri, char autostart)
    {
        string extra;
        lock (gate) extra = said.GetValueOrDefault(uri, "");
        return Request(uri, FormatOf(new Uri(uri).AbsolutePath), extra + Mqa.MqaPlan.HeaderFor(uri), autostart);
    }

    /* strm s for the stream at [uri], of [format], its request carrying [headers]. */
    internal static byte[] Request(string uri, Format format, string headers, char autostart)
    {
        var u = new Uri(uri);
        var ip = System.Net.IPAddress.TryParse(u.Host, out var a) && a.AddressFamily == AddressFamily.InterNetwork
            ? System.Buffers.Binary.BinaryPrimitives.ReadUInt32BigEndian(a.GetAddressBytes()) : 0;
        var request = $"GET {u.PathAndQuery} HTTP/1.0\r\nHost: {u.Authority}\r\n{headers}\r\n";
        return Strm('s', format, request, (ushort)u.Port, ip, autostart: autostart);
    }

    /* What a track is, from its DIDL-Lite, as request headers the player may show (percent-encoded: a header is ASCII): its title, artist, album, cover and length. */
    internal static string Headers(string meta)
    {
        if (meta.Length == 0) return "";
        static string? Tag(string xml, string name) =>
            System.Text.RegularExpressions.Regex.Match(xml, "<" + name + "(?:\\s[^>]*)?>([^<]*)</" + name + ">") is { Success: true } m ? System.Net.WebUtility.HtmlDecode(m.Groups[1].Value).Trim() : null;
        var sb = new System.Text.StringBuilder();
        void Add(string header, string? v) { if (!string.IsNullOrEmpty(v)) sb.Append(header).Append(": ").Append(Uri.EscapeDataString(v)).Append("\r\n"); }
        Add("X-Mandarin-Title", Tag(meta, "dc:title"));
        Add("X-Mandarin-Artist", Tag(meta, "upnp:artist") ?? Tag(meta, "dc:creator"));
        Add("X-Mandarin-Album", Tag(meta, "upnp:album"));
        // Its cover (item 430): the album's art at its signed address, which a Bridge fetches with no sign-in, as a renderer does.
        Add("X-Mandarin-Art", Tag(meta, "upnp:albumArtURI"));
        // Its length (item 546), as the DIDL's res says it ("0:04:12.000"), for a Bridge's Now Playing screen.
        Add("X-Mandarin-Duration", System.Text.RegularExpressions.Regex.Match(meta, "<res\\b[^>]*\\bduration=\"([0-9:.]+)\"") is { Success: true } d ? d.Groups[1].Value : null);
        return sb.ToString();
    }

    /* A track's codec, as strm names it: FLAC, DSD (a DSF or DFF the player reads itself), else whatever its header says. */
    public static Format FormatOf(string path)
    {
        var ext = Path.GetExtension(path).ToLowerInvariant();
        return ext switch
        {
            ".flac" => new Format('f'),
            ".dsf" or ".dff" => new Format('d'),
            ".mp3" => new Format('m'),
            _ => new Format('?'),
        };
    }
}
