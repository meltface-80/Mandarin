// AlbumFileRoutes.cs — an album's Extra for the album page (item 662, AlbumFiles.cs, as Rouen's album-extra.md §3):
//
//   GET /api/album/files?offset=N              { items: [{ id, kind: "image" | "pdf", name, folder, bytes, show, pages? }] }
//   GET /api/album/file?offset=N&id=I          the file itself, a Range honoured
//   GET /api/album/file/thumb?offset=N&id=I    a picture's tile: a JPEG 480 at most on its long side, or the picture
//   GET /api/album/file/view?offset=N&id=I     a picture for the viewer: a JPEG 3200 at most, or the picture
//
// A booklet's pages are the book button's (/api/booklet/page, BookletRoutes.cs: its id is the same). A file is named
// by its album and its id, looked up among the files the listing lists, never joined onto a path, so nothing else
// (`../`, an audio file, another album's) can be asked for: a 404. A listed file is sent only while it is still the
// file it was (no link put in its place). Signed-in only, as every library route is (Auth.cs gate).
using System.Text.Json.Nodes;

namespace Mandarin.Server;

internal static partial class Library
{
    private static async Task<bool> AlbumFilesList(HttpContext ctx, Snapshot s, LibState st)
    {
        var al = s.Find(Num(Q(ctx, "offset")));
        var items = al != null ? await AlbumFiles.Of(al, st.Roots) : [];
        return await Send(ctx, new JsonObject
        {
            ["items"] = new JsonArray(items.Select(f =>
            {
                var o = new JsonObject
                {
                    ["id"] = f.Id, ["kind"] = f.Kind, ["name"] = f.Name, ["folder"] = f.Folder, ["bytes"] = f.Bytes,
                };
                if (f.Kind == "image") o["show"] = AlbumFileKinds.Show(Path.GetExtension(f.Path));
                else o["pages"] = f.Pages;
                return (JsonNode)o;
            }).ToArray())
        });
    }

    private static async Task<AlbumFiles.Item?> Listed(HttpContext ctx, Snapshot s, LibState st)
    {
        var al = s.Find(Num(Q(ctx, "offset")));
        if (al == null) return null;
        var id = Q(ctx, "id") ?? "";
        var item = (await AlbumFiles.Of(al, st.Roots)).FirstOrDefault(f => f.Id == id);
        // Still the file that was listed: the same size and time, and no link put in its place since.
        if (item == null) return null;
        try
        {
            var fi = new FileInfo(item.Path);
            return fi.Exists && !fi.Attributes.HasFlag(FileAttributes.ReparsePoint) && AlbumFiles.IdOf(fi) == item.Id ? item : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }

    private static async Task<bool> AlbumFileSend(HttpContext ctx, Snapshot s, LibState st)
    {
        var item = await Listed(ctx, s, st);
        if (item == null) return await JsError(ctx, 404, "No such file");
        return await SendListed(ctx, item.Path, AlbumFileKinds.Mime(Path.GetExtension(item.Path)));
    }

    private static Task<bool> AlbumFileThumb(HttpContext ctx, Snapshot s, LibState st) => Drawn(ctx, s, st, AlbumThumbs.Tile);
    private static Task<bool> AlbumFileView(HttpContext ctx, Snapshot s, LibState st) => Drawn(ctx, s, st, AlbumThumbs.View);

    private static async Task<bool> Drawn(HttpContext ctx, Snapshot s, LibState st, int side)
    {
        var item = await Listed(ctx, s, st);
        if (item == null) return await JsError(ctx, 404, "No such file");
        var file = await AlbumThumbs.For(item, side);
        if (file == null) return await JsError(ctx, 404, "That picture can't be made smaller here");
        return await SendListed(ctx, file, file == item.Path ? AlbumFileKinds.Mime(Path.GetExtension(file)) : "image/jpeg");
    }

    /* A file sent as it is: its type, nothing run if it's opened on its own, kept a day by the phone (its id changes with it). */
    private static async Task<bool> SendListed(HttpContext ctx, string file, string mime)
    {
        var h = ctx.Response.Headers;
        h["X-Mandarin-Answered"] = "C#";
        h.XContentTypeOptions = "nosniff";
        h.ContentSecurityPolicy = "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'";
        h.CacheControl = "private, max-age=86400";
        await Results.File(file, mime, enableRangeProcessing: true).ExecuteAsync(ctx);
        return true;
    }
}
