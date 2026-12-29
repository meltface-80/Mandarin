// Engine.Hold.cs — how far ahead of the device the buffer is filled (item 724). For the server's own DAC it is filled
// whole (64 MB: minutes at CD rate), so a busy server never reaches it. A Mandarin Bridge is a transport for the
// stream the server makes, as a Roon endpoint is: it holds only --hold-s seconds (10), so it takes the stream no
// faster than its DAC plays it, and stops soon after the server does. The socket the stream comes in on is kept small
// too (HeldReceiveBuffer), so the kernel doesn't hold seconds more of it.
using System.Net.Http;
using System.Net.Sockets;

namespace Mandarin.Audio;

internal sealed partial class Engine
{
    /* The seconds of audio held ahead of the device (--hold-s); 0: as much as the buffer takes. Set before the first play. */
    public static double HoldSeconds { get; set; }

    // A held stream's socket receive buffer, in bytes (the kernel doubles it).
    private const int HeldReceiveBuffer = 256 << 10;

    private static readonly Lazy<HttpClient> http = new(() => new HttpClient(Handler()) { Timeout = Timeout.InfiniteTimeSpan });
    private static HttpClient Http => http.Value;

    private static SocketsHttpHandler Handler()
    {
        var h = new SocketsHttpHandler();
        if (HoldSeconds > 0)
            h.ConnectCallback = async (ctx, cancel) =>
            {
                var s = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true, ReceiveBufferSize = HeldReceiveBuffer };
                try { await s.ConnectAsync(ctx.DnsEndPoint, cancel).ConfigureAwait(false); return new NetworkStream(s, ownsSocket: true); }
                catch { s.Dispose(); throw; }
            };
        return h;
    }

    // The room the decoder may write into now (under the gate): the buffer's free room, within the hold where there is one.
    private long Room()
    {
        long free = Capacity - History - (writeBytes - readBytes);
        if (cutAt >= 0) free = Math.Min(free, cutAt - writeBytes);   // reading on to a cut: no further (Engine.Cut.cs)
        if (HoldSeconds <= 0 || marks.Count == 0) return free;
        var m = marks[^1];
        return Math.Min(free, (long)(HoldSeconds * 4 * m.Channels * m.Rate) - (writeBytes - playedBytes));
    }
}
