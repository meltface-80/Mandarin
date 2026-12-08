// Players.AsMade.cs — a Spotify track told ahead to a Mandarin Bridge while it is still to be made (bug list item 595).
// A renderer is told its next track only once that track's file is whole (Ready, Players.Commands.cs), so it always
// sees a length and byte ranges. A Spotify track is made as it plays, one at a time (Connect/SpotifyMakes.cs): the
// next can't be begun before the one playing has been made, let alone be whole, so the next was never told. A Bridge
// playing Mandarin's continuous PCM (SlimRuns.cs) reads each track of its run as a stream and needs neither: told
// ahead, the next is made into its run the moment the one before has been made, while the Bridge still has the
// seconds it holds to play. Untold, its run ended with the one track, and the next was started by hand seven seconds
// after it fell silent (the owner's Iron Maiden album, 8 December).
namespace Mandarin.Server.Renderers;

internal sealed partial class Players
{
    /// <summary>
    /// Whether a track at [path] may be told to a renderer as its next before its file is whole: a Spotify track (made as
    /// it plays) to one that reads its next as a stream as it is made ([readsAsMade]: a Bridge's continuous PCM).
    /// </summary>
    internal static bool ToldAsMade(bool readsAsMade, string? path) =>
        readsAsMade && path != null && path.StartsWith("spotify://", StringComparison.Ordinal);

    /* Whether player [p]'s renderer reads its next as a stream as it is made: a Bridge taking Mandarin's continuous PCM. */
    private bool ReadsAsMade(Player p) => RendererOf(p) is Slim.SlimRenderer s && s.ReadsAsMade;
}
