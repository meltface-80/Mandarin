using System.Diagnostics;

namespace Mandarin.Tests;

/// <summary>
/// Mandarin OS updated from Mandarin's Settings → Updates (item 589), at home or away: the server asks Mandarin OS by
/// its request file, as Shut down does, and the box's own script (os/…/mandarin-os/update-request, run here as its
/// path unit runs it, with systemctl stood in for) answers. Away over Tailscale, signed in: a check finds the newer
/// version, and the update is started; never while one is under way. A Mandarin OS older than 0.1.19 (no request
/// folder) is said to be updated once from its system page; elsewhere there is no Mandarin OS row at all.
/// </summary>
public sealed class OsUpdateTests
{
    private static string Repo()
    {
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d != null; d = d.Parent)
            if (File.Exists(Path.Combine(d.FullName, "public", "index.html")) && Directory.Exists(Path.Combine(d.FullName, "os"))) return d.FullName;
        throw new InvalidOperationException("the repository's root isn't above " + AppContext.BaseDirectory);
    }

    [Test]
    public async Task Mandarin_OS_checked_and_updated_from_Mandarin_away_never_while_one_is_under_way()
    {
        Needs.Server();
        if (!OperatingSystem.IsLinux()) Assert.Skip("Mandarin OS is Linux");
        var lib = Fixtures.MakeLibrary();
        var root = Path.Combine(lib.Data, "os-root");
        var run = Path.Combine(root, "run", "mandarin-os");
        var asks = Path.Combine(run, "update-request");
        var now = Path.Combine(run, "os-update.json");
        Directory.CreateDirectory(run);
        Directory.CreateDirectory(Path.Combine(root, "usr", "lib", "mandarin-os"));
        File.WriteAllText(Path.Combine(root, "usr", "lib", "mandarin-os", "VERSION"), "0.1.19\n");
        File.WriteAllText(now, """{"state":"idle","available":null}""");

        // systemctl stood in for: os-update's check finds 0.1.20; every call kept.
        var bin = Path.Combine(lib.Data, "bin");
        var calls = Path.Combine(lib.Data, "calls");
        Directory.CreateDirectory(bin);
        File.WriteAllText(Path.Combine(bin, "systemctl"),
            $"#!/bin/sh\necho \"$*\" >> '{calls}'\ncase \"$*\" in *@check.service) printf '%s' '{{\"state\":\"idle\",\"available\":\"0.1.20\",\"checked\":\"2026-12-08 10:00 UTC\"}}' > '{now}' ;; esac\n");
        File.WriteAllText(Path.Combine(bin, "logger"), "#!/bin/sh\n");
        if (OperatingSystem.IsLinux()) foreach (var f in new[] { "systemctl", "logger" }) File.SetUnixFileMode(Path.Combine(bin, f), (UnixFileMode)0b111_101_101);
        var script = Path.Combine(Repo(), "os", "mkosi.extra", "usr", "lib", "mandarin-os", "update-request");

        // The path unit: the script run as the request appears.
        using var stop = new CancellationTokenSource();
        var unit = Task.Run(async () =>
        {
            while (!stop.IsCancellationRequested)
            {
                if (File.Exists(Path.Combine(asks, "request")))
                {
                    var psi = new ProcessStartInfo("bash") { ArgumentList = { script }, UseShellExecute = false };
                    psi.Environment["PATH"] = bin + ":" + Environment.GetEnvironmentVariable("PATH");
                    psi.Environment["MANDARIN_OS_UPDATE_REQUEST"] = asks;
                    psi.Environment["MANDARIN_OS_UPDATE_NOW"] = now;
                    using var p = Process.Start(psi)!;
                    await p.WaitForExitAsync();
                }
                await Task.Delay(100);
            }
        });

        var c = await ServerProcess.Start(Ports.Port(), lib.Music, lib.Data,
            new Dictionary<string, string> { ["SONOS_HOSTS"] = "", ["MANDARIN_OS"] = "0.1.19", ["MANDARIN_OS_ROOT"] = root });
        try
        {
            var token = await Session.SignIn(c.Base);
            var away = new Dictionary<string, string> { ["Authorization"] = "Bearer " + token, ["X-Forwarded-For"] = "100.101.102.103" };
            Assert.True((await Http.Get(c.Base + "/api/update/os")).Status == 401, "signed in only");
            Assert.True((await Http.Post(c.Base + "/api/update/os/check", new { })).Status == 401, "signed in only");

            // Older than 0.1.19: no request folder, so it is said how to update it once.
            var r = await Http.Get(c.Base + "/api/update/os", away);
            Assert.Equal(200, r.Status);
            Assert.True(r.J.Bool("os") == true && r.J.Bool("asks") == false, r.Json?.ToJsonString());
            Assert.Equal("0.1.19", r.J.Str("version"));
            r = await Http.Post(c.Base + "/api/update/os/check", new { }, away);
            Assert.Equal(409, r.Status);
            Assert.Contains("system page", r.J.Str("error"));
            Assert.False(File.Exists(calls), "nothing asked");

            // 0.1.19: asked from away, a check finds 0.1.20, and the update is started.
            Directory.CreateDirectory(asks);
            r = await Http.Post(c.Base + "/api/update/os/apply", new { }, away);
            Assert.Equal(409, r.Status);
            Assert.Contains("check for updates first", r.J.Str("error"));
            Assert.False(File.Exists(calls), "nothing found yet, nothing started");
            r = await Http.Post(c.Base + "/api/update/os/check", new { }, away);
            Assert.True(r.Status == 200, r.Json?.ToJsonString());
            Assert.Equal("0.1.20", r.J["os"].Str("available"));
            Assert.True(r.J["os"].Bool("asks") == true);
            Assert.Equal("2026-12-08 10:00 UTC", (await Http.Get(c.Base + "/api/update/os", away)).J.Str("checked"));
            r = await Http.Post(c.Base + "/api/update/os/apply", new { }, away);
            Assert.True(r.Status == 200, r.Json?.ToJsonString());
            Assert.Equal("start mandarin-os-update@check.service\nstart --no-block mandarin-os-update@apply.service\n", File.ReadAllText(calls));

            // Under way: neither asked again.
            File.WriteAllText(now, """{"state":"downloading","available":"0.1.20","progress":40,"said":"Downloading Mandarin OS 0.1.20"}""");
            r = await Http.Get(c.Base + "/api/update/os", away);
            Assert.Equal("downloading", r.J.Str("state"));
            Assert.Equal(40, r.J.Num("progress"));
            foreach (var what in new[] { "check", "apply" })
            {
                r = await Http.Post(c.Base + "/api/update/os/" + what, new { }, away);
                Assert.Equal(409, r.Status);
                Assert.Equal("Mandarin OS is being updated already", r.J.Str("error"));
            }
            Assert.Equal(2, File.ReadAllLines(calls).Length);
        }
        finally
        {
            await stop.CancelAsync();
            await unit;
            await c.Stop();
        }

        // Not Mandarin OS: no row.
        var elsewhere = await ServerProcess.Start(Ports.Port(), lib.Music, lib.Data, new Dictionary<string, string> { ["SONOS_HOSTS"] = "" });
        try
        {
            var h = new Dictionary<string, string> { ["Authorization"] = "Bearer " + await Session.SignIn(elsewhere.Base) };
            JsonAssert.Same("""{"os":false}""", (await Http.Get(elsewhere.Base + "/api/update/os", h)).Json);
            Assert.Equal(404, (await Http.Post(elsewhere.Base + "/api/update/os/check", new { }, h)).Status);
        }
        finally { await elsewhere.Stop(); }
    }
}
