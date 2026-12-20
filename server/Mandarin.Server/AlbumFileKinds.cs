// AlbumFileKinds.cs — which files are pictures for an album's Extra (item 662, as Rouen's album-extra.md §3.1), known
// by their extension, any case, and how each is shown on a phone: as it is, or through the server's JPEG of it.
namespace Mandarin.Server;

internal static class AlbumFileKinds
{
    // Android shows these itself: sent as they are when small enough.
    private static readonly HashSet<string> AsTheyAre = new(StringComparer.OrdinalIgnoreCase)
    {
        "jpg", "jpeg", "jpe", "jfif", "pjpeg", "pjp", "png", "apng", "gif", "webp", "bmp", "dib",
    };
    // ffmpeg reads these and a phone doesn't, or not every one: shown through the server's JPEG.
    private static readonly HashSet<string> ThroughJpeg = new(StringComparer.OrdinalIgnoreCase)
    {
        "ico", "cur", "tif", "tiff", "psd", "tga", "icb", "vda", "vst", "jp2", "j2k", "j2c", "jpc", "jpf", "jpx", "jpm", "jls",
        "dds", "exr", "hdr", "pcx", "pnm", "ppm", "pgm", "pbm", "pam", "pfm", "sgi", "rgb", "rgba", "bw", "ras", "sun", "qoi",
        "xbm", "xpm", "xwd", "dpx", "fits", "fit", "fts", "pcd", "dng",
    };
    // Never given to ffmpeg: HEIC, HEIF and AVIF are often a grid of tiles it reads only a corner of (worse than none),
    // and it can't read an SVG. The phone is sent the file and shows it where it can (HEIC and AVIF on Android 9 and 12 on).
    private static readonly HashSet<string> NotForFfmpeg = new(StringComparer.OrdinalIgnoreCase)
    {
        "heic", "heif", "hif", "avif", "svg",
    };
    // Tried as they are, and by ffmpeg: a camera's own raw files, JPEG XL and JPEG XR.
    private static readonly HashSet<string> Tried = new(StringComparer.OrdinalIgnoreCase)
    {
        "jxl", "jxr", "wdp", "hdp", "cr2", "cr3", "crw", "nef", "nrw", "arw", "srf", "sr2", "orf", "rw2", "raf", "pef", "srw",
        "x3f", "3fr", "erf", "kdc", "mrw", "mef", "mos", "dcr", "rwl", "iiq",
    };

    private static string Bare(string ext) => ext.TrimStart('.');

    /// <summary>Whether a file of this extension (".tif" or "tif") is a picture.</summary>
    public static bool IsPicture(string ext)
    {
        var e = Bare(ext);
        return AsTheyAre.Contains(e) || ThroughJpeg.Contains(e) || NotForFfmpeg.Contains(e) || Tried.Contains(e);
    }

    /// <summary>"file" where the phone is sent the picture as it is first, else "jpeg": the server's JPEG first.</summary>
    public static string Show(string ext) => ThroughJpeg.Contains(Bare(ext)) ? "jpeg" : "file";

    /// <summary>Whether ffmpeg may be given it to make a JPEG.</summary>
    public static bool ForFfmpeg(string ext) => !NotForFfmpeg.Contains(Bare(ext));

    /// <summary>Whether a phone shows it as it is (a tile may be the file itself when it is small).</summary>
    public static bool Shown(string ext) => AsTheyAre.Contains(Bare(ext));

    /// <summary>The type the file is sent with.</summary>
    public static string Mime(string ext) => Bare(ext).ToLowerInvariant() switch
    {
        "jpg" or "jpeg" or "jpe" or "jfif" or "pjpeg" or "pjp" => "image/jpeg",
        "png" or "apng" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" or "dib" => "image/bmp",
        "avif" => "image/avif",
        "heic" or "hif" => "image/heic",
        "heif" => "image/heif",
        "svg" => "image/svg+xml",
        "tif" or "tiff" => "image/tiff",
        "pdf" => "application/pdf",
        _ => "application/octet-stream",
    };
}
