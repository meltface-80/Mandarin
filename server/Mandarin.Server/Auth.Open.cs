// Auth.Open.cs — Mandarin without an account (bug list item 161, v1.1.8).
//
// A TV showing the shelf or the wall has no easy way to type a username and a
// password. So asking for a sign-in is a choice: a new install can be used
// without an account ("Use without an account" on the setup page), and an
// existing one can stop asking (Settings → Account, Ask for a sign-in). An
// install that already has an account keeps asking until it is switched off.
//
// With the sign-in off, anything on the home network or on the owner's own
// Tailscale network is let in; from anywhere else (a port forwarded to the
// internet) a sign-in is still needed, and with no account there is none to
// give. Each browser and app is still a device of its own, made without a
// password, so phone zones, the devices list and Sign out keep working:
// a browser opening a page is given its cookie there and then; the Android
// app asks for its token (/api/auth/join).
//
// Item 172 made it safe: what is let in by its address must be asked for as
// the owner's own page or app asks (Auth.Asked.cs); a device made without a
// password is good on the home network and the tailnet only (devices.joined,
// read in DeviceOf); and a browser that keeps no cookies is given the same
// device again for an hour, not a new one on every page it opens.
using System.Collections.Concurrent;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Auth
{
    private const string OpenKey = "openAccess";

    /* Whether the sign-in is off: the setting, false until it is switched off. */
    public static bool OpenMode(SqliteConnection c) => Db.Setting(c, OpenKey) is JsonValue v && v.TryGetValue<bool>(out var b) && b;

    /* The owner's own network away from home: Tailscale's addresses (100.64.0.0/10, fd7a:115c:a1e0::/48), and where the
       built-in engine says which are the owner's own nodes, only those (item 370: Admin/Tailscale.Own.cs). */
    public static bool IsTailnet(string ip)
    {
        var a = ip ?? "";
        if (a.StartsWith("::ffff:", StringComparison.Ordinal)) a = a[7..];
        if (!InTailnetRange(a)) return false;
        return Jobs.Tailscale?.OwnIps() is not { } own || own.Contains(a.ToLowerInvariant());
    }

    private static bool InTailnetRange(string a)
    {
        if (a.StartsWith("fd7a:115c:a1e0:", StringComparison.OrdinalIgnoreCase)) return true;
        var parts = a.Split('.');
        if (parts.Length != 4 || !parts.All(p => p.Length is > 0 and <= 3 && p.All(char.IsAsciiDigit))) return false;
        int x = int.Parse(parts[0], System.Globalization.CultureInfo.InvariantCulture), y = int.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture);
        return x == 100 && y >= 64 && y <= 127;
    }

    /* The home network or the tailnet: where the sign-in off lets anything in, and a device made without a password works. */
    public static bool HomeOrTailnet(string ip) => IsLocal(ip) || IsTailnet(ip);

    /* The sign-in is off, and this request comes from the home network or the tailnet, asked for as at home (Auth.Asked.cs). */
    public static bool OpenHere(HttpContext ctx, SqliteConnection c) => HomeOrTailnet(ClientIp(ctx)) && OpenMode(c) && NotAsHome(ctx) == null;

    /* Let in: a signed-in device, or anything the sign-in being off lets in. For the media routes' own look (Streams.cs, Images.cs). */
    public static bool Through(HttpContext ctx, SqliteConnection c) => DeviceOf(ctx, c) != null || OpenHere(ctx, c);

    // The gate's word on a request with no device: let in when the sign-in is
    // off here; a browser opening a page is made a device as it comes in. One
    // from home not asked for as at home: why, for the gate (OpenRefused).
    private static bool OpenIn(HttpContext ctx, SqliteConnection c)
    {
        if (!HomeOrTailnet(ClientIp(ctx)) || !OpenMode(c)) return false;
        if (NotAsHome(ctx) is { } why) { ctx.Items[OpenRefused] = why; return false; }
        if (OpensPage(ctx)) Welcome(ctx, c);
        return true;
    }

    // A browser opening a page itself, not a page's script asking for HTML
    // (Sec-Fetch-Dest, sent over https and to localhost: document, or none).
    private static bool OpensPage(HttpContext ctx)
    {
        var p = ctx.Request.Path.Value ?? "/";
        if (ctx.Request.Method != "GET" || p.StartsWith("/api/", StringComparison.Ordinal) || IsMedia(p)
            || !ctx.Request.Headers.Accept.ToString().Contains("text/html", StringComparison.OrdinalIgnoreCase)) return false;
        var dest = ctx.Request.Headers["Sec-Fetch-Dest"].ToString();
        return dest.Length == 0 || dest.Equals("document", StringComparison.OrdinalIgnoreCase);
    }

    // The devices made for a page opened, by address and browser: a browser
    // that keeps no cookies is given the same one again while it keeps coming
    // within the hour, not a device for every page. Memory only.
    private sealed record Made(string Token, Device Device, long At);
    private static readonly ConcurrentDictionary<string, Made> madeFor = new();
    private const long MadeForMs = 60 * 60 * 1000;
    private const int MostJoined = 100;

    private static void Welcome(HttpContext ctx, SqliteConnection c)
    {
        var key = ClientIp(ctx) + "\n" + ctx.Request.Headers.UserAgent.ToString();
        var now = Now;
        if (madeFor.TryGetValue(key, out var m) && now - m.At < MadeForMs && Has(c, m.Device.Id))
        {
            SetCookie(ctx, m.Token, true);
            ctx.Items["device"] = m.Device;
            madeFor[key] = m with { At = now };
            return;
        }
        var (token, _) = Join(ctx, c, new JsonObject(), cookie: true);
        if (madeFor.Count >= 1000)
        {
            foreach (var kv in madeFor) if (now - kv.Value.At >= MadeForMs) madeFor.TryRemove(kv.Key, out _);
            if (madeFor.Count >= 1000) madeFor.Clear();
        }
        madeFor[key] = new Made(token, (Device)ctx.Items["device"]!, now);
    }

    private static bool Has(SqliteConnection c, string id)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT 1 FROM devices WHERE id = $id";
        cmd.Parameters.AddWithValue("$id", id);
        return cmd.ExecuteScalar() != null;
    }

    // A device made without a password (devices.joined): its cookie set, or its token handed back.
    private static (string token, JsonObject device) Join(HttpContext ctx, SqliteConnection c, JsonObject b, bool cookie)
    {
        var (token, device) = IssueDevice(ctx, c, b);
        using (var cmd = c.CreateCommand())
        {
            // No more than [MostJoined] of them: past it, the one used longest ago let go (item 642), let in again as it comes.
            cmd.CommandText = "UPDATE devices SET joined = 1 WHERE id = $id; " +
                "DELETE FROM devices WHERE joined = 1 AND id NOT IN (SELECT id FROM devices WHERE joined = 1 ORDER BY last_seen DESC, created_at DESC LIMIT $most)";
            cmd.Parameters.AddWithValue("$id", Js.Str(device["id"]));
            cmd.Parameters.AddWithValue("$most", MostJoined);
            cmd.ExecuteNonQuery();
        }
        if (cookie) SetCookie(ctx, token, true);
        ctx.Items["device"] = new Device(Js.Str(device["id"]), Js.Str(device["name"]), Js.Str(device["kind"]), Now);
        return (token, device);
    }

    private static void SetOpen(SqliteConnection c, bool on) => Playback.QueueStore.SetSetting(c, OpenKey, JsonValue.Create(on));

    /* The account made: a sign-in asked for again, those let in without a password signed out (item 636). */
    private static void AskAgain(SqliteConnection c)
    {
        SetOpen(c, false);
        SignOutJoined(c, "the account made");
    }

    /*
     * The sign-in asked for again (switched on, or the account made): every device let in without a password signed
     * out, the one asking too, each to sign in with the password (item 636). Those signed in with it are untouched.
     */
    private static int SignOutJoined(SqliteConnection c, string why)
    {
        var ids = new List<string>();
        using (var q = c.CreateCommand())
        {
            q.CommandText = "SELECT id FROM devices WHERE joined = 1";
            using var r = q.ExecuteReader();
            while (r.Read()) ids.Add(r.GetString(0));
        }
        foreach (var id in ids) Drop(c, id);
        madeFor.Clear();
        if (ids.Count > 0) Server.Log($"[auth] {ids.Count} device(s) let in without a password signed out: {why}");
        return ids.Count;
    }

    // ------------------------------------------------------------ the routes

    public static void MapOpen(WebApplication app)
    {
        app.MapMethods("/api/auth/status", Http.GetOrHead, (HttpContext ctx) =>
        {
            using var c = Db.Open();
            var acct = GetAccount(c);
            var dev = DeviceOf(ctx, c);
            bool open = OpenMode(c);
            return Json(ctx, 200, new JsonObject
            {
                ["setup_required"] = acct == null,
                // How this server is installed: the page says how to reset a forgotten password for it (item 389).
                ["install"] = LogHeader.InstallKey(),
                ["can_setup"] = acct == null && IsLocal(ClientIp(ctx)),
                ["away"] = IsAway(ctx),
                ["signed_in"] = dev != null,
                ["username"] = dev != null ? acct?.Username : null,
                ["device"] = dev != null ? new JsonObject { ["id"] = dev.Id, ["name"] = dev.Name, ["kind"] = dev.Kind } : null,
                // The sign-in off (item 161): "open", and whether it lets this caller in ("open_here").
                ["open"] = open,
                ["open_here"] = open && OpenHere(ctx, c)
            });
        });

        // This browser or app made a device, no password asked: only while the sign-in is off, and only here.
        app.MapPost("/api/auth/join", async (HttpContext ctx) =>
        {
            var b = await Body(ctx);
            if (b == null) return;
            using var c = Db.Open();
            if (!OpenHere(ctx, c)) { await Json(ctx, 403, new JsonObject { ["error"] = "Sign in to Mandarin", ["sign_in_required"] = true }); return; }
            await Joined(ctx, c, b);
        });

        // Ask for a sign-in, or not (Settings → Account; the setup page's "Use without an account").
        app.MapPost("/api/auth/open", async (HttpContext ctx) =>
        {
            var b = await Body(ctx);
            if (b == null) return;
            bool on = Js.Truthy(b["open"]);
            using var c = Db.Open();
            var acct = GetAccount(c);
            var dev = DeviceOf(ctx, c);
            // Asked for by another site's page, or under another site's name: never (item 172).
            if (dev == null && NotAsHome(ctx) is { } why) { await Error(ctx, 403, why); return; }
            if (acct == null && !on) { await Error(ctx, 409, "Create the account first: a sign-in needs one"); return; }
            // No account yet: from the home network, as the account itself would be made.
            if (acct == null && !IsLocal(ClientIp(ctx)) && !OpenHere(ctx, c)) { await Error(ctx, 403, "Set up Mandarin from a device on your home network"); return; }
            if (acct != null && dev == null && !OpenHere(ctx, c)) { await Json(ctx, 401, new JsonObject { ["error"] = "Sign in to Mandarin", ["sign_in_required"] = true }); return; }
            // Switched off by a device: the password proved again first (Auth.Again.cs, item 642).
            if (on && dev != null && !OpenMode(c) && !ProvedAgain(ctx, c)) { await PasswordFirst(ctx); return; }
            SetOpen(c, on);
            Server.Log(on ? $"[auth] sign-in switched off from {ClientIp(ctx)}" : $"[auth] sign-in switched on from {ClientIp(ctx)}");
            if (dev == null && on) { await Joined(ctx, c, b); return; }
            var o = new JsonObject { ["ok"] = true, ["open"] = on };
            if (!on && SignOutJoined(c, "the sign-in switched on") > 0 && dev != null && !Has(c, dev.Id)) o["signed_out"] = true;
            await Json(ctx, 200, o);
        });
    }

    private static Task Joined(HttpContext ctx, SqliteConnection c, JsonObject b)
    {
        bool wantToken = Js.Truthy(b["want_token"]);
        var (token, device) = Join(ctx, c, b, cookie: !wantToken);
        var o = new JsonObject { ["ok"] = true, ["open"] = true, ["device"] = device };
        if (wantToken) o["token"] = token;
        return Json(ctx, 200, o);
    }
}
