// Phones.Held.cs — a list put on a phone NOT PLAYING (bug list item 570, Handover.Moves.cs): leaving home, the queue
// of the zone that played last, held on the phone's own queue until Play is pressed; coming home, a phone at home (a
// Mandarin device kept there, as the owner's FiiO R7 was in Mallard's item 220) given the trip's list the same way.
// A phone not connected right now is given it all the same: its hello hands the list back, paused where it was.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

internal sealed partial class Phones
{
    /* [items] on phone [uid]'s queue at [index], [seconds] in, paused; [loop] (null: as it is) its repeat, shuffle off. */
    public void Hold(string uid, List<PlayItem> items, int index, double seconds, string? loop)
    {
        var list = items.Select(ToItem).ToList();
        if (list.Count == 0) throw new HubError(500, "Nothing to play");
        var at = Math.Max(0, Math.Min(list.Count - 1, index));
        var mode = loop is "loop" or "loop_one" ? loop : "disabled";
        lock (zm.Gate)
        {
            if (!Map.TryGetValue(uid, out var p))
            {
                p = new PhoneRec { Uid = uid, DeviceId = uid.StartsWith("PHONE_", StringComparison.Ordinal) ? uid[6..] : uid, Gone = true };
                Map[uid] = p;
            }
            p.Queue = list;
            var st = (zm.State.GetValueOrDefault(uid) ?? ZoneState.Blank()).Clone();
            At(st, list, at);
            st.State = "paused"; st.Position = Math.Max(0, seconds); st.At = Hub.Now(); st.Unreachable = false;
            if (loop != null) { st.Shuffle = false; st.Loop = mode; }
            zm.State[uid] = st;
            if (Present(p))
            {
                Push(p, new JsonObject { ["op"] = "load", ["items"] = Publics(list), ["index"] = at, ["seconds"] = st.Position, ["play"] = false });
                if (loop != null) Push(p, new JsonObject { ["op"] = "mode", ["shuffle"] = false, ["loop"] = mode });
            }
        }
        zm.Bump();
        zm.Persist(uid);
    }

    /* The library's ids of the list phone [uid] holds (its own, while it plays one), 0 for a track that isn't the library's; connected or not. */
    public List<long> IdsKept(string uid)
    {
        lock (zm.Gate)
        {
            if (!Map.TryGetValue(uid, out var p)) return [];
            return (OwnList(p) ?? p.Queue).Select(it => it.TrackId ?? 0).ToList();
        }
    }
}
