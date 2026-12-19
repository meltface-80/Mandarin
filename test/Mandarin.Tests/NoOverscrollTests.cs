using System.Text.RegularExpressions;

namespace Mandarin.Tests;

/// <summary>
/// Home pulled past its top or its foot doesn't stretch or bounce (v1.0.7): in the Android app, its own
/// screens since its WebView went (bug list item 111), Android's stretch is off for every screen (Theme.kt:
/// from Android 12 on it is drawn unless switched off).
/// </summary>
public sealed class NoOverscrollTests
{
    [Test]
    public void The_apps_screens_draw_no_stretch_of_their_own()
    {
        var dir = Path.Combine(ServerProcess.Root, "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
        Assert.Matches(@"CompositionLocalProvider\(LocalOverscrollFactory provides null\) \{ MaterialTheme\(", File.ReadAllText(Path.Combine(dir, "Theme.kt")));
        Assert.True(Regex.IsMatch(File.ReadAllText(Path.Combine(dir, "NativeShell.kt")), @"setContent \{ MandarinTheme \{ Shell\("),
            "every screen is drawn in the theme");
    }
}
