// PhonePath.cs — the phone's signal path (bug list item 582): what the server did to the track, what the phone says it
// received and did with it, and whether the bytes it holds are the bytes the server sent. A renderer's is
// SignalPath.cs's; a phone had none, its badge all that was said. Now, once the phone has reported for the track
// playing (PhoneHeard.cs), every step is said as a fact with its source, as SignalPath's are:
//   the source; for the Opus made away from home, the owner's chain (OpusChain.cs): 64-bit float, −3 dB, soxr to
//   48 kHz, libopus 256 kbps from 32-bit float, +3 dB in the header; for Lossless, the file as it is or what it was
//   converted to; then what the phone received (its SHA-256 the server's file's, or not), what its decoder gave out,
//   its volume levelling and DSP, and where the samples went: the app's USB driver, at what depth and rate, or
//   Android's audio, whose mixer says nothing of what it does to them, so it is never called lossless.
// The tick on the first line only where the phone holds the very bytes sent, and for Opus, where the phone read the
// header's +3 dB the file has and the chain's mark is in what it holds. Nothing is ticked on the phone's word alone.
// Since item 585 the phone gives the header's gain back where it can't clip, and says where: in 64-bit float to
// Android's audio, or on a USB DAC by its volume (its own, or the software one), never past full scale; with fixed
// volume not at all. Its step says which, and how much; and any samples held at full scale on the way to a USB DAC.
using System.Text.Json.Nodes;

namespace Mandarin.Server.Playback;

internal static class PhonePath
{
    /* The lines and the steps for phone zone [z] playing [t], or null: not a phone, its own music, or nothing reported for this track. */
    public static JsonObject? Of(ZoneInfo z, ZoneState st, PlayTrack? t)
    {
        if (!z.IsPhone || st.Local || t == null || PhoneHeard.Of(z.ZoneId, t.Id) is not { } h) return null;
        var steps = new JsonArray { SignalPath.Source(t, false) };
        double srcRate = t.SampleRate ?? 0, srcBits = t.Bits ?? 0;
        var service = t.Path.Contains("://", StringComparison.Ordinal);
        var opusFile = t.Path.EndsWith(".opus", StringComparison.OrdinalIgnoreCase);
        var made = h.Form == "opus" && !opusFile;
        string output;
        if (made)
        {
            steps.Add(SignalPath.Step("float", "Bit depth conversion", srcBits > 0 ? $"{N(srcBits)}-bit to 64-bit float" : "To 64-bit float", "enhanced"));
            steps.Add(SignalPath.Step("headroom", "Headroom", $"−{N(OpusChain.HeadroomDb)} dB, so that the peaks between its samples aren’t clipped when it is resampled and encoded", "enhanced"));
            if (srcRate != 48000)
                steps.Add(SignalPath.Step("resample", "Resampling", $"{(srcRate > 0 ? Khz(srcRate) + " → " : "To ")}48 kHz, by SoX’s resampler (soxr) at its very high quality, in 64-bit float", "enhanced"));
            steps.Add(SignalPath.Step("encode", "Opus", $"{N(OpusChain.Kbps)} kbps, from 32-bit float, by libopus", "lossy"));
            steps.Add(SignalPath.Step("header", $"+{N(OpusChain.HeadroomDb)} dB", "Written into the file’s header (OpusHead), for the phone to give back where it can’t clip: the file’s own level again", "enhanced"));
            output = $"Opus {N(OpusChain.Kbps)} · 48 kHz";
        }
        else
        {
            var name = Library.FormatName(t.Container, false) ?? (t.Codec ?? "").ToUpperInvariant();
            var words = $"{(name.Length > 0 ? name : "Lossless")}{(srcBits > 0 && srcRate > 0 ? $" {N(srcBits)}/{Khz(srcRate)}" : "")}";
            var asItIs = h.Sent != null && h.Sent == t.Path;
            if (service && h.Sent != null && (h.Rate == 0 || h.Rate == srcRate))
            {
                steps.Add(SignalPath.Step("output", "Output", $"FLAC{(srcBits > 0 && srcRate > 0 ? $" {N(srcBits)}/{Khz(srcRate)} kHz" : "")}, the stream as it came, put into FLAC", "lossless"));
                output = $"FLAC{(srcBits > 0 && srcRate > 0 ? $" {N(srcBits)}/{Khz(srcRate)}" : "")} · as it came";
            }
            else if (h.Sent != null && !asItIs)
            {
                steps.Add(SignalPath.Step("convert", "Converted", $"{words} → FLAC{(h.Rate > 0 ? $" at {Khz(h.Rate)} kHz" : "")}, as Android’s player takes it", "enhanced"));
                output = $"FLAC{(h.Rate > 0 ? $" {Khz(h.Rate)} kHz" : "")}";
            }
            else
            {
                steps.Add(SignalPath.Step("output", "Output", $"{words}{(asItIs ? ", the file as it is" : "")}", asItIs ? "lossless" : "pending"));
                output = words + (asItIs ? " · as it is" : "");
            }
        }

        // What the phone holds, checked byte for byte against what was sent.
        var (received, verified) = Received(h, made);
        steps.Add(received);
        if (h.Decoder != null || h.Pcm != null)
            steps.Add(SignalPath.Step("decode", "Decoded", $"{(h.Decoder != null ? "By " + h.Decoder + ": " : "")}{Pcm(h.Pcm)}{(h.Rate > 0 ? $" at {Khz(h.Rate)} kHz" : "")}{(h.Channels > 0 ? $", {h.Channels}ch" : "")}{(made && h.GainBy == null ? ", the header’s gain applied" : "")} — as the phone reports it",
                made || h.Pcm == "float" ? "enhanced" : "lossless"));
        var how = new List<string>();
        if (made && GainBack(h) is { } back)
        {
            steps.Add(back.Step);
            if (back.How != null) how.Add(back.How);
        }
        if (h.GainDb != 0)
        {
            steps.Add(SignalPath.Step("gain", "Volume levelling", $"{Db(h.GainDb)} · ReplayGain, on the phone", "enhanced"));
            how.Add($"ReplayGain {Db(h.GainDb)}");
        }
        if (h.Dsp)
        {
            steps.Add(SignalPath.Step("dsp", "DSP", "The phone’s equaliser, on the phone", "enhanced"));
            how.Add("DSP");
        }
        if (h.Out == "usb")
        {
            // The app's USB driver writes whole words: a sample over full scale (a gain up, the DSP) is held at it; the
            // phone counts them (item 585). An app from before says nothing of them.
            var counted = h.GainBy != null || h.Clipped > 0;
            var over = h.Clipped > 0 ? $"; {Tags.Js.Num(h.Clipped)} sample{(h.Clipped == 1 ? "" : "s")} over full scale held at it (clipped) this track"
                : counted ? "; no sample clipped" : made || h.GainDb > 0 || h.Dsp ? "; a sample over full scale is held at full scale" : "";
            var exact = !made && !h.Dsp && h.GainDb == 0 && h.Sent == t.Path && (h.OutRate == 0 || h.OutRate == srcRate) && (h.OutBits == 0 || h.OutBits >= srcBits);
            steps.Add(SignalPath.Step("output-device", "USB DAC", $"{(h.OutBits > 0 ? $"{N(h.OutBits)}-bit" : "PCM")}{(h.OutRate > 0 ? $" at {Khz(h.OutRate)} kHz" : "")}, by the app’s own USB driver{over} — as the phone reports it", h.Clipped > 0 ? "lossy" : exact ? "lossless" : "enhanced"));
            how.Add($"USB{(h.OutBits > 0 && h.OutRate > 0 ? $" {N(h.OutBits)}/{Khz(h.OutRate)}" : "")}");
            if (h.Clipped > 0) how.Add($"Clipped {Tags.Js.Num(h.Clipped)}");
        }
        else
        {
            // Android's audio, the path's last step, is no line of Now playing's (item 615): its second line is only what changes the sound.
            steps.Add(SignalPath.Step("output-device", "Android’s audio", $"{Pcm(h.Pcm)}{(h.OutRate > 0 ? $" at {Khz(h.OutRate)} kHz" : "")} to Android’s mixer, which may resample it or mix other sounds in: what it does isn’t reported", "pending"));
        }
        var first = output + (verified ? " ✓" : "");
        return SignalPath.Path([first, string.Join(" · ", how)], steps, h.Sha256 != null && h.Sent == null ? first : null);
    }

    /* Where the phone gave the Opus header's gain back (item 585), as a step, and for the second line where it isn't all given; null from an app from before. */
    private static (JsonObject Step, string? How)? GainBack(PhoneReport h)
    {
        if (h.GainBy == null || h.HeaderGainDb is not { } owed || owed == 0) return null;
        var given = h.GainBackDb ?? 0;
        var all = Math.Abs(given - owed) < 0.05;
        var rest = Db(owed - given);
        return h.GainBy switch
        {
            "float" => (SignalPath.Step("header-gain", $"{Db(owed)} · the header’s gain", "Given back on the phone in 64-bit float, on its way to Android’s audio, which carries a sample over full scale on", "enhanced"), null),
            "dac" or "software" when all => (SignalPath.Step("header-gain", $"{Db(owed)} · the header’s gain", $"Given back by the DAC’s {(h.GainBy == "dac" ? "own volume" : "volume in software")}, not on the samples, so none is pushed past full scale", "enhanced"), null),
            "dac" or "software" => (SignalPath.Step("header-gain", $"{Db(given)} of the header’s {Db(owed)}", $"Given back by the DAC’s {(h.GainBy == "dac" ? "own volume" : "volume in software")} as far as its top, not on the samples: it plays {Db(owed - given).TrimStart('+')} quieter than the file’s own level", "enhanced"), $"{rest} not given back"),
            _ => (SignalPath.Step("header-gain", $"The header’s {Db(owed)} not given back", "The DAC is at fixed volume, so the gain isn’t put on the samples, where it would push peaks past full scale: it plays that much quieter than the file’s own level, for the amplifier to make up", "pending"), $"{rest} not given back"),
        };
    }

    /* The step for what the phone holds, and whether it is ticked: the server's bytes, and for Opus its header as made. */
    private static (JsonObject Step, bool Verified) Received(PhoneReport h, bool made)
    {
        var size = Size(h.Bytes);
        if (h.Sha256 == null)
            return (SignalPath.Step("received", "Received", $"{(h.Bytes > 0 ? size + " so far" : "Arriving")}: checked once the whole file is on the phone", "pending"), false);
        if (h.Sent == null)
            return (SignalPath.Step("received", "Not what was sent", $"The phone holds {size} whose SHA-256 is none of the files the server sent for this track", "lossy"), false);
        var detail = $"The same {size} the server sent, byte for byte (SHA-256)";
        if (!made) return (SignalPath.Step("received", "Received", detail, "lossless"), true);
        // The gain the phone's decoder applies (the app's libopus applies the header's; Android's own isn't known to: none said).
        var gainApplied = h.HeaderGainDb is { } hg && h.SentGainDb is { } sg && Math.Abs(hg - sg) < 0.01;
        var markHeld = h.SentMarked && h.Made == OpusChain.Mark;
        if (gainApplied && markHeld) return (SignalPath.Step("received", "Received", detail + $"; its header’s {Db(h.SentGainDb!.Value)} {(h.GainBy == null ? "applied by the phone’s decoder" : "read by the phone")}, and the chain’s mark in what it holds", "lossless"), true);
        var wrong = new List<string>();
        if (!gainApplied)
        {
            var has = h.SentGainDb is { } f ? Db(f) : "none";
            if (h.HeaderGainDb is not { } r)
                return (SignalPath.Step("received", "Received", detail + $"; the file’s header has {has}, which the phone’s decoder{(h.Decoder != null ? " (" + h.Decoder + ")" : "")} isn’t known to apply", "pending"), false);
            wrong.Add($"the decoder applies a header gain of {Db(r)}, the file has {has}");
        }
        if (!markHeld) wrong.Add(h.SentMarked ? "the phone didn’t find the chain’s mark in what it holds" : "the file has no mark of the chain");
        return (SignalPath.Step("received", "Received", detail + "; but " + string.Join(", and ", wrong), "lossy"), false);
    }

    private static string Pcm(string? pcm) => pcm switch
    {
        "float" => "32-bit float",
        "16" or "24" or "32" => pcm + "-bit",
        null => "PCM",
        _ => pcm,
    };

    private static string Size(long bytes) => bytes >= 1_000_000 ? $"{Tags.Js.Num(Math.Round(bytes / 1e6, 1))} MB" : $"{Tags.Js.Num(bytes)} bytes";
    private static string N(double v) => Tags.Js.Num(v);
    private static string Khz(double hz) => Tags.Js.Num(hz / 1000);
    private static string Db(double db) => (db > 0 ? "+" : db < 0 ? "−" : "") + Tags.Js.Num(Math.Abs(db)) + " dB";
}
