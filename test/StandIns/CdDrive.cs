using System.Buffers.Binary;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Mandarin.StandIns;

/// <summary>
/// A CD drive with a disc in it, as far as CD ripping uses one (CD-2 of todo.md): cd-info, cdparanoia, flac and eject,
/// each a part of its own. The disc is disc.json beside the script (its tracks' starts in sectors, whether each is
/// audio or pre-emphasised, the lead-out, CD-Text, the drive's read offset in samples, and how many times a track's
/// read fails or comes back wrong) and disc.pcm, the disc's true audio from sector 0 (hidden audio before track 1 too), one 32-bit word a stereo
/// sample. cdparanoia reads a track as the drive would, every sample the offset early, silence where the drive can't
/// read; flac copies the WAV it is given and writes its arguments down, as metaflac does its; eject takes the disc out of udev's record.
/// Every call is written down in calls.log.
/// </summary>
public static class CdDrive
{
    private const int Sector = 588;

    /// <summary>The part played: its exit code.</summary>
    public static int Run(string part, string script, string[] args)
    {
        var dir = Path.GetDirectoryName(Path.GetFullPath(script))!;
        File.AppendAllText(Path.Combine(dir, "calls.log"), part + " " + string.Join(' ', args) + "\n");
        var disc = JsonNode.Parse(File.ReadAllText(Path.Combine(dir, "disc.json")))!.AsObject();
        return part switch
        {
            "cd-info" => Info(disc),
            "cdparanoia" => Read(dir, disc, args),
            "flac" => Flac(dir, args),
            "metaflac" => Metaflac(dir, args),
            _ => Eject(),
        };
    }

    private static JsonArray Tracks(JsonObject disc) => disc["tracks"]!.AsArray();

    // As cd-info says it (libcdio 2.2's, with --no-header --no-device-info --no-analyze --no-disc-mode).
    private static int Info(JsonObject disc)
    {
        var o = new StringBuilder("CD location   : /dev/sr0\nCD driver name: GNU/Linux\n   access mode: IOCTL\n\n__________________________________\n\n");
        var tracks = Tracks(disc);
        o.Append(CultureInfo.InvariantCulture, $"CD-ROM Track List (1 - {tracks.Count})\n  #: MSF       LSN    Type   Green? Copy? Channels Premphasis?\n");
        string Msf(long lsn) { var f = lsn + 150; return $"{f / 4500:00}:{f / 75 % 60:00}:{f % 75:00}"; }
        for (var i = 0; i < tracks.Count; i++)
        {
            var t = tracks[i]!;
            var lsn = (long)t["lsn"]!;
            if ((bool?)t["data"] == true) o.Append(CultureInfo.InvariantCulture, $"{i + 1,3}: {Msf(lsn)}  {lsn:000000} data   false  no\n");
            else o.Append(CultureInfo.InvariantCulture, $"{i + 1,3}: {Msf(lsn)}  {lsn:000000} audio  false  no    2        {((bool?)t["pre"] == true ? "yes" : "no")}\n");
        }
        var leadout = (long)disc["leadout"]!;
        o.Append(CultureInfo.InvariantCulture, $"170: {Msf(leadout)}  {leadout:000000} leadout (40 MB raw, 40 MB formatted)\nMedia Catalog Number (MCN): not available\nLast CD Session LSN: not supported by drive/driver\naudio status: no status\n");
        if (disc["text"] is JsonObject text)
        {
            o.Append("\nLanguage 0 'English':\n\tCD-TEXT for Disc:\n");
            foreach (var (k, v) in text.Where(p => p.Key != "tracks")) o.Append(CultureInfo.InvariantCulture, $"\t{k}: {v}\n");
            if (text["tracks"] is JsonObject per)
                foreach (var (n, fields) in per)
                {
                    o.Append(CultureInfo.InvariantCulture, $"\tCD-TEXT for Track {int.Parse(n, CultureInfo.InvariantCulture),2}:\n");
                    foreach (var (k, v) in fields!.AsObject()) o.Append(CultureInfo.InvariantCulture, $"\t{k}: {v}\n");
                }
        }
        Console.Write(o.ToString());
        return 0;
    }

    // cdparanoia -d DEV -w -O 0 -X TRACK FILE
    private static int Read(string dir, JsonObject disc, string[] args)
    {
        var track = int.Parse(args[^2], CultureInfo.InvariantCulture);
        var wav = args[^1];
        var tracks = Tracks(disc);
        var t = tracks[track - 1]!;
        if (Count(dir, "fail", disc, track)) { Console.Error.WriteLine("scsi_read error: sector=" + t["lsn"] + " status=8000"); return 1; }
        var next = track < tracks.Count ? (long)tracks[track]!["lsn"]! : (long)disc["leadout"]!;
        if (track < tracks.Count && (bool?)tracks[track]!["data"] == true) next -= 11400;
        var start = (long)t["lsn"]! * Sector;
        var length = (next - (long)t["lsn"]!) * Sector;
        var offset = (long?)disc["offset"] ?? 0;
        var pcm = File.ReadAllBytes(Path.Combine(dir, "disc.pcm"));
        var data = new byte[length * 4];
        for (long k = 0; k < length; k++)
        {
            var at = start + k - offset;
            if (at >= 0 && (at + 1) * 4 <= pcm.Length) Array.Copy(pcm, at * 4, data, k * 4, 4);
        }
        if (Count(dir, "wrong", disc, track)) data[length * 2] ^= 0x5A;
        using var f = File.Create(wav);
        var h = new byte[44];
        Encoding.ASCII.GetBytes("RIFF").CopyTo(h, 0); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(4), (uint)(36 + data.Length));
        Encoding.ASCII.GetBytes("WAVEfmt ").CopyTo(h, 8); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(16), 16);
        BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(20), 1); BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(22), 2);
        BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(24), 44100); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(28), 176400);
        BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(32), 4); BinaryPrimitives.WriteUInt16LittleEndian(h.AsSpan(34), 16);
        Encoding.ASCII.GetBytes("data").CopyTo(h, 36); BinaryPrimitives.WriteUInt32LittleEndian(h.AsSpan(40), (uint)data.Length);
        f.Write(h);
        f.Write(data);
        return 0;
    }

    // Whether this read of [track] is one disc.json's [what] ("fail": {"2": 1}) has it go wrong, counted in reads.json.
    private static bool Count(string dir, string what, JsonObject disc, int track)
    {
        var times = (int?)disc[what]?[track.ToString(CultureInfo.InvariantCulture)] ?? 0;
        if (times == 0) return false;
        var file = Path.Combine(dir, "reads.json");
        var reads = File.Exists(file) ? JsonNode.Parse(File.ReadAllText(file))!.AsObject() : [];
        var key = what + track;
        var n = ((int?)reads[key] ?? 0) + 1;
        reads[key] = n;
        File.WriteAllText(file, reads.ToJsonString());
        return n <= times;
    }

    // flac -8 --verify --silent -f -o OUT [-T NAME=VALUE]… WAV: the WAV copied to OUT, the arguments in flac.jsonl.
    private static int Flac(string dir, string[] args)
    {
        var o = Array.IndexOf(args, "-o");
        File.Copy(args[^1], args[o + 1], true);
        File.AppendAllText(Path.Combine(dir, "flac.jsonl"), JsonSerializer.Serialize(args) + "\n");
        return 0;
    }

    // metaflac --remove-all-tags --set-tag=NAME=VALUE… [--import-picture-from=FILE] FLAC (CD-5): its arguments in
    // metaflac.jsonl, as it would refuse an option it doesn't take; the file must be there.
    private static int Metaflac(string dir, string[] args)
    {
        File.AppendAllText(Path.Combine(dir, "metaflac.jsonl"), JsonSerializer.Serialize(args) + "\n");
        var ok = File.Exists(args[^1]) && args[..^1].All(a => a == "--remove-all-tags" || a.StartsWith("--set-tag=", StringComparison.Ordinal)
            || a.StartsWith("--import-picture-from=", StringComparison.Ordinal));
        return ok ? 0 : 1;
    }

    // The disc out: udev's record of every drive says no media.
    private static int Eject()
    {
        if (Environment.GetEnvironmentVariable("CD_UDEV_DIR") is { Length: > 0 } udev)
            foreach (var f in Directory.GetFiles(udev))
                File.WriteAllLines(f, File.ReadAllLines(f).Where(l => !l.StartsWith("E:ID_CDROM_MEDIA", StringComparison.Ordinal)));
        return 0;
    }
}
