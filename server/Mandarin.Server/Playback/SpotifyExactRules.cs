// SpotifyExactRules.cs — a Spotify track's samples kept as Spotify has them and proved (bug list item 596; RulesCommand's
// "spotifyexact"), for the tests: what Connect/SoloistExact.cs makes of samples as a sound server writes them, what its
// proof says of them, and the signal path's word on the track (SignalPath.Spotify.cs) as it would be sent.
using Mandarin.Server.Connect;
using Mandarin.Server.Tags;
using TJs = Mandarin.Server.Tags.Js;

namespace Mandarin.Server.Playback;

internal static class SpotifyExactRules
{
    /*
     * { samples: [s32 …] (interleaved stereo), times?, sent: [rate, bits, gain] } → { snapped: [s32 …], says, source:
     * [quality, detail], as_came }: the samples snapped as a track's making snaps them; the proof of the samples played
     * [times] over (once by default) as a track's making proves them, kept for track "rules"; and the signal path's
     * source step and whether its output is as it came, for that track sent at [sent].
     */
    public static JsObj Run(JsObj job)
    {
        var samples = (job["samples"] as List<object?> ?? []).Select(v => (int)(long)TJs.ToNumber(v)).ToArray();
        var bytes = new byte[samples.Length * 4];
        Buffer.BlockCopy(samples, 0, bytes, 0, bytes.Length);
        var proof = SoloistExact.Proving("rules");
        for (var i = job["times"] is double t ? (int)t : 1; i > 0; i--) proof.See(bytes);
        SoloistExact.Snap(bytes);
        var snapped = new int[samples.Length];
        Buffer.BlockCopy(bytes, 0, snapped, 0, bytes.Length);
        var sent = job["sent"] as List<object?> ?? [];
        double At(int i) => i < sent.Count ? TJs.ToNumber(sent[i]) : 0;
        var track = new PlayTrack { Path = "spotify://track/rules", Codec = "flac", Container = "flac", SampleRate = 44100, Bits = 24, Channels = 2, Lossless = true };
        var s = new SentInfo(true, At(0), At(1), 0, false, 0, "flac", "audio/flac") { Gain = At(2) };
        var source = SignalPath.Source(track, false);
        return new JsObj
        {
            ["snapped"] = snapped.Select(v => (object?)(double)v).ToList(),
            ["says"] = proof.Says(),
            ["source"] = new List<object?> { (string?)source["quality"], (string?)source["detail"] },
            ["as_came"] = SignalPath.SpotifyAsCame(track, s),
        };
    }
}
