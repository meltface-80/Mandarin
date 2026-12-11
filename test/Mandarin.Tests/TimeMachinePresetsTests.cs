using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// Audio Time Machine's six presets (bug list item 614, TimeMachinePresets.cs): the settings kept under a number and a
/// name, loaded again with one tap, Time Drift's place left where it was; the one in use told; backed up.
/// </summary>
public sealed class TimeMachinePresetsTests
{
    private static async Task<JsonNode> Preset(Session s, object ask, int status = 200)
    {
        var r = await s.Api("settings/time-machine/preset", ask);
        Assert.Equal(status, r.Status);
        return r.J;
    }

    private static string?[] Names(JsonNode st) => [.. st["presets"].Items().Select(p => p is null ? "(empty)" : p.Str("name"))];

    [Test]
    public async Task A_preset_keeps_the_settings_and_loads_them_again_leaving_Time_Drift_where_it_is()
    {
        var lib = Fixtures.MakeLibrary();
        await using var s = await Session.Started(lib: lib);
        await Session.Until(async () => (await s.Api("library-stats")).J.Num("albums") == 3, 30000, "the three albums");

        // Six empty boxes, none in use.
        var st = (await s.Api("settings/time-machine")).J;
        Assert.Equal(6, st["presets"].Items().Count());
        Assert.All(st["presets"].Items(), p => Assert.Null(p));
        Assert.Null(st["preset"]);

        // The 1990s, Christmas let in, Time Drift from 1990: kept in 2 as "Nineties", in 5 with no name.
        await s.Api("settings/time-machine", new { from = 1990, to = 1999, leaveOut = new[] { "Comedy", "Holiday" }, driftFrom = 1990, marks = new[] { 20 } });
        st = await Preset(s, new { slot = 2, save = true, name = "  Nineties " });
        Assert.Equal(new[] { "(empty)", "Nineties", "(empty)", "(empty)", "(empty)", "(empty)" }, Names(st));
        Assert.Equal(2, st.Num("preset"));
        st = await Preset(s, new { slot = 5, save = true, name = "" });
        Assert.Null(st["presets"]![4].Str("name"));
        Assert.Equal(2, st.Num("preset"));   // the first that matches

        // Other settings: none in use. The same genres left out in another order: 2 again.
        st = (await s.Api("settings/time-machine", new { from = 2000, to = (int?)null, leaveOut = new[] { "Holiday" }, driftFrom = 2015, driftStep = "1y", marks = new[] { 10, 50 } })).J;
        Assert.Null(st["preset"]);
        var drift = st["drift"].Str("at");
        Assert.Equal("2015-01-01", drift);

        // Loaded: every setting back, Time Drift's place where it was although the preset's starts in 1990.
        st = await Preset(s, new { slot = 2 });
        Assert.Equal(2, st.Num("preset"));
        Assert.Equal(1990, st["settings"].Num("from"));
        Assert.Equal(1999, st["settings"].Num("to"));
        Assert.Equal(1990, st["settings"].Num("driftFrom"));
        Assert.Equal("3m", st["settings"].Str("driftStep"));
        Assert.Equal(new[] { 20.0 }, st["settings"]!["marks"].Items().Select(x => x!.GetValue<double>()).ToArray());
        Assert.Equal(drift, st["drift"].Str("at"));
        Assert.Equal(drift, (await s.Api("settings/time-machine")).J["drift"].Str("at"));

        st = (await s.Api("settings/time-machine", new { leaveOut = new[] { "Holiday", "Comedy" } })).J;
        Assert.Equal(2, st.Num("preset"));

        // Asked wrongly: told why, nothing changed.
        await Preset(s, new { slot = 3 }, 404);
        await Preset(s, new { slot = 7, save = true }, 400);
        await Preset(s, new { slot = 1.5 }, 400);
        await Preset(s, new { slot = 1, save = true, name = new string('x', 25) }, 400);
        Assert.Null((await s.Api("settings/time-machine")).J["presets"]![0]);

        // Kept as a setting the backup carries.
        var kept = s.Server.Setting("timeMachinePresets")!;
        Assert.Equal("Nineties", kept[1].Str("name"));
        Assert.Equal(1990, kept[1]!["settings"].Num("from"));
    }
}
