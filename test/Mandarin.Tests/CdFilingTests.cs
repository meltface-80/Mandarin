using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;

namespace Mandarin.Tests;

/// <summary>
/// A ripped CD filed as its album (CD-3 of todo.md): looked up on MusicBrainz by its disc ID, tagged in full, its cover
/// embedded and beside it, named Artist/Album (Year)/01 Title.flac (a set's discs 1-01 …); several releases of the one
/// album filed under the earliest; releases that differ, or none, held outside the music folders with what was found.
/// A fake drive (Harness/FakeCd.cs), a fake MusicBrainz and a fake Cover Art Archive; filed on the internal storage
/// drive's CD Rips folder, where rips go unless another folder is chosen (CdDestinationTests).
/// </summary>
public sealed class CdFilingTests
{
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 0xFF, 0xD9];

    // A release of the disc: its tracks' titles on medium [ours] of [media], the disc ID on that medium.
    internal static JsonObject Release(string mbid, string date, string country, string[] titles, int media = 1, int ours = 1, string album = "Spun Silver") => new()
    {
        ["id"] = mbid, ["title"] = album, ["date"] = date, ["country"] = country, ["barcode"] = "5012345678900",
        ["artist-credit"] = new JsonArray(new JsonObject { ["name"] = "The Lathes", ["joinphrase"] = "", ["artist"] = new JsonObject { ["id"] = "a-lathes" } }),
        ["release-group"] = new JsonObject { ["id"] = "rg-silver", ["first-release-date"] = "1998-11-02", ["genres"] = new JsonArray(new JsonObject { ["name"] = "post-rock", ["count"] = 3 }, new JsonObject { ["name"] = "ambient", ["count"] = 1 }) },
        ["label-info"] = new JsonArray(new JsonObject { ["catalog-number"] = "LATHE 7", ["label"] = new JsonObject { ["name"] = "Swarf" } }),
        ["media"] = new JsonArray([.. Enumerable.Range(1, media).Select(m => (JsonNode)new JsonObject
        {
            ["position"] = m, ["format"] = "CD",
            ["discs"] = new JsonArray(new JsonObject { ["id"] = m == ours ? "@disc" : "another" }),
            ["tracks"] = new JsonArray([.. (m == ours ? titles : ["Elsewhere"]).Select((t, i) => (JsonNode)new JsonObject
            {
                ["id"] = $"t-{mbid}-{m}-{i + 1}", ["position"] = i + 1, ["title"] = t,
                ["recording"] = new JsonObject { ["id"] = $"rec-{i + 1}", ["title"] = t, ["isrcs"] = new JsonArray($"GBAAA98000{i + 1}") },
            })]),
        })]),
    };

    internal static readonly string[] Titles = ["Groove: One", "Burr", "Chatter", "Run Out"];

    // MusicBrainz answering a disc ID lookup with [releases] (none: 404), "@disc" said as the ID asked; Cover Art's front.
    internal static async Task<(FakeServer Mb, FakeServer Caa)> Services(params JsonObject[] releases)
    {
        var mb = await FakeServer.Start(async ctx =>
        {
            var path = ctx.Request.Path.Value ?? "";
            if (!path.StartsWith("/discid/", StringComparison.Ordinal) || path == "/discid/-" || releases.Length == 0) { ctx.Response.StatusCode = 404; return; }
            var id = Uri.UnescapeDataString(path["/discid/".Length..]);
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(new JsonObject { ["releases"] = new JsonArray([.. releases.Select(r => r.DeepClone())]) }.ToJsonString().Replace("@disc", id, StringComparison.Ordinal));
        });
        var caa = await FakeServer.Start(async ctx =>
        {
            if (ctx.Request.Path.Value?.EndsWith("/front-1200", StringComparison.Ordinal) != true || ctx.Request.Path.Value.Contains("/release-group/", StringComparison.Ordinal)) { ctx.Response.StatusCode = 404; return; }
            ctx.Response.ContentType = "image/jpeg";
            await ctx.Response.Body.WriteAsync(Jpeg);
        });
        return (mb, caa);
    }

    private static Task<Session> Start(FakeCd d, FakeServer mb, FakeServer caa) =>
        Session.Started(new Dictionary<string, object?> { ["mbBaseUrl"] = mb.Base, ["coverartBaseUrl"] = caa.Base }, env: d.Env);

    private static List<string[]> Flac(FakeCd d) =>
        [.. File.ReadAllLines(Path.Combine(d.Dir, "flac.jsonl")).Select(l => JsonSerializer.Deserialize<string[]>(l)!)];

    [Test]
    public async Task A_disc_MusicBrainz_knows_is_tagged_in_full_with_its_cover_and_filed_as_its_album_a_sets_second_disc_as_2_01()
    {
        await using var d = await FakeCd.Insert(offset: 0);
        var (mb, caa) = await Services(Release("r-uk", "1999-03-01", "GB", Titles, media: 2, ours: 2));
        await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
        {
            await d.Ejected();
            var album = Path.Combine(d.Internal, "CD Rips", "The Lathes", "Spun Silver (1998)");
            Assert.True(Directory.Exists(album), "filed: " + string.Join("\n", s.Server.Logs.Where(l => l.Contains("[cd]"))));
            Assert.Equal(["2-01 Groove_ One.flac", "2-02 Burr.flac", "2-03 Chatter.flac", "2-04 Run Out.flac"], Directory.GetFiles(album, "*.flac").Select(Path.GetFileName).Order(StringComparer.Ordinal));
            Assert.True(d.Truth(0).SequenceEqual(FakeCd.Samples(Path.Combine(album, "2-01 Groove_ One.flac"))), "bit for bit");
            Assert.Equal(Jpeg, File.ReadAllBytes(Path.Combine(album, "cover.jpg")));
            Assert.Contains("ripped to " + album, File.ReadAllText(Path.Combine(album, "rip.log")));
            var one = Flac(d)[0];
            Assert.Contains(one, a => a.StartsWith("--picture=", StringComparison.Ordinal) && a.EndsWith("cover.jpg", StringComparison.Ordinal));
            foreach (var tag in new[]
            {
                "TITLE=Groove: One", "ARTIST=The Lathes", "ALBUM=Spun Silver", "ALBUMARTIST=The Lathes", "TRACKNUMBER=1", "TRACKTOTAL=4",
                "DISCNUMBER=2", "DISCTOTAL=2", "DATE=1999-03-01", "ORIGINALDATE=1998-11-02", "GENRE=Post-Rock", "LABEL=Swarf",
                "CATALOGNUMBER=LATHE 7", "BARCODE=5012345678900", "ISRC=GBAAA980001", "RELEASECOUNTRY=GB", "MEDIA=CD",
                "MUSICBRAINZ_ALBUMID=r-uk", "MUSICBRAINZ_RELEASEGROUPID=rg-silver", "MUSICBRAINZ_TRACKID=rec-1", "MUSICBRAINZ_RELEASETRACKID=t-r-uk-2-1",
                "MUSICBRAINZ_ARTISTID=a-lathes", "MUSICBRAINZ_ALBUMARTISTID=a-lathes", "ACCURATERIPRESULT=accurate (confidence 12)",
            }) Assert.Contains(tag, one);
            Assert.Contains(one, a => a.StartsWith("MUSICBRAINZ_DISCID=", StringComparison.Ordinal));
            Assert.Contains("PRE_EMPHASIS=yes", Flac(d)[2]);
            // In again: known as ripped, where it is.
            await d.Reinsert();
            await d.Ejected(30000);
            Assert.DoesNotContain("cdparanoia", d.Calls);
            Assert.Contains(s.Server.Logs, l => l.Contains("is ripped already, in " + album));
        }
    }

    [Test]
    public async Task Pressings_of_one_album_are_filed_under_the_earliest_releases_that_differ_are_held_with_what_was_found()
    {
        await using (var d = await FakeCd.Insert(offset: 0))
        {
            var (mb, caa) = await Services(Release("r-us", "2001-05-01", "US", Titles), Release("r-uk", "1999-03-01", "GB", ["GROOVE: ONE", "Burr", "Chatter", "Run  Out"]));
            await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
            {
                await d.Ejected();
                Assert.True(File.Exists(Path.Combine(d.Internal, "CD Rips", "The Lathes", "Spun Silver (1998)", "01 GROOVE_ ONE.flac")), "the earliest, the UK's");
                Assert.Contains("MUSICBRAINZ_ALBUMID=r-uk", Flac(d)[0]);
                Assert.Contains(s.Server.Logs, l => l.Contains("2 releases with this disc, all the same album: the earliest"));
            }
        }
        await using (var d = await FakeCd.Insert(offset: 0))
        {
            var (mb, caa) = await Services(Release("r-1", "1999-03-01", "GB", Titles), Release("r-2", "2004-01-01", "JP", [.. Titles.Take(3), "Bonus Lathe"]));
            await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
            {
                await d.Ejected();
                Assert.Empty(Directory.GetDirectories(Path.Combine(d.Internal, "CD Rips")));
                var held = Directory.GetDirectories(Path.Combine(s.Lib.Data, "CD rips held")).Single();
                Assert.Equal(["01.flac", "02.flac", "03.flac", "04.flac"], Directory.GetFiles(held, "*.flac").Select(Path.GetFileName).Order(StringComparer.Ordinal));
                var j = JsonNode.Parse(File.ReadAllText(Path.Combine(held, "held.json")))!;
                Assert.Equal("MusicBrainz has 2 releases with this disc, not all the same album", (string?)j["why"]);
                Assert.Equal("r-1|r-2", string.Join("|", j["found"]!.AsArray().Select(r => (string?)r!["mbid"])));
                Assert.Equal("Bonus Lathe", (string?)j["found"]![1]!["tracks"]![3]);
                Assert.Equal("Spun Silver", (string?)j["cd_text"]!["title"]);
                Assert.Contains("TITLE=Groove One", Flac(d)[0]);
            }
        }
    }

    [Test]
    public async Task A_disc_MusicBrainz_doesnt_know_is_held_and_named_as_held_when_it_goes_in_again()
    {
        await using var d = await FakeCd.Insert(offset: 0);
        var (mb, caa) = await Services();
        await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
        {
            await d.Ejected();
            var held = Directory.GetDirectories(Path.Combine(s.Lib.Data, "CD rips held")).Single();
            Assert.Equal("MusicBrainz doesn't know the disc", (string?)JsonNode.Parse(File.ReadAllText(Path.Combine(held, "held.json")))!["why"]);
            await d.Reinsert();
            await d.Ejected(30000);
            Assert.DoesNotContain("cdparanoia", d.Calls);
            Assert.Contains(s.Server.Logs, l => l.Contains("is ripped already and held in " + held));
        }
    }
}
