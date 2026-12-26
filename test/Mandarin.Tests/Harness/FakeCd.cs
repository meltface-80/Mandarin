using System.Buffers.Binary;
using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// A CD drive with a disc in it, for the CD ripping tests (CD-2 and CD-3 of todo.md): the stand-ins for cd-info,
/// cdparanoia, flac and eject (test/StandIns/CdDrive.cs) over a disc of four audio tracks with hidden audio before the
/// first and silence in its last ten sectors, udev's record saying it is in, and a fake AccurateRip whose checksums are
/// worked out from AccurateRip's definition, apart from the server's. The internal storage drive (where rips go unless
/// another folder is chosen, CD-4) is a folder of its own, "mounted" in a table of mounts the server reads in place of the
/// machine's.
/// </summary>
public sealed class FakeCd : IAsyncDisposable
{
    /// <summary>Samples in a sector.</summary>
    public const int Sector = 588;

    /// <summary>Where the audio tracks start, in sectors.</summary>
    public static readonly long[] Starts = [33, 83, 123, 178];

    /// <summary>Where the disc ends.</summary>
    public const long Leadout = 240;

    /// <summary>The drive's folder: its programs, the disc, and what was asked of them.</summary>
    public required string Dir { get; init; }

    /// <summary>The environment that points the server at it.</summary>
    public required Dictionary<string, string> Env { get; init; }

    /// <summary>The disc's true audio from sector 0, one word a stereo sample.</summary>
    public required uint[] Pcm { get; init; }

    /// <summary>The internal storage drive's mount point.</summary>
    public string Internal => Path.Combine(Dir, "Internal");

    private FakeServer? ar;

    /// <summary>Every call made of the drive's programs, one a line.</summary>
    public string Calls => File.Exists(Path.Combine(Dir, "calls.log")) ? File.ReadAllText(Path.Combine(Dir, "calls.log")) : "";

    /// <summary>
    /// The drive with its disc in (or not yet, <paramref name="inDrive"/> false): its read offset <paramref name="offset"/>,
    /// AccurateRip knowing the disc unless <paramref name="known"/> is false, <paramref name="extra"/> laid over disc.json
    /// (fail, wrong, text), <paramref name="mounts"/> the drives mounted (the internal storage drive unless said).
    /// </summary>
    public static async Task<FakeCd> Insert(int offset, bool known = true, JsonObject? extra = null, string[]? mounts = null, bool inDrive = true)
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
        File.WriteAllText(Path.Combine(dir, "udev", "b11:0"), "S:cdrom\nE:ID_VENDOR=PIONEER\nE:ID_MODEL=BD-RW_BDR-XD07\n" + (inDrive ? Media : ""));
        var env = new Dictionary<string, string>
        {
            ["CD_RIP"] = "1",
            ["CD_SYS_DIR"] = Path.Combine(dir, "sys"),
            ["CD_UDEV_DIR"] = Path.Combine(dir, "udev"),
            ["CD_DEV_DIR"] = Path.Combine(dir, "dev"),
            ["CD_INTERNAL_DIR"] = Path.Combine(dir, "Internal"),
            ["MANDARIN_MOUNTINFO"] = Path.Combine(dir, "mountinfo"),
        };
        foreach (var (name, part) in new[] { ("CD_INFO_BIN", "cd-info"), ("CDPARANOIA_BIN", "cdparanoia"), ("FLAC_BIN", "flac"), ("METAFLAC_BIN", "metaflac"), ("EJECT_BIN", "eject") })
            env[name] = StandIn.Script(part, Path.Combine(dir, part));
        var cd = new FakeCd { Dir = dir, Env = env, Pcm = pcm };
        Directory.CreateDirectory(cd.Internal);
        cd.Mount(mounts ?? [cd.Internal]);
        cd.ar = await FakeServer.Start(async ctx =>
        {
            File.AppendAllText(Path.Combine(dir, "accuraterip.log"), ctx.Request.Path + "\n");
            if (!known) { ctx.Response.StatusCode = 404; return; }
            await ctx.Response.Body.WriteAsync(Database(pcm));
        });
        env["ACCURATERIP_URL"] = cd.ar.Base + "/accuraterip";
        return cd;
    }

    private const string Media = "E:ID_CDROM_MEDIA=1\nE:ID_CDROM_MEDIA_TRACK_COUNT_AUDIO=4\n";

    /// <summary>The machine's mounts: the system disk, and <paramref name="points"/> (each made a folder).</summary>
    public void Mount(params string[] points)
    {
        var lines = new List<string> { "21 1 259:2 / / rw,relatime shared:1 - ext4 /dev/root rw" };
        for (var i = 0; i < points.Length; i++)
        {
            Directory.CreateDirectory(points[i]);
            lines.Add($"{30 + i} 21 8:{i + 1} / {points[i].Replace(" ", "\\040", StringComparison.Ordinal)} rw,noatime shared:{2 + i} - ext4 /dev/sd{(char)('a' + i)}1 rw");
        }
        File.WriteAllText(Path.Combine(Dir, "mountinfo"), string.Join("\n", lines) + "\n");
    }

    /// <summary>The disc put in (udev's record says so).</summary>
    public void PutIn() => File.AppendAllText(Path.Combine(Dir, "udev", "b11:0"), Media);

    /// <summary>The disc put in again once the drive has been seen empty: udev's record says so.</summary>
    public async Task Reinsert()
    {
        var record = Path.Combine(Dir, "udev", "b11:0");
        await Session.Until(() => Task.FromResult(!File.ReadAllText(record).Contains("MEDIA")), 10000, "the drive empty");
        await Task.Delay(4500);
        File.WriteAllText(Path.Combine(Dir, "calls.log"), "");
        PutIn();
    }

    /// <summary>Track <paramref name="i"/> (from 0) as it truly is.</summary>
    public uint[] Truth(int i) =>
        Pcm[(int)(Starts[i] * Sector)..(int)((i + 1 < Starts.Length ? Starts[i + 1] : Leadout) * Sector)];

    /// <summary>A WAV's samples (the stand-in flac's "FLAC" is the WAV it was given).</summary>
    public static uint[] Samples(string wav)
    {
        var b = File.ReadAllBytes(wav);
        var o = new uint[(b.Length - 44) / 4];
        for (var i = 0; i < o.Length; i++) o[i] = BinaryPrimitives.ReadUInt32LittleEndian(b.AsSpan(44 + i * 4));
        return o;
    }

    /// <summary>Waited on until the disc is ejected.</summary>
    public Task Ejected(int ms = 60000) => Session.Until(() => Task.FromResult(Calls.Contains("eject ")), ms, "the disc ejected");

    // AccurateRip's answer for the disc: one pressing, each track's v1 with confidence 12, then another pressing's v2.
    private static byte[] Database(uint[] pcm)
    {
        var o = new List<byte>();
        var cd = new FakeCd { Dir = "", Env = [], Pcm = pcm };
        for (var pressing = 0; pressing < 2; pressing++)
        {
            o.Add((byte)Starts.Length);
            o.AddRange(new byte[12]);
            for (var i = 0; i < Starts.Length; i++)
            {
                var (v1, v2) = Checksums(cd.Truth(i), i == 0, i == Starts.Length - 1);
                o.Add((byte)(pressing == 0 ? 12 : 3));
                o.AddRange(BitConverter.GetBytes(pressing == 0 ? v1 : v2));
                o.AddRange(new byte[4]);
            }
        }
        return [.. o];
    }

    // AccurateRip's definition (accuraterip-checksum.c, item 687): sample (as a 32-bit word) times its 1-based place, the
    // first track from place 2,940 (five sectors), the last to 2,940 places from its end, both ends in; v1 the products'
    // low 32 bits summed, v2 their high ones added too. Pinned to that program's own answers (CdChecksumTests).
    internal static (uint, uint) Checksums(uint[] s, bool first, bool last)
    {
        uint v1 = 0, v2 = 0;
        for (long p = 1; p <= s.Length; p++)
        {
            if ((first && p < 5 * Sector) || (last && p > s.Length - 5 * Sector)) continue;
            var product = (ulong)s[p - 1] * (ulong)p;
            v1 += (uint)product;
            v2 += (uint)product + (uint)(product >> 32);
        }
        return (v1, v2);
    }

    /// <inheritdoc/>
    public async ValueTask DisposeAsync() { if (ar != null) await ar.DisposeAsync(); }
}
