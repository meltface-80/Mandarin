using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// Mandarin has no page (item 652): it is used from its Android app alone. A browser at its address gets one
/// line saying so, open and typed as plain text; the page's files, Shelf's and the wall display's pages, the
/// sign-in page and the deep links the page opened are not there, signed in or not. /api/health stays open
/// (Mandarin OS's system page asks it), and an /api/ address that isn't one is said as JSON.
/// </summary>
public sealed class NoPageTests
{
    [Test]
    public async Task A_browser_is_told_to_use_the_app_and_nothing_of_the_page_is_there()
    {
        await using var s = await Session.Started();
        foreach (var h in new[] { null, s.H })
        {
            var root = await Http.Send(HttpMethod.Get, s.Base + "/", null, h, Http.Browserlike);
            Assert.Equal(200, root.Status);
            Assert.Equal("Mandarin is used from its Android app: https://meltface-80.github.io/Mandarin/apps.html\n", root.Text);
            Assert.StartsWith("text/plain", root.Header("content-type") ?? "", StringComparison.Ordinal);
            Assert.Equal("nosniff", root.Header("x-content-type-options"));
        }
        foreach (var p in new[] { "/index.html", "/app.js", "/style.css", "/manifest.json", "/login", "/login.html", "/display",
            "/shelf", "/library", "/album/12", "/icons/", "/srp.js" })
        {
            var r = await Http.Send(HttpMethod.Get, s.Base + p, null, s.H, Http.Browserlike);
            Assert.True(r.Status == 404, p + ": " + r.Status);
        }
        // Signed out, the gate answers first, as for any address but the open ones.
        Assert.Equal(401, (await Http.Get(s.Base + "/app.js")).Status);

        // /api/health, open; an /api/ address that isn't one, as JSON.
        var hc = await Http.Get(s.Base + "/api/health");
        Assert.Equal(200, hc.Status);
        var version = (string?)JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(ServerProcess.Root, "package.json")))!["version"];
        Assert.Equal((true, version), (hc.J.Bool("ok") ?? false, hc.J.Str("version")));
        var none = await Http.Get(s.Base + "/api/no-such-thing", s.H);
        Assert.Equal(404, none.Status);
        JsonAssert.Same("""{"error":"No such endpoint: GET /no-such-thing"}""", none.Json);
    }
}
