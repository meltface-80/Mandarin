// ScreenFrame.cs — what the Now Playing screen is drawn from (item 548), made by ffmpeg (the engine's, there wherever the
// Bridge is), once a track or what is said of it changes: the cover large on the left over its own colour blurred and
// darkened across the screen, the title in a serif, the artist in brass, the album, how it goes out; with nothing
// playing, the time, the Bridge's name and what it waits for. The progress bar and the times, which change every
// second, aren't in it: Screen.cs draws them over it. Its words are given in files (drawtext's textfile), never in the
// filter, so nothing in a title is read as ffmpeg's. Sizes follow the screen's height, as the page's vh do.
using System.Diagnostics;
using System.Globalization;

namespace Mandarin.Bridge;

/* Where everything goes on a screen of [W] × [H]. */
internal sealed record ScreenLayout(int W, int H)
{
    public int Cover => (int)Math.Min(H * 0.62, W * 0.44);
    public int CoverX => (int)(W * 0.07);
    public int CoverY => (H - Cover) / 2;
    public int TextX => CoverX + Cover + (int)(W * 0.05);
    public int TextW => W - TextX - (int)(W * 0.06);
    public int TitleSize => (int)(H * 0.068);
    public int ArtistSize => (int)(H * 0.04);
    public int AlbumSize => (int)(H * 0.03);
    public int HowSize => (int)(H * 0.024);
    public int BarH => Math.Max(4, (int)(H * 0.007));
    public int TimeSize => (int)(H * 0.024);
    public int Cell => (int)Math.Ceiling(TimeSize * 0.62);   // a monospaced digit's width
    public int TimeRow => (int)Math.Ceiling(TimeSize * 1.3);
    /* The title's lines (two at most), then where each block of words goes, top to bottom, centred on the cover. */
    public (List<string> Title, int TitleY, int ArtistY, int AlbumY, int HowY, int BarY, int TimesY) Place(string title)
    {
        var lines = Wrap(title, Math.Max(8, (int)(TextW / (TitleSize * 0.56))), 2);
        int titleH = (int)(lines.Count * TitleSize * 1.12), gap = (int)(H * 0.02);
        int block = titleH + gap + (int)(ArtistSize * 1.3) + (int)(AlbumSize * 1.3) + gap * 2 + HowSize + gap * 3 + BarH + gap + TimeRow;
        int y = Math.Max((int)(H * 0.06), (H - block) / 2);
        int artist = y + titleH + gap, album = artist + (int)(ArtistSize * 1.3), how = album + (int)(AlbumSize * 1.3) + gap * 2;
        int bar = how + HowSize + gap * 3;
        return (lines, y, artist, album, how, bar, bar + BarH + gap);
    }

    /* [text] in lines of about [chars] characters, broken between words, no more than [max]: the last ends "…" where cut. */
    public static List<string> Wrap(string text, int chars, int max)
    {
        var lines = new List<string>();
        var line = "";
        foreach (var word in text.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            if (line.Length > 0 && line.Length + 1 + word.Length > chars) { lines.Add(line); line = ""; }
            line = line.Length == 0 ? word : line + " " + word;
        }
        if (line.Length > 0 || lines.Count == 0) lines.Add(line);
        if (lines.Count > max) { lines = lines.Take(max).ToList(); lines[^1] = Cut(lines[^1] + " …", chars); }
        return [.. lines.Select(l => Cut(l, chars))];
    }

    private static string Cut(string s, int chars) => s.Length <= chars ? s : s[..Math.Max(1, chars - 1)].TrimEnd() + "…";
}

internal static class ScreenFrame
{
    public const string Ink = "0xF4EFE6", Brass = "0xD4AD62", Back = "0x0D0E10";
    /* Whether this ffmpeg draws text (drawtext: FreeType, and HarfBuzz from 6.1). Debian's and Mandarin OS's do; a
       static build may not: then the cover, its colour and the bar are drawn without the words. */
    public static bool Words { get; set; } = true;
    private static readonly string Fonts = "/usr/share/fonts/truetype/dejavu/";

    /* drawtext's font: DejaVu's file where it is (fonts-dejavu-core), else fontconfig's family. */
    private static string Font(string file, string family) => File.Exists(Fonts + file) ? "fontfile=" + Fonts + file : "font=" + family;

    private static string Text(string dir, string name, string text, string font, int size, string color, string x, int y)
    {
        if (!Words) return "";
        File.WriteAllText(Path.Combine(dir, name), text);
        return $"drawtext={font}:textfile={Path.Combine(dir, name)}:fontsize={N(size)}:fontcolor={color}:x={x}:y={N(y)}";
    }

    private static string N(int n) => n.ToString(CultureInfo.InvariantCulture);

    /* What plays: its cover ([art], an address ffmpeg fetches; none, a plain square) and its words. */
    public static byte[]? Playing(string ffmpeg, ScreenLayout l, string pixfmt, string dir, string? art, string title, string artist, string album, string how, Action<string> log)
    {
        var p = l.Place(title);
        var words = new List<string>();
        for (int i = 0; i < p.Title.Count; i++) words.Add(Text(dir, "title" + i, p.Title[i], Font("DejaVuSerif.ttf", "Serif"), l.TitleSize, Ink, N(l.TextX), p.TitleY + (int)(i * l.TitleSize * 1.12)));
        words.Add(Text(dir, "artist", artist, Font("DejaVuSans-Bold.ttf", "Sans:bold"), l.ArtistSize, Brass, N(l.TextX), p.ArtistY));
        words.Add(Text(dir, "album", album, Font("DejaVuSans.ttf", "Sans"), l.AlbumSize, Ink + "@0.62", N(l.TextX), p.AlbumY));
        words.Add(Text(dir, "how", how, Font("DejaVuSans-Bold.ttf", "Sans:bold"), l.HowSize, Brass, N(l.TextX), p.HowY));
        var text = string.Join(",", words.Where(w => w.Length > 0).Append("null"));
        string size = $"{N(l.W)}x{N(l.H)}", sq = N(l.Cover);
        if (art != null)
        {
            var graph = $"[0:v]split[a][b];[a]scale={size}:force_original_aspect_ratio=increase,crop={N(l.W)}:{N(l.H)},gblur=sigma={N(Math.Max(8, l.H / 22))},"
                + $"format=gbrp,colorlevels=romax=0.36:gomax=0.36:bomax=0.36[bg];[b]scale={sq}:{sq}[cv];[bg][cv]overlay={N(l.CoverX)}:{N(l.CoverY)},format=rgb24,{text},format={pixfmt}";
            if (Run(ffmpeg, ["-i", art, "-filter_complex", graph], l, pixfmt, log) is { } framed) return framed;
            log("[screen] the cover couldn't be read: the track drawn without it");
        }
        var plain = $"drawbox=x={N(l.CoverX)}:y={N(l.CoverY)}:w={sq}:h={sq}:color=0x22252A:t=fill,{text},format={pixfmt}";
        return Run(ffmpeg, ["-f", "lavfi", "-i", $"color=c={Back}:s={size}", "-vf", plain], l, pixfmt, log);
    }

    /* Nothing playing: the time, the Bridge's name, what it waits for. */
    public static byte[]? Idle(string ffmpeg, ScreenLayout l, string pixfmt, string dir, string clock, string name, string waiting, Action<string> log)
    {
        var vf = string.Join(",", new[] {
            Text(dir, "clock", clock, Font("DejaVuSerif.ttf", "Serif"), (int)(l.H * 0.18), Ink, "(w-text_w)/2", (int)(l.H * 0.28)),
            Text(dir, "name", name, Font("DejaVuSans-Bold.ttf", "Sans:bold"), (int)(l.H * 0.034), Brass, "(w-text_w)/2", (int)(l.H * 0.56)),
            Text(dir, "waiting", waiting, Font("DejaVuSans.ttf", "Sans"), (int)(l.H * 0.024), Ink + "@0.62", "(w-text_w)/2", (int)(l.H * 0.63)),
            "format=" + pixfmt }.Where(f => f.Length > 0));
        return Run(ffmpeg, ["-f", "lavfi", "-i", $"color=c={Back}:s={N(l.W)}x{N(l.H)}", "-vf", vf], l, pixfmt, log);
    }

    /* "0123456789:" in white on black, a cell each, for the times: one byte a pixel, the text's coverage. Each on the
       font's own line (y_align=font, ffmpeg 6.1 on), so the colon sits between the digits, not at the top of its cell. */
    public static byte[]? Glyphs(string ffmpeg, ScreenLayout l, string dir, Action<string> log)
    {
        if (!Words) return null;
        const string chars = "0123456789:";
        var align = YAlign(ffmpeg) ? ":y_align=font" : "";
        var draw = chars.Select((c, i) => Text(dir, "g" + i, c.ToString(), Font("DejaVuSansMono.ttf", "Monospace"), l.TimeSize, "white", N(i * l.Cell), 0) + align);
        var at = new ScreenLayout(chars.Length * l.Cell, l.TimeRow);
        return Run(ffmpeg, ["-f", "lavfi", "-i", $"color=c=black:s={N(at.W)}x{N(at.H)}", "-vf", string.Join(",", draw) + ",format=gray"], at, "gray", log);
    }

    /* Whether this ffmpeg has the filter [name]. */
    public static bool Has(string ffmpeg, string name)
    {
        try
        {
            var psi = new ProcessStartInfo(ffmpeg) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
            foreach (var a in new[] { "-hide_banner", "-filters" }) psi.ArgumentList.Add(a);
            using var p = Process.Start(psi);
            var text = p?.StandardOutput.ReadToEnd() ?? "";
            p?.WaitForExit();
            return text.Contains(" " + name + " ", StringComparison.Ordinal);
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { return false; }
    }

    /* Whether this ffmpeg's drawtext has y_align (6.1 on; 5.1, Debian 12's, places every glyph on the font's line itself). */
    private static bool YAlign(string ffmpeg)
    {
        try
        {
            var psi = new ProcessStartInfo(ffmpeg) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
            foreach (var a in new[] { "-hide_banner", "-h", "filter=drawtext" }) psi.ArgumentList.Add(a);
            using var p = Process.Start(psi);
            var text = p?.StandardOutput.ReadToEnd() ?? "";
            p?.WaitForExit();
            return text.Contains("y_align", StringComparison.Ordinal);
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { return false; }
    }

    /* One frame of [l]'s size in [pixfmt], tightly packed; null where ffmpeg couldn't make it. */
    private static byte[]? Run(string ffmpeg, string[] input, ScreenLayout l, string pixfmt, Action<string> log)
    {
        var psi = new ProcessStartInfo(ffmpeg) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var a in new[] { "-hide_banner", "-loglevel", "error", "-nostdin", "-y" }.Concat(input)
            .Concat(["-frames:v", "1", "-s", $"{N(l.W)}x{N(l.H)}", "-f", "rawvideo", "-pix_fmt", pixfmt, "pipe:1"])) psi.ArgumentList.Add(a);
        try
        {
            using var p = Process.Start(psi);
            if (p == null) return null;
            var err = p.StandardError.ReadToEndAsync();
            using var ms = new MemoryStream();
            p.StandardOutput.BaseStream.CopyTo(ms);
            p.WaitForExit();
            int want = l.W * l.H * (pixfmt switch { "gray" => 1, "rgb565le" => 2, _ => 4 });
            if (p.ExitCode == 0 && ms.Length >= want) return ms.GetBuffer()[..want];
            log("[screen] ffmpeg: " + err.Result.Trim());
            return null;
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { log("[screen] ffmpeg couldn't start: " + e.Message); return null; }
    }
}
