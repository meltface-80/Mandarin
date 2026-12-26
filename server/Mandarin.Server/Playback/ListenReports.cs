// ListenReports.cs — the year in music's reports, kept (item 683, ListenReport.cs): each one made, by Report on the
// stats page or by itself, kept in the listen_reports table whole as it was made, so an earlier one opens again as it
// was. The one made by itself: on 24 December (or the first look after it, to the year's end), once a year, looked
// for every half hour and as the server starts (Start). It is ready, for Home's Stats tile to say so, until it is
// opened, while the Christmas look lasts (to 6 January).
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Playback;

internal static class ListenReports
{
    private const string Table = """
CREATE TABLE IF NOT EXISTS listen_reports (
  id      INTEGER PRIMARY KEY,
  made    INTEGER NOT NULL,
  year    INTEGER NOT NULL,
  season  TEXT NOT NULL,
  title   TEXT NOT NULL,
  auto    INTEGER NOT NULL DEFAULT 0,
  seen    INTEGER NOT NULL DEFAULT 0,
  body    TEXT NOT NULL
);
""";

    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static Timer? timer;

    /// <summary>The table made.</summary>
    public static void Ensure(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = Table;
        cmd.ExecuteNonQuery();
    }

    /// <summary>A report made (<paramref name="report"/>, ListenReport.Compute's) kept; its id put in it and answered.</summary>
    public static long Keep(SqliteConnection c, JsonObject report, bool auto)
    {
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "INSERT INTO listen_reports(made, year, season, title, auto, seen, body) VALUES($m, $y, $s, $t, $a, $seen, $b) RETURNING id";
        cmd.Parameters.AddWithValue("$m", (long)report["made"]!);
        cmd.Parameters.AddWithValue("$y", (int)report["year"]!);
        cmd.Parameters.AddWithValue("$s", (string)report["season"]!);
        cmd.Parameters.AddWithValue("$t", (string)report["title"]!);
        cmd.Parameters.AddWithValue("$a", auto ? 1 : 0);
        cmd.Parameters.AddWithValue("$seen", auto ? 0 : 1);
        cmd.Parameters.AddWithValue("$b", report.ToJsonString());
        var id = (long)cmd.ExecuteScalar()!;
        report["id"] = id;
        report["auto"] = auto;
        return id;
    }

    /// <summary>The reports kept, the newest first: { id, made, year, season, title, auto, seen }.</summary>
    public static JsonArray List(SqliteConnection c)
    {
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT id, made, year, season, title, auto, seen FROM listen_reports ORDER BY made DESC, id DESC";
        using var r = cmd.ExecuteReader();
        var out_ = new JsonArray();
        while (r.Read())
            out_.Add(new JsonObject
            {
                ["id"] = r.GetInt64(0), ["made"] = r.GetInt64(1), ["year"] = r.GetInt32(2), ["season"] = r.GetString(3), ["title"] = r.GetString(4),
                ["auto"] = r.GetInt64(5) == 1, ["seen"] = r.GetInt64(6) == 1,
            });
        return out_;
    }

    /// <summary>A report kept, whole, marked seen; none if there isn't one by that id.</summary>
    public static JsonObject? Open(SqliteConnection c, long id)
    {
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT body, auto FROM listen_reports WHERE id = $id";
        cmd.Parameters.AddWithValue("$id", id);
        using var r = cmd.ExecuteReader();
        if (!r.Read()) return null;
        var o = JsonNode.Parse(r.GetString(0))!.AsObject();
        o["id"] = id;
        o["auto"] = r.GetInt64(1) == 1;
        r.Close();
        using var seen = c.CreateCommand();
        seen.CommandText = "UPDATE listen_reports SET seen = 1 WHERE id = $id";
        seen.Parameters.AddWithValue("$id", id);
        seen.ExecuteNonQuery();
        return o;
    }

    /// <summary>The report made by itself and not opened yet, while the Christmas look lasts at <paramref name="now"/>: its id, else none.</summary>
    public static long? Ready(SqliteConnection c, DateTimeOffset now)
    {
        if (ListenReport.Season(now.ToLocalTime().DateTime) != "christmas") return null;
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT id FROM listen_reports WHERE auto = 1 AND seen = 0 AND year = $y ORDER BY made DESC LIMIT 1";
        cmd.Parameters.AddWithValue("$y", ListenReport.Span(now).Year);
        return cmd.ExecuteScalar() is long id ? id : null;
    }

    /// <summary>Whether the year's report is due at <paramref name="now"/>: 24 to 31 December, none made by itself this year yet.</summary>
    public static bool Due(SqliteConnection c, DateTimeOffset now)
    {
        var local = now.ToLocalTime();
        if (local.Month != 12 || local.Day < 24) return false;
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM listen_reports WHERE auto = 1 AND year = $y";
        cmd.Parameters.AddWithValue("$y", local.Year);
        return (long)cmd.ExecuteScalar()! == 0;
    }

    /// <summary>The year's report made by itself when due (<paramref name="make"/> makes and keeps it), one at a time: its id, else none.</summary>
    public static async Task<long?> MakeIfDue(DateTimeOffset now, Func<DateTimeOffset, Task<long?>> make)
    {
        await Gate.WaitAsync();
        try
        {
            using (var c = Db.Open())
                if (!Due(c, now)) return null;
            return await make(now);
        }
        finally { Gate.Release(); }
    }

    /// <summary>Looked for as the server starts and every half hour.</summary>
    public static void Start(Func<DateTimeOffset, Task<long?>> make, Action<string> log)
    {
        timer?.Dispose();
        timer = new Timer(_ => _ = MakeIfDue(DateTimeOffset.Now, make).ContinueWith(t => log($"[report] {t.Exception?.InnerException?.Message}"),
            TaskContinuationOptions.OnlyOnFaulted), null, TimeSpan.FromSeconds(20), TimeSpan.FromMinutes(30));
    }
}
