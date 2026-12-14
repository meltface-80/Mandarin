// TimeMachineRun.cs — the album a Time Machine tile plays next as it plays on (bug list item 621). A tap of Spin a Year,
// Time Drift, A Year Ago or Turning plays an album at once and goes on playing albums by the tile's rule, one more each
// time the room's queue comes to its last few seconds (Playback/TimeMachineRuns.cs), until the room is stopped or
// something else is played:
//
//  - Spin a Year: a year at random (another than the last spin's, where there is another), its albums one after another;
//  - Time Drift: the albums in the order they came out, its clock moving on with each, as it always has;
//  - A Year Ago: what was played on this day a year ago, in the order it was first played that day; nothing until
//    Mandarin's first play is a year old;
//  - Turning: the albums reaching a birthday set in the settings, the soonest birthday first.
//
// An album a run has played is not played by it again. The rules are TimeMachine.cs's; this is the choosing.
using System.Globalization;

namespace Mandarin.Server;

/// <summary>A room's Time Machine run: its tile, Spin a Year's year, and the albums it has played.</summary>
internal sealed record TimeMachineRunState(string Tile, int? Year, List<long> Played);

/// <summary>The album a run plays next, the line said of it, the run after it; or, with no album, why (Said).</summary>
internal sealed record TimeMachineNextAlbum(Album? Album, string Line, string? Said, TimeMachineRunState Run, Snapshot? Library);

internal static partial class Library
{
    /// <summary>The tiles a tap sets playing on; On This Day's tap offers one album, as it did.</summary>
    public static readonly string[] RunTiles = ["spin", "drift", "ago", "turning"];

    /// <summary>
    /// The next album of a run of [tile]. [started]: a tap, the run begun afresh ([was], the room's run before it,
    /// only telling Spin a Year which year not to spin again); else the run [was] goes on.
    /// </summary>
    public static async Task<TimeMachineNextAlbum> TimeMachineNext(string tile, TimeMachineRunState? was, bool started)
    {
        var run = started || was == null ? new TimeMachineRunState(tile, null, []) : was;
        var s = await CurrentCopy();
        if (s == null || s.Count == 0) return new(null, "", "The library is still being scanned", run, s);
        using var c = Db.Open();
        var cfg = TimeMachineSettingsOf(c);
        var today = TimeMachineToday(LocalState());
        var pool = TimeMachine.Pool(s.Shown, cfg);
        bool Fresh(Album al) => !run.Played.Contains(al.Id);
        TimeMachineNextAlbum Next(Album al, string line, TimeMachineRunState r) => new(al, line, null, r with { Played = [.. r.Played, al.Id] }, s);
        TimeMachineNextAlbum None(string said) => new(null, "", said, run, s);
        switch (tile)
        {
            case "spin":
            {
                var years = TimeMachine.Years(pool);
                if (years.Count == 0) return None("No dated albums to spin");
                var year = run.Year;
                if (year == null)
                {
                    var choices = years.Keys.Where(y => y != was?.Year || years.Count == 1).ToList();
                    year = choices[Random.Shared.Next(choices.Count)];
                }
                var left = years.TryGetValue(year.Value, out var of) ? of.Where(Fresh).ToList() : [];
                if (left.Count == 0) return None("Every album of " + year.Value.ToString(CultureInfo.InvariantCulture) + " has played");
                return Next(left[Random.Shared.Next(left.Count)], "Spin a Year · " + year.Value.ToString(CultureInfo.InvariantCulture), run with { Year = year });
            }
            case "drift":
            {
                var (al, next, again) = TimeMachine.Drift(pool, DriftAt(c, cfg), cfg.DriftStep, cfg.DriftFrom, Random.Shared);
                if (al == null) return None("No dated albums to drift through");
                SetDriftAt(c, cfg, next);
                var at = TimeMachine.DriftDay(al)!.Value;
                var when = TimeMachine.DateOf(al)!.Value.Month == null ? at.Year.ToString(CultureInfo.InvariantCulture) : TimeMachine.Month(at);
                return Next(al, (again ? "Back to the start · " : "Time Drift · ") + when, run);
            }
            case "ago":
            {
                var (albums, ready) = YearAgo(c, TimeMachine.Pool(s.Shown, cfg, dated: false), today);
                if (!ready) return None(YearAgoNotYet(c));
                var left = albums.Where(x => Fresh(x.Al)).ToList();
                if (left.Count == 0) return None(albums.Count == 0 ? "Nothing was played on " + TimeMachine.Said(today.AddYears(-1)) : "Everything played on " + TimeMachine.Said(today.AddYears(-1)) + " has played");
                return Next(left[0].Al, "You played it on " + TimeMachine.Said(today.AddYears(-1)), run);
            }
            case "turning":
            {
                var turning = TimeMachine.Turning(pool, today, cfg.Marks, 7);
                if (turning.Count == 0) turning = TimeMachine.Turning(pool, today, cfg.Marks, 31);
                var left = turning.Where(x => Fresh(x.Al)).ToList();
                if (left.Count == 0) return None(turning.Count == 0 ? "No album turns " + string.Join(", ", cfg.Marks) + " in the coming month" : "Every album turning this month has played");
                var soonest = left.Min(x => x.On);
                var day = left.Where(x => x.On == soonest).ToList();
                var p = day[Random.Shared.Next(day.Count)];
                return Next(p.Al, TimeMachine.Turns(p.Age, p.On, today), run);
            }
            default:
                return None("tile must be spin, drift, ago or turning");
        }
    }

    /// <summary>
    /// A Year Ago: the albums of [pool] played on this day a year ago, each with when it was first played that day, in
    /// that order; none, and not ready, until Mandarin's first play is a year old.
    /// </summary>
    private static (List<(Album Al, long Ts)> Albums, bool Ready) YearAgo(Microsoft.Data.Sqlite.SqliteConnection c, List<Album> pool, DateOnly today)
    {
        var day = today.AddYears(-1);
        if (Long(Rows(c, "SELECT MIN(ts) FROM plays")[0][0]) is not long first || first >= LocalMs(day.AddDays(1))) return ([], false);
        var ids = pool.ToDictionary(a => a.Id);
        var albums = new List<(Album, long)>();
        foreach (var r in Rows(c, "SELECT album_id, MIN(ts) AS t FROM plays WHERE ts >= $1 AND ts < $2 AND +album_id IS NOT NULL GROUP BY +album_id ORDER BY t", LocalMs(day), LocalMs(day.AddDays(1))))
            if (r[0] is long id && ids.TryGetValue(id, out var al) && Long(r[1]) is long ts) albums.Add((al, ts));
        return (albums, true);
    }

    /// <summary>Why A Year Ago has nothing yet: the day it begins, a year after the first play.</summary>
    private static string YearAgoNotYet(Microsoft.Data.Sqlite.SqliteConnection c) =>
        Long(Rows(c, "SELECT MIN(ts) FROM plays")[0][0]) is long first
            ? "A Year Ago begins on " + TimeMachine.Said(DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeMilliseconds(first).LocalDateTime).AddYears(1)) + ", a year after Mandarin's first play"
            : "A Year Ago begins a year after Mandarin's first play";
}
