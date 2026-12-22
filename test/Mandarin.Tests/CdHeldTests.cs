using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;

namespace Mandarin.Tests;

/// <summary>
/// The CDs held until chosen, from the app (CD-5 of todo.md): listed with what the drive is doing (GET /api/cd); filed
/// as a release MusicBrainz found, or one searched for (only releases with the disc's number of tracks), or by the
/// disc's own CD-Text names; or deleted. Filed, a held disc is tagged in full (metaflac), named and moved where CD rips
/// go as a disc MusicBrainz knew is, and known as ripped when it goes in again. A fake drive (Harness/FakeCd.cs) whose
/// disc MusicBrainz has two differing releases of, so it is held; a fake MusicBrainz that also answers release
/// lookups and searches; a fake Cover Art Archive.
/// </summary>
public sealed class CdHeldTests
{
    private static readonly string[] Other = ["Groove One", "Burr", "Chatter", "Bonus Lathe"];

    // MusicBrainz: the disc's two differing releases (r-1, r-2) by its disc ID; any of them, or r-set (the disc as a
    // set's second), or r-5 (a disc of 5 tracks, not this one), by its MBID, with "@disc" the disc's ID; a search answering s-4 (a disc of 4 tracks) and s-5 (of
    // 5); [asked] has every path and query asked.
    private static Task<FakeServer> MusicBrainz(List<string> asked)
    {
        string? disc = null;
        var releases = new Dictionary<string, JsonObject>
        {
            ["r-1"] = CdFilingTests.Release("r-1", "1999-03-01", "GB", CdFilingTests.Titles),
            ["r-2"] = CdFilingTests.Release("r-2", "2004-01-01", "JP", Other),
            ["r-set"] = CdFilingTests.Release("r-set", "2010-06-01", "DE", CdFilingTests.Titles, media: 2, ours: 2, album: "Spun Silver: Remastered"),
            ["r-5"] = CdFilingTests.Release("r-5", "2012-01-01", "FR", [.. CdFilingTests.Titles, "Five"]),
        };
        releases["r-5"]["media"]![0]!["discs"] = new JsonArray();
        return FakeServer.Start(async ctx =>
        {
            var path = ctx.Request.Path.Value ?? "";
            lock (asked) asked.Add(path + ctx.Request.QueryString);
            ctx.Response.ContentType = "application/json";
            JsonNode? answer = null;
            if (path.StartsWith("/discid/", StringComparison.Ordinal) && path != "/discid/-")
            {
                disc = Uri.UnescapeDataString(path["/discid/".Length..]);
                answer = new JsonObject { ["releases"] = new JsonArray(releases["r-1"].DeepClone(), releases["r-2"].DeepClone()) };
            }
            else if (path == "/release/")
            {
                var s4 = CdFilingTests.Release("s-4", "2001-01-01", "US", CdFilingTests.Titles);
                var s5 = CdFilingTests.Release("s-5", "2002-01-01", "US", [.. CdFilingTests.Titles, "Five"]);
                foreach (var r in new[] { s4, s5 })
                    foreach (var m in r["media"]!.AsArray()) { m!["track-count"] = m["tracks"]!.AsArray().Count; m.AsObject().Remove("tracks"); }
                answer = new JsonObject { ["releases"] = new JsonArray(s4, s5) };
            }
            else if (path.StartsWith("/release/", StringComparison.Ordinal) && releases.TryGetValue(path["/release/".Length..], out var one)) answer = one.DeepClone();
            if (answer == null) { ctx.Response.StatusCode = 404; return; }
            await ctx.Response.WriteAsync(answer.ToJsonString().Replace("@disc", disc ?? "?", StringComparison.Ordinal));
        });
    }

    private static async Task<(FakeCd D, FakeServer Mb, FakeServer Caa, Session S, string Id)> Held(List<string> asked)
    {
        var d = await FakeCd.Insert(offset: 0);
        var mb = await MusicBrainz(asked);
        var (unused, caa) = await CdFilingTests.Services();
        await unused.DisposeAsync();
        var s = await Session.Started(new Dictionary<string, object?> { ["mbBaseUrl"] = mb.Base, ["coverartBaseUrl"] = caa.Base }, env: d.Env);
        await d.Ejected();
        var id = Path.GetFileName(Directory.GetDirectories(Path.Combine(s.Lib.Data, "CD rips held")).Single());
        return (d, mb, caa, s, id);
    }

    private static List<string[]> Metaflac(FakeCd d) =>
        File.Exists(Path.Combine(d.Dir, "metaflac.jsonl")) ? [.. File.ReadAllLines(Path.Combine(d.Dir, "metaflac.jsonl")).Select(l => JsonSerializer.Deserialize<string[]>(l)!)] : [];

    [Test]
    public async Task A_held_CD_is_listed_with_the_drive_and_filed_as_a_release_found_tagged_named_and_known_as_ripped()
    {
        var asked = new List<string>();
        var (d, mb, caa, s, id) = await Held(asked);
        await using (d) await using (mb) await using (caa) await using (s)
        {
            var cd = (await s.Api("cd")).Json!;
            Assert.Equal(Path.Combine(d.Dir, "dev", "sr0"), (string?)cd["drives"]![0]!["device"]);
            Assert.Equal("PIONEER BD-RW BDR-XD07", (string?)cd["drives"]![0]!["model"]);
            Assert.Equal("", (string?)cd["drives"]![0]!["doing"]);
            var held = cd["held"]!.AsArray().Single()!;
            Assert.Equal(id, (string?)held["id"]);
            Assert.Equal("MusicBrainz has 2 releases with this disc, not all the same album", (string?)held["why"]);
            Assert.Equal("r-1|r-2", string.Join("|", held["found"]!.AsArray().Select(r => (string?)r!["mbid"])));
            Assert.Equal("accurate (confidence 12)", (string?)held["files"]![0]!["accuraterip"]);
            Assert.Equal(true, (bool?)held["files"]![2]!["pre_emphasis"]);

            // An ID that leaves the held folder (here, to come back into it) is no held CD.
            Assert.Equal(404, (await s.Api("cd/held/file", new { id = "../CD rips held/" + id, mbid = "r-1" })).Status);
            Assert.Equal(400, (await s.Api("cd/held/file", new { id })).Status);
            var five = await s.Api("cd/held/file", new { id, mbid = "r-5" });
            Assert.Equal(("That release has no disc of 4 tracks", 400), (five.J.Str("error"), five.Status));

            // Filed as a set's second disc: its own name and year, 2-01 …, tagged in full with what the rip found.
            var filed = await s.Api("cd/held/file", new { id, mbid = "r-set" });
            var album = Path.Combine(d.Internal, "CD Rips", "The Lathes", "Spun Silver_ Remastered (1998)");
            Assert.Equal((200, album), (filed.Status, filed.J.Str("folder")));
            Assert.Empty(filed.J["held"]!.AsArray());
            Assert.False(Directory.Exists(Path.Combine(s.Lib.Data, "CD rips held", id)));
            Assert.Contains(asked, a => a.StartsWith("/release/r-set?", StringComparison.Ordinal) && a.Contains("discids", StringComparison.Ordinal));
            Assert.Equal(["2-01 Groove_ One.flac", "2-02 Burr.flac", "2-03 Chatter.flac", "2-04 Run Out.flac", "cover.jpg", "rip.log"],
                Directory.GetFiles(album).Select(Path.GetFileName).Order(StringComparer.Ordinal));
            Assert.True(d.Truth(0).SequenceEqual(FakeCd.Samples(Path.Combine(album, "2-01 Groove_ One.flac"))), "bit for bit");
            var tags = Metaflac(d);
            Assert.Equal(4, tags.Count);
            Assert.Equal("--remove-all-tags", tags[0][0]);
            foreach (var tag in new[] { "TITLE=Groove: One", "ALBUM=Spun Silver: Remastered", "DISCNUMBER=2", "DISCTOTAL=2", "TRACKNUMBER=1", "MUSICBRAINZ_ALBUMID=r-set",
                "MUSICBRAINZ_DISCID=" + id, "ACCURATERIPRESULT=accurate (confidence 12)" }) Assert.Contains("--set-tag=" + tag, tags[0]);
            Assert.Contains(tags[0], a => a.StartsWith("--import-picture-from=", StringComparison.Ordinal) && a.EndsWith("cover.jpg", StringComparison.Ordinal));
            Assert.Contains("--set-tag=PRE_EMPHASIS=yes", tags[2]);
            Assert.DoesNotContain("--set-tag=PRE_EMPHASIS=yes", tags[1]);
            var log = File.ReadAllText(Path.Combine(album, "rip.log"));
            Assert.Contains("ripped and held in", log);
            Assert.Contains("chosen in the app: " + album, log);
            // In again: known as ripped, where it was filed.
            await d.Reinsert();
            await d.Ejected(30000);
            Assert.DoesNotContain("cdparanoia", d.Calls);
            Assert.Contains(s.Server.Logs, l => l.Contains("is ripped already, in " + album));
        }
    }

    [Test]
    public async Task A_held_CD_is_searched_for_by_artist_and_album_with_its_number_of_tracks_or_filed_by_its_CD_Text()
    {
        var asked = new List<string>();
        var (d, mb, caa, s, id) = await Held(asked);
        await using (d) await using (mb) await using (caa) await using (s)
        {
            Assert.Equal(400, (await s.Api("cd/held/search", new { id, artist = " ", album = "" })).Status);
            var search = await s.Api("cd/held/search", new { id, artist = "The Lathes", album = "Spun \"Silver\"" });
            Assert.Equal(200, search.Status);
            var found = search.J["found"]!.AsArray();
            Assert.Equal("s-4", (string?)found.Single()!["mbid"]);
            Assert.Equal("CD", (string?)found[0]!["format"]);
            var query = Uri.UnescapeDataString(asked.Single(a => a.StartsWith("/release/?", StringComparison.Ordinal)));
            Assert.Contains("query=tracksmedium:4 AND release:\"Spun \\\"Silver\\\"\" AND artist:\"The Lathes\"", query);

            // By its CD-Text: its title and performer, a track it doesn't name called by its number.
            var filed = await s.Api("cd/held/file", new { id, as_is = true });
            var album = Path.Combine(d.Internal, "CD Rips", "The Lathes", "Spun Silver");
            Assert.Equal((200, album), (filed.Status, filed.J.Str("folder")));
            Assert.Equal(["01 Groove One.flac", "02 Track 2.flac", "03 Track 3.flac", "04 Track 4.flac"], Directory.GetFiles(album, "*.flac").Select(Path.GetFileName).Order(StringComparer.Ordinal));
            var tags = Metaflac(d);
            foreach (var tag in new[] { "TITLE=Track 2", "ARTIST=The Lathes", "ALBUMARTIST=The Lathes", "ALBUM=Spun Silver", "TRACKNUMBER=2", "TRACKTOTAL=4", "MUSICBRAINZ_DISCID=" + id })
                Assert.Contains("--set-tag=" + tag, tags[1]);
            Assert.DoesNotContain(tags[1], a => a.StartsWith("--import-picture-from=", StringComparison.Ordinal));
            Assert.Contains("by its CD-Text, chosen in the app", File.ReadAllText(Path.Combine(album, "rip.log")));
        }
    }

    [Test]
    public async Task A_held_CDs_rip_deleted_is_gone_and_ripped_afresh_when_it_goes_in_again_a_server_without_a_drive_has_none()
    {
        var asked = new List<string>();
        var (d, mb, caa, s, id) = await Held(asked);
        await using (d) await using (mb) await using (caa) await using (s)
        {
            var gone = await s.Api("cd/held/delete", new { id });
            Assert.Equal(200, gone.Status);
            Assert.Empty(gone.J["held"]!.AsArray());
            Assert.False(Directory.Exists(Path.Combine(s.Lib.Data, "CD rips held", id)));
            Assert.Equal(404, (await s.Api("cd/held/delete", new { id })).Status);
            Assert.Empty(Directory.GetDirectories(Path.Combine(d.Internal, "CD Rips")));
            await d.Reinsert();
            await d.Ejected(60000);
            Assert.Contains("cdparanoia", d.Calls);
        }
        await using var plain = await Session.Started();
        Assert.Equal(404, (await plain.Api("cd")).Status);
    }
}
