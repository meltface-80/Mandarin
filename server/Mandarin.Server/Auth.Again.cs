// Auth.Again.cs — the password asked again (item 642) before what would open Mandarin up or carry its keys away: the
// sign-in switched off (anything at home and on the tailnet let in), and a backup downloaded (it carries the services'
// tokens unless sealed). A device's token alone, taken from a lost phone say, did either. Now the device that asks has
// proved the password in the five minutes before (POST /api/auth/verify with "purpose": "reauth", as a password change
// has it). With no account there is no password to ask, and nothing is.
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Auth
{
    /* Whether [ctx]'s device proved the password lately, or there is none to prove (no account yet). */
    public static bool ProvedAgain(HttpContext ctx, SqliteConnection c) =>
        GetAccount(c) == null || DeviceOf(ctx, c) is { } dev && reauthed.GetValueOrDefault(dev.Id) > Now;

    /* The answer where it hasn't: 403, saying so, for the page and the app to ask for it. */
    public static Task PasswordFirst(HttpContext ctx) =>
        Json(ctx, 403, new JsonObject { ["error"] = "Enter your password first", ["reauth_required"] = true });
}
