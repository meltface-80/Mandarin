// Hdmi.cs — an HDMI output (item 545): a receiver or a TV on a Pi 4 or 5's HDMI port (vc4hdmi0, vc4hdmi1), or a
// computer's (an Intel or AMD graphics card's HDMI). What is on the other end says what it plays in its ELD (EDID-
// Like Data: CEA-861's audio blocks as the graphics driver hands them on), which ALSA gives as the PCM control "ELD"
// of each HDMI device: its name ("DENON-AVR"), and for LPCM the most channels, the rates and the depths. Read with
// amixer (alsa-utils): the Pi's driver has no /proc file for it, an HDA card's control is the same words. An output
// with nothing on it has an empty ELD and isn't listed. Played through ALSA's hdmi device (hdmi:CARD=…,DEV=n, its
// n-th HDMI output), which frames the samples as HDMI wants them (IEC 958).
using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Mandarin.Bridge;

internal static partial class Dacs
{
    /* What a receiver or TV says it plays: its name, the most LPCM channels, the rates and the depths. */
    public sealed record Eld(string Name, int Channels, List<int> Rates, List<int> Bits);

    private static readonly int[] SadRates = [32000, 44100, 48000, 88200, 96000, 176400, 192000];

    /* An ELD (HDA's version 2: CEA-861's monitor name and short audio descriptors) read; null where nothing is on the
       output (empty), or it plays no LPCM. */
    public static Eld? ReadEld(byte[] b)
    {
        if (b.Length < 20 || b[0] >> 3 != 2) return null;
        int mnl = b[4] & 0x1f, sads = b[5] >> 4;
        if (20 + mnl + 3 * sads > b.Length) return null;
        var name = Encoding.ASCII.GetString(b, 20, mnl).Trim('\0', ' ');
        int channels = 0;
        var rates = new SortedSet<int>();
        var bits = new SortedSet<int>();
        for (var k = 0; k < sads; k++)
        {
            var at = 20 + mnl + 3 * k;
            if (((b[at] >> 3) & 0xf) != 1) continue;   // LPCM's descriptor only (not AC-3, DTS, …)
            channels = Math.Max(channels, (b[at] & 7) + 1);
            for (var i = 0; i < SadRates.Length; i++) if ((b[at + 1] & (1 << i)) != 0 && PcmRates.Contains(SadRates[i])) rates.Add(SadRates[i]);
            if ((b[at + 2] & 1) != 0) bits.Add(16);
            if ((b[at + 2] & 6) != 0) bits.Add(24);   // 20 or 24 bits: given 24
        }
        return channels == 0 ? null : new Eld(name.Length > 0 ? name : "HDMI", channels, [.. rates], [.. bits]);
    }

    [GeneratedRegex(@"numid=(\d+),iface=PCM,name='ELD'(?:,device=(\d+))?")]
    private static partial Regex EldControl();

    [GeneratedRegex(@":\s*values=([0-9a-fA-Fx, ]+)")]
    private static partial Regex Values();

    /* Card [id]'s HDMI outputs with something on them, each played as its n-th (ALSA's hdmi:CARD=id,DEV=n). */
    public static IEnumerable<Dac> HdmiOf(string id, int card, string amixer)
    {
        var controls = EldControl().Matches(Run(amixer, "-c", id, "controls"))
            .Select(m => (Numid: m.Groups[1].Value, Device: m.Groups[2].Success ? int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture) : 0))
            .OrderBy(c => c.Device).ToList();
        for (var n = 0; n < controls.Count; n++)
        {
            var got = Values().Match(Run(amixer, "-c", id, "cget", "numid=" + controls[n].Numid));
            if (!got.Success) continue;
            var bytes = got.Groups[1].Value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(h => byte.TryParse(h.StartsWith("0x", StringComparison.OrdinalIgnoreCase) ? h[2..] : h, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var v) ? v : (byte)0).ToArray();
            if (ReadEld(bytes) is not { } eld) continue;
            yield return new Dac(id, controls[n].Device, eld.Name + " (HDMI)", "", "", eld.Rates, eld.Bits, null, [], [], Channels: eld.Channels,
                Hdmi: $"hdmi:CARD={id},DEV={n.ToString(CultureInfo.InvariantCulture)}") { CardIndex = card };
        }
    }

    /* amixer's answer, "" where it can't be run (no alsa-utils). */
    private static string Run(string amixer, params string[] args)
    {
        try
        {
            var psi = new ProcessStartInfo(amixer) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
            foreach (var a in args) psi.ArgumentList.Add(a);
            using var p = Process.Start(psi);
            if (p == null) return "";
            var text = p.StandardOutput.ReadToEnd();
            p.WaitForExit(3000);
            return text;
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException or IOException) { return ""; }
    }
}
