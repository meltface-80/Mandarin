// TransferRoutes.cs — the queue's handover, as the owner sets it (bug list item 570; Playback/Handover.cs): the switches
// under the devices in Settings → Audio Devices, kept here so that the page and every phone share them.
//   GET  /api/settings/transfer → { out, stopHome, in, homeRoom, lastZone }: Transfer Queue (last playing zone), Stop
//        Transfer Zone Playing, Away from Home Transfer Queue, the Default Home Zone ("" for the last zone that played),
//        and the last zone that played ("" for none yet).
//   POST /api/settings/transfer { out?, stopHome?, in?, homeRoom? } → { ok, … as GET }; 400 and nothing changed for a
//        switch that isn't true or false, a homeRoom that isn't a zone's id or "", or nothing to change.
using System.Text.Json.Nodes;
using Mandarin.Server.Playback;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server;

internal static partial class Library
{
    private static JsonObject TransferAnswer(SqliteConnection c)
    {
        var o = TransferPrefs.Read(c).Json();
        o["lastZone"] = Hub.Current?.LastPlaying ?? "";
        return o;
    }

    private static Task<bool> TransferSettings(HttpContext ctx, Snapshot s, LibState st)
    {
        using var c = Db.Open();
        return Send(ctx, TransferAnswer(c));
    }

    private static async Task<bool> SaveTransferSettings(HttpContext ctx, Snapshot s, LibState st)
    {
        var b = await Auth.Body(ctx);
        if (b == null) return true;   // "Bad JSON", answered
        using var c = Db.Open();
        var (next, error) = TransferPrefs.Change(TransferPrefs.Read(c), b);
        if (next == null) return await Send(ctx, new JsonObject { ["error"] = error }, 400);
        SetSetting(c, TransferPrefs.Key, next.Json());
        var o = new JsonObject { ["ok"] = true };
        foreach (var (k, v) in TransferAnswer(c).ToList()) o[k] = v?.DeepClone();
        return await Send(ctx, o);
    }
}
