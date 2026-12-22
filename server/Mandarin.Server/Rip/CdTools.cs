// CdTools.cs — the programs CD ripping uses (CD-2 of todo.md), each run to its end: cd-info for the disc's table of
// contents and CD-Text, cdparanoia for a track's secure read, flac to encode, eject. Each is found where Mandarin OS
// installs it, or where CD_INFO_BIN, CDPARANOIA_BIN, FLAC_BIN or EJECT_BIN say (the tests' stand-ins).
using System.Text;

namespace Mandarin.Server.Rip;

internal static class CdTools
{
    private static string Bin(string env, string name) => Environment.GetEnvironmentVariable(env) is { Length: > 0 } b ? b : name;

    /// <summary>cd-info's answer for <paramref name="device"/>: its table of contents and CD-Text, no data track's filesystem.</summary>
    public static async Task<(bool Ok, string Text)> Info(string device)
    {
        var (code, output, err) = await Covers.Run(Bin("CD_INFO_BIN", "cd-info"), ["--no-header", "--no-device-info", "--no-analyze", "--no-disc-mode", "--no-cddb", "--no-vcd", "--cdrom-device=" + device], null, 1 << 20, TimeSpan.FromMinutes(2));
        return code == 0 ? (true, Encoding.UTF8.GetString(output)) : (false, Last(err));
    }

    /// <summary>
    /// Track <paramref name="track"/> read by cdparanoia's secure read into <paramref name="wav"/>, as it is on the disc
    /// (no offset: Ripper puts the drive's right); a read it had to skip over is a failure (-X). Null, or why it failed.
    /// </summary>
    public static async Task<string?> Read(string device, int track, string wav)
    {
        var (code, _, err) = await Covers.Run(Bin("CDPARANOIA_BIN", "cdparanoia"), ["-d", device, "-w", "-O", "0", "-X", track.ToString(System.Globalization.CultureInfo.InvariantCulture), wav], null, 1 << 16, TimeSpan.FromMinutes(40));
        if (code == 0 && File.Exists(wav)) return null;
        return code == -1 && err == "timed out" ? "the read took longer than 40 minutes" : "cdparanoia couldn't read it" + (Last(err) is { Length: > 0 } why ? ": " + why : "");
    }

    /// <summary><paramref name="wav"/> encoded to <paramref name="flac"/> at level 8, checked as it is written (--verify), with <paramref name="tags"/> and the front cover <paramref name="picture"/>. Null, or why it failed.</summary>
    public static async Task<string?> Encode(string wav, string flac, IEnumerable<(string Name, string Value)> tags, string? picture = null)
    {
        var args = new List<string> { "-8", "--verify", "--silent", "-f", "-o", flac };
        if (picture != null) args.Add("--picture=" + picture);
        foreach (var (name, value) in tags) args.AddRange(["-T", name + "=" + value]);
        args.Add(wav);
        var (code, _, err) = await Covers.Run(Bin("FLAC_BIN", "flac"), args, null, 1 << 16, TimeSpan.FromMinutes(20));
        return code == 0 && File.Exists(flac) ? null : "flac couldn't encode it" + (Last(err) is { Length: > 0 } why ? ": " + why : "");
    }

    /// <summary><paramref name="flac"/>'s tags all replaced by <paramref name="tags"/>, and <paramref name="picture"/> added as its front cover (CD-5). Null, or why it failed.</summary>
    public static async Task<string?> Retag(string flac, IEnumerable<(string Name, string Value)> tags, string? picture = null)
    {
        var args = new List<string> { "--remove-all-tags" };
        foreach (var (name, value) in tags) args.Add("--set-tag=" + name + "=" + value);
        // A held rip has no picture yet; metaflac won't take --remove with these (one major operation, or shorthand ones).
        if (picture != null) args.Add("--import-picture-from=" + picture);
        args.Add(flac);
        var (code, _, err) = await Covers.Run(Bin("METAFLAC_BIN", "metaflac"), args, null, 1 << 16, TimeSpan.FromMinutes(2));
        return code == 0 ? null : "metaflac couldn't tag it" + (Last(err) is { Length: > 0 } why ? ": " + why : "");
    }

    /// <summary>The disc in <paramref name="device"/> ejected; whether it was.</summary>
    public static async Task<bool> Eject(string device) =>
        (await Covers.Run(Bin("EJECT_BIN", "eject"), [device], null, 1 << 12, TimeSpan.FromSeconds(30))).Code == 0;

    // The last line a program wrote that says something (cdparanoia's progress overwrites itself with \r).
    private static string Last(string err) =>
        err.Split('\n', '\r').Select(l => l.Trim()).LastOrDefault(l => l.Length > 0) ?? "";
}
