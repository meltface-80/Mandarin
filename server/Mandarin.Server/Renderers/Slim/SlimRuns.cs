// SlimRuns.cs — a Mandarin Bridge played one continuous stream of PCM (item 322), over SlimProto. A Squeezelite is
// given each track's file to fetch and decode (SlimPlayer.cs); a Bridge whose hello says
// ContinuousPcm=1 is given PCM made here instead: a run, one stream (SlimStream.cs), the queue's tracks decoded (and
// upsampled, or whatever its Output asks) one on into the next while they are of one format, so the Bridge only plays
// what comes and its DAC is never let go between them. Where the next track is of another rate or depth, the run
// ends with the last sample of the one before and the next begins a run of its own, given to the Bridge ahead: it
// goes on into it, its DAC settling at the new rate on a moment of silence first (the engine's, Engine.Settle.cs). A
// DSD track goes as its file, a run of its own. The track being heard, and how far into it, is read from where the
// Bridge says it is in its run (its STAT) and where each track began in it; a Bridge is told each track as it comes
// to it (mtrk), for its screen, and Players.cs is told to read it again at once ([changed]), so the track after it is
// set while there is time to make it into the run. What Players.cs asks of a renderer is answered as SlimPlayer does.
using static Mandarin.Server.Renderers.Slim.SlimFrames;

namespace Mandarin.Server.Renderers.Slim;

internal sealed class SlimRuns(string playerId, Action<byte[]> send, Action<string> log, Action<string> error, Action changed)
{
    /* A track in a run: the address it is known by, the one it is made from (a seek's, begun part-way), where in the run it begins (s), where in the track. */
    internal sealed record Entry(string Uri, string Fetch, double Start, double Offset);

    /* A stream the Bridge is given: PCM made here ([Pcm]), or a track's file as it is. */
    internal sealed class Run(int serial, PcmFormat? pcm, Entry first)
    {
        public int Serial { get; } = serial;
        public PcmFormat? Pcm { get; } = pcm;
        public List<Entry> Entries { get; } = [first];
        public bool Ended;                                       // the last of it given (made to its end, or the file read)
        public long Frames;                                      // PCM made and sent so far
        public uint? Level;                                      // made at the volume, from this level (item 725: SlimLevel.cs); null: as it is
        public int Maker;                                        // which asking for it is making it (the last: one asked again)
        public CancellationTokenSource Gone { get; } = new();   // let go: another track set, a seek, a stop
        public double Seconds => Pcm is { } f ? (double)Frames / f.Rate : 0;
    }

    private readonly object gate = new();
    private readonly Dictionary<string, string> metas = new(StringComparer.Ordinal);   // each track's DIDL, by its address
    private int serial;
    private Run? playing, streaming;     // the run being heard, and the last given (the same, or the one after it)
    private (string Uri, string Meta)? next, last;   // the track set to follow, not yet in a run; the last heard, after a stop
    private double lastSeconds;                       // how far into [last] it was heard, where the Bridge went (item 728)
    private long playOnBackUntil;                     // it went while playing: played on from there if back by then (item 729)
    private string state = "STOPPED";
    private bool loaded, playWanted, fresh, pauseWanted, startAsked;   // paused while its run still started; told to go on (item 737)
    private uint elapsedMs;
    private long elapsedAt, setAt;       // setAt: when the track was set, for how long it took to be heard (item 712)
    private int heard = -1;              // the entry of the playing run the Bridge was last told of

    /* The run [n] of this player, given and not let go; null for any other. */
    public Run? Get(int n) { lock (gate) return playing is { } p && p.Serial == n && !p.Gone.IsCancellationRequested ? p : streaming is { } s && s.Serial == n && !s.Gone.IsCancellationRequested ? s : null; }

    /* The Bridge's volume, where it is made here (item 725: its hello says ServerVolume=1); null where the Bridge makes it. */
    public SlimLevel? Levels { get; init; }

    private Run NewRun(string uri, string fetch, double offset)
    {
        var r = new Run(++serial, FormatOf(uri, metas.GetValueOrDefault(uri, "")), new Entry(uri, fetch, 0, offset));
        if (r.Pcm != null && Levelled(uri)) r.Level = Levels!.Begin(r.Serial);
        return r;
    }

    // Whether [uri]'s run is made at the volume: where it is made here, not fixed, and not an MQA track sent untouched.
    private bool Levelled(string uri) => Levels is { On: true } && !Mqa.MqaPlan.Untouched(uri);

    // [uri] as a run's PCM: 32-bit where it is made at the volume, so nothing of a quiet track is lost; else as it is.
    private PcmFormat? FormatOf(string uri, string meta) => PcmFormat.Of(uri, meta) is { } f && Levelled(uri) ? f with { Bits = 32 } : PcmFormat.Of(uri, meta);

    private void LetGo() { playing?.Gone.Cancel(); streaming?.Gone.Cancel(); }

    private double Elapsed() => ((double)elapsedMs + (state == "PLAYING" ? Environment.TickCount64 - elapsedAt : 0)) / 1000;

    // The entry of [r] heard [t] s in, and its place.
    private static (Entry Entry, int Index) At(Run r, double t)
    {
        var i = 0;
        for (var k = 1; k < r.Entries.Count; k++) if (r.Entries[k].Start <= t) i = k;
        return (r.Entries[i], i);
    }

    /* strm s for [r]: its PCM's address and format, or its file's. */
    private byte[] Strm(Run r, char autostart)
    {
        var e = r.Entries[0];
        var headers = SlimPlayer.Headers(metas.GetValueOrDefault(e.Uri, "")) + Mqa.MqaPlan.HeaderFor(e.Uri);   // untouched, where it is (item 418)
        return r.Pcm is { } f ? SlimPlayer.Request(SlimStream.For(e.Fetch, playerId, r.Serial, r.Level), f.Strm, headers, autostart)
            : SlimPlayer.Request(e.Fetch, SlimPlayer.FormatOf(new Uri(e.Fetch).AbsolutePath), headers, autostart);
    }

    /* The track [uri] set: what it played let go, this one given, to wait until Play. */
    public void SetUri(string uri, string meta)
    {
        Run? r = null;
        lock (gate)
        {
            LetGo();
            metas.Clear(); metas[uri] = meta;
            next = last = null; lastSeconds = 0; playOnBackUntil = 0;
            if (uri.Length > 0) { r = NewRun(uri, uri, 0); last = (uri, meta); }
            playing = streaming = r;
            loaded = playWanted = pauseWanted = startAsked = false; fresh = r != null; heard = -1;
            state = "STOPPED"; elapsedMs = 0; elapsedAt = setAt = Environment.TickCount64;
        }
        send(SlimFrames.Strm('q'));
        if (r != null) { log($"[slimproto] run {r.Serial}: {(r.Pcm is { } f ? "PCM " + f : "the file as it is")}"); send(Strm(r, '0')); }
    }

    /* The track to follow: made into the run being made where it is of its format, else a run of its own once that one ends.
       Where the Bridge already has another after the track heard (made into its run, or given as a run of its own: the
       queue edited since), the track heard is given again from where it is heard, and this one follows it (item 723). */
    public void SetNextUri(string uri, string meta)
    {
        double? again = null;
        lock (gate)
        {
            if (uri.Length > 0) metas[uri] = meta;
            var had = Following();
            if (had == null) next = uri.Length > 0 ? (uri, meta) : null;
            else if (had == uri) next = null;   // there already
            else { next = uri.Length > 0 ? (uri, meta) : null; again = Position.Seconds; }
        }
        if (again is { } at) Again(at, keepNext: false, why: ", as what follows it changed");
        else Advance();
    }

    // What the Bridge has after the track heard: the next entry of the run heard, or the first of the run given after it; null where nothing yet.
    private string? Following()
    {
        if (playing is not { } p) return null;
        var (_, i) = At(p, Elapsed());
        if (i + 1 < p.Entries.Count) return p.Entries[i + 1].Uri;
        return streaming is { } s && s != p ? s.Entries[0].Uri : null;
    }

    // The next given as a run of its own: once the run given has ended and is being heard.
    private void Advance()
    {
        Run r;
        lock (gate)
        {
            if (next is not { } n || streaming is not { Ended: true } s || playing != s || state == "STOPPED") return;
            r = NewRun(n.Uri, n.Uri, 0);
            next = null; streaming = r;
        }
        log($"[slimproto] run {r.Serial} given ahead: {(r.Pcm is { } f ? "PCM " + f : "the file as it is")}");
        send(Strm(r, '1'));
    }

    // ------------------------------------------------------------ the stream's maker (SlimStream.cs)

    /* [r] begun, or asked for again (a Bridge that lost it part-way): made again from its first track, the same bytes,
       by this asking alone. Which it is, and the tracks in it so far. */
    public (int Maker, IReadOnlyList<Entry> Entries) Begin(Run r) { lock (gate) { r.Frames = 0; r.Ended = false; return (++r.Maker, [.. r.Entries]); } }

    /* The [i]th track of [r] begun now, where it has been made to. */
    public void Starts(Run r, int maker, int i) { lock (gate) if (maker == r.Maker && i > 0 && i < r.Entries.Count) r.Entries[i] = r.Entries[i] with { Start = r.Seconds }; }

    public void Made(Run r, int maker, long frames) { lock (gate) if (maker == r.Maker) r.Frames += frames; }

    /* The track after [r]'s last, made into it: the one set to follow, where it is of [r]'s format; null where [r] ends
       here (one of another format, or nothing set while the last of it plays out). Waited for until then. */
    public async Task<Entry?> NextInto(Run r, int maker, CancellationToken ct)
    {
        for (;;)
        {
            lock (gate)
            {
                if (r.Gone.IsCancellationRequested || streaming != r || maker != r.Maker) return null;
                if (next is { } n)
                {
                    // Of its format, and untouched as it is (an MQA track to an MQA DAC, item 418: a run of its own, which the Bridge is told of).
                    if (FormatOf(n.Uri, n.Meta) != r.Pcm || Mqa.MqaPlan.Untouched(n.Uri) != Mqa.MqaPlan.Untouched(r.Entries[0].Uri)) return null;
                    var e = new Entry(n.Uri, n.Uri, r.Seconds, 0);
                    r.Entries.Add(e);
                    next = null;
                    return e;
                }
                if (playing == r && state == "PLAYING" && r.Seconds - Elapsed() < 1) return null;
            }
            await Task.Delay(100, ct);
        }
    }

    /* [r] made to its end: the next, where one is set, given as a run of its own. */
    public void Ended(Run r, int maker)
    {
        lock (gate) { if (maker != r.Maker) return; r.Ended = true; }
        Advance();
    }

    // ------------------------------------------------------------ what the Bridge says

    public void Heard(Stat s)
    {
        bool unpause = false, advance = false, moved = false, repause = false;
        string? tell = null, took = null;
        lock (gate)
        {
            if (s.Event != "STMf") { elapsedMs = s.ElapsedMs; elapsedAt = Environment.TickCount64; }
            switch (s.Event)
            {
                case "STMs":   // a run begun: the one given after the one heard, where there is one
                    if (streaming == null) break;   // of a run let go (stopped) before it was heard: nothing playing (item 737)
                    if (streaming != playing) { playing = streaming; heard = -1; }
                    if (fresh && playing != null) took = $"[slimproto] run {playing.Serial}: heard {((Environment.TickCount64 - setAt) / 1000.0).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture)} s after it was set";
                    state = "PLAYING"; fresh = false; advance = moved = true;
                    if (pauseWanted) { pauseWanted = false; repause = true; state = "PAUSED_PLAYBACK"; }   // paused before it was heard
                    break;
                case "STMl": loaded = true; if (playWanted) { playWanted = false; unpause = startAsked = true; } break;
                case "STMd": if (streaming is { Pcm: null } file) { file.Ended = true; advance = true; } break;   // a file read: what follows may be given
                case "STMp": if (state == "PLAYING") state = "PAUSED_PLAYBACK"; break;
                // Gone on from a pause: playing. Told to play what it was waiting with: loading, its position held at the
                // start, until it is heard (STMs), which a track still being made (Spotify's) holds for seconds (item 712).
                case "STMr": if (pauseWanted) break; if (state == "PAUSED_PLAYBACK") state = "PLAYING"; else if (loaded && state != "PLAYING") state = "TRANSITIONING"; break;
                case "STMu":   // all of it played: stopped on the track it ended with (its position from then on is no place in the run)
                    if (streaming is { Ended: true } && streaming == playing && next == null)
                    {
                        var end = playing.Entries[^1].Uri;
                        last = (end, metas.GetValueOrDefault(end, "")); lastSeconds = 0;
                        playing = streaming = null;
                        state = "STOPPED";
                    }
                    break;
                case "STMn": error(SlimFrames.Failed(s.Error)); state = "STOPPED"; break;
            }
            // Gone on to the next track within its run: the Bridge told what it is, for its screen.
            if (playing is { Pcm: not null } p && At(p, Elapsed()) is var (e, i) && i != heard)
            {
                if (i > 0) tell = SlimPlayer.Headers(metas.GetValueOrDefault(e.Uri, ""));
                heard = i; moved = true;
            }
        }
        if (took != null) log(took);
        if (unpause) send(SlimFrames.Strm('u'));
        if (repause) send(SlimFrames.Strm('p'));
        if (tell != null) send(Mtrk(tell));
        if (moved) changed();
        if (advance) Advance();
    }

    // ------------------------------------------------------------ the transport

    public void Play()
    {
        bool unpause = false, resume = false;
        (string Uri, string Meta)? again = null;
        lock (gate)
        {
            if (HeldAfterGoing) resume = true;
            else if (pauseWanted)   // paused while it started: told to go on where it was told already or is buffered, else once it is
            {
                pauseWanted = false; state = "STOPPED";
                if (startAsked || loaded || !fresh) { unpause = startAsked = true; loaded = false; } else playWanted = true;
            }
            else if (state == "PAUSED_PLAYBACK") unpause = true;
            else if (state == "STOPPED" && loaded) { unpause = startAsked = true; loaded = false; }
            else if (state == "STOPPED" && fresh) playWanted = true;   // still buffering: on STMl
            else if (state == "STOPPED" && last != null) again = last;   // played to its end, or stopped: from the start again
        }
        if (resume) Resume();
        else if (again is { } a) { SetUri(a.Uri, a.Meta); lock (gate) playWanted = true; }
        else if (unpause) send(SlimFrames.Strm('u'));
    }

    /* Paused while its run still buffers, it is not started once buffered (item 737): Play starts it. */
    /* Paused while its run still starts (told to go on, not yet heard), the Bridge, which can't pause what it isn't yet
       playing, is told again once it is heard, and the room stays paused (item 737). */
    public void Pause()
    {
        send(SlimFrames.Strm('p'));
        lock (gate)
        {
            playOnBackUntil = 0; playWanted = false;
            if (state == "PLAYING") state = "PAUSED_PLAYBACK";
            else if (state == "TRANSITIONING" || fresh) { pauseWanted = true; state = "PAUSED_PLAYBACK"; }
        }
    }

    public void Stop()
    {
        send(SlimFrames.Strm('q'));
        lock (gate)
        {
            if (playing != null && At(playing, Elapsed()).Entry is var e) last = (e.Uri, metas.GetValueOrDefault(e.Uri, ""));
            lastSeconds = 0; playOnBackUntil = 0;   // stopped: never played on by itself (item 730)
            LetGo();
            playing = streaming = null; next = null;
            state = "STOPPED"; loaded = playWanted = pauseWanted = startAsked = fresh = false; elapsedMs = 0;
        }
    }

    /* A seek: the track heard made again from [seconds] in, a run of its own, playing on where it played; the track
       made into the run after it (Players gave it once) set to follow again. */
    public void SeekTime(double seconds) => Again(seconds, keepNext: true, why: "");

    // The track heard made again from [seconds] in, a run of its own; [keepNext]: what was made after it set to follow again.
    private void Again(double seconds, bool keepNext, string why)
    {
        Run r;
        bool playOn;
        lock (gate)
        {
            if (HeldAfterGoing) { lastSeconds = Math.Max(0, seconds); return; }   // a seek while held: played from there
            if (playing is not { } p) return;
            var (e, i) = At(p, Elapsed());
            if (keepNext && next == null && i + 1 < p.Entries.Count) next = (p.Entries[i + 1].Uri, metas.GetValueOrDefault(p.Entries[i + 1].Uri, ""));
            LetGo();
            var at = Math.Max(0, seconds);
            r = NewRun(e.Uri, SlimPlayer.From(e.Uri, at), at);
            playing = streaming = r;
            playOn = state is "PLAYING" or "TRANSITIONING" || (playWanted || startAsked) && !pauseWanted && state == "STOPPED";   // told to play, not yet begun (item 735)
            loaded = playWanted = pauseWanted = startAsked = false; fresh = !playOn; heard = -1;
            elapsedMs = 0; elapsedAt = Environment.TickCount64;
        }
        log($"[slimproto] run {r.Serial}: the track again from {seconds.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)} s{why}, {(r.Pcm is { } f ? "PCM " + f : "the file as it is")}");
        send(SlimFrames.Strm('q'));
        send(Strm(r, playOn ? '1' : '0'));
    }

    /* As AVTransport says it: PLAYING, TRANSITIONING (told to play, not yet heard), PAUSED_PLAYBACK, STOPPED; NO_MEDIA_PRESENT with no track. */
    public string State { get { lock (gate) return playing == null && last == null ? "NO_MEDIA_PRESENT" : state; } }

    /* The track heard, and how far into it: where the Bridge is in its run, from where that track began in it. */
    public (string Uri, double Seconds) Position
    {
        get
        {
            lock (gate)
            {
                if (playing == null) return (last?.Uri ?? "", last != null ? lastSeconds : 0);
                var t = Elapsed();
                var (e, _) = At(playing, t);
                return (e.Uri, e.Offset + Math.Max(0, t - e.Start));
            }
        }
    }

    /*
     * The Bridge has gone (to update itself, say): what was being made for it let go, and it paused where it was
     * heard, that track and how far into it kept as its place (item 728), played on from when it is back (Back). Its run is no longer its: back, a new program,
     * it says it is 0 s into nothing, which once put its place back at the run's first track, an album early where the
     * run had gone on from one into the next, and the queue was kept there for the server's restart.
     */
    public void Gone()
    {
        lock (gate)
        {
            if (playing != null && At(playing, Elapsed()) is var (e, _))
            {
                last = (e.Uri, metas.GetValueOrDefault(e.Uri, ""));
                lastSeconds = e.Offset + Math.Max(0, Elapsed() - e.Start);
            }
            LetGo();
            playing = streaming = null;
            // Playing when it went: played on from there when it is back (Back), unless that is more than ten minutes on.
            playOnBackUntil = last != null && (state is "PLAYING" or "TRANSITIONING" || playWanted) ? Environment.TickCount64 + OnBackWithin : 0;
            // Paused there, not stopped: a stop at a track's end has the room start the next (Players.Poll.cs). Play
            // goes on from the place.
            state = last != null && state is "PLAYING" or "TRANSITIONING" or "PAUSED_PLAYBACK" ? "PAUSED_PLAYBACK" : "STOPPED";
            loaded = playWanted = pauseWanted = startAsked = fresh = false; elapsedMs = 0;
        }
    }

    private const long OnBackWithin = 10 * 60 * 1000;   // ms: back later (a power cut overnight, say), it waits for Play

    /* The Bridge is back (its hello): where it went while playing, it plays on from there by itself (item 729). */
    public void Back()
    {
        bool on;
        lock (gate) on = HeldAfterGoing && playOnBackUntil != 0 && Environment.TickCount64 <= playOnBackUntil;
        if (on) Resume();
    }

    /* Asked something while it is away (item 736): back, it waits for Play. */
    public void NoPlayOnBack() { lock (gate) playOnBackUntil = 0; }

    // Paused where the Bridge went (Gone): its place is [last], [lastSeconds] in, and no run is its.
    private bool HeldAfterGoing => playing == null && last != null && state == "PAUSED_PLAYBACK";

    /* Play where the Bridge went: [last] made again from [lastSeconds] in, a run of its own, played at once. */
    private void Resume()
    {
        Run r;
        lock (gate)
        {
            var (uri, _) = last!.Value;
            var at = lastSeconds;
            playOnBackUntil = 0;
            LetGo();
            r = NewRun(uri, SlimPlayer.From(uri, at), at);
            playing = streaming = r;
            loaded = playWanted = pauseWanted = startAsked = fresh = false; heard = -1;
            state = "TRANSITIONING"; elapsedMs = 0; elapsedAt = setAt = Environment.TickCount64;
        }
        log($"[slimproto] run {r.Serial}: on from {r.Entries[0].Offset.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)} s, where the Bridge went, {(r.Pcm is { } f ? "PCM " + f : "the file as it is")}");
        send(SlimFrames.Strm('q'));
        send(Strm(r, '1'));
    }
}
