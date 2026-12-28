// Players.Jump.cs — a renderer told one thing at a time, the last track asked for the one it is sent (bug list
// item 264).
//
// Every tap of Next or Back was a jump of its own, each telling the renderer of a track and to play it, all at once:
// Next three times quickly was three SetAVTransportURIs over one another, and a small renderer (a FiiO SR11) that
// fetches the track it is given before it answers stopped answering at all, Play and Pause with it. And what was
// being made as it played (Upsample/MadeAsPlayed.cs) went on being made for the track skipped from, the track
// skipped to waiting its turn behind it, the renderer waiting on that.
//
// Now a jump moves the queue's place at once (so that the next tap goes on from there, and Now playing says it), and
// what the renderer is told waits its turn on the player's [Player.Commands], as Play, Pause, Stop and seeking do:
// a jump that comes to its turn after a later one was asked for is passed over, so that taps in a row are one jump
// to where they end. What was being made for any track but the one jumped to and the one after it stops.
using Mandarin.Server.Playback;

namespace Mandarin.Server.Renderers;

internal sealed partial class Players
{
    /* [f] said to [p]'s renderer once whatever it is being told now has been. */
    private static async Task Serially(Player p, Func<Task> f)
    {
        await p.Commands.WaitAsync();
        try { await f(); }
        finally { p.Commands.Release(); }
    }

    private async Task Jump(Player p, int index, double seconds = 0)
    {
        UpnpItem it;
        int gen;
        List<string> keep;
        AlbumStream? run;
        lock (gate)
        {
            if (index < 0 || index >= p.Queue.Count) throw new HubError(500, "Nothing to play");
            p.Verifying = null;         // the device asked again what it plays, for the same track played again too
            p.Word = null;              // and its word on the last one not carried to it
            it = p.Queue[index];
            // An album as one stream, from this track (item 300: Players.Albums.cs), where the device plays them so.
            p.Run = run = RunFrom(p, index, seconds);
            p.ExpectStop = false;
            p.Next = null; p.NamesBefore = null;   // SetAVTransportURI clears a renderer's next, and what it names
            p.Heard = true;             // started by us: a stop now is this track's
            p.Index = index; p.NamedEarly = -1; p.EndedOn = -1;
            p.Held = null; p.HeldPaused = false;   // a place held for Play no longer: this is played (item 731)
            p.LoadingSince = Hub.Now();
            p.Jumping++;
            gen = ++p.JumpGen;
            if (p.Shuffle) p.Played.Add(it);
            var after = NextIndex(p);
            keep = run?.Key is { } rk ? [rk] : [.. new[] { it, after >= 0 ? p.Queue[after] : null }.Select(MadeKey).OfType<string>()];
        }
        var r = RendererOf(p);
        Optimistic(p.Id, st =>
        {
            st.State = "loading"; st.TrackNumber = index + 1; st.QueueLength = p.Queue.Count; st.OnQueue = true;
            st.TrackUri = it.Uri; st.TrackId = it.TrackId; st.Title = it.Title; st.Artist = it.Artist; st.Album = it.Album; st.ArtUri = it.ArtUri;
            st.Duration = it.Duration; st.Position = seconds; st.Sent = it.Sent; st.Unreachable = false; st.Verified = null; st.Fed = null;
        });
        // Made no longer: what was being made for the track jumped from (or any but this and the next).
        if (keep.Count > 0) Upsample.MadeAsPlayed.Only([.. keep, .. StillWanted(p.Id)], "skipped from");   // never another room's (item 337)
        await p.Commands.WaitAsync();
        try
        {
            // A later jump asked for while this one waited: it is the one told.
            lock (gate) if (gen != p.JumpGen) return;
            await r.SetUri(run?.Uri ?? it.Uri, run?.Meta ?? it.Meta);
            await r.Play();
            // A run begins where it is asked to: its ?ss= says it.
            if (seconds > 0 && run == null) { try { await r.SeekTime(seconds); } catch (RendererError) { /* from the start */ } }
        }
        finally
        {
            p.Commands.Release();
            lock (gate) { p.Jumping--; p.JumpedAt = Hub.Now(); }
        }
    }

    /*
     * Track [index] made the current one, NOT played (item 730; LMS's `playlist jump` with noplay): the renderer
     * stopped and told nothing else, the room stopped on it at its start, so Play starts it there and nothing before.
     */
    private async Task Cue(Player p, int index)
    {
        UpnpItem it;
        string named;
        lock (zm.Gate) named = zm.State.GetValueOrDefault(p.Id)?.DeviceUri ?? "";
        lock (gate)
        {
            if (index < 0 || index >= p.Queue.Count) return;
            it = p.Queue[index];
            p.Index = index; p.Next = null; p.Run = null; p.Successor = null; p.Held = null; p.HeldPaused = false;
            p.NamedEarly = -1; p.EndedOn = -1;
            p.ExpectStop = true;   // its stop is ours, no end of a track
            p.Heard = false;
            // What it still names, stopped, is the track before: not taken for a place in the queue (Players.Poll.cs).
            p.NamesBefore = named.Length > 0 ? named : null;
            p.JumpedAt = Hub.Now();   // and a read asked before now is from before
            p.JumpGen++;           // a jump still waiting its turn is passed over
            if (p.Shuffle) p.Played.Add(it);
        }
        try { await Serially(p, RendererOf(p).Stop); } catch (RendererError) { /* stopped already */ }
        Optimistic(p.Id, st =>
        {
            st.State = "stopped"; st.TrackNumber = index + 1; st.QueueLength = p.Queue.Count; st.OnQueue = true;
            st.TrackUri = it.Uri; st.TrackId = it.TrackId; st.Title = it.Title; st.Artist = it.Artist; st.Album = it.Album; st.ArtUri = it.ArtUri;
            st.Duration = it.Duration; st.Position = 0; st.Sent = it.Sent; st.Verified = null; st.Fed = null;
        });
    }

    // The cache's name of [it]'s file where it is made as it plays (Upsample/MadeAsPlayed.cs); else null.
    private static string? MadeKey(UpnpItem? it)
    {
        if (it?.Plan == null || it.Track == null || !Jv.T(it.Plan["transcode"])) return null;
        var plan = ConvPlan.Of(it.Plan);
        return Upsample.MadeAsPlayed.Takes(plan) ? Transcoder.KeyFor(new ConvTrack(it.Track.Id, it.Track.Path, Hub.TierOrMtime(it.Track)), plan) : null;
    }
}
