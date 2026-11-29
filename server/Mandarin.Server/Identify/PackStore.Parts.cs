// PackStore.Parts.cs — the MusicBrainz pack of every release, published in parts (item 560b). Every release with its
// tracks is more than GitHub keeps in one file (2 GB), so mbpack.yml cuts the pack's gzip into parts, named in order by
// mbpack-1-all.json; they are downloaded one after the other as the one gzip they were cut from, its checksum the
// whole's. Where that isn't published (before the first build of item 560b), mbpack-1.json's one file, the releases
// with a barcode alone, is fetched as before; and a pack of those alone is replaced by one of every release as soon
// as one is published, though built the same day.
using Mandarin.Server.Scan;
using Mandarin.Server.Tags;

namespace Mandarin.Server.Identify;

using Js = Mandarin.Server.Tags.Js;

internal sealed partial class PackStore
{
    /* What's published: its date, size and checksum, and its file or its parts; every release's first. */
    public async Task<JsObj> Describe()
    {
        using var cts = new CancellationTokenSource(30000);
        JsObj? d = null;
        foreach (var name in new[] { $"mbpack-{MbPack.Format}-all.json", $"mbpack-{MbPack.Format}.json" })
        {
            using var r = await Fetch($"{url}/{name}", cts.Token);
            if ((int)r.StatusCode == 404) continue;
            if (!r.IsSuccessStatusCode) throw new LookupError("HTTP " + (int)r.StatusCode);
            d = JsJson.Parse(await r.Content.ReadAsStringAsync(cts.Token)) as JsObj ?? new JsObj();
            break;
        }
        if (d == null) throw new LookupError("no pack is published yet");
        lock (gate) latest = d;
        return d;
    }

    /* The files of what [d] describes, in order: its parts, else its one file. */
    private static List<string> Names(JsObj d)
    {
        if (d["parts"] is List<object?> parts && parts.Count > 0) return parts.Select(p => Js.Str(p)).ToList();
        return [Js.Truthy(d["file"]) ? Js.Str(d["file"]) : $"mbpack-{MbPack.Format}.sqlite.gz"];
    }

    /* Whether [latest] has releases the pack here hasn't: every release, where this one has those with a barcode alone. */
    private static bool Fuller(MbPack here, JsObj latest) =>
        Js.Str(here.Meta("barcodes_only")) == "1" && latest["barcodes_only"] is { } all && Js.Str(all) == "0";

    /* [names]' bodies one after the other, each asked for as the one before it ends: read as one stream. */
    private sealed class Parts(List<string> names, Func<string, Task<HttpResponseMessage>> fetch) : Stream
    {
        private int next;
        private HttpResponseMessage? response;
        private Stream? body;

        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() { }
        public override int Read(byte[] buffer, int offset, int count) => ReadAsync(buffer.AsMemory(offset, count)).AsTask().GetAwaiter().GetResult();
        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) => ReadAsync(buffer.AsMemory(offset, count), ct).AsTask();

        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default)
        {
            while (true)
            {
                if (body == null)
                {
                    if (next >= names.Count) return 0;
                    var name = names[next++];
                    response = await fetch(name);
                    if (!response.IsSuccessStatusCode) throw new LookupError($"download HTTP {(int)response.StatusCode} ({name})");
                    body = await response.Content.ReadAsStreamAsync(ct);
                }
                var n = await body.ReadAsync(buffer, ct);
                if (n > 0) return n;
                await body.DisposeAsync(); body = null;
                response?.Dispose(); response = null;
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { body?.Dispose(); response?.Dispose(); }
            base.Dispose(disposing);
        }

        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
