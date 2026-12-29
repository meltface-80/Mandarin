// SlimRuns.Dsd.cs — DSD in a Mandarin Bridge's continuous stream (item 726), as Roon sends DSD to its endpoints. A
// DSD track (a DSF or DFF, as stored or made from PCM) went to a Bridge as its file, a run of its own: the Bridge read
// the file, and let its DAC go at every track's end. A Bridge whose hello says ContinuousDsd=1 is given its bits
// instead, unpacked here out of their files (SlimDsd.cs) and run one track on into the next while they are of one
// rate, as PCM's tracks are: the DAC is never let go between them, and the Bridge hands the bits on to it untouched,
// as native DSD where it takes it at that rate, else as DoP. No volume is made in them (DSD's bits can't be scaled
// without making them PCM): the DAC's own volume, as before. A track of another rate, or PCM, begins a run of its own.
namespace Mandarin.Server.Renderers.Slim;

internal sealed partial class SlimRuns
{
    /* Whether the Bridge takes DSD's bits in a run (ContinuousDsd=1 in its hello, item 726): asked of its latest. */
    public Func<bool> Dsds { get; init; } = () => false;

    // [uri] as a run of DSD, where it is a DSD file and the Bridge takes it so; null for anything else.
    private PcmFormat? DsdOf(string uri, string meta) => Dsds() ? PcmFormat.DsdOf(uri, meta) : null;

    /* Whether the run heard is DSD's bits: a seek within it is made here, the track read from its start and the bits
       before let go (SlimDsd.cs), as a DSD file sent as it is can't be begun part-way. */
    public bool HeardDsd { get { lock (gate) return playing is { Pcm.IsDsd: true }; } }

    // What a run is, as the log says it.
    private static string Said(Run r) => r.Pcm is { } f ? f.Said : "the file as it is";
}
