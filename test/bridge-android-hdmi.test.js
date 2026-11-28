"use strict";
/*
 * Mandarin Bridge for Android playing to a receiver or TV on its HDMI port (item 551), as the Linux and Pi Bridge play to
 * theirs (test/bridge-hdmi.test.js). The app's Kotlin doesn't run in this suite (its own JVM tests, HdmiTest and
 * NowPlayingTest, run with the APK's build), so its sources are read as written, for how the parts meet:
 *   - /dac.json says the channels Mandarin sends (Channels's choice, else what the receiver or TV says), as the Linux
 *     Bridge's does: the server reads "channels" there (Renderers/MandarinBridge.cs), and folds to stereo without it;
 *   - the USB path steps aside while HDMI is chosen and there (Store.usbDirect, which the shared UsbAudioSink asks);
 *   - the track's output is routed to the HDMI device, at the rates it takes, every channel kept;
 *   - Play to and Channels on Settings, saved, and Mandarin told afresh; an HDMI sink coming or going noticed;
 *   - the app on an Android TV box's home screen, a USB host port not needed.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const KT = f => fs.readFileSync(path.join(ROOT, "bridge/android/app/src/main/java/com/musicd/server/android", f), "utf8");
const MANIFEST = fs.readFileSync(path.join(ROOT, "bridge/android/app/src/main/AndroidManifest.xml"), "utf8");
const exists = f => fs.existsSync(path.join(ROOT, "bridge/android/app/src/main/java/com/musicd/server/android", f));

test("/dac.json says HDMI's channels, as the Linux Bridge's does", () => {
  assert.ok(exists("Hdmi.kt"), "Hdmi.kt: the HDMI output");
  const svc = KT("DacService.kt");
  assert.match(svc, /\.put\("hdmi", true\)[\s\S]{0,120}\.put\("channels", Hdmi\.channelsOf\(this, hdmi\)\)/, "the channels Mandarin sends");
  assert.match(svc, /\.put\("hdmi_channels_said", hdmi\.said\)\.put\("hdmi_channels", Store\.hdmiChannels\(this\)\)/);
  // The server reads the same field (Renderers/MandarinBridge.cs).
  const server = fs.readFileSync(path.join(ROOT, "server/Mandarin.Server/Renderers/MandarinBridge.cs"), "utf8");
  assert.match(server, /Jv\.Num\(d\["channels"\]\) is var ch && ch is > 2 and <= 8/);
});

test("the USB path steps aside while HDMI is chosen and there; the track routed to HDMI", () => {
  assert.match(KT("Store.kt"), /fun usbDirect\(c: Context\): Boolean = !Hdmi\.on\(c\)/);
  assert.match(KT("Hdmi.kt"), /fun on\(c: Context\): Boolean = Store\.playTo\(c\) == "hdmi" && find\(c\) != null/);
  const svc = KT("DacService.kt");
  assert.match(svc, /super\.setPreferredDevice\(hdmi\.device\)/, "Android's output routed to the HDMI device");
  assert.match(svc, /inputFormat\.sampleRate !in hdmi\.rates\) throw AudioSink\.ConfigurationException\(NO_HDMI_RATE/);
  assert.match(svc, /if \(hdmiNow\(\)\) return Hdmi\.find\(this\)\?\.takeIf \{ it\.rates\.isNotEmpty\(\) \}/, "its rates told to Mandarin");
});

test("Play to and Channels on Settings; an HDMI sink coming or going noticed", () => {
  const screen = KT("StatusScreen.kt");
  assert.match(screen, /Section\("Play to"\)/);
  for (const words of ["As the receiver or TV says", "Stereo (2)", "5.1 (6)", "7.1 (8)"]) assert.ok(screen.includes(words), words);
  assert.match(screen, /Store\.setPlayTo\(activity, "hdmi"\)/);
  assert.match(screen, /Store\.setHdmiChannels\(activity, v\)/);
  assert.match(KT("DacService.kt"), /registerAudioDeviceCallback\(onOutputs, main\)/);
});

test("on an Android TV box's home screen, a USB host port not needed", () => {
  assert.match(MANIFEST, /android\.intent\.category\.LEANBACK_LAUNCHER/);
  assert.match(MANIFEST, /android\.hardware\.usb\.host" android:required="false"/);
  assert.match(MANIFEST, /android\.software\.leanback" android:required="false"/);
  assert.match(MANIFEST, /android:banner=/);
});
