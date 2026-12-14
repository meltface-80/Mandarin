using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Tests;

/// <summary>The version is the same everywhere it is shown (test/version.test.js, in C#).</summary>
public sealed class VersionTests
{
    private static string Read(string f) => File.ReadAllText(Path.Combine(ServerProcess.Root, f));

    [Test]
    public void The_version_is_the_same_everywhere_it_is_shown()
    {
        var v = (string)JsonNode.Parse(Read("package.json"))!["version"]!;
        Assert.True(v == (string?)JsonNode.Parse(Read("package-lock.json"))!["version"], "package-lock.json");
        // The README and the site show the newest release by themselves (item 626): the README's badges read the
        // releases; the site's badge is this version until docs/latest.js finds a newer one.
        var readme = Read("README.md");
        foreach (var name in new[] { "Mandarin%20Server%20*", "Mandarin%20OS%20*", "Mandarin%20Bridge%20*" })
            Assert.True(readme.Contains("img.shields.io/github/v/release/meltface-80/Mandarin?display_name=release&label=latest&filter=" + name, StringComparison.Ordinal), "README badge " + name);
        Assert.False(Regex.IsMatch(readme, "^# Mandarin — v", RegexOptions.Multiline), "README title without a version");
        var index = Read("docs/index.html");
        Assert.True(index.Contains($"<span class=\"badge\" data-latest=\"server\">v{v}</span>", StringComparison.Ordinal), "Pages badge");
        Assert.True(index.Contains("<script src=\"latest.js\"></script>", StringComparison.Ordinal), "Pages: latest.js");
        Assert.True(Read("android/app/build.gradle.kts").Contains($"versionName = \"{v}\"", StringComparison.Ordinal), "Android versionName");
        Assert.True(Read("CHANGELOG.md").Contains($"## v{v}", StringComparison.Ordinal), "CHANGELOG entry");
    }
}
