using System.Text.Json.Nodes;
using System.IO.Compression;
using System.Text;

namespace Mandarin.Tests;

/// <summary>
/// The album's genres on the share card (bug list item 566, as Mallard's items 199 and 212): a switch the server keeps,
/// on until switched off (item 584; before it, off until switched on) (GET and POST /api/settings/share-card { genres }), carried by a
/// backup; and the card's answer,
/// /api/album/extras, saying the album's genres and whether the card carries them, so both apps draw the same card.
/// </summary>
public sealed class ShareCardGenresTests
{
    [Test]
    public async Task The_switch_is_on_until_switched_off_the_card_s_answer_says_it_with_the_album_s_genres_and_a_backup_carries_it()
    {
        await using var s = await Session.Started();
        await s.Reauth();   // a backup downloaded: the password proved again (item 642)
        async Task<JsonNode> Extras() => (await s.Api("album/extras?fast=1&title=" + Uri.EscapeDataString("Album One") + "&artist=" + Uri.EscapeDataString("Artist A"))).Json!;

        // On until switched off (item 584): a server that was never asked carries them.
        var fresh = await s.Api("settings/share-card");
        Assert.Equal(200, fresh.Status);
        Assert.Equal(true, fresh.Json.Bool("genres"));
        Assert.Equal(true, (await Extras())["card"].Bool("genres"));

        var off = await s.Api("settings/share-card", new { genres = false });
        Assert.Equal((200, false), (off.Status, off.Json.Bool("genres") ?? true));
        Assert.Equal(false, (await s.Api("settings/share-card")).Json.Bool("genres"));
        var before = await Extras();
        Assert.Equal(["Rock"], before["genres"].Items().Select(g => (string?)g ?? "").ToArray());
        Assert.Equal(false, before["card"].Bool("genres"));

        Assert.Equal(400, (await s.Api("settings/share-card", new { genres = "yes" })).Status);
        var on = await s.Api("settings/share-card", new { genres = true });
        Assert.Equal((200, true, true), (on.Status, on.Json.Bool("ok") ?? false, on.Json.Bool("genres") ?? false));
        Assert.Equal(true, (await s.Api("settings/share-card")).Json.Bool("genres"));
        Assert.Equal(true, (await Extras())["card"].Bool("genres"));

        // A backup of the settings carries it (Backup.SettingsKeys).
        using var req = new StringContent(Http.Json(new { include = new[] { "settings" } }), Encoding.UTF8, "application/json");
        var file = await Bytes.Post(s.Base + "/api/backup/file", req, s.H);
        Assert.Equal(200, file.Status);
        using var z = new GZipStream(new MemoryStream(file.Body), CompressionMode.Decompress);
        using var raw = new MemoryStream();
        z.CopyTo(raw);
        Assert.Matches("\"shareCardGenres\":\\s*true", Encoding.UTF8.GetString(raw.ToArray()));

        // An album the library hasn't: no genres, the switch still said.
        var none = (await s.Api("album/extras?fast=1&title=Nowhere&artist=Nobody")).Json!;
        Assert.Empty(none["genres"].Items());
        Assert.Equal(true, none["card"].Bool("genres"));
    }
}
