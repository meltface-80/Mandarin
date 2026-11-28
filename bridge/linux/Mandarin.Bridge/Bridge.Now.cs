// Bridge.Now.cs — what the Now Playing screen shows (item 546: NowScreen.cs, /api/now): the track as Mandarin said it
// (title, artist, album, cover, length), where in it, and how it goes out: the stream's depth and rate (Mandarin's
// continuous PCM says them on its address), the channels the output is open at (5.1 on HDMI) and the output's name.
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Bridge;

internal sealed partial class Bridge
{
    [GeneratedRegex(@"#pcm=s(\d+)(?:le|be):(\d+):(\d)$")]
    private static partial Regex PcmOf();

    private JsonObject NowJson()
    {
        var c = slim.Current;
        var d = Dac;
        var pcm = c != null ? PcmOf().Match(c.Uri) : Match.Empty;
        var now = player.Now();
        return new JsonObject
        {
            ["name"] = store.Name,
            ["state"] = slim.TransportState() switch { "PLAYING" or "TRANSITIONING" => "playing", "PAUSED_PLAYBACK" => "paused", _ => "idle" },
            ["title"] = c?.Title, ["artist"] = c?.Artist, ["album"] = c?.Album, ["art"] = c is { Art.Length: > 0 } ? c.Art : null,
            ["seconds"] = Math.Round(player.Seconds, 1), ["duration"] = c is { Duration: > 0 } ? Math.Round(c.Duration, 1) : null,
            ["bits"] = pcm.Success ? int.Parse(pcm.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture) : null,
            ["rate"] = now?.Rate, ["kind"] = now?.Kind, ["dsd"] = now is { Dsd: > 0 } n ? n.Dsd : null,
            ["channels"] = player.Channels > 0 ? player.Channels : null,
            ["output"] = d?.Name, ["hdmi"] = d?.Hdmi != null,
            ["mandarin"] = slim.Server != null,
        };
    }
}
