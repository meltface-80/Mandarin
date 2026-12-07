// TidalHiRes.cs — signing in to Tidal for hi-res, Settings' side (item 561; Tidal's calls in TidalApi.Pkce.cs):
//
//   POST /api/settings/tidal/signin { hires: true }   the address to sign in at (pending.url, pending.hires), kept 15 minutes
//   POST /api/settings/tidal/signin { url }           the address Tidal showed after signing in: signed in, for hi-res
//   POST /api/settings/tidal/signin                    as before: the link and the code (CD quality at most)
//
// Signed in already by the link and code, the hi-res sign-in can still be made: the account is the same, the tokens
// are the hi-res client's from then on (state: hires_signin).
using Mandarin.Server.Tags;

namespace Mandarin.Server.Services;

using static ServiceHttp;
using Js = Mandarin.Server.Tags.Js;

internal sealed partial class TidalCatalogue
{
    private const double HiResSignInMs = 15 * 60 * 1000;
    private TidalApi.PkceStart? hiresPending;
    private double hiresPendingUntil;

    /* What a sign-in asked of Settings is (the route's body): finished with an address, begun for hi-res, or by the link and code. */
    public Task<JsObj> SignInAsked(object? body)
    {
        if (Field(body, "url") is string pasted && pasted.Length > 0) return FinishHiResSignIn(pasted);
        if (Js.Truthy(Field(body, "hires"))) return Task.FromResult(BeginHiResSignIn());
        return BeginSignIn();
    }

    private static object? Field(object? o, string k) => o is JsObj j && j.Has(k) ? j[k] : null;

    /* A sign-in for hi-res begun: the address to sign in at, on the state. */
    public JsObj BeginHiResSignIn()
    {
        var start = Api.BeginPkce();
        CancelSignIn();   // a sign-in by the link and code under way let go: one at a time
        lock (signInGate) { hiresPending = start; hiresPendingUntil = NowMs() + HiResSignInMs; }
        Server.Log("[tidal] hi-res sign-in begun on login.tidal.com");
        return Status();
    }

    /* The address pasted back: the tokens of the hi-res client, kept, and the account as a sign-in keeps it. */
    public async Task<JsObj> FinishHiResSignIn(string pasted)
    {
        TidalApi.PkceStart? start;
        lock (signInGate) start = hiresPending != null && NowMs() < hiresPendingUntil ? hiresPending : null;
        if (start == null) throw new ServiceError("The hi-res sign-in has expired — begin it again", 410);
        var t = await Api.FinishPkce(pasted, start);
        lock (signInGate) hiresPending = null;
        return await FinishSignIn(t);   // the account kept anew, the link-and-code one's tokens replaced
    }

    /* The hi-res sign-in under way and whether the account is signed in for hi-res, on the state. */
    private void HiResStatus(JsObj o)
    {
        // Under way while signed out: the sign-in the page shows (no code to type: the address to paste back instead).
        lock (signInGate)
            if (hiresPending != null && NowMs() < hiresPendingUntil)
            {
                o["pending_hires"] = Obj(("url", hiresPending.Url), ("expires_at", hiresPendingUntil));   // signed in by a link and a code too
                if (!Js.Truthy(o["connected"])) o["pending"] = Obj(("url", hiresPending.Url), ("code", ""), ("hires", true), ("expires_at", hiresPendingUntil), ("error", null));
            }
        o["hires_signin"] = HiResSignedIn();
    }

    /* Signed in for hi-res (the hi-res client's tokens): only then is hi-res asked of Tidal. */
    private bool HiResSignedIn() => Connected() && Js.Truthy(P(P(Account(), "token"), "pkce"));

    /* Signed in for hi-res, a tier of its own: what was made for a sign-in by the link and code (CD) isn't kept for it. */
    protected override double TierMore() => HiResSignedIn() ? 10 : 0;
}

internal abstract partial class Catalogue
{
    /* What else names a service's made streams beside its quality setting (none, but Tidal's hi-res sign-in). */
    protected virtual double TierMore() => 0;
}
