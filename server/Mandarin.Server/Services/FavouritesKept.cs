// FavouritesKept.cs — the account's favourites' ids, kept (bug list item 623).
//
// Every list of a service's albums is marked from them, and a streamed album's
// page asks whether it is one before it is drawn (Rows.cs Reconcile). They were
// asked of the service for every one of those, kept a minute and no longer than
// the library stayed as it was, so nearly every list waited on the service's
// whole list of favourites. Now they are kept here and on disk (the cache
// table, <service>-favourite-ids), and:
//   - believed at once, even after a restart; once FreshMs old, asked again
//     behind the answer (the one ask under way shared by everyone asking);
//   - asked afresh, and waited for, where it matters: the watch and the import
//     (WantedIds(fresh)), every two minutes besides; and an album's page, which
//     the library goes by there and then, asks as before (a minute, and the
//     library as it was), its answer kept for the lists too;
//   - changed here when a favourite is added or taken away here, so the next
//     list or page has it without asking; an ask under way from before the
//     change is not kept after it (as AnswerCache's generations, item 562);
//   - forgotten at a sign-in or a sign-out (another account's).
// None kept yet (a first sign-in), the service is asked and waited for, as before.
namespace Mandarin.Server.Services;

using Js = Mandarin.Server.Tags.Js;

internal abstract partial class Catalogue
{
    /* How long the ids are believed before they are asked again behind the answer. */
    internal static double FavouritesFreshMs = 5 * 60e3;

    private readonly object favGate = new();
    private HashSet<string>? favIds;      // never changed in place: replaced, so a set handed out stays as it was
    private double favAt;                 // when they were asked (0: read from disk, to be asked again)
    private long favGen;                  // a change here or a forgetting: an ask from before isn't kept
    private Task<HashSet<string>>? favAsking;
    private bool favRead;
    private string NsFavIds => Id + "-favourite-ids";

    /*
     * The account's favourites' ids (streaming.js favouriteIdSet): those kept, at once; [fresh], or none kept, the
     * service asked and waited for. A change to the library is no reason to ask: no state of it is asked with.
     */
    public async Task<HashSet<string>> FavouriteIdSet(bool fresh = false)
    {
        Task<HashSet<string>> asking;
        lock (favGate)
        {
            if (!favRead) { favRead = true; favIds = ReadKept(); favAt = 0; }
            if (!fresh && favIds != null)
            {
                if (ServiceHttp.NowMs() - favAt >= FavouritesFreshMs) Behind();
                return favIds;
            }
            asking = Asking();
        }
        return await asking;
    }

    /*
     * For an album's page, which the library is brought into line with (Rows.cs Reconcile): asked as before, kept a
     * minute and no longer than the library stays as it was, so the page and the walls agree with the service when
     * it is opened; what it says kept for the lists as well.
     */
    protected async Task<HashSet<string>> FavouriteIdsForPage(Ask ask)
    {
        long gen;
        lock (favGate) gen = favGen;
        var ids = await AskFavouriteIds(false, ask);
        Keep(ids, gen);
        return ids;
    }

    /* A favourite added or taken away here, the service told: the ids kept changed to match, no ask needed. */
    protected void FavouriteNow(string albumId, bool on)
    {
        FavouriteAlbumNow(albumId, on);   // the list too (item 668)
        HashSet<string>? now;
        lock (favGate)
        {
            favGen++;
            favAsking = null;
            if (favIds == null) return;
            now = new HashSet<string>(favIds, StringComparer.Ordinal);
            if (on) now.Add(albumId); else now.Remove(albumId);
            favIds = now;
        }
        Save(now);
    }

    /* Another account's, or none: the ids kept let go, here and on disk. */
    protected void ForgetFavourites()
    {
        lock (favGate) { favGen++; favAsking = null; favIds = null; favAt = 0; favRead = true; }
        ForgetFavouriteAlbums();   // the list too (item 668)
        try
        {
            using var c = Db.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "DELETE FROM cache WHERE ns = $n";
            cmd.Parameters.AddWithValue("$n", NsFavIds);
            cmd.ExecuteNonQuery();
        }
        catch (Exception e) { Server.Log($"[{Id}] couldn't forget the favourites kept: {e.Message}"); }
    }

    /* The ask under way, or a new one (under favGate). */
    private Task<HashSet<string>> Asking()
    {
        if (favAsking == null || favAsking.IsCompleted) favAsking = AskAndKeep();
        return favAsking;
    }

    /* Asked again behind the answer (under favGate): what goes wrong said, the ids kept as they were. */
    private void Behind() => Asking().ContinueWith(t => Server.Log($"[{Id}] the favourites not asked again: {t.Exception?.GetBaseException().Message}"),
        CancellationToken.None, TaskContinuationOptions.OnlyOnFaulted, TaskScheduler.Default);

    private async Task<HashSet<string>> AskAndKeep()
    {
        long gen;
        lock (favGate) gen = favGen;
        var ids = await AskFavouriteIds(true, null);
        Keep(ids, gen);
        return ids;
    }

    /* The service's answer kept, unless something changed here since it was asked: what it says may be gone. */
    private void Keep(HashSet<string> ids, long gen)
    {
        lock (favGate)
        {
            if (gen != favGen) return;
            favIds = ids;
            favAt = ServiceHttp.NowMs();
        }
        Save(ids);
    }

    private void Save(HashSet<string> ids)
    {
        try { Extras.Taste.CachePut(NsFavIds, "ids", ids.Select(i => (object?)i).ToList()); }
        catch (Exception e) { Server.Log($"[{Id}] couldn't keep the favourites: {e.Message}"); }
    }

    private HashSet<string>? ReadKept()
    {
        try
        {
            return Extras.Taste.CacheGet(NsFavIds, "ids", 0) is List<object?> l
                ? l.Select(x => Js.Str(x)).ToHashSet(StringComparer.Ordinal) : null;
        }
        catch (Exception) { return null; }
    }
}
