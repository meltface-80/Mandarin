// SlimRenderer.cs — a SlimProto player answering as a renderer does (bug list item 312), so that the queue, Next and
// Back, the volume and Now playing go to it as they go to a UPnP renderer (Renderers/Players.cs): the track set,
// the next, Play, Pause and Stop said in SlimProto (SlimPlayer.cs); its state and position in AVTransport's words.
using Mandarin.Server.Playback;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Renderers.Slim;

internal sealed class SlimRenderer(string id, string name, Func<string, SlimPlayer?> connected, Func<string, SlimPlayer?>? known = null) : IRenderer
{
    public string Name { get; } = name;

    /* The player, connected; a refusal where it isn't (it has gone from the network, or not yet come back). */
    private SlimPlayer Player => connected(id) ?? throw new RendererError($"{Name} is not connected", double.NaN);

    public Task Play() { Player.Play(); return Task.CompletedTask; }
    /* The player, or a Mandarin Bridge gone from the network (item 736): paused or stopped while it is away, it is so when
       it is back, told nothing until then. */
    private SlimPlayer PlayerOrAway => connected(id) ?? (known?.Invoke(id) is { Runs: not null } away ? away : Player);

    public Task Pause() { PlayerOrAway.Pause(); return Task.CompletedTask; }
    public Task Stop() { PlayerOrAway.Stop(); return Task.CompletedTask; }
    /* A seek: the track fetched again from there (SlimPlayer.SeekTime); DSD sent as it is can't be begun part-way, but
       its bits in a run can (item 726: SlimRuns.Dsd.cs). */
    public Task SeekTime(double seconds)
    {
        var p = Player;
        var path = Uri.TryCreate(p.Position.Uri, UriKind.Absolute, out var u) ? u.AbsolutePath : "";
        if ((path.EndsWith(".orig.dsf", StringComparison.OrdinalIgnoreCase) || path.EndsWith(".orig.dff", StringComparison.OrdinalIgnoreCase)) && p.Runs?.HeardDsd != true)
            throw new RendererError($"{Name} can't seek in a DSD file sent as it is", double.NaN);
        p.SeekTime(seconds);
        return Task.CompletedTask;
    }
    public Task SetUri(string uri, string meta = "") { Player.SetUri(uri, meta); return Task.CompletedTask; }
    public Task SetNextUri(string uri, string meta = "") { Player.SetNextUri(uri, meta); return Task.CompletedTask; }
    /* Whether it reads each track as a stream as it is made: connected, taking Mandarin's continuous PCM (item 595). */
    public bool ReadsAsMade => connected(id)?.Runs != null;

    public Task<JsObj> GetTransportInfo() =>
        Task.FromResult(Jv.Obj(("CurrentTransportState", Player.State), ("CurrentTransportStatus", "OK"), ("CurrentSpeed", "1")));

    /* The track playing and how far in; its length is the queue's own (a player says none). */
    public Task<JsObj> GetPositionInfo()
    {
        var (uri, seconds) = Player.Position;
        return Task.FromResult(Jv.Obj(("Track", uri.Length > 0 ? "1" : "0"), ("TrackURI", uri), ("TrackMetaData", ""),
            ("RelTime", Mpd.Hms(seconds)), ("TrackDuration", "0:00:00")));
    }

    public Task<double> GetVolume() => Task.FromResult(Player.Volume);
    public Task SetVolume(double v) { Player.SetVolume(v); return Task.CompletedTask; }
    public Task<bool> GetMute() => Task.FromResult(Player.Muted);
    public Task SetMute(bool m) { Player.SetMute(m); return Task.CompletedTask; }

    /* What went wrong, said by the player (a track it couldn't play). */
    public Exception? TakeError() => connected(id)?.TakeError() is { } e ? new RendererError(e, double.NaN) : null;
}
