// TidalApi.Pkce.cs — signing in to Tidal for hi-res (item 561): OAuth's authorisation code with PKCE, as python-tidal's
// login_pkce does it. A sign-in by the link and code (the device flow, TidalApi.cs) is Tidal's to a client it answers
// at CD quality at most: every hi-res ask came back LOSSLESS. Tidal's hi-res FLAC (to 24/192, in MPEG-DASH) is for
// the client Tidal's Android app signs in as, and that one Tidal takes only this way: the person signs in on
// login.tidal.com, Tidal sends the browser on to tidal.com/android/login/auth?code=… (a page meant for the app, which
// shows an error), and the address pasted back here is exchanged for the tokens. Refreshed with the same client.
using System.Security.Cryptography;
using System.Text;
using Mandarin.Server.Scan;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Services;

using static ServiceHttp;
using Js = Mandarin.Server.Tags.Js;

internal sealed partial class TidalApi
{
    public const string Login = "https://login.tidal.com/authorize";
    public const string Redirect = "https://tidal.com/android/login/auth";
    public static string LoginUrl => Login;
    private const string PkceScope = "r_usr+w_usr+w_sub";
    // The client of Tidal's Android app, as python-tidal carries it (Config.client_id_pkce, client_secret_pkce).
    private const string PkceBlob = "$WyI2QkRTUmRwSzlocUVCVGdV$.$IiwieGV1UG1ZN25icFo5SUli$.$TEFjUTkzc2hrYTFWTmhlVUFx$.$TjZJY3N6alRHOD0iXQ$";

    /* The hi-res client's id and secret. */
    public static (string ClientId, string Secret) PkceCredentials()
    {
        var text = Encoding.UTF8.GetString(Convert.FromBase64String(Pad(PkceBlob.Replace("$", "").Replace(".", ""))));
        var pair = JsJson.Parse(text) as List<object?> ?? throw new InvalidOperationException("Tidal's hi-res credentials unreadable");
        return (Js.Str(pair[0]), Js.Str(pair[1]));
    }

    private static string Pad(string b64) => b64 + new string('=', (4 - b64.Length % 4) % 4);

    /* A sign-in for hi-res begun: the address to sign in at, and what the exchange needs of it later. */
    public sealed record PkceStart(string Url, string Verifier, string UniqueKey);

    /* Base64 for addresses, without its padding, as python-tidal makes the verifier and the challenge. */
    private static string Url64(byte[] b) => Convert.ToBase64String(b).Replace('+', '-').Replace('/', '_').TrimEnd('=');

    public PkceStart BeginPkce()
    {
        var verifier = Url64(RandomNumberGenerator.GetBytes(32));
        var challenge = Url64(SHA256.HashData(Encoding.UTF8.GetBytes(verifier)));
        var key = Convert.ToHexString(RandomNumberGenerator.GetBytes(8)).ToLowerInvariant();
        var q = new (string, string)[]
        {
            ("response_type", "code"), ("redirect_uri", Redirect), ("client_id", PkceCredentials().ClientId), ("lang", "EN"), ("appMode", "android"),
            ("client_unique_key", key), ("code_challenge", challenge), ("code_challenge_method", "S256"), ("restrict_signup", "true"),
        };
        return new PkceStart(LoginUrl + "?" + string.Join("&", q.Select(x => Form(x.Item1) + "=" + Form(x.Item2))), verifier, key);
    }

    /* The code in the address Tidal sent the browser on to after the sign-in; null where it carries none. */
    public static string? CodeIn(string pasted)
    {
        if (!Uri.TryCreate(pasted.Trim(), UriKind.Absolute, out var u) || u.Scheme != "https") return null;
        foreach (var part in u.Query.TrimStart('?').Split('&'))
        {
            var kv = part.Split('=', 2);
            if (kv.Length == 2 && kv[0] == "code" && kv[1].Length > 0) return Uri.UnescapeDataString(kv[1]);
        }
        return null;
    }

    /* The tokens for the address pasted back: the code exchanged, with the verifier that began it; refused in Tidal's words. */
    public async Task<JsObj> FinishPkce(string pasted, PkceStart start)
    {
        var code = CodeIn(pasted) ?? throw new ServiceError("That isn't the address Tidal showed after signing in: it has no code in it", 400);
        var (status, j) = await PkcePost(("code", code), ("client_id", PkceCredentials().ClientId), ("grant_type", "authorization_code"),
            ("redirect_uri", Redirect), ("scope", PkceScope), ("code_verifier", start.Verifier), ("client_unique_key", start.UniqueKey));
        if (!Js.Truthy(P(j, "access_token")))
            throw new ServiceError(Js.Str(Or(Or(P(j, "error_description"), P(j, "error")), $"Tidal answered {status}")), status is 400 or 401 ? 401 : 502);
        var t = TokensOf(j);
        t["pkce"] = true;
        return t;
    }

    /* A token refreshed for the hi-res client: its id and secret in the form, as python-tidal's token_refresh. */
    private Task<(int Status, object? Json)> PkceRefresh(string refresh)
    {
        var (id, secret) = PkceCredentials();
        return PkcePost(("grant_type", "refresh_token"), ("refresh_token", refresh), ("client_id", id), ("client_secret", secret));
    }

    private async Task<(int Status, object? Json)> PkcePost(params (string Key, string Value)[] prms)
    {
        var body = string.Join("&", prms.Select(x => Form(x.Item1) + "=" + Form(x.Item2)));
        var (status, text) = await ServiceHttp.Send("POST", AuthUrl + "/v1/oauth2/token", [], body, "application/x-www-form-urlencoded", 15000);
        return (status, Or(ParseOrNull(text), new JsObj()));
    }
}
