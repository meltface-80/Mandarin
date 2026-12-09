// SpotifyOpus.cs — a Spotify track on the phone away from home, as Opus (bug list item 603). A Qobuz or Tidal track
// away is made whole and then sent (Services/ServiceOpus.cs): the service hands it over faster than it plays. Soloist
// makes a Spotify track only as fast as it plays, so made whole first, nothing came for minutes; the phone's player
// gives up after 8 seconds of nothing, and started the track again and again, silent. So a Spotify track's Opus is
// sent as it is made: Soloist's samples (SpotifyTracks.cs, the one making every device shares) through the same chain
// as any Opus away (OpusChain.cs: 64-bit float, −3 dB, soxr to 48 kHz, libopus 256 kbps), an Ogg page at a time, its
// first page, OpusHead, given its +3 dB as it passes. No length and no ranges, as Spotify Connect's stream away. What
// was sent is kept once whole (in the phone's download cache, named for the track): played again, it is that file,
// and the phone's report of what it heard finds what it was sent (Playback/PhoneHeard.cs). Short of the track (Soloist
// stopped, or it gave way): cut, never ended as if whole, and not kept. While it is read, the phone is reading the
// making (item 605): the next track, fetched ahead into the phone's cache, waits for it, never stops it.
using System.Collections.Concurrent;
using System.Diagnostics;

namespace Mandarin.Server.Connect;

/// <summary>A Spotify track away from home as Opus, sent as Soloist makes it.</summary>
internal static class SpotifyOpus
{
    private const string Scheme = "spotify://track/";
    private static readonly ConcurrentDictionary<string, int> reading = new();

    /// <summary>Whether the phone is reading Spotify track [spotifyId] as Opus as it is made (SpotifyMakes' followers).</summary>
    public static bool Reading(string spotifyId) => reading.TryGetValue(spotifyId, out var n) && n > 0;

    /// <summary>Whether [path] is a Spotify track of the library's.</summary>
    public static bool Is(string path) => path.StartsWith(Scheme, StringComparison.Ordinal);

    /// <summary>Where track [id]'s Opus is kept once made whole.</summary>
    public static string Kept(long id) => Path.Combine(Downloads.Dir, id + "-spotify.opus");

    /// <summary>
    /// Track [id] (a Spotify one, at [path]: [channels] of them, [duration] seconds) as Opus to [ctx]: the kept file
    /// where it was made whole before, else made now and sent as it comes.
    /// </summary>
    public static async Task<bool> Answer(HttpContext ctx, long id, string path, long channels, double duration)
    {
        ctx.Response.Headers["X-Mandarin-Answered"] = "C#";
        var kept = Kept(id);
        if (Downloads.Dir.Length > 0 && File.Exists(kept))
        {
            try { File.SetLastWriteTimeUtc(kept, DateTime.UtcNow); } catch (IOException) { /* best effort */ }
            return await Streams.SendFile(ctx, kept, "audio/ogg");
        }
        if (SpotifyTracks.Unready() is { } why)
        {
            ctx.Response.StatusCode = 409;
            await ctx.Response.WriteAsync(why, CancellationToken.None);
            return true;
        }
        ctx.Response.ContentType = "audio/ogg";
        ctx.Response.Headers.CacheControl = "no-store";
        ctx.Response.Headers.AcceptRanges = "none";
        if (HttpMethods.IsHead(ctx.Request.Method)) return true;

        var spotifyId = path[Scheme.Length..];
        var src = SpotifyTracks.Address(spotifyId, duration, ahead: false);
        var args = OpusChain.Args(src, channels, Transcoder.Soxr, "pipe:1");
        // Each page out as it is made, not held for ffmpeg's buffer to fill.
        args.InsertRange(args.Count - 1, ["-flush_packets", "1"]);
        var psi = new ProcessStartInfo(Transcoder.Bin) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true };
        foreach (var a in args) psi.ArgumentList.Add(a);
        Cpu.Place(psi, CpuKind.Playback);
        using var ff = Process.Start(psi) ?? throw new InvalidOperationException("ffmpeg didn't start");
        Cpu.Adopt(ff, CpuKind.Playback);
        ff.StandardInput.Close();
        var err = ff.StandardError.ReadToEndAsync(CancellationToken.None);

        var gone = ctx.RequestAborted;
        var part = Downloads.Dir.Length > 0 ? kept + "." + Guid.NewGuid().ToString("N") + ".part" : null;
        var whole = false;
        long granule = 0;
        reading.AddOrUpdate(spotifyId, 1, (_, n) => n + 1);
        try
        {
            await using var copy = part != null ? new FileStream(part, FileMode.Create, FileAccess.Write) : null;
            var first = true;
            while (await Page(ff.StandardOutput.BaseStream, gone) is { } page)
            {
                // The +3 dB given back in OpusHead's output gain, as a file made away has it (OpusChain.Raise).
                if (first && Raised(page)) OpusChain.WriteCrc(page);
                first = false;
                granule = Math.Max(granule, BitConverter.ToInt64(page, 6));
                await ctx.Response.Body.WriteAsync(page, gone);
                await ctx.Response.Body.FlushAsync(gone);
                if (copy != null) await copy.WriteAsync(page, CancellationToken.None);
            }
            await ff.WaitForExitAsync(CancellationToken.None);
            // Whole: ffmpeg done well, and as long as the track (48 kHz granules; a second and a half's grace).
            whole = ff.ExitCode == 0 && granule / 48000.0 >= duration - 1.5;
            if (ff.ExitCode != 0)
            {
                var said = (await err).Trim();
                Server.Log($"[stream] opus {id}: {said}");
            }
        }
        catch (Exception e) when (e is IOException or OperationCanceledException) { /* the phone let go */ }
        finally
        {
            reading.AddOrUpdate(spotifyId, 0, (_, n) => n - 1);
            try { if (!ff.HasExited) ff.Kill(); } catch (InvalidOperationException) { /* gone */ }
            Cpu.Forget(ff);
            if (part != null)
            {
                try { if (whole) File.Move(part, kept, overwrite: true); else File.Delete(part); }
                catch (IOException) { /* best effort: made again next time */ }
            }
        }
        if (!whole && !gone.IsCancellationRequested)
        {
            Server.Log($"[stream] opus {id}: Spotify's track ended short ({granule / 48000.0:0.0} s of {duration:0.#} s), cut");
            ctx.Abort();
        }
        return true;
    }

    /* The next Ogg page whole from [s] (27 bytes of header, its segment table, its body), or null at the end. */
    private static async Task<byte[]?> Page(Stream s, CancellationToken gone)
    {
        var head = new byte[27];
        if (!await Fill(s, head, 0, 27, gone)) return null;
        if (head[0] != 'O' || head[1] != 'g' || head[2] != 'g' || head[3] != 'S') throw new IOException("ffmpeg's Ogg lost its pages");
        var segs = head[26];
        var table = new byte[segs];
        if (!await Fill(s, table, 0, segs, gone)) return null;
        var len = 0;
        foreach (var b in table) len += b;
        var page = new byte[27 + segs + len];
        head.CopyTo(page, 0);
        table.CopyTo(page, 27);
        return await Fill(s, page, 27 + segs, len, gone) ? page : null;
    }

    /* [n] bytes of [s] into [buf] at [at]; false where it ended first. */
    private static async Task<bool> Fill(Stream s, byte[] buf, int at, int n, CancellationToken gone)
    {
        while (n > 0)
        {
            var got = await s.ReadAsync(buf.AsMemory(at, n), gone);
            if (got == 0) return false;
            at += got;
            n -= got;
        }
        return true;
    }

    /* [page], an OpusHead page, with its output gain raised by OpusChain's +3 dB; false (untouched) where it isn't one. */
    private static bool Raised(byte[] page)
    {
        var body = 27 + page[26];
        if (page.Length < body + 19 || System.Text.Encoding.ASCII.GetString(page, body, 8) != "OpusHead") return false;
        var gain = (short)(page[body + 16] | (page[body + 17] << 8));
        var raised = (short)Math.Clamp(gain + OpusChain.RaiseQ78, short.MinValue, short.MaxValue);
        page[body + 16] = (byte)(raised & 0xff);
        page[body + 17] = (byte)((raised >> 8) & 0xff);
        return true;
    }
}
