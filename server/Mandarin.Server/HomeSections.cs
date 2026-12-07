// HomeSections.cs — a Qobuz or Tidal section on Home (item 568; Mallard's ApiHomeApps.pm, its items 270 to 274, owner:
// "Qobuz section - add to home screen (same for Tidal). Long press on one of the section pills shows a popup asking to
// add to home screen as a carousel like all others"). A section held in its browser and added is a row of Home's layout
// (the setting "homeRows", which a backup carries) with the id "svc:<service>:<tab>" and the pill's name as its title:
// moved and switched in Settings → Home Screen as the rest, and switched off it is forgotten until added again. Its
// albums are the browser's own (/api/<service>/new-releases or /featured?type=<tab>), so nothing here asks the service.
// The rules alone, free of the database; SettingsRoutes.cs keeps the layout and HomeSectionRoutes.cs adds to it.
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Mandarin.Server;

internal static partial class HomeSections
{
    /** The start of a section's row id. */
    public const string Prefix = "svc:";
    /** The most a layout keeps: Qobuz's five and Tidal's lists, with room over. */
    public const int Max = 24;
    /** The longest title kept: a pill's name, cut there. */
    public const int TitleMax = 80;

    /** A section on Home: the [Service] ("qobuz" or "tidal"), its browser's [Tab] id, and the [Title] its pill had. */
    public sealed record Section(string Service, string Tab, string Title)
    {
        public string Id => Prefix + Service + ":" + Tab;
    }

    // A tab's id as the browsers have them: Qobuz's ("best-sellers"), Tidal's lists' paths ("rising").
    [GeneratedRegex(@"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")]
    private static partial Regex TabId();

    /** Whether a row id is a section's. */
    public static bool IsId(string id) => id.StartsWith(Prefix, StringComparison.Ordinal);

    private static string? Text(JsonNode? n) => n is JsonValue v && v.GetValueKind() == JsonValueKind.String ? v.GetValue<string>() : null;

    /** A section from what is asked or kept ({ service, tab, title }); null when any part of it isn't one. */
    public static Section? Parse(JsonNode? n)
    {
        if (n is not JsonObject o) return null;
        var service = Text(o["service"]);
        var tab = Text(o["tab"]);
        var title = Names.JsTrim(Text(o["title"]) ?? "");
        if (service is not ("qobuz" or "tidal") || tab == null || !TabId().IsMatch(tab) || title.Length == 0) return null;
        return new Section(service, tab, title.Length > TitleMax ? title[..TitleMax] : title);
    }

    /** A kept row's section: its parts whole, and its id the one they make. */
    public static Section? Kept(JsonObject row) =>
        Parse(row) is { } s && Text(row["id"]) == s.Id ? s : null;

    /** The row as the layout keeps it and its answers say it: its id, on, and the section's parts. */
    public static void Describe(JsonObject row, Section s)
    {
        row["service"] = s.Service;
        row["tab"] = s.Tab;
        row["title"] = s.Title;
    }

    /**
     * The rows a layout saved from a page or an app keeps of the sections: each one it names (by id, from those [kept])
     * where it names it switched on, none it names off (forgotten), and every kept one it doesn't name (an older page or
     * app, which lists none of them) at its former place. [saved] is the rest of the layout as saved, in order.
     */
    public static List<(string Id, bool On, Section? Sec)> Merge(List<(string Id, bool On, Section? Sec)> saved,
        IReadOnlyList<(int At, Section Sec)> kept, ICollection<string> named)
    {
        var out_ = saved.ToList();
        foreach (var (at, sec) in kept)
            if (!named.Contains(sec.Id)) out_.Insert(Math.Min(at, out_.Count), (sec.Id, true, sec));
        return out_;
    }
}
