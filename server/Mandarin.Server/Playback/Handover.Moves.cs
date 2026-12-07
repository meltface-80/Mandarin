// Handover.Moves.cs — leaving home and coming back (bug list item 570; Handover.cs holds the switches, the last zone
// that played and the trip). The phone asks as its network changes (the app's HomeAway.kt): away, over Tailscale, it
// asks to take; home again, to give. Mandarin keeps the phone's queue itself (Phones.cs), so one request does what
// Mallard's plugin needed two for (/phone/take and /phone/taken): the phone holds the list the moment the server has
// put it on its queue. Nothing here plays: a list is held where it goes, waiting for Play (Mallard's items 166 and 219:
// "transferring the queue is correct, but not playing"). No volume is moved.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

internal sealed partial class Hub
{
    /*
     * Gone away: phone [own] takes the queue of the last zone that played (playing or not; else [asked], the room it kept
     * for home), from its current track and place, with its repeat, onto its own queue NOT PLAYING; then, only with Stop
     * Transfer Zone Playing on, that zone is stopped and its queue cleared. Nothing while Transfer Queue is off, while the
     * phone plays, or when the phone itself played last (what played last is on it already). Each track the library
     * names goes; one it doesn't (a radio, another app's) is left out.
     */
    public async Task<(int Status, JsonObject Body)> Take(string own, string? asked)
    {
        var prefs = Prefs();
        if (!prefs.Out) return None("Transfer Queue is off", off: true);
        if (StateOf(own) is { State: "playing" or "loading" }) return None("This phone is playing");
        if (LastPlaying == own) return None("This phone played last");
        var z = Other(LastPlaying, own) ?? Other(asked, own);
        if (z == null) return (404, new JsonObject { ["error"] = "No zone to take a queue from" });
        var from = z.ZoneId;
        var (ids, st) = await TrackIdsOf(from);
        if (ids.Count == 0) return None("The zone’s queue is empty");
        var items = await RebuildItems(ids.Where(id => id > 0).ToList(), own);
        if (items.Count == 0) return None("Nothing queued there is from the library");
        var (at, same) = PlaceAmong(ids, (int)Math.Max(0, (st.TrackNumber > 0 ? st.TrackNumber : 1) - 1), items);
        var seconds = same ? PositionNow(st) : 0;
        var loop = st.Loop is "loop" or "loop_one" ? st.Loop : "disabled";
        Phones.Hold(own, items, at, seconds, loop);
        Tripped(own);
        var stopped = false;
        if (prefs.StopHome)
        {
            try { await Control(from, "stop"); } catch (HubError) { /* stopped already */ }
            await ClearQueue(from);
            stopped = true;
        }
        Log($"[handover] away: {NameOf(z)}'s queue ({items.Count} track(s)) on {own}, waiting for Play{(stopped ? "; the zone stopped and cleared" : "")}");
        return (200, new JsonObject
        {
            ["ok"] = true, ["room"] = from, ["name"] = NameOf(z), ["count"] = items.Count, ["index"] = at, ["seconds"] = seconds, ["loop"] = loop, ["stopped"] = stopped
        });
    }

    /*
     * Home again: only when phone [own] took or played a list on this trip, that list goes to the Default Home Zone (else
     * the last zone that played, else [asked]) at its track and place, NOT PLAYING — unless that zone plays something
     * then: someone at home is listening, so it is left to it (409, "<zone> is playing"; the phone says its queue stayed
     * on it). Away from Home Transfer Queue off, it goes nowhere. In every case the trip's list stays This phone's queue,
     * and the phone stops, keeping its list and place.
     */
    public async Task<(int Status, JsonObject Body)> Give(string own, string? asked)
    {
        if (!EndTrip(own)) return None("Nothing was taken or played on this trip");
        try
        {
            var prefs = Prefs();
            if (!prefs.In) return None("Away from Home Transfer Queue is off", off: true);
            var z = Other(prefs.HomeRoom, own) ?? Other(LastPlaying, own) ?? Other(asked, own);
            if (z == null) return (404, new JsonObject { ["error"] = "No home zone to give the queue to" });
            var name = NameOf(z);
            if (z.State.State is "playing" or "loading")
                return (409, new JsonObject { ["error"] = name + " is playing", ["playing"] = true, ["room"] = z.ZoneId });
            var ids = Phones.IdsKept(own);
            if (ids.Count == 0) return None("This phone’s queue is empty");
            var st = StateOf(own) ?? new ZoneState();
            var items = await RebuildItems(ids.Where(id => id > 0).ToList(), z.ZoneId);
            if (items.Count == 0) return (409, new JsonObject { ["error"] = "Nothing queued on This phone is from the library" });
            var (at, same) = PlaceAmong(ids, (int)Math.Max(0, (st.TrackNumber > 0 ? st.TrackNumber : 1) - 1), items);
            await Hold(z.ZoneId, items, at, same ? PositionNow(st) : 0);
            Log($"[handover] home: {own}'s queue ({items.Count} track(s)) on {name}, waiting for Play");
            return (200, new JsonObject { ["ok"] = true, ["room"] = z.ZoneId, ["name"] = name, ["count"] = items.Count, ["index"] = at });
        }
        finally
        {
            // The phone stops, its list and place kept: This phone's queue at home is the one it came back with.
            if (Phones.Has(own)) { try { Phones.Control(own, "stop"); } catch (HubError) { /* gone meanwhile */ } }
        }
    }

    /* A zone's tracks by the library's ids, in order (0 for one that isn't the library's), and its state. */
    private async Task<(List<long> Ids, ZoneState St)> TrackIdsOf(string zone)
    {
        if (IsUpnp(zone)) return (UpnpTrackIds(zone), StateOf(zone) ?? new ZoneState());
        if (Phones.IsPhoneId(zone)) return (Phones.TrackIdsFor(zone), StateOf(zone) ?? new ZoneState());
        return await SonosTrackIds(zone);
    }

    /* [items] put on [zone] at [index], [seconds] in, NOT PLAYING: Play starts them there. */
    private async Task Hold(string zone, List<PlayItem> items, int index, double seconds)
    {
        if (Phones.IsPhoneId(zone)) { Phones.Hold(zone, items, index, seconds, null); return; }
        if (IsUpnp(zone)) { await Upnp.Hold(zone, items, index, seconds); return; }
        var c = Coordinator(zone) ?? throw NoRoom();
        items = items.Take(QueueMax).ToList();
        var first = Math.Max(0, Math.Min(items.Count - 1, index));
        // As a room's settings change it (ReplanSonos): the queue, the track and the second, without Play.
        await c.ClearQueue();
        await AddBatch(c, items, 0);
        await c.SetAVTransportURI(c.QueueUri());
        try { await c.SeekTrack(first + 1); } catch (UPnPError) { /* where it is */ }
        if (seconds > 0) { try { await c.SeekTime(seconds); } catch (UPnPError) { /* from the start */ } }
        Poke(c.Uid);
    }
}
