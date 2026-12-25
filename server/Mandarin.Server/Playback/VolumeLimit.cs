// VolumeLimit.cs — a volume limit for each audio device (bug list item 691): the most a device is ever set to, kept in
// its record ("volume_limit", 1–99; none, no limit). Every volume Mandarin sets goes through it, whoever asks (the
// slider, the steps, the phone's keys, a Bridge's knob, a restart's kept volume): one above the limit is held at the
// limit. A device turned up past it by its own remote or app (a UPnP renderer, a Sonos room, a phone) is set back to
// the limit when Mandarin next reads its volume. The limit is said to the app as the volume's "soft_limit": its slider
// stays 0–100 and stops there.
using System.Collections.Concurrent;
using Microsoft.Data.Sqlite;

namespace Mandarin.Server.Playback;

internal static class VolumeLimit
{
    /// <summary>The record's setting the limit is kept in.</summary>
    public const string Key = "volume_limit";

    // Each device's limit as last read from its record; forgotten when it is set.
    private static readonly ConcurrentDictionary<string, double?> limits = new(StringComparer.Ordinal);

    /// <summary>Whether [v] is a limit: a whole number from 1 to 99 (100 is no limit).</summary>
    public static bool IsLimit(object? v) => v is double d && d is >= 1 and <= 99 && Math.Floor(d) == d;

    /// <summary>The device [id]'s limit; null where it has none.</summary>
    public static double? Of(string? id) => string.IsNullOrEmpty(id) ? null : limits.GetOrAdd(id, Read);

    private static double? Read(string id)
    {
        try { using var c = Db.Open(); return Register.Get(c, id)?.Settings[Key] is var v && IsLimit(v) ? (double)v! : null; }
        catch (SqliteException) { return null; }
    }

    /// <summary>The device [id]'s limit read again from its record (it was just set).</summary>
    public static void Forget(string id) => limits.TryRemove(id, out _);

    /// <summary>[v], held at the device [id]'s limit.</summary>
    public static double Cap(string? id, double v) => Of(id) is double l && v > l ? l : v;

    /// <summary>The limit where the device [id] reads [v], above it (a whole step: a device's rounding is not a breach); else null.</summary>
    public static double? Breached(string? id, double? v) => v is double x && Of(id) is double l && x >= l + 1 ? l : null;

    /// <summary>The app's "soft_limit" for the device [id]: its limit, or 100.</summary>
    public static double SoftLimit(string? id) => Of(id) ?? 100;
}
