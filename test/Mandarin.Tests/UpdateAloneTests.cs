using System.Diagnostics;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// The in-app update with no Node server anywhere (v0.8.50; Admin/Updater.cs): the server asks GitHub,
/// downloads and checks the release's bundle (its package.json names it), fetches its own program of the
/// new version and puts it in place of the file it runs from, lays the bundle's files over the install
/// (never the data), and starts again from the new file in its own process — no launcher, no npm. Each
/// refusal leaves nothing changed. GitHub is stood in for; the server runs for real, from a copy of its
/// program in an install of its own, so nothing of this checkout is touched. The new program is a
/// stand-in that writes down how it was started and leaves (test/update-alone.test.js, in C#).
/// </summary>
public sealed partial class UpdateAloneTests
{
    private static string Version => (string)JsonNode.Parse(File.ReadAllText(Path.Combine(ServerProcess.Root, "package.json")))!["version"]!;

    // The program's build for this machine, as Admin/Updater.cs names it (release.yml's assets).
    private static string? Build => (OperatingSystem.IsLinux() ? "linux-" : null) is { } os
        ? RuntimeInformation.OSArchitecture switch { Architecture.X64 => os + "x64", Architecture.Arm64 => os + "arm64", _ => null } : null;

    // GitHub, stood in for: the latest release (or a status instead), the release of v9.9.9 the program is fetched from, and the files of both.
    private sealed class Fake
    {
        public JsonNode? Latest;
        public int LatestStatus = 404;
        public Dictionary<string, string> LatestHeaders = [];   // with LatestStatus: GitHub's rate-limit headers (item 437)
        public int LatestAsks;
        public JsonNode? Tag;
        public readonly Dictionary<string, byte[]> Files = [];
        // Files answered 502 the first time they are asked for, as GitHub's download service does now and then (item 380).
        public readonly HashSet<string> Flaky = [];
        public string Gh = "";

        // The release of 9.9.9 as /releases/tags/v9.9.9 answers it: one release, as GitHub's, with the bundle's files (Latest's) and the program's (Tag's).
        public JsonNode? Release()
        {
            if (Latest == null && Tag == null) return null;
            var assets = new JsonArray([.. new[] { Latest, Tag }.SelectMany(r => r?["assets"]?.AsArray() ?? []).Select(a => a?.DeepClone())]);
            return new JsonObject { ["tag_name"] = "v9.9.9", ["assets"] = assets };
        }
    }

    private static void Run(string file, params string[] args)
    {
        var psi = new ProcessStartInfo(file) { RedirectStandardError = true, UseShellExecute = false };
        foreach (var a in args) psi.ArgumentList.Add(a);
        using var p = Process.Start(psi)!;
        var err = p.StandardError.ReadToEnd();
        p.WaitForExit();
        Assert.True(p.ExitCode == 0, file + ": " + err);
    }

    // The release's bundle (musicd-server/ at the top), without a Node server in it: package.json, a folder of files, a file of its own;
    // signed with Key, with Other (sig "other"), or not at all (sig "none"; the audit's I-H3); its package.json saying [version].
    private static void Bundle(Fake fake, string tmp, string name = "musicd-server", bool withPackage = true, string sig = "key", string version = "9.9.9")
    {
        var dir = Directory.CreateDirectory(Path.Combine(tmp, "bundle-" + Guid.NewGuid().ToString("N")[..8])).FullName;
        var top = Path.Combine(dir, "musicd-server");
        Directory.CreateDirectory(Path.Combine(top, "extra"));
        File.WriteAllText(Path.Combine(top, "extra", "new.txt"), "new in 9.9.9\n");
        File.WriteAllText(Path.Combine(top, "README.md"), "# 9.9.9\n");
        var p = JsonNode.Parse(File.ReadAllText(Path.Combine(ServerProcess.Root, "package.json")))!.AsObject();
        p["name"] = name; p["version"] = version;
        if (withPackage) File.WriteAllText(Path.Combine(top, "package.json"), p.ToJsonString(new() { WriteIndented = true }));
        var output = Path.Combine(dir, "musicd-server-9.9.9.tar.gz");
        Run("tar", "-C", dir, "-czf", output, "musicd-server");
        var tgz = File.ReadAllBytes(output);
        fake.Files["/dl/musicd-server-9.9.9.tar.gz"] = tgz;
        fake.Files["/dl/musicd-server-9.9.9.tar.gz.sig"] = (sig == "other" ? Other : Key).SignData(tgz, HashAlgorithmName.SHA256, DSASignatureFormat.Rfc3279DerSequence);
        var assets = new[] { "musicd-server-9.9.9.tar.gz" }.Concat(sig == "none" ? [] : ["musicd-server-9.9.9.tar.gz.sig"]);
        fake.Latest = JsonNode.Parse(Http.Json(new { tag_name = "v9.9.9", html_url = fake.Gh + "/r", body = "Notes for 9.9.9",
            assets = assets.Select(n => new { name = n, browser_download_url = fake.Gh + "/dl/" + n }) }));
    }

    // The release key the server is given (UPDATE_KEY, item 371), and another no release is signed with.
    private static readonly ECDsa Key = ECDsa.Create(ECCurve.NamedCurves.nistP256), Other = ECDsa.Create(ECCurve.NamedCurves.nistP256);

    // The release of 9.9.9 the program is fetched from: a stand-in that says 9.9.9 (or says), and started
    // writes down how (to marker) and leaves with 3; its sum right unless badSum; signed with Key, with Other
    // (sig "other"), or not at all (sig "none").
    private static byte[] Program(Fake fake, string marker, bool withProgram = true, string says = "9.9.9", bool badSum = false, string sig = "key")
    {
        var prog = Encoding.UTF8.GetBytes($"#!/bin/sh\nif [ \"$1\" = \"--version\" ]; then echo {says}; exit 0; fi\necho \"$0|$#|$*\" > \"{marker}\"\nexit 3\n");
        using var ms = new MemoryStream();
        using (var z = new GZipStream(ms, CompressionLevel.Optimal, leaveOpen: true)) z.Write(prog);
        var gz = ms.ToArray();
        var name = $"mandarin-server-{Build}.gz";
        fake.Files["/dl/" + name] = gz;
        var sum = Convert.ToHexStringLower(SHA256.HashData(badSum ? "other"u8.ToArray() : gz));
        fake.Files["/dl/mandarin-server.sha256"] = Encoding.UTF8.GetBytes($"{sum}  {name}\n{new string('0', 64)}  mandarin-server-other.gz\n");
        fake.Files["/dl/" + name + ".sig"] = (sig == "other" ? Other : Key).SignData(gz, HashAlgorithmName.SHA256, DSASignatureFormat.Rfc3279DerSequence);
        var assets = withProgram ? new[] { name, "mandarin-server.sha256" }.Concat(sig == "none" ? [] : [name + ".sig"]) : [];
        fake.Tag = JsonNode.Parse(Http.Json(new { tag_name = "v9.9.9", assets = assets.Select(n => new { name = n, browser_download_url = fake.Gh + "/dl/" + n }) }));
        return prog;
    }

    private static void CopyTree(string from, string to)
    {
        Directory.CreateDirectory(to);
        foreach (var f in Directory.GetFiles(from)) File.Copy(f, Path.Combine(to, Path.GetFileName(f)));
        foreach (var d in Directory.GetDirectories(from)) CopyTree(d, Path.Combine(to, Path.GetFileName(d)));
    }

    [Test]
    public async Task The_in_app_update_with_no_Node_server_refused_with_nothing_changed_then_made_and_started_again_from_the_new_file()
    {
        Needs.Server(); Needs.Ffmpeg();
        if (Build == null) Assert.Skip("no C# server is built for this machine");
        var fake = new Fake();
        await using var gh = await FakeServer.Start(async ctx =>
        {
            var u = ctx.Request.Path.Value ?? "";
            async Task Send(int code, byte[] body, string type = "application/json") { ctx.Response.StatusCode = code; ctx.Response.ContentType = type; await ctx.Response.Body.WriteAsync(body); }
            if (u == "/repos/me/musicd/releases/latest")
            {
                fake.LatestAsks++;
                if (fake.Latest == null) foreach (var (k, v) in fake.LatestHeaders) ctx.Response.Headers[k] = v;
                await (fake.Latest != null ? Send(200, Encoding.UTF8.GetBytes(fake.Latest.ToJsonString())) : Send(fake.LatestStatus, "{}"u8.ToArray()));
                return;
            }
            if (u == "/repos/me/musicd/releases/tags/v9.9.9") { await (fake.Release() is { } rel ? Send(200, Encoding.UTF8.GetBytes(rel.ToJsonString())) : Send(404, "{}"u8.ToArray())); return; }
            if (fake.Files.TryGetValue(u, out var f)) { await Send(200, f, "application/octet-stream"); return; }
            await Send(404, "{}"u8.ToArray());
        });
        fake.Gh = gh.Base;
        var tmp = Directory.CreateTempSubdirectory("musicd-upd-gh-").FullName;
        var realBin = new FileInfo(ServerProcess.Bin);
        var (realSize, realTime) = (realBin.Length, realBin.LastWriteTimeUtc);

        // An install apart from this checkout: a folder of files, package.json, and a copy of the program, which the server runs from.
        var dir = Directory.CreateTempSubdirectory("musicd-upd-alone-").FullName;
        var app = Path.Combine(dir, "app");
        Directory.CreateDirectory(app);
        File.Copy(Path.Combine(ServerProcess.Root, "package.json"), Path.Combine(app, "package.json"));
        Directory.CreateDirectory(Path.Combine(app, "extra")); File.WriteAllText(Path.Combine(app, "extra", "kept.txt"), "kept\n");
        var bin = Path.Combine(app, "server", "bin", "mandarin-server");
        Directory.CreateDirectory(Path.GetDirectoryName(bin)!);
        File.Copy(ServerProcess.Bin, bin);
        var marker = Path.Combine(dir, "started");

        var lib = Fixtures.MakeLibrary();
        Directory.CreateDirectory(lib.Data);
        await File.WriteAllTextAsync(Path.Combine(lib.Data, "keep.txt"), "mine");
        var srv = await ServerProcess.Start(Ports.Port(), lib.Music, lib.Data, new Dictionary<string, string> { ["MANDARIN_APP_DIR"] = app, ["UPDATE_API"] = gh.Base, ["UPDATE_REPO"] = "me/musicd",
            ["UPDATE_KEY"] = Convert.ToBase64String(Key.ExportSubjectPublicKeyInfo()) }, bin);
        try
        {
            var h = new Dictionary<string, string> { ["Authorization"] = "Bearer " + await Session.SignIn(srv.Base) };
            async Task<(int Status, string? By, JsonNode Body)> Api(string p, bool post = false)
            {
                var r = post ? await Http.Post(srv.Base + "/api/update/" + p, new { }, h) : await Http.Get(srv.Base + "/api/update/" + p, h);
                return (r.Status, r.Header("x-mandarin-answered"), r.J);
            }
            void Refused((int Status, string? By, JsonNode Body) r, string error, string? why = null)
            {
                Assert.True(r.Status == 409, (why ?? error) + ": " + r.Status + " " + r.Body.ToJsonString());
                Assert.Equal(error, r.Body.Str("error"));
            }
            var was = await File.ReadAllBytesAsync(bin);
            var version = Version;

            var st = await Api("status");
            Assert.True((st.By, st.Body.Str("current"), st.Body.AsObject().ContainsKey("mac_node_only")) == ("C#", version, false), "its own");
            var keys = new[] { "current", "latest", "latestTag", "available", "html_url", "notes", "source", "checkedAt", "checking", "error", "apply" };
            var picked = new JsonObject(keys.Select(k => KeyValuePair.Create(k, st.Body[k]?.DeepClone())));
            JsonAssert.Same(Http.Json(new
            {
                current = version, latest = (string?)null, latestTag = (string?)null, available = false, html_url = (string?)null, notes = (string?)null, source = (string?)null,
                checkedAt = 0, checking = false, error = (string?)null, apply = new { phase = "idle", error = (string?)null, version = (string?)null }
            }), picked, "nothing known yet, as lib/updater.js started");

            // GitHub refusing, or rate-limiting: the check says so; an install asked for then says the same, nothing changed.
            fake.LatestStatus = 500;
            var r = await Api("check", true);
            Assert.Equal(("GitHub API HTTP 500", false, 0.0), (r.Body.Str("error"), r.Body.Bool("available") ?? true, r.Body.Num("checkedAt") ?? -1));
            r = await Api("apply", true);
            Refused(r, "GitHub API HTTP 500");
            JsonAssert.Same("""{"phase":"error","error":"GitHub API HTTP 500","version":null}""", r.Body["status"]?["apply"]);
            fake.LatestStatus = 403;
            Assert.Equal("GitHub refused the check (403): try again later, or set GITHUB_TOKEN to raise its limit.", (await Api("check", true)).Body.Str("error"));
            // Its hourly limit used up (item 437): said in words, with how long is left; GitHub not asked again until then.
            fake.LatestHeaders = new() { ["X-RateLimit-Remaining"] = "0", ["X-RateLimit-Reset"] = DateTimeOffset.UtcNow.AddSeconds(4).ToUnixTimeSeconds().ToString(System.Globalization.CultureInfo.InvariantCulture) };
            const string Limit = "GitHub's limit of 60 checks an hour from this box is used up: it can be asked again in 1 minute.";
            Assert.Equal(Limit, (await Api("check", true)).Body.Str("error"));
            var asked = fake.LatestAsks;
            Assert.Equal(Limit, (await Api("check", true)).Body.Str("error"));
            Assert.True(asked == fake.LatestAsks, "GitHub not asked while its limit is used up");
            fake.LatestHeaders = [];
            await Task.Delay(5000);   // the hour turned: asked again
            // No release, no tags: nothing on offer.
            fake.LatestStatus = 404;
            r = await Api("check", true);
            Assert.True((r.Body.Str("error"), r.Body.Str("latest"), r.Body.Bool("available"), r.Body.Num("checkedAt") > 0) == (null, null, false, true), "nothing on offer yet");
            Refused(await Api("apply", true), "No update available");
            // A release, its notes its short lines alone (item 223): no summary, no branch's entry or its points; its bundle not there to download.
            const string Section = "Two things for 9.9.9. Items 1 and 2.\r\n\r\n- Fixed - track times now show on albums\r\n- new – **Shelf**, a new way to browse\n"
                + "- Redesign: the `now playing` screen\n- Tweaks - the share card copies itself\n\n- `2-shelf` (item 2): **the Shelf.** Fixed - not a short line\n  - New - an entry's own point\n";
            fake.Latest = JsonNode.Parse(Http.Json(new { tag_name = "v9.9.9", html_url = gh.Base + "/r", body = Section,
                assets = new[] { new { name = "musicd-server-9.9.9.tar.gz", browser_download_url = gh.Base + "/dl/musicd-server-9.9.9.tar.gz" } } }));
            r = await Api("check", true);
            Assert.Equal(("9.9.9", "v9.9.9", true, gh.Base + "/r", "• Fixed - track times now show on albums\n• New - Shelf, a new way to browse\n• Redesign - the now playing screen\n• Tweaks - the share card copies itself", "release", (string?)null),
                (r.Body.Str("latest"), r.Body.Str("latestTag"), r.Body.Bool("available") ?? false, r.Body.Str("html_url"), r.Body.Str("notes"), r.Body.Str("source"), r.Body.Str("error")));
            // A release written before them: no notes, rather than the repository's entries.
            fake.Latest!["body"] = "Notes for 9.9.9, the way they were";
            Assert.Null((await Api("check", true)).Body.Str("notes"));
            r = await Api("apply", true);
            Refused(r, "download HTTP 404");
            JsonAssert.Same("""{"phase":"error","error":"download HTTP 404","version":"9.9.9"}""", r.Body["status"]?["apply"]);

            // A bundle without package.json; one that isn't the server's: refused, as before.
            Bundle(fake, tmp, withPackage: false);
            Refused(await Api("apply", true), "downloaded build is missing package.json");
            Bundle(fake, tmp, name: "other");
            Refused(await Api("apply", true), "downloaded build is other, not musicd-server");
            // Item 642: a genuine bundle of another version, published as this one (an older one, signed, rolling the server back).
            Bundle(fake, tmp, version: "1.0.0");
            Refused(await Api("apply", true), "downloaded build is version 1.0.0, not 9.9.9");
            // The bundle right, no program in the release: nothing changed.
            Bundle(fake, tmp);
            Program(fake, marker, withProgram: false);
            Refused(await Api("apply", true), $"the C# server 9.9.9 couldn't be fetched (release v9.9.9 carries no mandarin-server-{Build}.gz); nothing was changed");
            // One whose sum is wrong, and one that says another version: likewise.
            // Item 371: one with no signature, and one signed with a key that isn't the release key: likewise.
            foreach (var (why, badSum, says, said, sig) in new[] { ("a wrong sum", true, "9.9.9", $"mandarin-server-{Build}.gz doesn't match its sum", "key"),
                ("the wrong version", false, "1.0.0", "the new program says 1.0.0, not 9.9.9", "key"),
                ("no signature", false, "9.9.9", $"release v9.9.9 carries no signature for mandarin-server-{Build}.gz", "none"),
                ("another key's signature", false, "9.9.9", $"mandarin-server-{Build}.gz isn't signed with Mandarin's release key", "other") })
            {
                Program(fake, marker, says: says, badSum: badSum, sig: sig);
                r = await Api("apply", true);
                Refused(r, $"the C# server 9.9.9 couldn't be fetched ({said}); nothing was changed", why);
                Assert.Equal("9.9.9", r.Body["status"]?["apply"].Str("version"));
                Assert.True(Directory.GetFileSystemEntries(Path.GetDirectoryName(bin)!).Select(Path.GetFileName).SequenceEqual(["mandarin-server"]), why + ": nothing left beside the program");
            }
            // The audit's I-H3: the program right, but a bundle with no signature, one signed with a key that isn't the release
            // key, or a release without its bundle (GitHub's source tarball, signed by no one, offered instead): refused, nothing unpacked.
            foreach (var (why, sig, said) in new[] { ("an unsigned bundle", "none","release v9.9.9 carries no signature for musicd-server-9.9.9.tar.gz"),
                ("a bundle another key signed", "other", "musicd-server-9.9.9.tar.gz isn't signed with Mandarin's release key"),
                ("the source tarball", "source", "release v9.9.9 carries no musicd-server-9.9.9.tar.gz") })
            {
                Bundle(fake, tmp, sig: sig == "source" ? "key" : sig);
                Program(fake, marker);
                if (sig == "source")
                {
                    fake.Files["/dl/source"] = fake.Files["/dl/musicd-server-9.9.9.tar.gz"];
                    fake.Latest!["assets"] = new JsonArray();
                    fake.Latest["tarball_url"] = gh.Base + "/dl/source";
                }
                r = await Api("apply", true);
                Refused(r, said, why);
                Assert.Equal("9.9.9", r.Body["status"]?["apply"].Str("version"));
                Assert.False(Directory.Exists(Path.Combine(app, ".update", "extract")), why + ": nothing unpacked");
                Assert.True((string?)JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(app, "package.json")))!["version"] == version, why + ": the install as it was");
                Assert.True(srv.Exited == null, why + ": still running");
            }
            Bundle(fake, tmp);
            Assert.True((await File.ReadAllBytesAsync(bin)).AsSpan().SequenceEqual(was), "the program as it was");
            Assert.True((string?)JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(app, "package.json")))!["version"] == version, "the install as it was");
            Assert.True(srv.Exited == null, "still running");

            // Everything there: the program put in place, the files laid in, and the server started again from
            // the new file — which here says how it was started and leaves.
            var prog = Program(fake, marker);
            r = await Api("apply", true);
            Assert.True(r.Status == 200, r.Body.ToJsonString());
            Assert.True(r.Body.Bool("ok"));
            JsonAssert.Same("""{"phase":"restarting","error":null,"version":"9.9.9"}""", r.Body["status"]?["apply"]);
            await srv.Proc.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(30));
            Assert.True(srv.Proc.ExitCode == 3, $"the stand-in's own leaving, in the same process (left with {srv.Proc.ExitCode}; it wrote: {(File.Exists(marker) ? await File.ReadAllTextAsync(marker) : "nothing")})");
            // Every part of the program read in before the swap (item 441): none read from the new file at the old one's place
            // in it as the server stopped, which died of SIGBUS (System.Net.Quic.dll, the web host's, read late), now and then.
            var logged = await File.ReadAllTextAsync(Path.Combine(lib.Data, "Logs", "Mandarin_log.txt"));
            var readIn = Regex.Match(logged, @"every part of this program read in before the swap: (\d+) loaded");
            Assert.True(readIn.Success && int.Parse(readIn.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture) > 0, "read in before the swap");
            Assert.True(logged.IndexOf(readIn.Value, StringComparison.Ordinal) < logged.IndexOf("is in place, the one before kept", StringComparison.Ordinal), "before it");
            // The file as the program knows itself: its real path (a temporary folder may be reached through a link).
            var real = new FileInfo(bin).ResolveLinkTarget(true)?.FullName ?? Path.GetFullPath(bin);
            Assert.True(await File.ReadAllTextAsync(marker) == $"{RealPath(real)}|0|\n", "started from its own file, with the same (no) arguments: " + await File.ReadAllTextAsync(marker));
            Assert.True((await File.ReadAllBytesAsync(bin)).AsSpan().SequenceEqual(prog), "the new program in place");
            Assert.Equal("9.9.9\n", await File.ReadAllTextAsync(bin + ".version"));
            Assert.True((string?)JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(app, "package.json")))!["version"] == "9.9.9", "the install's files are the new version's");
            Assert.True(await File.ReadAllTextAsync(Path.Combine(app, "extra", "new.txt")) == "new in 9.9.9\n", "a file new in it");
            Assert.True(File.Exists(Path.Combine(app, "extra", "kept.txt")), "what the bundle doesn't carry left as it was");
            Assert.True(!Directory.Exists(Path.Combine(app, ".update")), "the staging folder cleaned up");
            Assert.True(!Directory.Exists(Path.Combine(app, "node_modules")) && !File.Exists(Path.Combine(app, "index.js")), "nothing of Node brought in");
            Assert.True(await File.ReadAllTextAsync(Path.Combine(lib.Data, "keep.txt")) == "mine", "the data left alone");
            Assert.True(!Directory.Exists(Path.Combine(ServerProcess.Root, ".update")), "nothing staged in this checkout");
            var now = new FileInfo(ServerProcess.Bin);
            Assert.True((now.Length, now.LastWriteTimeUtc) == (realSize, realTime), "the C# server of this checkout untouched");
        }
        finally { await srv.Stop(); }
    }

    // The path with every link on the way resolved, as realpath(3) gives it.
    private static string RealPath(string path)
    {
        var parts = Path.GetFullPath(path).Split('/', StringSplitOptions.RemoveEmptyEntries);
        var at = "/";
        foreach (var part in parts)
        {
            var next = Path.Combine(at, part);
            var info = new FileInfo(next);
            var target = info.Exists ? info.ResolveLinkTarget(true) : new DirectoryInfo(next).ResolveLinkTarget(true);
            at = target?.FullName ?? next;
        }
        return at;
    }

    [Test]
    public async Task Mandarin_server_version_says_its_version_and_nothing_else()
    {
        var r = await ServerCommand.Run(["--version"]);
        Assert.Equal(0, r.Code);
        Assert.Equal(Version + "\n", r.Out);
    }
}
