// Library.Hearts.cs — one heart for an album, whichever of its versions holds it (item 554): your files' album and the
// same album on Qobuz or Tidal are one album with versions (Library.Versions.cs), so a heart given to either is the
// album's. Its page shows it hearted on every version, Favourites lists it once (its main version, as every list does),
// and taking the heart off takes it off every version. A heart is kept on the version it was given on (favourites, by
// that version's key), so a version that comes later is in the hearted album at once.
namespace Mandarin.Server;

internal static partial class Library
{
    /** The keys of [al]'s every version: itself alone where it has none. */
    public static IEnumerable<string> VersionKeys(Snapshot s, Album al) =>
        al.Versions == null ? [al.Key] : al.Versions.Select(id => s.ById.TryGetValue(id, out var v) ? v.Key : null).OfType<string>().Append(al.Key).Distinct();

    /** When [al]'s album was hearted: the newest heart among its versions; null where none of them has one. */
    public static long? HeartedAt(Snapshot s, Album al)
    {
        long? at = null;
        foreach (var k in VersionKeys(s, al))
            if (s.Marks.Fav.TryGetValue(k, out var t) && (at == null || t > at)) at = t;
        return at;
    }
}
