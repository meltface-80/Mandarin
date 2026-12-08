// OsUpdates.cs — Mandarin OS on Settings → Updates (item 589): on a Mandarin OS box, its own update from Mandarin, in
// the app or on the page, at home or away (over Tailscale, signed in to Mandarin), as the system page's Check for
// update and Update and restart are at home.
//
//   GET  /api/update/os         { os, asks, version, available, state, progress, said, error, checked, last }: os
//                               false where this isn't Mandarin OS (no row); asks false where Mandarin OS is older than
//                               0.1.19 and can't be asked from here (updated once from its system page, it can)
//   POST /api/update/os/check   Mandarin OS asked to look for a newer version, answered once it has: { ok, os }
//   POST /api/update/os/apply   the newer version asked for, downloaded, written and started: { ok, os }, or 409
//                               { error, os } where one is under way or none was found
//
// Mandarin runs as its own user, so it asks Mandarin OS by a file, as Shut down does (PowerRoutes.cs): "check" or
// "apply" in /run/mandarin-os/update-request/request, which mandarin-os-update-request.path acts on as root
// (os/…/mandarin-os/update-request), writing what came of it beside it (answered). What Mandarin OS says of its update
// is what the system page reads (os_update.py): /run/mandarin-os/os-update.json, /data/MandarinOS/update-last.json.
//   MANDARIN_OS        set on Mandarin OS (/usr/lib/mandarin-os/environment)
//   MANDARIN_OS_ROOT   where its files are looked for (the tests' own folder); none: /
using System.Text.Json.Nodes;

namespace Mandarin.Server.Admin;

internal static class OsUpdates
{
    private static readonly SemaphoreSlim one = new(1, 1);
    // os-update's own states while it works (os_update.py BUSY).
    private static readonly string[] Busy = ["preparing", "downloading", "checking", "writing", "installing", "restarting"];

    private static bool OnOs => Environment.GetEnvironmentVariable("MANDARIN_OS") is { Length: > 0 };
    private static string Root => Environment.GetEnvironmentVariable("MANDARIN_OS_ROOT") ?? "";
    private static string At(string path) => Root + path;
    private static string RequestDir => At("/run/mandarin-os/update-request");

    /* How Mandarin OS's update stands, as its system page shows it; { os: false } where this isn't Mandarin OS. */
    public static JsonObject State()
    {
        if (!OnOs) return new JsonObject { ["os"] = false };
        var now = Read(At("/run/mandarin-os/os-update.json")) ?? [];
        string? Str(string k) => now[k] is JsonValue v && v.TryGetValue<string>(out var s) && s != "" ? s : null;
        var version = "";
        try { version = File.ReadAllText(At("/usr/lib/mandarin-os/VERSION")).Trim(); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* not said */ }
        return new JsonObject
        {
            ["os"] = true,
            ["asks"] = Directory.Exists(RequestDir),
            ["version"] = version,
            ["available"] = Str("available"),
            ["state"] = Str("state") ?? "idle",
            ["progress"] = now["progress"] is JsonValue p && p.TryGetValue<double>(out var n) ? n : null,
            ["said"] = Str("said") ?? "",
            ["error"] = Str("error") ?? "",
            ["checked"] = Str("checked") ?? "",
            ["last"] = Read(At("/data/MandarinOS/update-last.json"))
        };
    }

    private static JsonObject? Read(string file)
    {
        try { return JsonNode.Parse(File.ReadAllText(file)) as JsonObject; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Text.Json.JsonException) { return null; }
    }

    /*
     * Mandarin OS asked to [what] ("check" or "apply"), waited for until it has said what came of it ([wait] at most):
     * the status and the answer, the update as it then stands under "os".
     */
    public static async Task<(int Status, JsonObject Said)> Ask(string what, TimeSpan wait)
    {
        if (!OnOs) return (404, new JsonObject { ["error"] = "This isn't Mandarin OS", ["os"] = State() });
        if (!Directory.Exists(RequestDir))
            return (409, new JsonObject { ["error"] = "Mandarin OS updates from here from 0.1.19: update it once from its system page at home", ["os"] = State() });
        if (Busy.Contains(State()["state"]?.GetValue<string>()))
            return (409, new JsonObject { ["error"] = "Mandarin OS is being updated already", ["os"] = State() });
        if (!await one.WaitAsync(TimeSpan.Zero))
            return (409, new JsonObject { ["error"] = "Mandarin OS is being asked already", ["os"] = State() });
        try
        {
            var request = Path.Combine(RequestDir, "request");
            var answered = Path.Combine(RequestDir, "answered");
            try
            {
                File.Delete(answered);
                // Written beside it and moved into place: the path unit starts as the request appears, never half written.
                File.WriteAllText(request + ".new", what + "\n");
                File.Move(request + ".new", request, overwrite: true);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                Server.Log($"[update] couldn't ask Mandarin OS to {what}: {e.Message}");
                return (500, new JsonObject { ["error"] = "Mandarin OS couldn't be asked: " + e.Message, ["os"] = State() });
            }
            Server.Log($"[update] Mandarin OS asked to {what}");
            var until = DateTime.UtcNow + wait;
            while (!File.Exists(answered) && DateTime.UtcNow < until) await Task.Delay(250);
            string said;
            try { said = File.ReadAllText(answered).Trim(); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                try { File.Delete(request); } catch (Exception f) when (f is IOException or UnauthorizedAccessException) { /* taken just then */ }
                Server.Log($"[update] Mandarin OS didn't answer ({what})");
                return (504, new JsonObject { ["error"] = "Mandarin OS didn't answer", ["os"] = State() });
            }
            if (said.StartsWith("refused: ", StringComparison.Ordinal))
                return (409, new JsonObject { ["error"] = said["refused: ".Length..], ["os"] = State() });
            return (200, new JsonObject { ["ok"] = true, ["os"] = State() });
        }
        finally { one.Release(); }
    }
}
