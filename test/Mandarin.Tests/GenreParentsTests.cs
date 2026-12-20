using System.Text.Json.Nodes;

namespace Mandarin.Tests;

/// <summary>
/// The Genres screen's families (item 673, GenreParents): every genre in one of fifteen parents, the narrower first
/// ("Folk Rock" Folk, "Blues Rock" Rock, "Trip Hop" Electronic); /api/filters/parents lists the families with albums in
/// the screen's order and how many each has, an album with genres in two families counted in both; a family's wall
/// (/api/random-albums?filter_type=parent) is its albums.
/// </summary>
public sealed class GenreParentsTests
{
    [Test]
    public async Task The_families_with_albums_listed_and_each_one_s_wall()
    {
        Needs.Server(); Needs.Ffmpeg();
        await using var none = await FakeServer.Start(ctx => Task.FromResult(ctx.Response.StatusCode = 404));
        var lib = Fixtures.MakeLibrary();
        // Each album named for its genre; the family each should be in, the narrower first ("Folk Rock" Folk, "Blues Rock" Rock).
        var want = new (string Genre, string? Family)[]
        {
            ("Thrash Metal", "metal"), ("Doom", "metal"), ("Folk Rock", "folk"), ("Blues Rock", "rock"), ("Pop/Rock", "rock"), ("Indie Rock", "alt"),
            ("Trip hop", "electronic"), ("Électronique", "electronic"), ("Synth-pop", "pop"), ("Soul Jazz", "jazz"), ("Rhythm & Blues", "soul"),
            ("Delta Blues", "blues"), ("Bluegrass", "country"), ("Chamber Music", "classical"), ("Dub", "reggae"), ("Reggaeton", "world"),
            ("Rap", "hiphop"), ("Film Soundtracks", "film"), ("Spoken Word", null),
        };
        var albums = want.Select((w, i) => (w.Genre.Replace('/', '-'), w.Genre, 300 + 20 * i)).Append(("Both", "Jazz;Electronic", 700)).ToArray();
        foreach (var (album, genre, freq) in albums)
            Fixtures.Gen(Path.Combine(lib.Music, "The Chips", album, "01.flac"), seconds: 1, freq: freq, tags: new Dictionary<string, object>
            {
                ["title"] = album + " track", ["artist"] = "The Chips", ["album"] = album, ["track"] = 1, ["date"] = "1990", ["genre"] = genre,
            });
        await using var s = await Session.Started(new Dictionary<string, object?>
        {
            ["mbBaseUrl"] = none.Base, ["deezerBaseUrl"] = none.Base, ["wikidataBaseUrl"] = none.Base,
        }, lib);
        async Task<JsonNode> Get(string path) => JsonNode.Parse((await s.Api(path)).Text)!;

        // In the screen's order, only those with albums, each with how many; "Both" in Jazz and Electronic both; Spoken Word in none.
        // The fixture library has two of its own: Album One (Rock) and Hi Res (Jazz).
        var parents = (await Get("filters/parents"))["parents"].Items().Select(p => (p.Str("key"), p.Str("title"), (int)(p.Num("count") ?? 0), p.Str("subtitle"))).ToList();
        Assert.Equal([("rock", "Rock", 3, "3 albums"), ("metal", "Metal", 2, "2 albums"), ("alt", "Alternative & Indie", 1, "1 album"), ("pop", "Pop", 1, "1 album"),
            ("electronic", "Electronic", 3, "3 albums"), ("hiphop", "Hip-Hop", 1, "1 album"), ("soul", "R&B & Soul", 1, "1 album"), ("jazz", "Jazz", 3, "3 albums"),
            ("blues", "Blues", 1, "1 album"), ("folk", "Folk", 1, "1 album"), ("country", "Country", 1, "1 album"), ("classical", "Classical", 1, "1 album"),
            ("reggae", "Reggae", 1, "1 album"), ("world", "World", 1, "1 album"), ("film", "Soundtracks", 1, "1 album")], parents);

        // Each family's wall: its albums, and only those.
        string[] Titles(JsonNode j) => [.. j["albums"].Items().Select(a => a.Str("title") ?? "").Order(StringComparer.Ordinal)];
        foreach (var family in parents.Select(p => p.Item1!))
        {
            var wall = await Get("random-albums?count=96&filter_type=parent&filter_value=" + family);
            string[] theirs = [.. albums.Select(a => (a.Item1, a.Item2)).Concat([("Album One", "Rock"), ("Hi Res", "Jazz")]).Where(a => a.Item2.Split(';').Any(g =>
                want.FirstOrDefault(w => w.Genre == g).Family == family || (g, family) is ("Jazz", "jazz") or ("Electronic", "electronic") or ("Rock", "rock")))
                .Select(a => a.Item1).Order(StringComparer.Ordinal)];
            Assert.True(theirs.SequenceEqual(Titles(wall)), family + ": " + string.Join(", ", Titles(wall)) + ", not " + string.Join(", ", theirs));
            Assert.Equal(true, wall["filtered"]?.GetValue<bool>());
        }
        Assert.Empty(Titles(await Get("random-albums?count=96&filter_type=parent&filter_value=nothing")));
    }
}
