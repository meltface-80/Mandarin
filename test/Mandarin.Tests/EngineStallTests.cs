namespace Mandarin.Tests;

/// <summary>
/// A DAC slow to start taking samples (bug list item 716). Linux says so as EIO, a write failing after the device has
/// taken nothing for a while; the engine took that as the DAC gone and the track stopped a second into it. Now it starts
/// the device again and hands over what the device held and never played, three times at most. The tests' device
/// ("stall:N:", engine/StallSink.cs) takes half a second and plays none of it, then fails so, N times.
/// </summary>
public sealed class EngineStallTests
{
    private static async Task<(System.Text.Json.Nodes.JsonArray R, byte[] Got, byte[] Pcm)> Played(int stalls)
    {
        var bin = await EngineSettleTests.Need();
        var dir = Directory.CreateTempSubdirectory("engine-stall-").FullName;
        var (f, pcm) = EngineSettleTests.Tone(dir, "a", 440, 2.0, 44100, "s32");
        var file = Path.Combine(dir, "out.raw");
        var r = await EngineSettleTests.Run([
            new { open = new { location = $"stall:{stalls}:file:{file}", bin } }, new { set = f }, new { play = true },
            new { until = new { state = "PLAYING" } }, new { until = new { state = "STOPPED" }, ms = 15000 }, new { take_error = true }]);
        return (r, File.Exists(file) ? await File.ReadAllBytesAsync(file) : [], pcm);
    }

    [Test]
    public async Task A_DAC_that_takes_nothing_at_first_is_started_again_and_the_track_plays_whole()
    {
        var (r, got, pcm) = await Played(2);
        Assert.True(r[4]!.GetValue<bool>(), "played to the end");
        Assert.Null(r[5]);
        Assert.True(got.AsSpan().SequenceEqual(pcm), $"every sample once, none lost or twice ({got.Length} bytes, {pcm.Length} expected)");
    }

    [Test]
    public async Task One_that_never_takes_anything_stops_the_track_after_three_tries()
    {
        var (r, _, _) = await Played(4);
        Assert.Equal("the device stopped: Input/output error", r[5]?.ToString());
    }
}
