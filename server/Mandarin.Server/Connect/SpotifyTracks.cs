// SpotifyTracks.cs — GET /stream/spotify/track/<id>.wav (bug list item 588): a Spotify track of the library by itself,
// for the transcoder to make as it makes a Qobuz track. SpotifyCatalogue.Resolve hands out this address, signed, on
// this server's own port; ffmpeg reads Soloist's samples from it as they come (SoloistSingle.cs): S32 LE stereo at
// 44.1 kHz in a WAV with no length. So a Spotify track goes into any queue, among your own files and Qobuz's and
// Tidal's, to a room, to the phone, and away as Opus, made for each as any track is.
//
// Spotify plays one thing at a time for an account, so one track is made at a time. A track asked for now takes over
// from any being made or waiting; one made ahead of play (?ahead=1) waits for the one before it to be made.
using System.Globalization;
using System.Text.RegularExpressions;
using Mandarin.Server.Playback;

namespace Mandarin.Server.Connect;

internal static partial class SpotifyTracks
{
    public const string Prefix = "/stream/spotify/track/";
    private static readonly SemaphoreSlim slot = new(1, 1);
    private static readonly object gate = new();
    private static readonly List<CancellationTokenSource> asks = [];   // every track being made or waiting to be

    [GeneratedRegex(@"^[A-Za-z0-9]{1,64}\z")]
    private static partial Regex TrackId();

    /* Whether [t] is a Spotify track of the library. */
    public static bool IsSpotify(PlayTrack t) => t.Path.StartsWith("spotify://track/", StringComparison.Ordinal);

    /* A new queue starts with a Spotify track: every track being made, or waiting to be, gives way to it. */
    public static void GiveWay()
    {
        lock (gate) foreach (var other in asks) other.Cancel();
    }

    /* Why Spotify's tracks can't be played now (said as the track fails), or null. */
    public static string? Unready()
    {
        var s = SpotifyLive.Settings();
        if (s.ApiKey == "") return "Playing Spotify needs Spotify Connect set up: Settings → Services → Spotify → Spotify Connect";
        if (!SoloistSingle.Paired(SoloistSingle.ConnectData(SpotifyLive.DataDir)))
            return $"Spotify isn't signed in yet: at home, choose {s.DeviceName} once in the Spotify app's devices";
        return null;
    }

    /* Track [id]'s address ([seconds] long; [ahead]: made ahead of play) on this server's own port, signed for a day. */
    public static string Address(string id, double seconds, bool ahead)
    {
        var hub = Hub.Current ?? throw new InvalidOperationException("the server isn't up yet");
        var port = hub.Config.Port;
        string secret;
        using (var c = Db.Open()) secret = hub.Secret(c);
        var url = $"http://127.0.0.1:{port.ToString(CultureInfo.InvariantCulture)}{Prefix}{id}.wav?d={seconds.ToString("0.###", CultureInfo.InvariantCulture)}" + (ahead ? "&ahead=1" : "");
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
        var uri = "spotify:track:" + id;

        using var mine = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
        lock (gate)
        {
            if (!ahead) GiveWay();   // asked for now: the one being made, and those waiting, give way
            asks.Add(mine);
        }
        try
        {
            try { await slot.WaitAsync(mine.Token); }
            catch (OperationCanceledException) { return Gave(ctx, uri); }
            try { await Play(ctx, uri, seconds, mine.Token); }
            finally { slot.Release(); }
        }
        finally { lock (gate) asks.Remove(mine); }
        return true;
    }

    private static bool Gave(HttpContext ctx, string uri)
    {
        if (!ctx.RequestAborted.IsCancellationRequested) Server.Log($"[spotify] {uri}: another track asked for now, which Spotify plays instead");
        ctx.Response.StatusCode = 409;
        return true;
    }

    private static async Task Play(HttpContext ctx, string uri, double seconds, CancellationToken stop)
    {
        var why = Unready();
        using var run = new SoloistSingle(SpotifyLive.TrackSetup(), SoloistSingle.ConnectData(SpotifyLive.DataDir), Path.Combine(SpotifyLive.DataDir, "spotify", "track"), uri, seconds, Server.Log);
        var buf = new byte[1 << 15];
        int n;
        try
        {
            if (why != null) throw new SoloistSingle.Failed(why);
            run.Start();
            n = await Task.Run(() => run.Read(buf, stop), CancellationToken.None);
            if (n == 0 && !stop.IsCancellationRequested) throw new SoloistSingle.Failed($"{uri}: no sound came");
        }
        catch (SoloistSingle.Failed e)
        {
            Server.Log("[spotify] " + Soloist.Clean(e.Message, SpotifyLive.Settings().ApiKey));
            ctx.Response.StatusCode = 502;
            await ctx.Response.WriteAsync(e.Message, CancellationToken.None);
            return;
        }
        catch (IOException e)
        {
            Server.Log($"[spotify] {uri}: {e.Message}");
            ctx.Response.StatusCode = 502;
            return;
        }
        if (n == 0) { Gave(ctx, uri); return; }
        ctx.Response.ContentType = "audio/wav";
        try
        {
            await ctx.Response.Body.WriteAsync(Header(), stop);
            do await ctx.Response.Body.WriteAsync(buf.AsMemory(0, n), stop);
            while ((n = await Task.Run(() => run.Read(buf, stop), CancellationToken.None)) > 0);
            if (stop.IsCancellationRequested && !ctx.RequestAborted.IsCancellationRequested) Server.Log($"[spotify] {uri}: another track asked for now, which Spotify plays instead");
        }
        catch (Exception e) when (e is IOException or OperationCanceledException) { /* ffmpeg let go, or another track took over */ }
        catch (SoloistSingle.Failed e) { Server.Log("[spotify] " + e.Message); }
    }
}
