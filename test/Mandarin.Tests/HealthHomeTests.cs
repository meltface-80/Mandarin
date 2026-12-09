namespace Mandarin.Tests;

/// <summary>
/// Where the server is at home, in /api/health (HealthRoutes.cs, item 607): the app connecting from away, over the
/// phone's own Tailscale, learns the server's home address from it, so once home it goes over the Wi-Fi again. Said to
/// a caller on the home network or the tailnet (here, through a trusted proxy), never to one from the wider internet.
/// </summary>
public sealed class HealthHomeTests
{
    [Test]
    public async Task The_home_address_is_said_on_the_home_network_and_the_tailnet_alone()
    {
        await using var s = await Session.Started();
        string? Home(System.Text.Json.Nodes.JsonNode j) => (string?)j["home"];
        async Task<System.Text.Json.Nodes.JsonNode> From(string ip) =>
            (await Http.Get(s.Base + "/api/health", new Dictionary<string, string> { ["X-Forwarded-For"] = ip })).J;

        var here = Home((await Http.Get(s.Base + "/api/health")).J);
        Assert.NotNull(here);
        Assert.Matches(@"^http://[^/]+:" + new Uri(s.Base).Port + "$", here!);
        Assert.Equal(here, Home(await From("192.168.1.20")));     // the home network
        Assert.Equal(here, Home(await From("100.101.102.103")));  // the tailnet
        var outside = await From("203.0.113.9");
        Assert.True(outside["ok"]!.GetValue<bool>());
        Assert.Null(outside["home"]);
    }
}
