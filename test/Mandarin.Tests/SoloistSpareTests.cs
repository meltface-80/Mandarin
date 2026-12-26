using System.Text.RegularExpressions;

namespace Mandarin.Tests;

/// <summary>
/// A sound server kept ready for the next Spotify track (bug list item 714, Connect/SoloistRoom.cs). Each track is made
/// by a Soloist of its own into a private PulseAudio, which was started afresh for it, the track waiting on it: now one
/// is made ready as a track's making starts, the next takes it, and one left unused for its while is stopped. How long
/// the sound server and Soloist took before the first sound is logged. Soloist and PulseAudio are the stand-ins.
/// </summary>
public sealed partial class SoloistSpareTests
{
    [GeneratedRegex(@"spotify:track:(trk\d): first sound \d+\.\d s after it was asked for \(sound server (ready|\d+\.\d s), Soloist \d+\.\d s\)")]
    private static partial Regex FirstSound();

    // This server's track sound servers: the PulseAudio stand-ins with its tracks' home.
    private static int SoundServers(Session s)
    {
        var home = "HOME=" + Path.Combine(s.Lib.Data, "spotify", "track");
        return Directory.GetDirectories("/proc").Count(d =>
        {
            try { return File.ReadAllText(Path.Combine(d, "cmdline")).Contains("module-pipe-sink", StringComparison.Ordinal) && File.ReadAllText(Path.Combine(d, "environ")).Split('\0').Contains(home); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return false; }
        });
    }

    [Test]
    public async Task The_next_track_takes_the_sound_server_made_ready_and_one_left_unused_is_stopped()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, _, tracks) = await SpotifyMakesTests.Started([3, 3, 3], env: new() { ["MANDARIN_SPARE_KEEP_MS"] = "8000" });
        await using var session = s;
        await using var soloist = cdn;
        int Servers() => SoundServers(s);
        string Server(string id) => s.Server.Logs.Select(l => FirstSound().Match(l)).Where(m => m.Success && m.Groups[1].Value == id).Select(m => m.Groups[2].Value).LastOrDefault() ?? "none";
        async Task Made(int i) => Assert.Equal(200, (await Bytes.Get(s.Base + $"/stream/t{tracks[i]}.44100-24.flac", s.H)).Status);

        // The first track: nothing ready yet, its sound server started for it, and one made ready for the next.
        Assert.Equal(0, Servers());
        await Made(0);
        Assert.Matches(@"^\d+\.\d s$", Server("trk1"));
        await Session.Until(() => Task.FromResult(Servers() == 1), 10000, "a sound server made ready for the next track");

        // The next takes it.
        await Made(1);
        Assert.Equal("ready", Server("trk2"));

        // One made ready again, then left unused: stopped after its while, and the next track's started for it.
        await Session.Until(() => Task.FromResult(Servers() == 1), 10000, "another made ready");
        await Session.Until(() => Task.FromResult(Servers() == 0), 20000, "the unused one stopped after its while");
        await Made(2);
        Assert.Matches(@"^\d+\.\d s$", Server("trk3"));
    }

    [Test]
    public async Task A_Spotify_album_opened_has_a_sound_server_made_ready_though_its_first_track_is_made()
    {
        if (!OperatingSystem.IsLinux()) Assert.Skip("Spotify Soloist runs on Linux only");
        Needs.Server(); Needs.Ffmpeg();
        var (s, cdn, album, tracks) = await SpotifyMakesTests.Started([3, 3], env: new() { ["MANDARIN_SPARE_KEEP_MS"] = "4000" });
        await using var session = s;
        await using var soloist = cdn;
        // Its first track made, and the sound server made ready then left to stop.
        Assert.Equal(200, (await Bytes.Get(s.Base + $"/stream/t{tracks[0]}.44100-24.flac", s.H)).Status);
        await Session.Until(() => Task.FromResult(SoundServers(s) == 0), 20000, "the ready one stopped after its while");

        // Its page opened: nothing to make, but a sound server ready for whichever track is played.
        Assert.Equal("made", (string?)(await s.Api("spotify/ready", new { offset = album })).Json?["ready"]);
        await Session.Until(() => Task.FromResult(SoundServers(s) == 1), 10000, "a sound server made ready as its page opened");
    }
}
