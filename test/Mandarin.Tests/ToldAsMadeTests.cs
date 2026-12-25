namespace Mandarin.Tests;

/// <summary>
/// A Spotify track told ahead to a Mandarin Bridge while it is still to be made (bug list item 595,
/// Renderers/Players.AsMade.cs). A renderer is told its next track once its file is whole; a Spotify track is made as it
/// plays, one at a time, so the next was never whole before the one playing ended, and was never told: the Bridge's run
/// ended with the one track, and the next was started by hand seconds after it fell silent. A Bridge playing
/// continuous PCM reads its next as a stream, so a Spotify track is told to it at once; to anything else, and anything
/// but a Spotify track, only once whole, as before.
/// </summary>
public sealed class ToldAsMadeTests
{
    [Test]
    public async Task A_Spotify_track_is_told_at_once_to_a_Bridge_reading_as_made_and_nothing_else_is()
    {
        Needs.Server();
        var o = await Score.Run(new
        {
            fn = "toldasmade",
            asks = new object?[][]
            {
                [true, "spotify://track/7tcaQvBbSpNN0P2UF6WXxB"],   // a Spotify track to a Bridge's run: at once
                [false, "spotify://track/7tcaQvBbSpNN0P2UF6WXxB"],  // to a UPnP renderer: once whole
                [true, "qobuz://track/123"],                        // a Qobuz track: once whole
                [true, "/music/Album/01.flac"],                     // a file: once whole
                [true, null],                                       // no track
            },
        });
        Assert.Equal("[true,false,false,false,false]", o["told"]!.ToJsonString());
    }
}
