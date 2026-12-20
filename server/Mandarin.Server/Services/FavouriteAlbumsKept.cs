// FavouriteAlbumsKept.cs — the account's favourite albums, the list, kept (bug list item 668).
//
// The browsers' Favourites tab and Home's Qobuz and Tidal icons (item 658) asked the service for every page of
// the account's favourites each time, kept a minute; a long list on a slow afternoon took longer than the app
// waits (6 s), and Favourites said "Couldn't load: timeout". Now the list is kept here and on disk (the cache
// table, <service>-favourite-albums), as the favourites' ids are (FavouritesKept.cs):
//   - answered at once, even after a restart; once FavouriteAlbumsFreshMs old, asked again behind the answer
//     (the one ask under way shared by everyone asking);
//   - a favourite taken away here leaves it at once, and one added here has it asked again (and waited for:
//     where it goes in the list is the service's to say); an ask from before such a change is not kept;
//   - forgotten at a sign-in or a sign-out, with the ids.
// None kept yet, the service is asked and waited for, as before.
namespace Mandarin.Server.Services;

using Mandarin.Server.Tags;

internal abstract partial class Catalogue
{
    /* How long the list is believed before it is asked again behind the answer. */
    internal static double FavouriteAlbumsFreshMs = 60e3;

    private readonly object favListGate = new();
    private List<(string Id, object? Album)>? favList;   // newest first; replaced, never changed in place
    private double favListAt;                             // when it was asked (0: read from disk, to be asked again)
    private long favListGen;                              // a change here or a forgetting: an ask from before isn't kept
    private Task<List<(string Id, object? Album)>>? favListAsking;
    private bool favListRead;
    private string NsFavList => Id + "-favourite-albums";

    /*
     * The account's favourite albums, newest first, each with its id, as the service gives them ([ask] asks it): the
     * ones kept at once, asked again behind the answer once old; none kept, asked and waited for.
     */
    protected async Task<List<(string Id, object? Album)>> FavouriteAlbumsKept(Func<Task<List<(string Id, object? Album)>>> ask)
    {
        Task<List<(string Id, object? Album)>> asking;
        lock (favListGate)
        {
            if (!favListRead) { favListRead = true; favList = ReadList(); favListAt = 0; }
            if (favList != null)
            {
                if (ServiceHttp.NowMs() - favListAt >= FavouriteAlbumsFreshMs)
                    ListAsking(ask).ContinueWith(t => Server.Log($"[{Id}] the favourite albums not asked again: {t.Exception?.GetBaseException().Message}"),
                        CancellationToken.None, TaskContinuationOptions.OnlyOnFaulted, TaskScheduler.Default);
                return favList;
            }
            asking = ListAsking(ask);
        }
        return await asking;
    }

    /* A favourite taken away here leaves the list at once; one added has the list asked again, and waited for. */
    protected void FavouriteAlbumNow(string albumId, bool on)
    {
        List<(string Id, object? Album)>? now = null;
        lock (favListGate)
        {
            favListGen++;
            favListAsking = null;
            if (favList == null) return;
            if (on) { favList = null; favListAt = 0; }
            else favList = now = [.. favList.Where(f => f.Id != albumId)];
        }
        if (now != null) SaveList(now); else ForgetListOnDisk();
    }

    /* Another account's, or none: the list let go, here and on disk. */
    protected void ForgetFavouriteAlbums()
    {
        lock (favListGate) { favListGen++; favListAsking = null; favList = null; favListAt = 0; favListRead = true; }
        ForgetListOnDisk();
    }

    /* The ask under way, or a new one (under favListGate). */
    private Task<List<(string Id, object? Album)>> ListAsking(Func<Task<List<(string Id, object? Album)>>> ask)
    {
        if (favListAsking == null || favListAsking.IsCompleted) favListAsking = AskAndKeepList(ask);
        return favListAsking;
    }

    private async Task<List<(string Id, object? Album)>> AskAndKeepList(Func<Task<List<(string Id, object? Album)>>> ask)
    {
        long gen;
        lock (favListGate) gen = favListGen;
        var list = await ask();
        lock (favListGate)
        {
            if (gen != favListGen) return list;   // changed here since it was asked: what it says may be gone
            favList = list;
            favListAt = ServiceHttp.NowMs();
        }
        SaveList(list);
        return list;
    }

    private void SaveList(List<(string Id, object? Album)> list)
    {
        try { Extras.Taste.CachePut(NsFavList, "albums", list.Select(f => (object?)new JsObj { ["id"] = f.Id, ["album"] = f.Album }).ToList()); }
        catch (Exception e) { Server.Log($"[{Id}] couldn't keep the favourite albums: {e.Message}"); }
    }

    private List<(string Id, object? Album)>? ReadList()
    {
        try
        {
            return Extras.Taste.CacheGet(NsFavList, "albums", 0) is List<object?> l
                ? [.. l.Select(x => (Js.Str(ServiceHttp.P(x, "id")), ServiceHttp.P(x, "album")))] : null;
        }
        catch (Exception) { return null; }
    }

    private void ForgetListOnDisk()
    {
        try
        {
            using var c = Db.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "DELETE FROM cache WHERE ns = $n";
            cmd.Parameters.AddWithValue("$n", NsFavList);
            cmd.ExecuteNonQuery();
        }
        catch (Exception e) { Server.Log($"[{Id}] couldn't forget the favourite albums kept: {e.Message}"); }
    }
}
