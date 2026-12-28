"use strict";
/*
 * An MQA track sent untouched to a DAC that decodes MQA, through a Mandarin Bridge (item 418; the server's
 * Mqa/MqaPlan.cs). The Bridges' code doesn't run in this suite, so their sources are read as written (as
 * test/bridge-android-continuous.test.js reads them): the server says it in the track's request
 * (X-Mandarin-Untouched: mqa, for a run of Mandarin's PCM and for a file alike) and never joins an untouched track and
 * another into one run; the Android Bridge reads the header into its track and, as that track becomes the one
 * playing, tells the USB driver, whose software gain (core UsbGain, its own test) is then 1 whatever the slider; the
 * Linux Bridge gives the engine Mandarin's volume as its gain (1 where its volume is fixed: item 711), which the engine
 * never puts on an untouched stream, and the engine's padding of 16/24-bit words to 32 is lossless.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const KT = (dir, f) => read(dir, "src", "main", "java", "com", "musicd", "server", "android", f);

test("the server tells a Bridge which track goes untouched, and keeps it a run of its own", () => {
  const runs = read("server/Mandarin.Server/Renderers/Slim/SlimRuns.cs");
  const player = read("server/Mandarin.Server/Renderers/Slim/SlimPlayer.cs");
  const plan = read("server/Mandarin.Server/Mqa/MqaPlan.cs");
  assert.match(plan, /public const string Header = "X-Mandarin-Untouched";/);
  assert.match(plan, /HeaderFor\(string\? uri\) => Untouched\(uri\) \? Header \+ ": mqa\\r\\n" : ""/);
  assert.match(runs, /SlimPlayer\.Headers\(metas\.GetValueOrDefault\(e\.Uri, ""\)\) \+ Mqa\.MqaPlan\.HeaderFor\(e\.Uri\)/, "a run's request says it");
  assert.match(runs, /FormatOf\(n\.Uri, n\.Meta\) != r\.Pcm \|\| Mqa\.MqaPlan\.Untouched\(n\.Uri\) != Mqa\.MqaPlan\.Untouched\(r\.Entries\[0\]\.Uri\)/,
    "an untouched track never joins another's run, nor another its");
  // Nor is it made at the volume, where a Bridge's volume is made in its stream (item 725).
  assert.match(runs, /private bool Levelled\(string uri\) => Levels is \{ On: true \} && !Mqa\.MqaPlan\.Untouched\(uri\);/, "an untouched run never made at the volume");
  assert.match(player, /extra \+ Mqa\.MqaPlan\.HeaderFor\(uri\)/, "a file's request says it");
  // A Squeezelite's volume is a gain on the samples: unity while the untouched track plays (or its volume is fixed:
  // item 711), silence still silence.
  assert.match(player, /muted \|\| volume <= 0 \? 0 : fix \|\| Mqa\.MqaPlan\.Untouched\(current\) \? 1 : volume \/ 100/);
});

test("the Android Bridge plays a track its request says is untouched with no software gain", () => {
  const slim = KT("bridge/android/app", "Slim.kt"), transport = KT("bridge/android/app", "Transport.kt");
  const driver = KT("android/app", "UsbDriver.kt"), sink = KT("android/app", "UsbAudioSink.kt");
  assert.match(slim, /untouched = header\(lines, "X-Mandarin-Untouched"\)\.isNotEmpty\(\)/, "read from the request");
  assert.match(slim, /Transport\.Item\(said\.uri \+ it, said\.title, said\.artist, said\.album, said\.untouched, said\.art\)/, "a run of PCM keeps it");
  assert.match(transport, /class Item\(val uri: String, val title: String = "", val artist: String = "", val album: String = "", val untouched: Boolean = false, val art: String = ""\)/);
  assert.match(transport, /current = item; next = null; error = null\n\s+UsbDriver\.untouched = item\.untouched/, "a track set: its gain");
  assert.match(transport, /current = next; next = null\n\s+UsbDriver\.untouched = current\?\.untouched == true/, "the next, as it begins");
  assert.match(transport, /Item\(c\.uri, title, artist, album, c\.untouched, art\)/, "kept when retitled");
  assert.match(transport, /stopped = true; current = null; next = null\n\s+UsbDriver\.untouched = false/, "forgotten when stopped");
  assert.match(driver, /UsbGain\.software\(o\.info\.volumeControl, o\.dsd, fixed\(\), muted, level\(\), untouched\)/, "the driver's gain asks it");
  assert.match(sink, /val slider = UsbDriver\.softwareGain\(\)\.toDouble\(\)/, "and the sink applies that gain, 1 leaving the samples as they are");
  // An Opus header's gain (item 585) goes on only by a software volume, which an untouched track never has.
  // A run whose volume Mandarin made (item 727) is scaled only by MadeLevels; an untouched track's run is never made at a
  // level (no lv= on its address: SlimRuns.Levelled), so it is not one and takes the gain above.
  assert.match(sink, /var gain = if \(run >= 0\) 1\.0 else if \(owed != 0\.0 && UsbDriver\.softwareVolume\) OpusGain\.software\(slider, owed\) else slider/);
  assert.match(sink, /val serial = MadeLevels\.serialOf\(f\.id\) \?: -1/, "a made run only where Mandarin said its level");
  assert.match(read("server/Mandarin.Server/Renderers/Slim/SlimRuns.cs"), /private bool Levelled\(string uri\) => Levels is \{ On: true \} && !Mqa\.MqaPlan\.Untouched\(uri\);/, "an untouched track never made at a level");
  assert.match(driver, /val softwareVolume: Boolean get\(\) = current\?\.let \{ !it\.info\.volumeControl && !it\.dsd && !fixed\(\) && !untouched \} == true/, "never for an untouched track");
});

test("the Linux Bridge's gain is Mandarin's volume, 1 where fixed, and never on an untouched stream", () => {
  const player = read("bridge/linux/Mandarin.Bridge/Player.cs");
  const volume = read("bridge/linux/Mandarin.Bridge/Volume.cs");
  assert.doesNotMatch(player, /\["cmd"\] = "gain", \["value"\] = (?!gain )/, "only the gain it was told");
  assert.match(volume, /if \(!store\.SoftwareVolume\) return a <= 0 \? 0 : 1;/, "fixed: full scale, silence still silence");
  const engine = read("engine/Mandarin.Audio/Engine.cs");
  assert.match(engine, /float g = mark\.Fmt == OutFormat\.Pcm \? HeldGain\(mark, from, len\) : 1f;/, "the engine's own gain, by what it holds (item 725)");
  const level = read("engine/Mandarin.Audio/Engine.Level.cs");
  assert.match(level, /if \(Untouched\.Of\(mark\.Uri\) \|\| LevelsOf\(mark\.Uri\) is not \{ \} levels\) return Untouched\.Gain\(mark\.Uri, gain\);/, "no volume on an untouched stream");
});
