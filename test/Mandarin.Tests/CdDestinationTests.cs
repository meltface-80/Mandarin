using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// Where ripped CDs go (CD-4 of todo.md): the internal storage drive's CD Rips folder unless another is chosen in
/// Settings → Music folders; a folder outside the music folders chosen joins them; with no storage drive and none chosen,
/// or the chosen folder's drive gone, a disc is ejected unread and the log says why. The machine's mounts are a table of
/// the test's (MANDARIN_MOUNTINFO), as a drive can't be mounted here.
/// </summary>
public sealed class CdDestinationTests
{
    private static Task<Session> Start(FakeCd d, FakeServer mb, FakeServer caa) =>
        Session.Started(new Dictionary<string, object?> { ["mbBaseUrl"] = mb.Base, ["coverartBaseUrl"] = caa.Base }, env: d.Env);

    private static async Task<JsonNode> Rips(Session s) => (await s.Api("library/folders")).J["cd_rips"]!;

    [Test]
    public async Task With_no_storage_drive_and_no_folder_chosen_a_disc_is_ejected_unread_and_the_log_says_why()
    {
        await using var d = await FakeCd.Insert(offset: 0, mounts: []);
        var (mb, caa) = await CdFilingTests.Services(CdFilingTests.Release("r-uk", "1999-03-01", "GB", CdFilingTests.Titles));
        await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
        {
            await d.Ejected();
            Assert.DoesNotContain("cdparanoia", d.Calls);
            Assert.Contains(s.Server.Logs, l => l.Contains("ERROR") && l.Contains("not ripped: there's no storage drive in the box"));
            var r = await Rips(s);
            Assert.Equal((Path.Combine(d.Internal, "CD Rips"), false, false), (r.Str("to"), r.Bool("chosen"), r.Bool("ready")));
            Assert.Contains("no storage drive", r.Str("why"));
        }
    }

    [Test]
    public async Task By_default_rips_go_to_the_storage_drive_a_folder_chosen_on_a_USB_drive_takes_them_and_joins_the_music_folders()
    {
        await using var d = await FakeCd.Insert(offset: 0, inDrive: false);
        var usb = Path.Combine(d.Dir, "USB");
        d.Mount(d.Internal, usb);
        var (mb, caa) = await CdFilingTests.Services(CdFilingTests.Release("r-uk", "1999-03-01", "GB", CdFilingTests.Titles));
        await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
        {
            var r = await Rips(s);
            Assert.Equal((Path.Combine(d.Internal, "CD Rips"), false, true), (r.Str("to"), r.Bool("chosen"), r.Bool("ready")));
            // Not a system folder, nor Mandarin's own.
            Assert.Equal(400, (await s.Api("library/cd-rips", new { to = "/proc/rips" })).Status);
            Assert.Equal(400, (await s.Api("library/cd-rips", new { to = Path.Combine(s.Lib.Data, "rips") })).Status);
            var to = Path.Combine(usb, "Rips");
            var set = await s.Api("library/cd-rips", new { to });
            Assert.Equal(200, set.Status);
            Assert.Equal((to, true, true), (set.J["cd_rips"].Str("to"), set.J["cd_rips"].Bool("chosen"), set.J["cd_rips"].Bool("ready")));
            Assert.Contains(to, set.J["folders"]!.AsArray().Select(f => f.Str("path")));
            d.PutIn();
            await d.Ejected();
            Assert.True(File.Exists(Path.Combine(to, "The Lathes", "Spun Silver (1998)", "01 Groove_ One.flac")), string.Join("\n", s.Server.Logs.Where(l => l.Contains("[cd]"))));
            Assert.False(Directory.Exists(Path.Combine(d.Internal, "CD Rips", "The Lathes")));
            // The storage drive again.
            var back = await s.Api("library/cd-rips", new { to = "" });
            Assert.Equal((Path.Combine(d.Internal, "CD Rips"), false, true), (back.J["cd_rips"].Str("to"), back.J["cd_rips"].Bool("chosen"), back.J["cd_rips"].Bool("ready")));
        }
    }

    [Test]
    public async Task A_disc_put_in_while_the_chosen_folders_drive_is_out_is_ejected_unread_and_the_log_says_why()
    {
        await using var d = await FakeCd.Insert(offset: 0, inDrive: false);
        var usb = Path.Combine(d.Dir, "USB");
        d.Mount(d.Internal, usb);
        var (mb, caa) = await CdFilingTests.Services(CdFilingTests.Release("r-uk", "1999-03-01", "GB", CdFilingTests.Titles));
        await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
        {
            var to = Path.Combine(usb, "Rips");
            Assert.Equal(200, (await s.Api("library/cd-rips", new { to })).Status);
            d.Mount(d.Internal);   // the USB drive pulled out (its folder left behind, as an empty mount point is)
            var r = await Rips(s);
            Assert.Equal((to, true, false), (r.Str("to"), r.Bool("chosen"), r.Bool("ready")));
            Assert.Contains("isn't there", r.Str("why"));
            d.PutIn();
            await d.Ejected();
            Assert.DoesNotContain("cdparanoia", d.Calls);
            Assert.Contains(s.Server.Logs, l => l.Contains("ERROR") && l.Contains($"not ripped: CD rips go to {to}, which isn't there"));
            Assert.Empty(Directory.GetFileSystemEntries(to));
        }
    }

    [Test]
    public async Task A_disc_put_in_with_the_storage_drive_full_is_ejected_unread_and_the_log_says_why()
    {
        await using var d = await FakeCd.Insert(offset: 0);
        d.Env["CD_RIP_MIN_FREE_MB"] = "999999999";
        var (mb, caa) = await CdFilingTests.Services(CdFilingTests.Release("r-uk", "1999-03-01", "GB", CdFilingTests.Titles));
        await using (mb) await using (caa) await using (var s = await Start(d, mb, caa))
        {
            await d.Ejected();
            Assert.DoesNotContain("cdparanoia", d.Calls);
            Assert.Contains(s.Server.Logs, l => l.Contains("ERROR") && l.Contains($"not ripped: {Path.Combine(d.Internal, "CD Rips")} is full ("));
            Assert.Contains("is full", (await Rips(s)).Str("why"));
        }
    }
}
