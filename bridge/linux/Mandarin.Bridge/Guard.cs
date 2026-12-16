// Guard.cs — the Bridge's port has no sign-in (a Raspberry Pi just flashed has no Mandarin to sign in to), so what may
// change it is kept to what Mandarin and the Bridge's own page send (item 352). A web page open in a browser on the home
// network could send a plain form's POST to it without the browser asking first: the Bridge took any body as JSON, so
// such a page could rename it, change its DAC, move a Pi to another Wi-Fi network (item 637: a Pi has none now) or have it
// install an older release.
// Now a POST is taken only as application/json (which a page on another site can't send without the browser asking
// first, and the Bridge never says yes), and only from its own page where the browser names where it comes from
// (Origin). Mandarin's server and the Bridge's page send both already. An update is never to an older release (Update.cs),
// and onto dev's builds only for the Mandarin it is played by (item 637).
namespace Mandarin.Bridge;

internal static class Guard
{
    /* Why request [r] may not change anything; null where it may (anything but a POST may: GETs change nothing). */
    public static string? Refused(Http.Request r)
    {
        if (r.Method != "POST") return null;
        var type = (r.Header("content-type") ?? "").Split(';')[0].Trim();
        if (!type.Equals("application/json", StringComparison.OrdinalIgnoreCase) && !type.EndsWith("+json", StringComparison.OrdinalIgnoreCase))
            return "only JSON (application/json) is taken";
        var origin = r.Header("origin");
        if (string.IsNullOrEmpty(origin)) return null;   // not a browser's page: Mandarin's server, curl
        if (!Uri.TryCreate(origin, UriKind.Absolute, out var o)) return "from another site";
        var host = r.Header("host") ?? "";
        // A site's page pointing its own name at the Bridge (DNS rebinding) is its own origin there: a browser's ask is
        // taken only under a name a home uses, as Mandarin's server takes one (item 172).
        if (!HomeName(host)) return "asked for under another site's name";
        var own = o.IsDefaultPort ? o.Host : o.Host + ":" + o.Port;
        return own.Equals(host, StringComparison.OrdinalIgnoreCase) || o.Host.Equals(host, StringComparison.OrdinalIgnoreCase) && o.IsDefaultPort ? null : "from another site";
    }

    private static readonly string[] HomeSuffixes = [".local", ".lan", ".home", ".home.arpa", ".internal", ".localdomain", ".localhost", ".ts.net"];

    /* Whether [host] (a Host header, its port and all) is a name a home uses: an address, localhost, a bare name, or
       one under a home's suffix (Mandarin's server's Auth.HomeName); never a site's. */
    public static bool HomeName(string host)
    {
        var h = host.Trim().ToLowerInvariant();
        if (h.StartsWith('[')) return true;   // an IPv6 address
        if (h.LastIndexOf(':') is var colon and > 0) h = h[..colon];
        h = h.TrimEnd('.');
        if (h.Length == 0) return false;
        if (System.Net.IPAddress.TryParse(h, out _) || !h.Contains('.')) return true;
        return HomeSuffixes.Any(s => h.EndsWith(s, StringComparison.Ordinal));
    }

    /*
     * Why request [r] may not move this Bridge onto dev's builds (test-bridge, item 637); null where it may: only the
     * Mandarin it is played by ([server], its SlimProto connection's), or this computer itself. Its port has no sign-in,
     * and any device on the home network could put a Bridge on a release onto dev's builds; a test build of Mandarin's
     * server moves its Bridges onto them (the server's BridgeUpdates.cs). Its page has no way to ask, so none is kept.
     */
    public static string? NotDev(Http.Request r, System.Net.IPAddress? server)
    {
        static System.Net.IPAddress Plain(System.Net.IPAddress a) => a.IsIPv4MappedToIPv6 ? a.MapToIPv4() : a;
        if (System.Net.IPAddress.TryParse(r.From, out var from) && (System.Net.IPAddress.IsLoopback(Plain(from)) || server != null && Plain(from).Equals(Plain(server))))
            return null;
        return "dev's builds are taken only from the Mandarin it plays for";
    }

    /* Whether release [tag] ("mandarin-bridge-v0.3.2") is older than [running] ("0.3.2"); test-bridge, and a version not read, never are. */
    public static bool Older(string tag, string running)
    {
        const string prefix = "mandarin-bridge-v";
        if (!tag.StartsWith(prefix, StringComparison.Ordinal)) return false;
        static Version? Read(string v) => Version.TryParse(v.Split('-', '+')[0], out var x) ? x : null;
        return Read(tag[prefix.Length..]) is { } t && Read(running) is { } r && t < r;
    }
}
