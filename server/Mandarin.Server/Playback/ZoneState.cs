// ZoneState.cs — what the hub keeps of every zone (v0.8.49, stage 6 of
// old/csharp-migration.md): the state a Sonos poll, a phone's report
// or a renderer's read produces (lib/sonos/zones.js applyState, the blankState
// of phones.js and players.js), and the shapes the hub hands the routes (a
// zone, an output, a queue entry) as zones.js's zones(), outputJson() and
// queue() hand them. One class for every kind of player: a field a kind never
// sets stays at its blank value, as the JavaScript object left it undefined.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

/* A room's volume as the hub keeps it: { value, muted }; value null until read. */
internal sealed record Volume(double? Value, bool Muted);

/* What a renderer or a sound device is being sent (players.js toItem's `sent`): the Now playing badge's words. */
internal sealed record SentInfo(bool Transcode, double Rate, double Bits, double Upsampled, bool Dsp, double Dsd, string Ext, string Mime)
{
    // The ReplayGain in it (dB, 0: none) and DSD's low-pass (Hz, 0: none), for the signal path (item 247).
    public double Gain { get; init; }
    public double Lowpass { get; init; }
    // The upsampling filter's shape ("min", "gentle"; null: standard), for Now playing (items 248, 259).
    public string? Shape { get; init; }
    // DSD's modulator where it isn't the seventh order's ("7w", "9": Upsample/DsdOut.cs, item 303).
    public string? Mod { get; init; }
    // Mandarin's own dither (Upsample/Dither.cs, item 301): shaped ("ns3", "ns5"; flat by its absence), the DAC's real bits (0: as sent).
    public string? Dither { get; init; }
    public int RealBits { get; init; }
    // DSD's family: 44100, or 48000 for DSD made from a track of 48 kHz's at its own rate (item 261).
    public double DsdBase { get; init; } = 44100;
    // Its turn-down for its upsampling (dB ≤ 0; in Gain too), for the signal path (item 348: Upsample/Headroom.cs).
    public double Headroom { get; init; }
    // An MQA track sent untouched to a DAC that decodes MQA (item 418, Mqa/MqaPlan.cs).
    public bool Mqa { get; init; }
    // Its address promised the device a rate and depth (Playback/Items.cs: a renderer's ".96000-24."): what a service
    // gives below them is converted to them, not passed on as it came (item 561b).
    public bool Promised { get; init; }
}

internal sealed class ZoneState
{
    public string State = "stopped";          // playing | loading | paused | stopped
    public string TrackUri = "";
    public long? TrackId;
    public double TrackNumber;                // 1-based; 0 for none
    public double QueueLength;
    public bool OnQueue;
    public double Position;                   // seconds, when it was read (At)
    public double Duration;
    public string Title = "", Artist = "", Album = "", ArtUri = "", StreamContent = "";
    public bool Shuffle;
    public string Loop = "disabled";          // disabled | loop | loop_one
    public double At;                         // ms, when read
    public double LoadingSince;               // ms, when it began loading this track (0: not known, At); item 417
    public double Since;                      // ms, when it came to this state (0: not known, At); item 417b
    // What the device itself names as playing (its TrackURI), as last read; "" where not read or not said (item 417b):
    // a Sonos on its TV input or another app, a renderer played by something else, isn't playing Mandarin's music.
    public string DeviceUri = "";
    public bool Unreachable;
    public Volume? VolumeValue;
    // The phone's own (phones.js report): its own list, its cover and album, the file's extension.
    public bool Local;
    public string? ImageKey;
    public string? AlbumOffset;
    public string LocalExt = "";
    public string Format = "original";        // original | opus | opus24
    public bool Dsp;
    public string? Usb;
    // A renderer's (players.js): what it is sent, and whether the device confirmed it.
    public SentInfo? Sent { get; set; }
    public string? Verified { get; set; }     // "yes" | "no" | null
    // What the device reports feeding its DAC (item 287): the signal path's last step, said as reported, nothing inferred.
    public Fed? Fed { get; set; }
    /* The format sent confirmed by the device, and the device saying the samples go untouched: the badge's tick. A
       device that says nothing of the samples has none (item 289). */
    public bool Confirmed => Verified == "yes" && Fed?.Untouched == true;
    // History's and the radio's marks, carried from one state to the next.
    public bool PlayedLogged, LowFired, ListenedLogged;   // ListenedLogged: heard for Listening History (item 552)

    /* blankState(volume): nothing playing. */
    public static ZoneState Blank(Volume? volume = null) => new() { At = Hub.Now(), VolumeValue = volume ?? new Volume(null, false) };

    public ZoneState Clone() => (ZoneState)MemberwiseClone();

    /*
     * A copy with `patch` made to it, stamped now; this one is left as it is. Hub.ApplyState compares the player's
     * next word with the state kept, so the one kept is never changed in place: a command's track written into it
     * was taken for the track already playing, and the last one's "played" kept (the track never in the history).
     * A new track (another address or place in the queue) starts with nothing played, scrobbled or said.
     */
    public ZoneState Patched(Action<ZoneState> patch)
    {
        var next = Clone();
        patch(next);
        if (next.TrackUri != TrackUri || next.TrackNumber != TrackNumber) next.PlayedLogged = next.LowFired = next.ListenedLogged = false;
        next.At = Hub.Now();
        next.LoadingSince = LoadingFrom(this, next);
        next.Since = SinceFrom(this, next);
        return next;
    }

    /*
     * When [next] began loading: [prev]'s start where it was loading the same track already, else now (its At); 0 where
     * it isn't loading. Hub.Holding counts a room loading for so long, not one that says TRANSITIONING at every read
     * (item 417): its At is the read's, never old.
     */
    public static double LoadingFrom(ZoneState prev, ZoneState next) => next.State != "loading" ? 0
        : prev.State == "loading" && prev.TrackUri == next.TrackUri && prev.LoadingSince > 0 ? prev.LoadingSince : next.At;

    /* When [next] came to its state: [prev]'s time where it was in it already, else now (its At); for what holds the Album Scanner (item 417b). */
    public static double SinceFrom(ZoneState prev, ZoneState next) => prev.State == next.State && prev.Since > 0 ? prev.Since : next.At;
}

/* One output as zones.js outputJson() gives it; volume null for a renderer whose volume is fixed on the device. */
internal sealed class OutputInfo
{
    public string OutputId = "", ZoneId = "", DisplayName = "", Model = "";
    public bool StereoPair, IsMuted;
    public double? VolumeValue;
    public double Step = 1;
    public bool VolumeShown = true;
    public List<string> CanGroupWith = [];
    public string ZoneName = "";              // outputs(): the zone's display name

    public JsonObject Json(bool withZoneName = false)
    {
        var o = new JsonObject
        {
            ["output_id"] = OutputId, ["zone_id"] = ZoneId, ["display_name"] = DisplayName, ["model"] = Model,
            ["stereo_pair"] = StereoPair, ["is_muted"] = IsMuted,
            ["volume"] = !VolumeShown ? null : new JsonObject
            {
                ["type"] = "number", ["min"] = 0, ["max"] = 100, ["step"] = Step,
                ["value"] = VolumeValue, ["soft_limit"] = VolumeLimit.SoftLimit(OutputId), ["is_muted"] = IsMuted
            },
            ["can_group_with_output_ids"] = new JsonArray(CanGroupWith.Select(x => (JsonNode)x).ToArray()),
            ["source_controls"] = new JsonArray()
        };
        if (withZoneName) o["zone_name"] = ZoneName;
        return o;
    }

    /* The three fields /api/zone-state's zone carries of each output (api-playback.js zoneJson). */
    public JsonObject Short() => new()
    {
        ["output_id"] = OutputId, ["display_name"] = DisplayName, ["is_muted"] = IsMuted,
        ["volume"] = !VolumeShown ? null : new JsonObject
        {
            ["type"] = "number", ["min"] = 0, ["max"] = 100, ["step"] = Step,
            ["value"] = VolumeValue, ["soft_limit"] = VolumeLimit.SoftLimit(OutputId), ["is_muted"] = IsMuted
        }
    };
}

/* A zone as zones.js zones() gives it, with its state and (a Sonos room's) group beside it. */
internal sealed class ZoneInfo
{
    public string ZoneId = "", DisplayName = "";
    public ZoneState State = ZoneState.Blank();
    public List<OutputInfo> Outputs = [];
    public bool IsPhone;
    public bool IsUpnp { get; set; }
    public bool IsLocal { get; set; }
    public string? DeviceId;
    public SonosGroup? Group { get; set; }

    public string Status => State.State;
    public JsonObject Settings => new() { ["shuffle"] = State.Shuffle, ["loop"] = State.Loop, ["auto_radio"] = false };
}

/* A Sonos group: its coordinator and its rooms (part 2 fills it; here for the name overlay's order). */
internal sealed class SonosGroup
{
    public string CoordinatorUid = "", CoordinatorName = "";
    public List<(string Uid, string Name)> Members = [];
}

/* One entry of a queue as zones.js queue() gives it: position 1-based. */
internal sealed class QueueEntry
{
    public double Position;
    public string Uri = "";
    public long? TrackId;
    public string Title = "", Artist = "", Album = "", ArtUri = "";
    public double Duration;
    public string? ImageKey;
}

internal sealed class QueueView
{
    public List<QueueEntry> Items = [];
    public double Total, Current;
}

/*
 * What a device reports feeding its DAC (item 287), from its own word: [By] who says it (Mandarin Bridge, Mandarin's
 * audio engine, the device's own API); [Kind] pcm, dop or dsd; the [Rate] and the [Bits] of the words the DAC is
 * opened at; for DSD its multiple; [Volume] how the level is set (fixed, dac, software) and its [Level]; [Untouched]
 * whether it says the samples go to the DAC unchanged (null where it doesn't say); [Matches] whether that is the
 * format sent (the same rate and kind, words wide enough for the samples).
 */
/* A renderer's word on what it plays, for one track ([Uri]): whether the format sent is confirmed ("yes" | "no"), and
   what it feeds its DAC. One object, so it is read whole. */
internal sealed record DeviceWord(string Uri, string Verified, Fed Fed);

internal sealed record Fed(string By, string Kind, double Rate, double Bits, double Dsd, string? Volume, double Level, bool? Untouched, bool Matches);
