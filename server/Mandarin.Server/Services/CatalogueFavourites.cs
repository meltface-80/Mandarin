// CatalogueFavourites.cs — the account's favourite albums as a list to browse (item 658): the Qobuz and
// Tidal browsers' Favourites tab and Home's Qobuz and Tidal icons, newest favourite first, each album as
// the browser's others are (Marked: favourited, kept, in the library). The same favourites the import
// keeps in the library (Import.cs), asked of the service and kept (item 668, FavouriteAlbumsKept.cs).

namespace Mandarin.Server.Services;

using static ServiceHttp;
using Js = Mandarin.Server.Tags.Js;

internal abstract partial class Catalogue
{
    /// <summary>The account's favourite albums, newest first, as the browser lists albums.</summary>
    public abstract Task<List<object?>> Favourites(Ask ask);

    /* The albums in the order they were favourited, newest first, by the time [at] gives each (none: last, as given). */
    protected static List<object?> Newest(List<object?> albums, Func<object?, double> at) =>
        [.. albums.Select((a, i) => (a, i, t: at(a))).OrderByDescending(x => double.IsNaN(x.t) ? double.MinValue : x.t).ThenBy(x => x.i).Select(x => x.a)];
}

internal sealed partial class QobuzCatalogue
{
    /* favorite/getUserFavorites: each album dated in seconds (favorited_at). */
    public override async Task<List<object?>> Favourites(Ask ask)
    {
        var favs = await FavouriteAlbumsKept(async () =>
        {
            var all = (await Api.FavouriteAlbums()).Where(a => Js.Truthy(a) && Js.Truthy(P(a, "id"))).ToList();
            return [.. Newest(all, a => Js.Truthy(P(a, "favorited_at")) ? Js.ToNumber(P(a, "favorited_at")) : double.NaN).Select(a => (Js.Str(P(a, "id")), a))];
        });
        return await Marked([.. favs.Select(f => (object?)NormAlbum(f.Album))]);
    }
}

internal sealed partial class TidalCatalogue
{
    /* users/<id>/favorites/albums, asked newest first: each { created, item: album }. */
    public override async Task<List<object?>> Favourites(Ask ask)
    {
        var favs = await FavouriteAlbumsKept(async () =>
        {
            var all = (await Api.FavouriteAlbums(UserId())).Where(x => Js.Truthy(x) && Js.Truthy(P(x, "item")) && !Js.IsNullish(P(P(x, "item"), "id"))).ToList();
            return [.. Newest(all, x => Js.Truthy(P(x, "created")) ? DateMs(Js.Str(P(x, "created"))) : double.NaN).Select(x => (Js.Str(P(P(x, "item"), "id")), P(x, "item")))];
        });
        return await Marked([.. favs.Select(f => (object?)NormAlbum(f.Album))]);
    }
}
