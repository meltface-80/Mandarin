// Ripper.cs — an audio CD ripped (CD-2 and CD-3 of todo.md): every audio track read by cdparanoia's secure read, put
// right for the drive's read offset, checked against AccurateRip, encoded to FLAC level 8 (verified as it is written),
// and the disc ejected. A track that can't be read, or that AccurateRip has other checksums for, is read once more; one
// that fails again fails the disc, and nothing of it is kept: the ERROR in the log names each track and why (the
// owner's choice). A disc AccurateRip doesn't know passes on the secure read, said as unverified. Hidden audio before
// track 1 is never read; a data track is no track of the album. The disc is looked up on MusicBrainz first
// (RipRelease.cs): an album found is tagged in full, with its cover, and filed as Artist/Album (Year) (RipFiling.cs) in
// the folder CD rips go to (RipDestination.cs, CD-4); one not found is held until chosen in the app. With nowhere for it
// to go (no storage drive, or the chosen folder's drive out), a disc is ejected unread. Everything is made in a folder of its own in the data folder and moved
// into place only when the disc is done, with rip.log saying what happened. A disc already ripped, or held, is ejected
// unread.
using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;

namespace Mandarin.Server.Rip;

internal sealed class Ripper(CdDrive drive)
{
    private readonly StringBuilder log = new();
    // Each track's AccurateRip result, kept with a held disc for when it is filed (CD-5).
    private string[] results = [];

    /// <summary>What each drive is doing, for the app: idle drives aren't in it.</summary>
    public static readonly System.Collections.Concurrent.ConcurrentDictionary<string, string> Doing = new();

    /// <summary>The disc in the drive ripped, to its end, then ejected; never throws.</summary>
    public async Task Run()
    {
        try { await Rip(); }
        catch (Exception e) { Say($"the rip stopped: {e.Message}", "ERROR"); }
        finally
        {
            Doing.TryRemove(drive.Device, out _);
            if (!await CdTools.Eject(drive.Device)) Say($"{drive.Device} couldn't be ejected", "WARN");
        }
    }

    private async Task Rip()
    {
        Doing[drive.Device] = "Reading the disc";
        var (ok, info) = await CdTools.Info(drive.Device);
        if (!ok || CdToc.Parse(info) is not { } toc) { Say($"the disc's table of contents couldn't be read{(ok ? "" : ": " + info)}", "ERROR"); return; }
        var id = toc.MusicBrainzId();
        var audio = toc.Audio;
        if (RipFiling.Ripped(id) is { } there)
        {
            Say($"disc {id} is ripped already, in {there}: ejected");
            return;
        }
        if (File.Exists(Path.Combine(RipFiling.Held, id, "held.json")))
        {
            Say($"disc {id} is ripped already and held in {Path.Combine(RipFiling.Held, id)} until it is chosen in the app: ejected");
            return;
        }
        // Where it goes (CD-4): no storage drive and no folder chosen, or the chosen one's drive out, and it isn't read.
        var (dest, whyNot) = RipDestination.Where();
        if (dest == null)
        {
            Say($"disc {id} not ripped: {whyNot}: ejected", "ERROR");
            return;
        }
        var work = Path.Combine(Server.DataDir, "CD ripping", id);
        if (Directory.Exists(work)) Directory.Delete(work, true);
        Directory.CreateDirectory(work);
        try
        {
            Say($"disc {id}: {audio.Count} tracks{(toc.Title is { } t ? $", \"{t}\"" : "")}{(toc.Performer is { } p ? $" by {p}" : "")}, in {drive.Model}");
            Doing[drive.Device] = "Looking the disc up";
            var (album, why, found) = await RipRelease.Find(toc, id);
            if (album != null && RipRelease.Tracks(RipRelease.Media(album.Release)[album.Medium]).Count != audio.Count)
            {
                (why, found, album) = ("MusicBrainz's release has another number of tracks", [album.Release], null);
            }
            string? cover = null;
            if (album != null)
            {
                var r = album.Release;
                Say($"MusicBrainz: {RipRelease.Credit(r["artist-credit"])}, {RipRelease.Str(r["title"])} ({RipRelease.Str(r["date"])} {RipRelease.Str(r["country"])}, {RipRelease.Str(r["id"])}){(why.Length > 0 ? "; " + why : "")}");
                if (await RipFiling.Cover(album, Path.Combine(work, "cover.jpg"))) cover = Path.Combine(work, "cover.jpg");
                else Say("the Cover Art Archive has no front cover for it", "WARN");
            }
            else Say($"to be held until chosen in the app: {why}", "WARN");
            if (await Ripped(toc, id, work, album, cover)) Finish(work, id, dest, album, why, found, toc);
        }
        finally { if (Directory.Exists(work)) Directory.Delete(work, true); }
    }

    // Read, checked and encoded into [work]; false when the disc failed (said why).
    private async Task<bool> Ripped(CdToc toc, string id, string work, RipAlbum? album, string? cover)
    {
        var audio = toc.Audio;
        string Raw(int i) => Path.Combine(work, $"read-{audio[i].Number:00}.wav");
        var disc = new DiscAudio(toc, Raw);
        var failed = new SortedDictionary<int, string>();
        for (var i = 0; i < audio.Count; i++)
            if (await ReadTrack(disc, i, Raw(i), audio.Count) is { } why) failed[i] = why;
        if (failed.Count > 0) return Failed(id, audio, failed);

        Doing[drive.Device] = "Checking with AccurateRip";
        var (entries, unknown) = await AccurateRipDb.Fetch(toc);
        int? offset = Offsets.Of(drive.Model);
        if (offset is { } known) Say($"the drive's read offset is {known:+#;-#;0} samples");
        else if (entries != null && AccurateRipDb.FindOffset(disc, toc, entries) is { } found)
        {
            offset = found;
            Offsets.Keep(drive.Model, found);
            Say($"the drive's read offset found from AccurateRip: {found:+#;-#;0} samples, kept for {drive.Model}");
        }
        else Say(entries != null ? "the drive's read offset couldn't be found from AccurateRip on this disc" : "the drive's read offset isn't known yet: read as it is", "WARN");

        var shift = offset ?? 0;
        var sums = new AccurateRip.Sum[audio.Count];
        for (var i = 0; i < audio.Count; i++) sums[i] = disc.Write(i, shift, Path.Combine(work, $"{audio[i].Number:00}.wav"));
        results = new string[audio.Count];
        if (entries == null)
        {
            Say($"not in AccurateRip's database ({unknown}): unverified, ripped by the secure read alone", "WARN");
            Array.Fill(results, "unverified (not in AccurateRip's database)");
        }
        else
        {
            var wrong = Enumerable.Range(0, audio.Count).Where(i => AccurateRip.Confidence(entries[i], sums[i].V1, sums[i].V2) == 0).ToList();
            foreach (var i in wrong)
            {
                Say($"track {audio[i].Number} doesn't match AccurateRip: read again");
                if (await ReadTrack(disc, i, Raw(i), audio.Count) is { } why) { failed[i] = why; continue; }
                for (var k = Math.Max(0, i - 1); k <= Math.Min(audio.Count - 1, i + 1); k++)
                    sums[k] = disc.Write(k, shift, Path.Combine(work, $"{audio[k].Number:00}.wav"));
            }
            for (var i = 0; i < audio.Count; i++)
            {
                var confidence = AccurateRip.Confidence(entries[i], sums[i].V1, sums[i].V2);
                if (confidence == 0) failed.TryAdd(i, $"AccurateRip has other checksums for it (read twice; ours v1 {sums[i].V1:X8}, v2 {sums[i].V2:X8})");
                else
                {
                    results[i] = $"accurate (confidence {confidence})";
                    Say($"track {audio[i].Number}: accurate, AccurateRip confidence {confidence}");
                }
            }
            if (failed.Count > 0) return Failed(id, audio, failed);
        }

        for (var i = 0; i < audio.Count; i++)
        {
            Doing[drive.Device] = $"Encoding track {i + 1} of {audio.Count}";
            var wav = Path.Combine(work, $"{audio[i].Number:00}.wav");
            var tags = album != null ? Tags(album, i + 1, id, audio[i], results[i]) : Tags(toc, id, audio[i], results[i]);
            var name = album != null ? RipFiling.Name(album, i + 1, tags.First(t => t.Item1 == "TITLE").Item2) : Name(audio[i]);
            if (await CdTools.Encode(wav, Path.Combine(work, name), tags, cover) is { } why)
            {
                failed[i] = why;
                continue;
            }
            File.Delete(wav);
            File.Delete(Raw(i));
        }
        return failed.Count == 0 || Failed(id, audio, failed);
    }

    // Track [i] read by the secure read, and once more if it fails: null, or why it failed twice.
    private async Task<string?> ReadTrack(DiscAudio disc, int i, string raw, int of)
    {
        string? why = null;
        for (var attempt = 1; attempt <= 2; attempt++)
        {
            Doing[drive.Device] = $"Reading track {i + 1} of {of}";
            why = await CdTools.Read(drive.Device, disc.Number(i), raw) ?? disc.Check(i);
            if (why == null) return null;
            Say($"track {disc.Number(i)}, read {attempt}: {why}", attempt == 1 ? "WARN" : "INFO");
        }
        return why;
    }

    private bool Failed(string id, List<CdTrack> audio, SortedDictionary<int, string> failed)
    {
        Say($"disc {id} failed, nothing kept: " + string.Join("; ", failed.Select(f => $"track {audio[f.Key].Number}: {f.Value}")), "ERROR");
        return false;
    }

    // Filed as its album, or held until chosen with what MusicBrainz found.
    private void Finish(string work, string id, string dest, RipAlbum? album, string why, List<JsonObject> found, CdToc toc)
    {
        foreach (var f in Directory.GetFiles(work, "*.wav")) File.Delete(f);
        if (album != null)
        {
            var folder = RipFiling.Folder(dest, album);
            Say($"disc {id} ripped to {folder}");
            RipFiling.Keep(id, folder, RipFiling.Move(work, folder, log.ToString()));
            return;
        }
        var held = Path.Combine(RipFiling.Held, id);
        Say($"disc {id} ripped and held in {held} until it is chosen in the app");
        File.WriteAllText(Path.Combine(work, "rip.log"), log.ToString());
        var files = new JsonArray([.. toc.Audio.Select((t, i) => (JsonNode)new JsonObject
        {
            ["file"] = Name(t), ["title"] = toc.TrackText.GetValueOrDefault(t.Number).Title ?? $"Track {t.Number}",
            ["accuraterip"] = results.ElementAtOrDefault(i) ?? "", ["pre_emphasis"] = t.PreEmphasis,
        })]);
        File.WriteAllText(Path.Combine(work, "held.json"), RipRelease.Held(id, toc, why, found, files).ToJsonString());
        Directory.CreateDirectory(RipFiling.Held);
        if (Directory.Exists(held)) Directory.Delete(held, true);
        Directory.Move(work, held);
    }

    /// <summary>A track's file in the rip's folder (its name until the album is known).</summary>
    public static string Name(CdTrack t) => t.Number.ToString("00", CultureInfo.InvariantCulture) + ".flac";

    // MusicBrainz's tags for the album's track, with the disc ID, the AccurateRip result and pre-emphasis.
    private static List<(string, string)> Tags(RipAlbum album, int n, string id, CdTrack t, string result)
    {
        var tags = RipRelease.Tags(album, n);
        tags.Add(("MUSICBRAINZ_DISCID", id));
        tags.Add(("ACCURATERIPRESULT", result));
        if (t.PreEmphasis) tags.Add(("PRE_EMPHASIS", "yes"));
        return tags;
    }

    // What the disc itself says (CD-Text), its disc ID and the AccurateRip result.
    private static List<(string, string)> Tags(CdToc toc, string id, CdTrack t, string result)
    {
        var text = toc.TrackText.GetValueOrDefault(t.Number);
        var tags = new List<(string, string)>
        {
            ("TRACKNUMBER", t.Number.ToString(CultureInfo.InvariantCulture)),
            ("TRACKTOTAL", toc.Audio.Count.ToString(CultureInfo.InvariantCulture)),
            ("TITLE", text.Title ?? $"Track {t.Number}"),
            ("MUSICBRAINZ_DISCID", id),
            ("ACCURATERIPRESULT", result),
        };
        if ((text.Performer ?? toc.Performer) is { } artist) tags.Add(("ARTIST", artist));
        if (toc.Performer is { } albumArtist) tags.Add(("ALBUMARTIST", albumArtist));
        if (toc.Title is { } album) tags.Add(("ALBUM", album));
        if (t.PreEmphasis) tags.Add(("PRE_EMPHASIS", "yes"));
        return tags;
    }

    // A line in the server's log ("[cd] …") and in rip.log.
    private void Say(string s, string level = "INFO")
    {
        log.Append(CultureInfo.InvariantCulture, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {level} {s}\n");
        Server.Log($"[cd] {drive.Device}: {s}", level);
    }
}
