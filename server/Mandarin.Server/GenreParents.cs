using System.Text.RegularExpressions;

namespace Mandarin.Server;

/// <summary>
/// The parent genres the Genres screen lists (item 673): fifteen broad families, each with its own icon in the app, so
/// "Thrash Metal", "Doom" and "Metal" are all Metal, and "Indie Rock" and "Shoegaze" are Alt. &amp; Indie (item 675: the short name, so its tile has room for its count). A genre
/// goes to the first family whose words it has, in the order below, so the narrower family wins over the broader
/// ("Folk Rock" is Folk, "Blues Rock" Rock, "Trip Hop" Electronic, "Pop/Rock" Rock). A genre no family claims
/// ("Spoken Word", "Christmas") is in none and isn't counted. An album with genres in two families is in both.
/// </summary>
public static partial class GenreParents
{
    /// <summary>A family: its <paramref name="Key"/> (the app's icon and the filter's value) and its <paramref name="Title"/>.</summary>
    public sealed record Parent(string Key, string Title);

    /// <summary>The families in the order the screen lists them.</summary>
    public static readonly IReadOnlyList<Parent> All =
    [
        new("rock", "Rock"), new("metal", "Metal"), new("alt", "Alt. & Indie"), new("pop", "Pop"), new("electronic", "Electronic"),
        new("hiphop", "Hip-Hop"), new("soul", "R&B & Soul"), new("jazz", "Jazz"), new("blues", "Blues"), new("folk", "Folk"),
        new("country", "Country"), new("classical", "Classical"), new("reggae", "Reggae"), new("world", "World"), new("film", "Soundtracks"),
    ];

    // Which family a genre is in: the first whose words match, so the narrow come before the broad.
    private static readonly (string Key, Regex Words)[] Rules =
    [
        ("film", W(@"soundtracks?|film|movie|score|scores|musicals?|show tunes|stage & screen|video game|cinema")),
        ("metal", W(@"metal|metalcore|deathcore|thrash|doom|sludge|grindcore|djent|nwobhm")),
        ("classical", W(@"classical|baroque|opera|operas|operetta|orchestral|symphon\w*|chamber music|chamber|concertos?|choral|choirs?|lieder|oratorios?|renaissance|medieval|early music|minimalism|sacred music|art song")),
        ("electronic", W(@"trip[\s-]?hop")),
        ("hiphop", W(@"hip[\s-]?hop|rap|trap|grime|drill|boom bap|turntablism")),
        ("reggae", W(@"reggae|dub|ska|rocksteady|dancehall|roots reggae|lovers rock")),
        ("country", W(@"country|bluegrass|americana|honky[\s-]?tonk|western swing|outlaw|alt[\s-]?country")),
        ("jazz", W(@"jazz|bebop|bop|hard bop|swing|big band|cool jazz|free jazz|ragtime|dixieland")),
        ("soul", W(@"r&b|r ?n ?b|rhythm (?:&|and) blues|soul|neo[\s-]?soul|funk|motown|gospel|doo[\s-]?wop|quiet storm")),
        ("pop", W(@"synth[\s-]?pop|electro[\s-]?pop|dance[\s-]?pop|euro[\s-]?pop|k[\s-]?pop|j[\s-]?pop")),
        ("electronic", W(@"electronic|electronica|electro|techno|house|trance|ambient|idm|drum (?:&|n|and|'n') bass|dnb|jungle|dubstep|edm|dance|disco|downtempo|chillout|chill[\s-]?out|breakbeat|synthwave|new age|uk garage|footwork|electroclash")),
        ("alt", W(@"alternative|indie|shoegaze|post[\s-]?punk|punk|grunge|emo|new wave|britpop|lo[\s-]?fi|dream pop|noise|post[\s-]?rock|math rock|garage|hardcore|goth|gothic|industrial|experimental|avant[\s-]?garde|darkwave|coldwave|no wave|slowcore|sadcore")),
        ("folk", W(@"folk|acoustic|singer[\s/-]*songwriters?|celtic|traditional|cantautor\w*")),
        ("rock", W(@"blues[\s-]?rock|southern rock")),
        ("blues", W(@"blues")),
        ("rock", W(@"rock|prog|progressive|psychedelic|psychedelia|glam|rockabilly|surf|krautrock|stoner|aor|jam band")),
        ("pop", W(@"pop|adult contemporary|easy listening|schlager|lounge|crooners?|vocal|vocals|cabaret|chanson|variété|variete|teen pop|boy band|girl group")),
        ("world", W(@"world|latin|afro\w*|african|brazil\w*|bossa nova|mpb|samba|salsa|tango|flamenco|fado|cumbia|reggaeton|bhangra|bollywood|middle eastern|arabic|asian|international|tropical|highlife|zouk|calypso|cuban|klezmer|balkan|ethnic|afrobeat|soukous|merengue|bachata")),
    ];

    private static Regex W(string words) =>
        new(@"(?<![\p{L}\p{N}])(?:" + words + @")(?![\p{L}\p{N}])", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.Compiled);

    /// <summary>The key of the family <paramref name="genre"/> is in, or null for none.</summary>
    public static string? Of(string genre)
    {
        foreach (var (key, words) in Rules)
            if (words.IsMatch(genre)) return key;
        return null;
    }

    /// <summary>Whether an album with these <paramref name="genres"/> is in the family <paramref name="key"/>.</summary>
    public static bool Has(IEnumerable<string> genres, string key) => genres.Any(g => Of(g) == key);

    /// <summary>How many of <paramref name="albums"/> (each by its genres) are in each family, the empty ones left out, in the screen's order.</summary>
    public static List<(Parent Parent, int Count)> Counts(IEnumerable<IEnumerable<string>> albums)
    {
        var m = new Dictionary<string, int>();
        foreach (var genres in albums)
            foreach (var key in genres.Select(Of).OfType<string>().Distinct())
                m[key] = m.GetValueOrDefault(key) + 1;
        return All.Where(p => m.ContainsKey(p.Key)).Select(p => (p, m[p.Key])).ToList();
    }
}
