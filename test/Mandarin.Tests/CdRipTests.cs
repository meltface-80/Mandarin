using System.Buffers.Binary;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;

namespace Mandarin.Tests;

/// <summary>
/// An audio CD ripped as it goes in (CD-2 of todo.md), from a fake drive (test/StandIns/CdDrive.cs) and a fake
/// AccurateRip: every track bit-perfect once the drive's read offset is put right, the offset found from AccurateRip and
/// kept, FLAC level 8 verified, the disc ejected; a track that fails is read once more, and a disc with a track that
/// fails twice keeps nothing. AccurateRip's checksums here are worked out from its definition, apart from the server's.
/// </summary>
public sealed class CdRipTests
{
    private const int Sector = 588;

    // Four audio tracks, hidden audio before the first, then silence for the disc's last ten sectors.
    private static readonly long[] Starts = [33, 83, 123, 178];
    private const long Leadout = 240;

    private sealed record Drive(string Dir, Dictionary<string, string> Env, uint[] Pcm) : IAsyncDisposable
    {
        public FakeServer? Ar { get; set; }
        public string Calls => File.Exists(Path.Combine(Dir, "calls.log")) ? File.ReadAllText(Path.Combine(Dir, "calls.log")) : "";
        public async ValueTask DisposeAsync() { if (Ar != null) await Ar.DisposeAsync(); }
    }

    // The fake drive with its disc in, its read offset [offset], and AccurateRip knowing the disc unless [known] is false.
    private static async Task<Drive> Insert(int offset, bool known = true, JsonObject? extra = null)
    {
        var dir = Directory.CreateTempSubdirectory("cd-").FullName;
        var rng = new Random(681);
        var pcm = new uint[Leadout * Sector];
        for (var i = 0; i < (Leadout - 10) * Sector; i++) pcm[i] = (uint)rng.Next() ^ ((uint)rng.Next() << 16);
        var bytes = new byte[pcm.Length * 4];
        for (var i = 0; i < pcm.Length; i++) BinaryPrimitives.WriteUInt32LittleEndian(bytes.AsSpan(i * 4), pcm[i]);
        File.WriteAllBytes(Path.Combine(dir, "disc.pcm"), bytes);
        var disc = new JsonObject
        {
            ["tracks"] = new JsonArray([.. Starts.Select((s, i) => (JsonNode)new JsonObject { ["lsn"] = s, ["pre"] = i == 2 })]),
            ["leadout"] = Leadout,
            ["offset"] = offset,
            ["text"] = new JsonObject { ["TITLE"] = "Spun Silver", ["PERFORMER"] = "The Lathes", ["tracks"] = new JsonObject { ["1"] = new JsonObject { ["TITLE"] = "Groove One" } } },
        };
        foreach (var (k, v) in extra ?? []) disc[k] = v?.DeepClone();
        File.WriteAllText(Path.Combine(dir, "disc.json"), disc.ToJsonString());
        Directory.CreateDirectory(Path.Combine(dir, "sys", "sr0"));
        File.WriteAllText(Path.Combine(dir, "sys", "sr0", "dev"), "11:0\n");
        Directory.CreateDirectory(Path.Combine(dir, "udev"));
        File.WriteAllText(Path.Combine(dir, "udev", "b11:0"), "S:cdrom\nE:ID_VENDOR=PIONEER\nE:ID_MODEL=BD-RW_BDR-XD07\nE:ID_CDROM_MEDIA=1\nE:ID_CDROM_MEDIA_TRACK_COUNT_AUDIO=4\n");
        var env = new Dictionary<string, string>
        {
            ["CD_RIP"] = "1",
            ["CD_SYS_DIR"] = Path.Combine(dir, "sys"),
            ["CD_UDEV_DIR"] = Path.Combine(dir, "udev"),
            ["CD_DEV_DIR"] = Path.Combine(dir, "dev"),
        };
        foreach (var (name, part) in new[] { ("CD_INFO_BIN", "cd-info"), ("CDPARANOIA_BIN", "cdparanoia"), ("FLAC_BIN", "flac"), ("EJECT_BIN", "eject") })
            env[name] = StandIn.Script(part, Path.Combine(dir, part));
        var drive = new Drive(dir, env, pcm);
        drive.Ar = await FakeServer.Start(async ctx =>
        {
            File.AppendAllText(Path.Combine(dir, "accuraterip.log"), ctx.Request.Path + "\n");
            if (!known) { ctx.Response.StatusCode = 404; return; }
            await ctx.Response.Body.WriteAsync(Database(pcm));
        });
        env["ACCURATERIP_URL"] = drive.Ar.Base + "/accuraterip";
        return drive;
    }

    // Track [i] as it truly is.
    private static uint[] Truth(uint[] pcm, int i) =>
        pcm[(int)(Starts[i] * Sector)..(int)((i + 1 < Starts.Length ? Starts[i + 1] : Leadout) * Sector)];

    // AccurateRip's answer for the disc: one pressing, each track's v1 with confidence 12, then another pressing's v2.
    private static byte[] Database(uint[] pcm)
    {
        var o = new List<byte>();
        for (var pressing = 0; pressing < 2; pressing++)
        {
            o.Add((byte)Starts.Length);
            o.AddRange(new byte[12]);
            for (var i = 0; i < Starts.Length; i++)
            {
                var (v1, v2) = Checksums(Truth(pcm, i), i == 0, i == Starts.Length - 1);
                o.Add((byte)(pressing == 0 ? 12 : 3));
                o.AddRange(BitConverter.GetBytes(pressing == 0 ? v1 : v2));
                o.AddRange(new byte[4]);
            }
        }
        return [.. o];
    }

    // AccurateRip's definition: sample (as a 32-bit word) times its 1-based place, the first track from place 2,939,
    // the last to 2,940 places from its end; v1 the products' low 32 bits summed, v2 their high ones added too.
    private static (uint, uint) Checksums(uint[] s, bool first, bool last)
    {
        uint v1 = 0, v2 = 0;
        for (long p = 1; p <= s.Length; p++)
        {
            if ((first && p < 5 * Sector - 1) || (last && p > s.Length - 5 * Sector)) continue;
            var product = (ulong)s[p - 1] * (ulong)p;
            v1 += (uint)product;
            v2 += (uint)product + (uint)(product >> 32);
        }
        return (v1, v2);
    }

    private static string Rips(Session s) => Path.Combine(s.Lib.Data, "CD rips");

    private static async Task<string> Ripped(Session s, Drive d)
    {
        await Session.Until(() => Task.FromResult(d.Calls.Contains("eject ")), 60000, "the disc ejected");
        var dirs = Directory.Exists(Rips(s)) ? Directory.GetDirectories(Rips(s)) : [];
        return dirs.FirstOrDefault(x => !Path.GetFileName(x).StartsWith('.')) ?? "";
    }

    private static uint[] Samples(string wav)
    {
        var b = File.ReadAllBytes(wav);
        var o = new uint[(b.Length - 44) / 4];
        for (var i = 0; i < o.Length; i++) o[i] = BinaryPrimitives.ReadUInt32LittleEndian(b.AsSpan(44 + i * 4));
        return o;
    }

    [Test]
    public async Task A_disc_going_in_is_ripped_bit_perfect_its_drives_offset_found_from_AccurateRip_and_kept_then_ejected()
    {
        await using var d = await Insert(offset: 667);
        await using var s = await Session.Started(env: d.Env);
        var done = await Ripped(s, d);
        Assert.True(done.Length > 0, "a rip's folder: " + string.Join("\n", s.Server.Logs.Where(l => l.Contains("[cd]"))));
        for (var i = 0; i < Starts.Length; i++)
            Assert.True(Truth(d.Pcm, i).SequenceEqual(Samples(Path.Combine(done, $"{i + 1:00}.flac"))), $"track {i + 1} bit for bit");
        Assert.Equal(Starts.Length, Directory.GetFiles(done, "*.flac").Length);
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
        await using (var d = await Insert(offset: 0, extra: once))
        await using (var s = await Session.Started(env: d.Env))
        {
            var done = await Ripped(s, d);
            Assert.True(done.Length > 0, "ripped on the second reads");
            Assert.True(Truth(d.Pcm, 2).SequenceEqual(Samples(Path.Combine(done, "03.flac"))), "track 3 as read the second time");
            Assert.Equal(2, d.Calls.Split('\n').Count(l => l.StartsWith("cdparanoia ", StringComparison.Ordinal) && l.Contains(" -X 2 ", StringComparison.Ordinal)));
        }
        var twice = new JsonObject { ["fail"] = new JsonObject { ["2"] = 2 } };
        await using (var d = await Insert(offset: 0, extra: twice))
        await using (var s = await Session.Started(env: d.Env))
        {
            Assert.Equal("", await Ripped(s, d));
            Assert.Empty(Directory.GetDirectories(Rips(s)));
            Assert.Contains(s.Server.Logs, l => l.Contains("ERROR") && l.Contains("failed, nothing kept: track 2: cdparanoia couldn't read it: scsi_read error"));
        }
    }

    [Test]
    public async Task A_disc_AccurateRip_doesnt_know_is_ripped_unverified_and_one_ripped_already_is_only_ejected()
    {
        await using var d = await Insert(offset: 0, known: false);
        await using var s = await Session.Started(env: d.Env);
        var done = await Ripped(s, d);
        Assert.All(File.ReadAllLines(Path.Combine(d.Dir, "flac.jsonl")), l => Assert.Contains("ACCURATERIPRESULT=unverified (not in AccurateRip's database)", JsonSerializer.Deserialize<string[]>(l)!));
        Assert.Contains("unverified", File.ReadAllText(Path.Combine(done, "rip.log")));
        // Out (the drive empty for a look or two), then in again: nothing read, ejected.
        var record = Path.Combine(d.Dir, "udev", "b11:0");
        await Session.Until(() => Task.FromResult(!File.ReadAllText(record).Contains("MEDIA")), 10000, "the drive empty");
        await Task.Delay(4500);
        File.WriteAllText(Path.Combine(d.Dir, "calls.log"), "");
        File.AppendAllText(Path.Combine(d.Dir, "udev", "b11:0"), "E:ID_CDROM_MEDIA_TRACK_COUNT_AUDIO=4\n");
        await Session.Until(() => Task.FromResult(d.Calls.Contains("eject ")), 30000, "ejected again");
        Assert.DoesNotContain("cdparanoia", d.Calls);
        Assert.Contains(s.Server.Logs, l => l.Contains("is ripped already, in " + done));
    }
}
