// Fb.cs — the screen Now Playing is drawn on (item 548): Linux's framebuffer, /dev/fb0, which every graphics driver
// gives (a Pi 4 or 5's vc4, a PC's i915 or amdgpu, as the text console uses it): its size, depth and row length read
// from sysfs, rows written into it. The console it is on (systemd's TTYPath, its standard input) is put in graphics
// mode, so the text console doesn't draw over it, and back in text mode as it stops. For the tests, a plain file of a
// given size ("1280x720x32") in its place.
using System.Globalization;
using System.Runtime.InteropServices;

namespace Mandarin.Bridge;

internal sealed class Fb : IDisposable
{
    public int Width { get; }
    public int Height { get; }
    public int Bytes { get; }   // a pixel's
    public int Stride { get; }  // a row's, as the device lays them
    /* ffmpeg's word for its pixels: XRGB8888 (32 bits, a little-endian machine's) is bgra; 16 bits RGB565. */
    public string PixFmt => Bytes == 2 ? "rgb565le" : "bgra";
    private readonly FileStream file;
    private readonly bool console;

    [DllImport("libc", SetLastError = true)]
    private static extern int ioctl(int fd, nuint request, nint arg);
    private const nuint KDSETMODE = 0x4B3A, FBIOBLANK = 0x4611;

    private Fb(FileStream file, int w, int h, int bytes, int stride, bool console)
    {
        (this.file, Width, Height, Bytes, Stride, this.console) = (file, w, h, bytes, stride, console);
    }

    /* The framebuffer at [path], or a file standing in for one of [size] ("1280x720x32"). */
    public static Fb Open(string path, string? size)
    {
        if (size != null)
        {
            var p = size.Split('x').Select(s => int.Parse(s, CultureInfo.InvariantCulture)).ToArray();
            return new Fb(new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite), p[0], p[1], p[2] / 8, p[0] * p[2] / 8, false);
        }
        var sys = Path.Combine("/sys/class/graphics", Path.GetFileName(path));
        string Read(string f) { try { return File.ReadAllText(Path.Combine(sys, f)).Trim(); } catch (IOException) { return ""; } }
        int bpp = int.TryParse(Read("bits_per_pixel"), out var b) ? b : 32;
        // Its mode ("U:1920x1080p-60"), else its whole size ("1920,2160": twice as high where it pans).
        var mode = System.Text.RegularExpressions.Regex.Match(Read("modes"), @"(\d+)x(\d+)");
        var virt = Read("virtual_size").Split(',');
        int w = mode.Success ? int.Parse(mode.Groups[1].Value, CultureInfo.InvariantCulture) : virt.Length == 2 ? int.Parse(virt[0], CultureInfo.InvariantCulture) : 1920;
        int h = mode.Success ? int.Parse(mode.Groups[2].Value, CultureInfo.InvariantCulture) : virt.Length == 2 ? int.Parse(virt[1], CultureInfo.InvariantCulture) : 1080;
        int stride = int.TryParse(Read("stride"), out var s) ? s : w * bpp / 8;
        var fb = new Fb(new FileStream(path, FileMode.Open, FileAccess.ReadWrite), w, h, bpp / 8, stride, true);
        ioctl((int)fb.file.SafeFileHandle.DangerousGetHandle(), FBIOBLANK, 0);   // awake, should the console have blanked it
        ioctl(0, KDSETMODE, 1);   // KD_GRAPHICS: the text console draws nothing more on it
        return fb;
    }

    /* Rows [from] to [to] (not included) of [frame] (tightly packed, Width × Height pixels) onto the screen. */
    public void Write(byte[] frame, int from = 0, int to = int.MaxValue)
    {
        int row = Width * Bytes;
        for (int y = Math.Max(0, from); y < Math.Min(to, Height); y++)
        {
            file.Seek((long)y * Stride, SeekOrigin.Begin);
            file.Write(frame, y * row, row);
        }
        file.Flush();
    }

    public void Dispose()
    {
        if (console) ioctl(0, KDSETMODE, 0);   // KD_TEXT again
        file.Dispose();
    }
}
