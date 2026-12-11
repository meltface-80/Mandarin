namespace Mandarin.Tests;

/// <summary>
/// Settings → Setup → Home Screen: the greeting and Random Album, each on or off on this device
/// (v1.0.7). Off, it's gone from Home and what was under it moves up into the room (the strip under the
/// greeting too, when nothing is left in it; Album of the day keeps to its right edge, item 611); the choice is kept,
/// and on again puts it back.
/// </summary>
public sealed class HomeTopSwitchesTests
{
    private const string Flip = """
        (async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out"); await sleep(50); } };
          const shown = el => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
          const firstRow = () => [...document.querySelectorAll("#home-sections > .home-section")].find(shown);
          const look = () => ({ greeting: shown(document.getElementById("home-greeting")), random: shown(document.getElementById("home-unheard-tile")),
            strip: shown(document.getElementById("home-today")), sections: Math.round(document.getElementById("home-sections").getBoundingClientRect().top),
            row: Math.round(firstRow().getBoundingClientRect().top),
            aotd: (t => t ? Math.round(t.getBoundingClientRect().left) : null)([...document.querySelectorAll("#home-today .album")].find(t => t.id !== "home-unheard-tile" && shown(t))),
            tile: (t => t ? Math.round(t.getBoundingClientRect().left) : null)([...document.querySelectorAll("#tm-tiles .tm-tile:not(#home-unheard-tile)")].find(shown)) });
          await until(() => document.querySelector("#home-unheard-tile") && firstRow());
          await sleep(300);
          const out = { before: look() };
          // Settings → Setup → Home Screen, as a person goes.
          const pane = p => document.querySelector('.settings-view[data-pane="' + p + '"]');
          const open = p => !!pane(p) && !pane(p).classList.contains("hidden");
          document.getElementById("settings-toggle").click(); await sleep(300);
          document.querySelector('.settings-view[data-view="home"] .settings-nav-item[data-pane="setup"]').click();
          await until(() => open("setup"));
          document.querySelector('.settings-view[data-pane="setup"] .settings-nav-item[data-pane="homescreen"]').click();
          await until(() => open("homescreen"));
          const sw = id => document.getElementById(id);
          out.switches = [sw("home-greeting-on").checked, sw("home-random-on").checked];
          sw("home-greeting-on").click(); await sleep(100);
          const close = () => { const x = document.getElementById("settings-close"); if (x) x.click(); else document.getElementById("settings-toggle").click(); };
          close(); await sleep(400);
          out.noGreeting = look();
          document.getElementById("settings-toggle").click(); await sleep(300);
          document.querySelector('.settings-view[data-view="home"] .settings-nav-item[data-pane="setup"]').click();
          await until(() => open("setup"));
          document.querySelector('.settings-view[data-pane="setup"] .settings-nav-item[data-pane="homescreen"]').click();
          await until(() => open("homescreen"));
          sw("home-random-on").click(); await sleep(100);
          close(); await sleep(400);
          out.neither = look();
          // Nothing left in the strip (no Album of the day, no Audio Time Machine tile switched on, item 611): it goes too.
          for (const t of [...document.querySelectorAll("#home-today .album, #tm-tiles .tm-tile")]) if (t.id !== "home-unheard-tile") t.remove();
          document.getElementById("tm-tiles").classList.add("tm-none");
          await sleep(50);
          out.emptyStrip = shown(document.getElementById("home-today"));
          return out;
        })()
        """;

    private const string Again = """
        (async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out"); await sleep(50); } };
          const shown = el => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
          await until(() => document.querySelector("#home-unheard-tile") && document.querySelector("#home-sections > .home-section"));
          await sleep(300);
          const out = { greeting: shown(document.getElementById("home-greeting")), random: shown(document.getElementById("home-unheard-tile")),
            switches: [document.getElementById("home-greeting-on").checked, document.getElementById("home-random-on").checked] };
          window.__uiPrefs.set("greeting", "on"); window.__uiPrefs.set("random", "on");
          await sleep(100);
          out.back = [shown(document.getElementById("home-greeting")), shown(document.getElementById("home-unheard-tile"))];
          return out;
        })()
        """;

    [Test]
    public async Task The_greeting_and_Random_Album_switched_off_go_and_Home_moves_up()
    {
        await using var s = await Session.Started();
        await using var b = await Browser.Launch(412, 915);
        var page = await b.Page(s.Base + "/", [new { name = "musicd_session", value = s.Token, url = s.Base }], touch: true);
        var r = (await page.Eval(Flip))!;
        Assert.Equal("[true,true]", r["switches"]!.ToJsonString());
        var before = r["before"]!; var noGreeting = r["noGreeting"]!; var neither = r["neither"]!;
        Assert.True(before["greeting"]!.GetValue<bool>() && before["random"]!.GetValue<bool>(), "both there to begin with");
        Assert.False(noGreeting["greeting"]!.GetValue<bool>(), "the greeting gone");
        Assert.True(noGreeting["random"]!.GetValue<bool>(), "Random Album still there");
        Assert.True(noGreeting["sections"]!.GetValue<int>() < before["sections"]!.GetValue<int>(), "what was under the greeting moved up");
        Assert.False(neither["random"]!.GetValue<bool>(), "Random Album gone");
        // The Audio Time Machine's first tile moves into its place (item 611), the Album of the day staying at the right
        // edge; with neither, the strip goes and the rows move up.
        if (noGreeting["tile"] is { } tile)
        {
            Assert.True(neither["tile"]!.GetValue<int>() < tile.GetValue<int>(), "the next tile moved into its place");
            if (noGreeting["aotd"] is { } aotd) Assert.Equal(aotd.GetValue<int>(), neither["aotd"]!.GetValue<int>());
        }
        else
        {
            Assert.False(neither["strip"]!.GetValue<bool>(), "nothing left in the strip: it goes");
            Assert.True(neither["row"]!.GetValue<int>() < noGreeting["row"]!.GetValue<int>(), "the rows moved up into its room");
        }

        Assert.False(r["emptyStrip"]!.GetValue<bool>(), "a strip with nothing left in it goes");

        // Kept on this device, and on again puts each back.
        var again = await b.Page(s.Base + "/", [new { name = "musicd_session", value = s.Token, url = s.Base }], touch: true);
        var a = (await again.Eval(Again))!;
        Assert.False(a["greeting"]!.GetValue<bool>() || a["random"]!.GetValue<bool>(), "still off after a reload");
        Assert.Equal("[false,false]", a["switches"]!.ToJsonString());
        Assert.Equal("[true,true]", a["back"]!.ToJsonString());
        Assert.Empty(page.Errors);
        Assert.Empty(again.Errors);
    }

    // Album of the Day's own switch (item 236), as a person goes: on to begin with; off, its tile gone and Random Album
    // left; kept after a reload, and on again puts it back.
    private const string AotdOff = """
        (async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out"); await sleep(50); } };
          const shown = el => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
          await until(() => document.querySelector("#home-unheard-tile") && document.querySelector("#home-today .home-aotd"));
          const out = { before: shown(document.querySelector("#home-today .home-aotd")) };
          const pane = p => document.querySelector('.settings-view[data-pane="' + p + '"]');
          const open = p => !!pane(p) && !pane(p).classList.contains("hidden");
          document.getElementById("settings-toggle").click(); await sleep(300);
          document.querySelector('.settings-view[data-view="home"] .settings-nav-item[data-pane="setup"]').click();
          await until(() => open("setup"));
          document.querySelector('.settings-view[data-pane="setup"] .settings-nav-item[data-pane="homescreen"]').click();
          await until(() => open("homescreen"));
          const sw = document.getElementById("home-aotd-on");
          out.on = sw.checked;
          sw.click(); await sleep(100);
          const x = document.getElementById("settings-close"); if (x) x.click(); else document.getElementById("settings-toggle").click();
          await sleep(400);
          out.after = [shown(document.querySelector("#home-today .home-aotd")), shown(document.getElementById("home-unheard-tile"))];
          return out;
        })()
        """;

    private const string AotdAgain = """
        (async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out"); await sleep(50); } };
          const shown = el => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
          await until(() => document.querySelector("#home-unheard-tile"));
          await sleep(1500);
          const out = { off: [document.getElementById("home-aotd-on").checked, shown(document.querySelector("#home-today .home-aotd"))] };
          window.__uiPrefs.set("aotd", "on");
          await until(() => shown(document.querySelector("#home-today .home-aotd")), 20000);
          out.back = true;
          return out;
        })()
        """;

    [Test]
    public async Task Album_of_the_Day_switched_off_goes_and_stays_off()
    {
        await using var s = await Session.Started();
        await Session.Until(async () => (await s.Api("status")).J.Num("index_count") == 3, 10000, "the three albums");
        await using var b = await Browser.Launch(412, 915);
        var page = await b.Page(s.Base + "/", [new { name = "musicd_session", value = s.Token, url = s.Base }], touch: true);
        var r = (await page.Eval(AotdOff))!;
        Assert.True(r["before"]!.GetValue<bool>(), "the Album of the Day there to begin with");
        Assert.True(r["on"]!.GetValue<bool>(), "its switch on");
        Assert.Equal("[false,true]", r["after"]!.ToJsonString());

        var again = await b.Page(s.Base + "/", [new { name = "musicd_session", value = s.Token, url = s.Base }], touch: true);
        var a = (await again.Eval(AotdAgain))!;
        Assert.Equal("[false,false]", a["off"]!.ToJsonString());
        Assert.True(a["back"]!.GetValue<bool>(), "on again: back");
        Assert.Empty(page.Errors);
        Assert.Empty(again.Errors);
    }
}
