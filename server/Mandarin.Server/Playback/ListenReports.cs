// ListenReports.cs — the year in music's reports, kept (item 683, ListenReport.cs): a report made by Report on the
// stats page is shown, not kept, until Save keeps it (item 717) in the listen_reports table whole as it was made, so
// it opens again as it was; a kept one is deleted from the stats page. Nothing is made by itself: from 24 December to
// 6 January the year's report is due, for Home's Stats tile to say so, until a report is made in that time (Mark).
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
CREATE TABLE IF NOT EXISTS listen_report_looked (year INTEGER PRIMARY KEY);
""";

    /// <summary>The table made.</summary>
    public static void Ensure(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = Table;
        cmd.ExecuteNonQuery();
    }

    /// <summary>A report made (<paramref name="report"/>, ListenReport.Compute's) kept; its id put in it and answered.</summary>
    public static long Keep(SqliteConnection c, JsonObject report, bool auto = false)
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

    /// <summary>A report kept deleted: whether there was one by that id.</summary>
    public static bool Delete(SqliteConnection c, long id)
    {
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "DELETE FROM listen_reports WHERE id = $id";
        cmd.Parameters.AddWithValue("$id", id);
        return cmd.ExecuteNonQuery() > 0;
    }

    // The year whose report is due at [now]: 24 to 31 December that year's, 1 to 6 January the one just ended's; else none.
    private static int? DueYear(DateTimeOffset now)
    {
        var local = now.ToLocalTime();
        return local.Month == 12 && local.Day >= 24 ? local.Year : local.Month == 1 && local.Day <= 6 ? local.Year - 1 : null;
    }

    /// <summary>The year's report due at <paramref name="now"/>, for Home's Stats tile: its title ("Your 2026 in music") from 24 December to 6 January until a report is made then, else none.</summary>
    public static string? Due(SqliteConnection c, DateTimeOffset now)
    {
        if (DueYear(now) is not { } year) return null;
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM listen_report_looked WHERE year = $y";
        cmd.Parameters.AddWithValue("$y", year);
        return (long)cmd.ExecuteScalar()! == 0 ? ListenReport.Title("christmas", year) : null;
    }

    /// <summary>A report made at <paramref name="now"/>: the year's report, due then, is due no more.</summary>
    public static void Mark(SqliteConnection c, DateTimeOffset now)
    {
        if (DueYear(now) is not { } year) return;
        Ensure(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = "INSERT OR IGNORE INTO listen_report_looked(year) VALUES($y)";
        cmd.Parameters.AddWithValue("$y", year);
        cmd.ExecuteNonQuery();
    }
}
