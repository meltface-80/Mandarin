using System.Text.Json;
using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// An audio CD ripped as it goes in (CD-2 of todo.md), from a fake drive and a fake AccurateRip (Harness/FakeCd.cs):
/// every track bit-perfect once the drive's read offset is put right, the offset found from AccurateRip and kept, FLAC
/// level 8 verified, the disc ejected; a track that fails is read once more, and a disc with a track that fails twice
/// keeps nothing. MusicBrainz isn't reached here, so each disc is held until chosen (CdFilingTests has it found).
/// </summary>
public sealed class CdRipTests
{
    private static string Held(Session s) => Path.Combine(s.Lib.Data, "CD rips held");

    // The held rip's folder once the disc is out, or "" when nothing was kept.
    private static async Task<string> Ripped(Session s, FakeCd d)
    {
        await d.Ejected();
        return Directory.Exists(Held(s)) ? Directory.GetDirectories(Held(s)).FirstOrDefault() ?? "" : "";
    }

    [Test]
    public async Task A_disc_going_in_is_ripped_bit_perfect_its_drives_offset_found_from_AccurateRip_and_kept_then_ejected()
    {
        await using var d = await FakeCd.Insert(offset: 667);
        await using var s = await Session.Started(env: d.Env);
        var done = await Ripped(s, d);
        Assert.True(done.Length > 0, "a rip's folder: " + string.Join("\n", s.Server.Logs.Where(l => l.Contains("[cd]"))));
        for (var i = 0; i < FakeCd.Starts.Length; i++)
            Assert.True(d.Truth(i).SequenceEqual(FakeCd.Samples(Path.Combine(done, $"{i + 1:00}.flac"))), $"track {i + 1} bit for bit");
        Assert.Equal(FakeCd.Starts.Length, Directory.GetFiles(done, "*.flac").Length);
        Assert.Equal("{\"PIONEER BD-RW BDR-XD07\":{\"offset\":667}}", File.ReadAllText(Path.Combine(s.Lib.Data, "cd-drives.json")));
        var flac = File.ReadAllLines(Path.Combine(d.Dir, "flac.jsonl")).Select(l => JsonSerializer.Deserialize<string[]>(l)!).ToList();
        Assert.All(flac, a => Assert.True(a[0] == "-8" && a[1] == "--verify", "level 8, verified"));
        var one = string.Join("|", flac[0]);
        foreach (var tag in new[] { "TITLE=Groove One", "ALBUM=Spun Silver", "ARTIST=The Lathes", "TRACKNUMBER=1", "TRACKTOTAL=4", "ACCURATERIPRESULT=accurate (confidence 12)" }) Assert.Contains(tag, one);
        Assert.Contains("TITLE=Track 2", string.Join("|", flac[1]));
        Assert.Contains("PRE_EMPHASIS=yes", string.Join("|", flac[2]));
        Assert.DoesNotContain("PRE_EMPHASIS", one);
        var log = File.ReadAllText(Path.Combine(done, "rip.log"));
        Assert.Contains("read offset found from AccurateRip: +667", log);
        Assert.Contains("-O 0 -X 1 ", d.Calls);
        Assert.Contains("eject " + Path.Combine(d.Dir, "dev", "sr0"), d.Calls);
        Assert.Empty(Directory.GetFiles(done, "*.wav"));
    }

    [Test]
    public async Task A_track_read_wrong_or_not_at_all_is_read_again_one_failing_twice_keeps_nothing_of_the_disc()
    {
        var once = new JsonObject { ["fail"] = new JsonObject { ["2"] = 1 }, ["wrong"] = new JsonObject { ["3"] = 1 } };
        await using (var d = await FakeCd.Insert(offset: 0, extra: once))
        await using (var s = await Session.Started(env: d.Env))
        {
            var done = await Ripped(s, d);
            Assert.True(done.Length > 0, "ripped on the second reads");
            Assert.True(d.Truth(2).SequenceEqual(FakeCd.Samples(Path.Combine(done, "03.flac"))), "track 3 as read the second time");
            Assert.Equal(2, d.Calls.Split('\n').Count(l => l.StartsWith("cdparanoia ", StringComparison.Ordinal) && l.Contains(" -X 2 ", StringComparison.Ordinal)));
        }
        var twice = new JsonObject { ["fail"] = new JsonObject { ["2"] = 2 } };
        await using (var d = await FakeCd.Insert(offset: 0, extra: twice))
        await using (var s = await Session.Started(env: d.Env))
        {
            Assert.Equal("", await Ripped(s, d));
            Assert.False(Directory.Exists(Held(s)) && Directory.GetDirectories(Held(s)).Length > 0, "nothing kept");
            Assert.False(Directory.Exists(Path.Combine(s.Lib.Data, "CD ripping")) && Directory.GetFileSystemEntries(Path.Combine(s.Lib.Data, "CD ripping")).Length > 0, "nothing left half made");
            Assert.Contains(s.Server.Logs, l => l.Contains("ERROR") && l.Contains("failed, nothing kept: track 2: cdparanoia couldn't read it: scsi_read error"));
        }
    }

    [Test]
    public async Task A_disc_AccurateRip_doesnt_know_is_ripped_unverified_and_one_ripped_already_is_only_ejected()
    {
        await using var d = await FakeCd.Insert(offset: 0, known: false);
        await using var s = await Session.Started(env: d.Env);
        var done = await Ripped(s, d);
        Assert.All(File.ReadAllLines(Path.Combine(d.Dir, "flac.jsonl")), l => Assert.Contains("ACCURATERIPRESULT=unverified (not in AccurateRip's database)", JsonSerializer.Deserialize<string[]>(l)!));
        Assert.Contains("unverified", File.ReadAllText(Path.Combine(done, "rip.log")));
        // Out, then in again: nothing read, ejected.
        await d.Reinsert();
        await d.Ejected(30000);
        Assert.DoesNotContain("cdparanoia", d.Calls);
        Assert.Contains(s.Server.Logs, l => l.Contains("is ripped already and held in " + done));
    }
}
