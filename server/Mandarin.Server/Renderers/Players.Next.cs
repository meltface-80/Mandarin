// Players.Next.cs — the track to follow, told to the renderer once its file is complete (players.js's writing half,
// v0.8.49, stage 6 part 3; out of Players.Commands.cs), and a queue edit (a track added, put next, taken out or moved)
// told to a Squeezelite or a Mandarin Bridge at once, playing or paused, as Lyrion Music Server drops the track it has
// streamed ahead (flushStreamingSong) in any state (item 733). Before, what the player held after the track playing
// was told again only while it played, at the next reading of it: paused, it was told nothing until Play, and a track
// taken out could be heard first. A UPnP renderer is left as it was: told again at the next reading of it while it plays.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Renderers;

internal sealed partial class Players
{
    /* The next file must be complete before the renderer is told about it, so it always sees a length and byte ranges for it;
       a DSF made as it plays once its making has begun, sent with its header's length and ranges as made (item 262);
       its making after that of [after], the room's track playing ("" where none is made as it plays: Upsample/Turns.cs). */
    private static bool Ready(UpnpItem it, string after)
    {
        if (it.Plan == null || !Jv.T(it.Plan["transcode"]) || it.Track == null) return true;
        var t = new ConvTrack(it.Track.Id, it.Track.Path, Hub.TierOrMtime(it.Track));
        var plan = ConvPlan.Of(it.Plan);
        // stream.js status(track, plan): ready (the file is there), running (being made), else none — and then it is started.
        var key = Transcoder.KeyFor(t, plan);
        var ready = File.Exists(Transcoder.FinalPath(key));
        // Not yet: begun (a DSF from PCM, or PCM in a shape, in its turn after what is being made now: item 259).
        if (!ready && !Transcoder.Jobs.ContainsKey(key)) { if (Upsample.MadeAsPlayed.Takes(plan)) { Upsample.Turns.Follows(key, after); Transcoder.Start(t, plan); } else Transcoder.Prefetch([(t, plan)]); }
        // A WAV made as it plays too, its length in its header (item 270), held ahead of the device as a DSF is (item 271).
        return ready || (plan.DsdUp != 0 || plan.Wav) && Upsample.MadeAsPlayed.Takes(plan) && Upsample.MadeAsPlayed.Begun(key);
    }

    /* p.Next is what the device holds as its next URI. Whenever what SHOULD follow differs — the queue was edited, the mode changed — it is told again. */
    private async Task ArmNext(Player p)
    {
        int n;
        UpnpItem? it;
        lock (gate) { n = AfterRun(p); it = n >= 0 ? p.Queue[n] : null; }   // after an album as one stream, what follows it (item 300)
        if (it == null)
        {
            // Nothing follows any more (the queue shrank): withdraw what was set.
            bool withdraw;
            lock (gate) { withdraw = p.Next is { Sent: true }; if (withdraw) p.Next = null; }
            if (withdraw) { try { await RendererOf(p).SetNextUri("", ""); } catch (RendererError) { /* nothing to withdraw */ } }
            return;
        }
        int gen;
        string after;
        lock (gate) { if (p.Next is { Sent: true } nx && nx.Uri == it.Uri) return; gen = p.JumpGen; after = p.Index >= 0 && p.Index < p.Queue.Count ? MadeKey(p.Queue[p.Index]) ?? "" : ""; }
        if (!Ready(it, after) && !ToldAsMade(ReadsAsMade(p), it.Track?.Path)) return;   // a Spotify track to a Bridge: told while made (item 595)
        try
        {
            // In its turn with what else the renderer is told (item 264); a jump meanwhile, and the next poll arms what follows it.
            var told = false;
            await Serially(p, async () => { lock (gate) if (gen != p.JumpGen) return; await RendererOf(p).SetNextUri(it.Uri, it.Meta); told = true; });
            if (told) lock (gate) p.Next = (n, it.Uri, true);
        }
        catch (RendererError e)
        {
            lock (gate) p.Next = null;
            if (NotSupported.Contains(e.Code))
            {
                p.NoSetNext = true;
                Log($"[renderers] {RendererOf(p).Name}: no SetNextAVTransportURI ({e.Message}); tracks are started by hand");
            }
        }
    }

    /* What follows the track [p] is on, told to its Squeezelite or Bridge now where it is playing or paused and connected. */
    private void Edited(Player p)
    {
        if (p.NoSetNext || Record(p.Id) is not { Kind: Slim.SlimDevices.Kind } r || !zm.Devices.Online(r)) return;
        string? state;
        lock (zm.Gate) state = zm.State.GetValueOrDefault(p.Id)?.State;
        if (state is "playing" or "paused") _ = ArmNext(p).ContinueWith(_ => { }, TaskContinuationOptions.OnlyOnFaulted);
    }
}
