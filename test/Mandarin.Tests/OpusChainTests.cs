using System.Diagnostics;
using System.Text;

namespace Mandarin.Tests;

/// <summary>
/// The Opus the phone plays away from home, by the owner's chain (bug list item 579, Mallard's Opus.pm and mallarddsp;
/// the server's OpusChain.cs): 64-bit float, −3 dB, 48 kHz by soxr, 32-bit float to libopus 256 kbps, and +3 dB written
/// into the file's own header, which every decoder applies (ffmpeg's here, as the app's libopus does), so it plays at the
/// file's own level with the peaks between its samples whole. Made by the server itself, through a download.
/// </summary>
public sealed class OpusChainTests
{
    /* Decoded as the phone's libopus decodes it: 32-bit float, the header's gain applied; ffmpeg refuses a page whose CRC is wrong. */
    private static float[] Decoded(string file)
    {
        var psi = new ProcessStartInfo(Fixtures.Ffmpeg) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var a in new[] { "-hide_banner", "-v", "error", "-i", file, "-f", "f32le", "pipe:1" }) psi.ArgumentList.Add(a);
        using var p = Process.Start(psi)!;
        var err = p.StandardError.ReadToEndAsync();
        using var ms = new MemoryStream();
        p.StandardOutput.BaseStream.CopyTo(ms);
        p.WaitForExit();
        Assert.True(p.ExitCode == 0, "decoded (its first page's CRC good): " + err.Result);
        var bytes = ms.ToArray();
        var f = new float[bytes.Length / 4];
        Buffer.BlockCopy(bytes, 0, f, 0, f.Length * 4);
        return f;
    }

    private static (double Peak, double RmsDb) Measure(float[] s, int skip)
    {
        double peak = 0, sum = 0; var n = 0;
        for (var i = skip; i < s.Length - skip; i++) { peak = Math.Max(peak, Math.Abs(s[i])); sum += (double)s[i] * s[i]; n++; }
        return (peak, 10 * Math.Log10(sum / n));
    }

    /* The file's first page, OpusHead's output gain set to [q78], its CRC made again (the test's own Ogg CRC). */
    private static void SetGain(string file, short q78)
    {
        var d = File.ReadAllBytes(file);
        var n = d[26]; var len = 0;
        for (var i = 0; i < n; i++) len += d[27 + i];
        var body = 27 + n;
        Assert.Equal("OpusHead", Encoding.ASCII.GetString(d, body, 8));
        d[body + 16] = (byte)(q78 & 0xff); d[body + 17] = (byte)((q78 >> 8) & 0xff);
        var page = d[..(body + len)];
        page[22] = page[23] = page[24] = page[25] = 0;
        uint c = 0;
        foreach (var b in page)
        {
            var r = ((c >> 24) ^ b) << 24;
            for (var k = 0; k < 8; k++) r = (r & 0x80000000) != 0 ? (r << 1) ^ 0x04c11db7 : r << 1;
            c = (c << 8) ^ r;
        }
        BitConverter.GetBytes(c).CopyTo(d, 22);
        File.WriteAllBytes(file, d);
    }

    [Test]
    public async Task A_loud_master_comes_back_at_its_own_level_with_the_peaks_between_its_samples_whole()
    {
        Needs.Server(); Needs.Ffmpeg();
        var lib = Fixtures.MakeLibrary();
        var loud = Path.Combine(lib.Music, "Artist L", "Loud", "01 Over.flac");
        var mono = Path.Combine(lib.Music, "Artist L", "Loud", "02 One.flac");
        Directory.CreateDirectory(Path.GetDirectoryName(loud)!);
        // A quarter of 44.1 kHz at 45°: every sample at full scale, the wave between them √2 over it (+3 dB true peak),
        // as a loud master's are.
        Assert.Equal(0, Fixtures.Run(["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "aevalsrc=sqrt(2)*sin(2*PI*11025*t+PI/4)|sqrt(2)*sin(2*PI*11025*t+PI/4):s=44100:d=3",
            "-sample_fmt", "s16", "-metadata", "title=Over", "-metadata", "artist=Artist L", "-metadata", "album=Loud", "-metadata", "track=1", loud]).Code);
        Assert.Equal(0, Fixtures.Run(["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=1000:duration=3:sample_rate=48000",
            "-ac", "1", "-sample_fmt", "s16", "-metadata", "title=One", "-metadata", "artist=Artist L", "-metadata", "album=Loud", "-metadata", "track=2", mono]).Code);
        await using var s = await Session.Started(lib: lib);
        await Session.Until(async () => (await s.Album("Loud")) != null, 15000, "the loud album");
        var a = (await s.Api($"download/album?offset={(await s.Album("Loud"))!.Num("offset")}&quality=opus")).J;
        var tracks = a["tracks"].Items().ToList();
        var dir = Directory.CreateTempSubdirectory("musicd-opus-").FullName;
        try
        {
            var made = new List<string>();
            foreach (var t in tracks)
            {
                var r = await Bytes.Get(s.Base + t.Str("path"), s.H);
                Assert.Equal(200, r.Status);
                var f = Path.Combine(dir, made.Count + ".opus");
                await File.WriteAllBytesAsync(f, r.Body);
                made.Add(f);
                var head = r.Body.AsSpan().IndexOf("OpusHead"u8);
                Assert.True(head >= 0);
                Assert.True(BitConverter.ToUInt32(r.Body, head + 12) == 48000, "OpusHead input sample rate: 48 kHz");
                Assert.True(BitConverter.ToInt16(r.Body, head + 16) == 768, "+3 dB in the header (Q7.8): " + BitConverter.ToInt16(r.Body, head + 16));
                Assert.True(r.Body.AsSpan().IndexOf("MANDARIN=f64"u8) >= 0, "marked as made by this chain");
            }

            // The loud one: its own level, its peaks whole (ffmpeg's decoder applies the header's gain, in float).
            var (peak, rms) = Measure(Decoded(made[0]), 48000);
            Assert.True(Math.Abs(rms) < 0.05, $"at the file's own level: {rms:F3} dB");
            Assert.True(peak > 1.35, $"the peaks between the samples whole: {peak:F3}");
            // What is stored is 3 dB down: within full scale but for the encoder's own overshoot.
            var stored = Path.Combine(dir, "stored.opus");
            File.Copy(made[0], stored);
            SetGain(stored, 0);
            var (sp, srms) = Measure(Decoded(stored), 48000);
            Assert.True(Math.Abs(srms + 3) < 0.05, $"stored 3 dB down: {srms:F3} dB");
            Assert.True(sp < 1.05, $"stored within full scale: {sp:F3}");

            // The mono one, already 48 kHz: doubled at its own level, both sides the same.
            var m = Decoded(made[1]);
            var (_, srcRms) = Measure(Decoded(mono), 24000);
            var left = Enumerable.Range(0, m.Length / 2).Select(i => m[2 * i]).ToArray();
            var right = Enumerable.Range(0, m.Length / 2).Select(i => m[2 * i + 1]).ToArray();
            // The same to within half a 24-bit step (2^-24, −144 dB), not bit for bit (item 590): libopus 1.6 codes each
            // side's band energies by itself, so on some processors a doubled mono comes back with its sides apart by the
            // float's rounding, −150 dB at most; a side that isn't the other (another level, a sample out) is far over it.
            var apart = Enumerable.Range(0, left.Length).Max(i => Math.Abs((double)left[i] - right[i]));
            Assert.True(left.Length > 0 && apart <= 1.0 / (1 << 24), $"a mono file doubled: left and right the same (apart by {apart:G3})");
            Assert.True(Math.Abs(Measure(left, 24000).RmsDb - srcRms) < 0.05, $"at its own level: {Measure(left, 24000).RmsDb:F3} against {srcRms:F3} dB");
        }
        finally { Directory.Delete(dir, true); }
    }
}
