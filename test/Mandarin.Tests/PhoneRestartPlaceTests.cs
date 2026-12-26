using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// Android Auto back in the van (bug list item 686): Android had ended the phone's idle player, and the one started
/// afresh reported its empty player ("stopped", no track) before its hello. The server took that as the phone's place:
/// the queue kept, its track and second lost, so the hello handed the queue back at track 1, 0:00, and the car played
/// it from the start. An empty player's report, with a queue still held for it, leaves the place where it was.
/// </summary>
public sealed class PhoneRestartPlaceTests
{
    [Test]
    public async Task A_restarted_phone_player_reporting_empty_before_its_hello_gets_its_queue_back_where_it_was()
    {
        await using var s = await Session.Started();
        async Task<JsonNode> Call(string p, object? body = null)
        {
            var r = body == null ? await Http.Send(HttpMethod.Get, s.Base + p, null, s.H) : await Http.Post(s.Base + p, body, s.H);
            var o = r.Json as JsonObject ?? [];
            o["status"] = r.Status;
            return o;
        }
        var album = (await s.Api("library/albums?sort=album")).J["albums"].Items().First()!;
        var zoneId = (await Call("/api/phone/hello", new { name = "Pixel 8" })).Str("zone_id")!;
        await Call("/api/play", new { offset = album.Num("offset"), zone_or_output_id = zoneId, kind = "play_now" });
        var load = (await Call("/api/phone/commands?after=0"))["commands"].Items().First(c => c.Str("op") == "load")!;
        var items = load["items"].Items().ToList();
        Assert.True(items.Count >= 2, "an album of two tracks or more");
        // Playing its second track, 40 s in, when last heard (the cable out, and its pause not heard: no signal there).
        await Call("/api/phone/state", new { index = 1, position = 40, duration = 120, state = "playing", volume = 40 });

        // Back in the van: the player started afresh, empty, reports before its hello. The place stands, paused.
        await Call("/api/phone/state", new { index = -1, position = 0, duration = 0, state = "stopped", volume = 40 });
        var st = (await Call("/api/zone-state?zone=" + zoneId))["zone"];
        Assert.Equal(items[1].Str("title"), st?["now_playing"].Str("line1"));
        Assert.Equal("paused", st.Str("state"));

        // Its hello: the queue back at the second track, 40 s in, paused.
        var resume = (await Call("/api/phone/hello", new { name = "Pixel 8" }))["resume"];
        Assert.True(resume != null, "the queue handed back");
        Assert.Equal(items.Count, resume["items"].Items().Count());
        Assert.Equal(1, resume.Num("index"));
        Assert.True(Math.Abs(resume.Num("seconds")!.Value - 40) < 3, resume.Num("seconds")?.ToString());
        Assert.False(resume.Bool("play"));

        // Cleared on purpose, the queue goes: an empty player then is just that, and nothing is handed back.
        await Call("/api/queue/clear", new { zone_or_output_id = zoneId });
        await Call("/api/phone/state", new { index = -1, position = 0, duration = 0, state = "stopped", volume = 40 });
        Assert.True(string.IsNullOrEmpty((await Call("/api/zone-state?zone=" + zoneId))["zone"]?["now_playing"].Str("line1")), "no track after a clear");
        Assert.True((await Call("/api/phone/hello", new { name = "Pixel 8" }))["resume"] == null, "a cleared queue isn't handed back");
    }
}
