/* Settings → Audio Devices (app/audio-devices.js), 2 of 3: a device's page — Volume Levelling, DSP. */
/*
 * Volume Levelling (v0.6.0-RC7): ReplayGain for this device — Off, Track,
 * Album or Auto; with it on, the target level and the adjustment for a
 * track whose loudness isn't known. Saved as soon as it's chosen.
 */
const LV_MODES = [["off", "Off"], ["track", "Track"], ["album", "Album"], ["auto", "Auto"]];
const LV_NAMES = { mode: "Volume levelling", target: "Target volume level", unknown: "Volume adjustment when loudness is unknown" };
// Each select's key in the screens contract (docs/specs/screens.json, settings-device; item 89).
const LV_KEYS = { mode: ' data-parity="settings-device.lv-mode"', target: ' data-parity="settings-device.lv-target"', unknown: ' data-parity="settings-device.lv-unknown"' };
const infoBtn = t => ' <button class="settings-info-btn"' + ' data-parity="settings-device.info"' + ' type="button" data-info="' + esc(t) + '" aria-label="Info">ⓘ</button>';
function renderLevelling(d) {
  const lv = d.levelling;
  const sel = (key, opts, cur) => '<div class="settings-select-wrap"><select class="settings-select"' + LV_KEYS[key] + ' aria-label="' + LV_NAMES[key] + '" data-lv="' + key + '"' + (busy ? " disabled" : "") + ">" +
    opts.map(([v, label]) => '<option value="' + v + '"' + (String(v) === String(cur) ? " selected" : "") + ">" + esc(label) + "</option>").join("") + "</select></div>";
  const where = d.kind === "phone" ? "The app applies the gain itself, to streams and downloads alike."
    : "The gain goes into the stream: each track is sent as FLAC with it applied. Off sends every file as it is.";
  let html = '<div class="settings-divider"></div><div class="settings-block">' +
    '<div class="settings-row"><span class="settings-label"' + ' data-parity="settings-device.name"' + '>Volume levelling' + infoBtn("ReplayGain. Track plays every track at the same level. Album plays every record at the same level, its quiet and loud songs as they were made. Auto is Album while a record plays in order and Track when tracks from different records follow one another — a shuffle, radio. Gains come from the files’ ReplayGain tags, or from Measure ReplayGain (Settings → Library Scanner); a track’s peak keeps it from being turned up into clipping. " + where + " A change is heard straight away, from where the music is.") +
    "</span>" + sel("mode", LV_MODES, lv.mode) + "</div>";
  if (lv.mode !== "off") {
    const targets = [];
    for (let n = -14; n >= -25; n--) targets.push([n, n + " LUFS" + (n === -14 ? " (Default)" : "")]);
    const unknown = [];
    for (let n = 0; n >= -12; n--) unknown.push([n, n + " dB" + (n === -5 ? " (Default)" : "")]);
    html += '<div class="settings-row"><span class="settings-label"' + ' data-parity="settings-device.name"' + '>Target volume level' + infoBtn("How loud every track is brought to. −14 LUFS is about the level streaming services play at; lower numbers play quieter and leave more room for loud peaks.") + "</span>" + sel("target", targets, lv.target) + "</div>" +
      '<div class="settings-row"><span class="settings-label"' + ' data-parity="settings-device.name"' + '>Volume adjustment when loudness is unknown' + infoBtn("For a track with no ReplayGain tags that hasn’t been measured: a fixed change instead, so it doesn’t jump out louder than the levelled tracks around it.") + "</span>" + sel("unknown", unknown, lv.unknown) + "</div>";
  }
  return html + "</div>";
}

/*
 * DSP (v0.5.23): the switch, the parametric bands with their curve, the
 * headroom. Edits live in dspDraft until Save; the switch saves at once,
 * the draft with it. public/biquad.js draws the curve the server runs.
 */
function renderDsp(d) {
  const dr = dspOf(d);
  const on = !!d.dsp.enabled;
  const B = window.Biquad;
  const peak = B ? B.peakDb(allBands(dr), 48000) : 0;
  const auto = autoHeadroom(dr);
  let html = '<div class="settings-divider"></div><div class="settings-block" data-dsp-block>' +
    '<div class="settings-row"><span class="settings-label"' + ' data-parity="settings-device.name"' + '>DSP' + settingsInfo(d.kind === "phone"
      ? "The app runs the headphone profile and the bands on everything this phone plays — the server's stream, Opus away from home, downloads — in 64-bit float, out through Bluetooth, USB or the speaker as float."
      : "Every track is decoded to 64-bit float, the headroom taken, upsampled if set, the bands run, then dithered to " + (d.output && d.output.flac32 && d.bits.some(b => b.n === 32 && b.on) && d.output.bits !== 24 ? "32" : "24") + " bits. Off, the device gets the file as stored (or the conversion the Output settings ask for).", "settings-device.info") + "</span>" +
    '<label class="switch"' + ' data-parity="settings-device.dsp"' + '><input type="checkbox" data-dsp-on' + (on ? " checked" : "") + ' aria-label="DSP"><span class="switch-track"><span class="switch-thumb"></span></span></label></div>' +
    '<div class="settings-note"' + ' data-parity="settings-device.note"' + '>' + (on ? "On. A headphone profile and up to ten bands, on everything it plays."
      : d.kind === "phone" ? "Off. The app plays what it is given as it is." : "Off. The device gets the file as stored.") + "</div>";
  html += renderHeadphones(dr);
  if (d.kind !== "phone") html += renderConvolution(d.dsp && d.dsp.convolution);
  html += '<div class="cap-group"><span class="cap-label"' + ' data-parity="settings-device.cap-label"' + '>Parametric EQ · ' + dr.bands.length + ' of 10 bands</span>' +
    '<canvas class="dsp-curve"' + ' data-parity="settings-device.curve"' + ' data-dsp-curve height="150" aria-label="The bands’ response"></canvas>';
  if (!dr.bands.length) html += '<div class="settings-note"' + ' data-parity="settings-device.note"' + '>No bands yet. Add one for each correction: a peak at a frequency, a shelf below or above one, or a pass filter.</div>';
  html += '<div class="dsp-bands">';
  dr.bands.forEach((b, i) => {
    html += '<div class="dsp-band" data-dsp-band="' + i + '">' +
      '<select class="dsp-type"' + ' data-parity="settings-device.band-type"' + ' data-dsp-f="type" aria-label="Type">' + BAND_TYPES.map(t => '<option value="' + t[0] + '"' + (t[0] === b.type ? " selected" : "") + ">" + t[1] + "</option>").join("") + "</select>" +
      '<label class="dsp-field"' + ' data-parity="settings-device.band-freq"' + '><span>Hz</span><input aria-label="Hz" type="number" inputmode="decimal" min="10" max="24000" step="1" data-dsp-f="freq" value="' + esc(b.freq) + '"></label>' +
      '<label class="dsp-field' + (isPass(b.type) ? " is-off" : "") + '"' + ' data-parity="settings-device.band-gain"' + '><span>dB</span><input aria-label="dB" type="number" inputmode="decimal" min="-20" max="20" step="0.1" data-dsp-f="gain" value="' + esc(isPass(b.type) ? 0 : b.gain) + '"' + (isPass(b.type) ? " disabled" : "") + "></label>" +
      '<label class="dsp-field"' + ' data-parity="settings-device.band-q"' + '><span>Q</span><input aria-label="Q" type="number" inputmode="decimal" min="0.1" max="20" step="0.01" data-dsp-f="q" value="' + esc(Math.round(b.q * 100) / 100) + '"></label>' +
      '<button type="button" class="dsp-remove"' + ' data-parity="settings-device.band-remove"' + ' data-dsp-remove="' + i + '" aria-label="Remove band">×</button></div>';
  });
  html += "</div>";
  if (dr.bands.length < 10) html += '<button type="button" class="settings-update-btn dsp-add"' + ' data-parity="settings-device.band-add"' + ' data-dsp-add>Add band</button>';
  html += "</div>";
  const manual = typeof dr.headroom === "number";
  html += '<div class="cap-group"><span class="cap-label"' + ' data-parity="settings-device.cap-label"' + '>Headroom</span>' +
    '<div class="seg" data-dsp-seg><button type="button"' + ' data-parity="settings-device.headroom"' + ' class="seg-btn' + (!manual ? " is-on" : "") + '" data-dsp-headroom="auto">Auto</button>' +
    '<button type="button"' + ' data-parity="settings-device.headroom"' + ' class="seg-btn' + (manual ? " is-on" : "") + '" data-dsp-headroom="set">Set</button></div>' +
    (manual ? '<label class="dsp-field dsp-headroom-set"' + ' data-parity="settings-device.headroom-db"' + '><span>dB</span><input aria-label="Headroom in dB" type="number" inputmode="decimal" min="-30" max="0" step="0.1" data-dsp-f="headroom" value="' + esc(dr.headroom) + '"></label>' : "") +
    '<div class="settings-note"' + ' data-parity="settings-device.note"' + ' data-dsp-headroom-note>' + esc(headroomNote(dr, peak, auto)) + "</div></div>";
  html += '<div class="dsp-actions"><span class="dsp-dirty"' + ' data-parity="settings-device.dirty"' + ' data-dsp-dirty>' + (dr.dirty ? "Not saved yet" : "") + '</span>' +
    '<button type="button" class="action-btn primary"' + ' data-parity="settings-device.save"' + ' data-dsp-save' + (dr.dirty ? "" : " disabled") + ">Save</button></div>";
  html += "</div>";
  return html;
}
/*
 * Room correction (item 252): an impulse response the owner made elsewhere (REW, Dirac, a headphone measurement),
 * loaded as a WAV and run by the server on everything this device plays, at the track's own rate, before the bands.
 */
function renderConvolution(c) {
  // One response a rate (item 258); one kept as item 252 kept it, a set of one.
  const set = Array.isArray(c) ? c : c ? [c] : [];
  let html = '<div class="cap-group"><span class="cap-label"' + ' data-parity="settings-device.cap-label"' + '>Room correction</span>';
  if (set.length) {
    set.forEach(r => {
      html += '<div class="hp-current ir-row"><div class="hp-name"' + ' data-parity="settings-device.ir-name"' + ">" + esc(r.name || "Impulse response") + '</div><div class="hp-meta"' + ' data-parity="settings-device.ir-meta"' + ">" +
        esc(irMeta(r)) + '</div><button type="button" class="settings-update-btn"' + ' data-parity="settings-device.ir-remove"' + ' data-ir-remove data-ir-rate="' + esc(r.rate) + '">Remove</button></div>';
    });
    html += '<div class="settings-note"' + ' data-parity="settings-device.note"' + '>' + esc(IR_SET_NOTE) + "</div>";
  } else {
    html += '<div class="settings-note"' + ' data-parity="settings-device.note"' + '>None. An impulse response (a WAV from REW, Dirac or a headphone measurement) corrects the room or the headphones; it runs on everything this device plays, before the bands.</div>';
  }
  html += '<div class="hp-actions"><button type="button" class="settings-update-btn"' + ' data-parity="settings-device.ir-load"' + ' data-ir-load>' + (set.length ? "Load another…" : "Load a response…") + "</button>" +
    '<input type="file" accept=".wav,.zip,audio/wav,audio/x-wav,application/zip" multiple hidden data-ir-file aria-label="Impulse responses"></div></div>';
  return html;
}
// A response's facts, as the app says them too (DevicePage.kt irMeta).
function irMeta(r) {
  return (r.rate / 1000) + " kHz · " + (r.channels === 2 ? "2 channels" : "1 channel") + " · " + r.seconds + " s · lifts at most " + fmtDb(r.peak_db);
}
// What a set of responses does (item 258).
const IR_SET_NOTE = "One a rate: a track runs through the one made at its rate, else the nearest of its family (44.1 kHz's or 48 kHz's), resampled. Load several WAVs at once, or a zip of them.";
function headroomNote(dr, peak, auto) {
  if (typeof dr.headroom === "number") return "Set by hand: " + fmtDb(dr.headroom) + " before the bands. Auto would take " + fmtDb(auto) + ".";
  const irs = Array.isArray(dr.convolution) ? dr.convolution : dr.convolution ? [dr.convolution] : [];
  if (!allBands(dr).length && !irs.length) return "Auto: nothing to take yet.";
  if (irs.length) return "Auto: " + fmtDb(auto) + " before the correction and the bands — together they lift at most " + fmtDb(peak + Math.max(...irs.map(r => Number(r.peak_db) || 0))) + ", and half a dB is kept under it so nothing clips.";
  const own = dr.headphone && typeof dr.headphone.preamp === "number" ? dr.headphone.preamp : null;
  if (own != null && own === auto) return "Auto: " + fmtDb(auto) + " — the headphone profile's own preamp, which covers the bands' peak of " + fmtDb(peak) + ".";
  return "Auto: " + fmtDb(auto) + " before the bands — their peak together is " + fmtDb(peak) + ", and half a dB is kept under it so nothing clips." +
    (own != null ? " The profile's own " + fmtDb(own) + " would not cover it." : "");
}
