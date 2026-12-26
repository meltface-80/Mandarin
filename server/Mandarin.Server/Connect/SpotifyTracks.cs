// SpotifyTracks.cs — GET /stream/spotify/track/<id>.wav (bug list item 588): a Spotify track of the library by itself,
// for the transcoder to make as it makes a Qobuz track. SpotifyCatalogue.Resolve hands out this address, signed, on
// this server's own port; ffmpeg reads Soloist's samples from it as they come (SoloistSingle.cs): S32 LE stereo at
// 44.1 kHz in a WAV with no length. So a Spotify track goes into any queue, among your own files and Qobuz's and
// Tidal's, to a room, to the phone, and away as Opus, made for each as any track is.
//
// Spotify plays one thing at a time for an account: each track is made once, by one Soloist run, and every ask for it
// (made ahead of play, ?ahead=1, or by a device now) reads that making from its start (SpotifyMakes.cs, item 591). A
// making cut short is never sent whole: the answer is cut, so ffmpeg fails and nothing short is kept as the track.
// ?from=<seconds>: from that point, for a device that seeks (Streams.From.cs, item 592): from what is made where it has
// come that far, else made from there.
using System.Globalization;
using System.Text.RegularExpressions;
using Mandarin.Server.Playback;

namespace Mandarin.Server.Connect;

internal static partial class SpotifyTracks
{
    public const string Prefix = "/stream/spotify/track/";

    [GeneratedRegex(@"^[A-Za-z0-9]{1,64}\z")]
    private static partial Regex TrackId();

    /* Whether [t] is a Spotify track of the library. */
    public static bool IsSpotify(PlayTrack t) => t.Path.StartsWith("spotify://track/", StringComparison.Ordinal);

    /* A new queue starts with Spotify track [t]: every other track being made, or waiting to be, gives way to it. */
    public static void GiveWay(PlayTrack t) => SpotifyMakes.GiveWay(t.Path["spotify://track/".Length..]);

    /* Why Spotify's tracks can't be played now (said as the track fails), or null. */
    public static string? Unready()
    {
        var s = SpotifyLive.Settings();
        if (s.ApiKey == "") return "Playing Spotify needs Spotify Connect set up: Settings → Services → Spotify → Spotify Connect";
        if (!SoloistSingle.Paired(SoloistSingle.ConnectData(SpotifyLive.DataDir)))
            return $"Spotify isn't signed in yet: at home, choose {s.DeviceName} once in the Spotify app's devices";
        return null;
    }

    /* Track [id]'s address ([seconds] long; [ahead]: made ahead of play; [from]: from that point) on this server's own port, signed for a day. */
    public static string Address(string id, double seconds, bool ahead, double? from = null)
    {
        var hub = Hub.Current ?? throw new InvalidOperationException("the server isn't up yet");
        var port = hub.Config.Port;
        string secret;
        using (var c = Db.Open()) secret = hub.Secret(c);
        var url = $"http://127.0.0.1:{port.ToString(CultureInfo.InvariantCulture)}{Prefix}{id}.wav?d={seconds.ToString("0.###", CultureInfo.InvariantCulture)}" + (ahead ? "&ahead=1" : "")
            + (from is { } f ? "&from=" + f.ToString("0.###", CultureInfo.InvariantCulture) : "");
        return Signing.SignExpiring(secret, url, days: 1);
    }

    /* The canonical WAV header with no length (0xFFFFFFFF, as an endless stream has it): S32 LE stereo at 44.1 kHz. */
    internal static byte[] Header()
    {
        var h = new byte[44];
        void Put(int at, string s) => System.Text.Encoding.ASCII.GetBytes(s).CopyTo(h, at);
        void U32(int at, uint v) => BitConverter.TryWriteBytes(h.AsSpan(at), v);
        void U16(int at, ushort v) => BitConverter.TryWriteBytes(h.AsSpan(at), v);
        Put(0, "RIFF"); U32(4, uint.MaxValue); Put(8, "WAVE");
        Put(12, "fmt "); U32(16, 16); U16(20, 1); U16(22, 2); U32(24, Soloist.Rate); U32(28, Soloist.Rate * 8); U16(32, 8); U16(34, 32);
        Put(36, "data"); U32(40, uint.MaxValue);
        return h;
    }

    /* Answers [path] when it is a Spotify track's; false otherwise (the next handler's). */
    public static async Task<bool> Answer(HttpContext ctx, string path)
    {
        if (!path.StartsWith(Prefix, StringComparison.Ordinal) || !path.EndsWith(".wav", StringComparison.Ordinal)) return false;
        var id = path[Prefix.Length..^4];
        using (var c = Db.Open())
            if (!Images.Signed(ctx, c) && !Auth.Through(ctx, c)) return false;
        if (!TrackId().IsMatch(id)) { ctx.Response.StatusCode = 404; return true; }
        ctx.Response.Headers.CacheControl = "no-store";
        ctx.Response.Headers.AcceptRanges = "none";
        if (HttpMethods.IsHead(ctx.Request.Method)) { ctx.Response.ContentType = "audio/wav"; return true; }
        var ahead = ctx.Request.Query["ahead"].ToString() == "1";
        var seconds = double.TryParse(ctx.Request.Query["d"].ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : 0;
        double? from = double.TryParse(ctx.Request.Query["from"].ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var f) && double.IsFinite(f) && f >= 0 ? f : null;
        // A stray ask, while a room plays Spotify (item 709): turned away before it is made, the room's making untouched.
        if (!ahead && await SpotifyOneRoom.Stray(id) is { } room)
        {
            if (SpotifyOneRoom.Say(id)) Server.Log($"[spotify] spotify:track:{id}: asked for while Spotify plays in {room}, and no room plays it: not made");
            ctx.Response.StatusCode = 409;
            return true;
        }
        var (m, offset) = SpotifyMakes.Join(id, seconds, ahead, from);
        try { await Send(ctx, m, offset); }
        finally { SpotifyMakes.Leave(m, device: from != null); }
        return true;
    }

    // [m]'s samples to [ctx] as they come, from [offset] in its file: 409 where it gave way before any came, 502 where it
    // couldn't be made; cut where it ended short of the track.
    private static async Task Send(HttpContext ctx, SpotifyMake m, long offset)
    {
        var aborted = ctx.RequestAborted;
        try
        {
            while (m.Bytes <= offset && !m.Done && !aborted.IsCancellationRequested)
            {
                await Task.WhenAny(m.More, Task.Delay(500, aborted));
                SpotifyMakes.Waiting(m);
            }
            if (aborted.IsCancellationRequested) return;
            if (m.Bytes <= offset)
            {
                if (m.Why == "") Gave(ctx, "spotify:track:" + m.Id);
                else { ctx.Response.StatusCode = 502; await ctx.Response.WriteAsync(m.Why, CancellationToken.None); }
                return;
            }
            ctx.Response.ContentType = "audio/wav";
            await ctx.Response.Body.WriteAsync(Header(), aborted);
            await using var fs = new FileStream(m.File, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 1);
            fs.Seek(offset, SeekOrigin.Begin);
            var buf = new byte[1 << 16];
            while (true)
            {
                var more = m.More;
                var done = m.Done;
                var n = await fs.ReadAsync(buf, aborted);
                if (n > 0) { await ctx.Response.Body.WriteAsync(buf.AsMemory(0, n), aborted); continue; }
                if (done) break;
                await ctx.Response.Body.FlushAsync(aborted);
                await Task.WhenAny(more, Task.Delay(500, aborted));
            }
            // Short of the track (Soloist stopped, or it gave way): cut, never ended as if whole.
            if (!m.Whole) ctx.Abort();
        }
        catch (Exception e) when (e is IOException or OperationCanceledException) { /* ffmpeg let go */ }
    }

    private static bool Gave(HttpContext ctx, string uri)
    {
        if (!ctx.RequestAborted.IsCancellationRequested) Server.Log($"[spotify] {uri}: another track asked for now, which Spotify plays instead");
        ctx.Response.StatusCode = 409;
        return true;
    }

    /* [m] made: Soloist on the track, its samples written to [m]'s file as they come, until its end or [stop]. */
    internal static async Task Make(SpotifyMake m, CancellationToken stop)
    {
        var uri = "spotify:track:" + m.Id;
        if (Unready() is { } why)
        {
            m.Why = why;
            Server.Log("[spotify] " + why);
            return;
        }
        var folder = Made;
        Directory.CreateDirectory(folder);
        m.File = Path.Combine(folder, $"{m.Id}-{Guid.NewGuid():N}.raw");
        using var run = new SoloistSingle(SpotifyLive.TrackSetup(), SoloistSingle.ConnectData(SpotifyLive.DataDir), Path.Combine(SpotifyLive.DataDir, "spotify", "track"), uri, m.Seconds, Server.Log, m.From);
        var buf = new byte[1 << 15];
        var proof = SoloistExact.Proving(m.Id);   // its samples proved as they come, and kept as Spotify has them (item 596)
        try
        {
            await using var fs = new FileStream(m.File, FileMode.Create, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete, 1);
            run.Start();
            int n;
            while ((n = await Task.Run(() => run.Read(buf, stop), CancellationToken.None)) > 0)
            {
                var wasOff = proof.FirstOff;
                proof.See(buf.AsSpan(0, n));
                // Said the moment it is seen (item 601), as the signal path says the log does, not only once it is made.
                if (wasOff is null && proof.FirstOff is { } first) Server.Log($"[spotify] {uri}: its sound isn't Spotify's bit for bit: a sample 0x{first:X8} off the 24-bit grid");
                SoloistExact.Snap(buf.AsSpan(0, n));
                await fs.WriteAsync(buf.AsMemory(0, n), CancellationToken.None);
                m.Wrote(n);
            }
        }
        catch (SoloistSingle.Failed e)
        {
            m.Why = e.Message;
            Server.Log("[spotify] " + Soloist.Clean(e.Message, SpotifyLive.Settings().ApiKey));
            return;
        }
        var made = m.Bytes / 8.0 / Soloist.Rate;
        var through = run.Through / (double)Soloist.Rate;
        m.Whole = !stop.IsCancellationRequested && m.Bytes > 0 && (m.Seconds <= 0 || m.From + through >= m.Seconds - 2);
        var said = m.Whole ? "" : stop.IsCancellationRequested ? ", given way" : ", cut short: " + run.Ending();
        var begun = m.From > 0 ? $" from {m.From.ToString("0.#", CultureInfo.InvariantCulture)} s" : "";
        Server.Log($"[spotify] {uri}: {made.ToString("0.0", CultureInfo.InvariantCulture)} s of {m.Seconds.ToString("0.#", CultureInfo.InvariantCulture)} s made{begun}{said}");
        // What its samples showed (item 596): bit for bit, or the first sample off Spotify's grid.
        var off = proof.FirstOff is { } o ? $": a sample 0x{o:X8} off the 24-bit grid" : proof.PutBack ? ", put back from PulseAudio's volume one step under 100%" : "";
        Server.Log($"[spotify] {uri}: its sound {(proof.Says() is { Length: > 0 } p ? p : "too little to prove")}{off}");
    }

    /* Where the makings are written (SpotifyMakes.cs). */
    internal static string Made => Path.Combine(SpotifyLive.DataDir, "spotify", "track", "made");
}
