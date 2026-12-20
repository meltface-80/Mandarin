using System.Text.Json.Nodes;
using System.IO.Compression;
using System.Text;

namespace Mandarin.Tests;

/// <summary>
/// The album's review on the share card (bug list item 663): a switch beside the genres' in UI Settings, kept by the
/// server (GET and POST /api/settings/share-card { review }), on until switched off, carried by a backup; the card's
/// answer, /api/album/extras, says it (card.review), so both apps draw the same card. Either switch moves alone.
/// </summary>
public sealed class ShareCardReviewTests
{
    [Test]
    public async Task The_review_s_switch_is_on_until_switched_off_moves_alone_the_card_s_answer_says_it_and_a_backup_carries_it()
    {
        await using var s = await Session.Started();
        await s.Reauth();   // a backup downloaded: the password proved again (item 642)
        async Task<JsonNode> Card() => (await s.Api("album/extras?fast=1&title=" + Uri.EscapeDataString("Album One") + "&artist=" + Uri.EscapeDataString("Artist A"))).Json!["card"]!;

        var fresh = await s.Api("settings/share-card");
        Assert.Equal((200, true, true), (fresh.Status, fresh.Json.Bool("review") ?? false, fresh.Json.Bool("genres") ?? false));
        Assert.Equal(true, (await Card()).Bool("review"));

        // Off: the review alone; the genres' switch stays as it was.
        var off = await s.Api("settings/share-card", new { review = false });
        Assert.Equal((200, false, true), (off.Status, off.Json.Bool("review") ?? true, off.Json.Bool("genres") ?? false));
        var card = await Card();
        Assert.Equal((false, true), (card.Bool("review") ?? true, card.Bool("genres") ?? false));

        // The genres' switch moved alone leaves the review's.
        var genres = await s.Api("settings/share-card", new { genres = false });
        Assert.Equal((200, false, false), (genres.Status, genres.Json.Bool("review") ?? true, genres.Json.Bool("genres") ?? true));

        Assert.Equal(400, (await s.Api("settings/share-card", new { review = "no" })).Status);
        Assert.Equal(400, (await s.Api("settings/share-card", new { other = true })).Status);
        Assert.Equal(false, (await s.Api("settings/share-card")).Json.Bool("review"));

        // A backup of the settings carries it (Backup.SettingsKeys).
        using var req = new StringContent(Http.Json(new { include = new[] { "settings" } }), Encoding.UTF8, "application/json");
        var file = await Bytes.Post(s.Base + "/api/backup/file", req, s.H);
        Assert.Equal(200, file.Status);
        using var z = new GZipStream(new MemoryStream(file.Body), CompressionMode.Decompress);
        using var raw = new MemoryStream();
        z.CopyTo(raw);
        Assert.Matches("\"shareCardShowsReview\":\\s*false", Encoding.UTF8.GetString(raw.ToArray()));

        var on = await s.Api("settings/share-card", new { review = true });
        Assert.Equal((200, true), (on.Status, on.Json.Bool("review") ?? false));
        Assert.Equal(true, (await Card()).Bool("review"));
    }
}
