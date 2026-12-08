package com.musicd.server.client

import kotlin.math.log10
import kotlin.math.pow
import kotlin.math.roundToInt

/**
 * An Opus file's header gain (OpusHead's output gain: the +3 dB the server's chain gives back, item 579), applied where
 * it can't clip (item 585). The chain takes 3 dB off before resampling so the peaks between samples stay under full
 * scale; the header's +3 dB puts them back over it. In float (Android's audio) a sample over full scale is carried on;
 * in the USB driver's whole words it is held at full scale, a hard clip. So the app's libopus decodes without the gain,
 * and the sink gives it back: in 64-bit float on Android's path ([scale]), and on a USB DAC by the volume, never as a
 * boost past full scale: the DAC's own volume raised by it as far as the DAC's top ([dac]), or a DAC with none, the
 * software volume as far as ×1 ([software]). With fixed volume (the DAC at full, the amplifier for the level), nothing
 * is given back: the track plays that much quieter, and the signal path says so.
 */
object OpusGain {
    /** Where the gain went: in float, by the DAC's own volume, by the software volume, or nowhere (fixed volume). */
    const val FLOAT = "float"
    const val DAC = "dac"
    const val SOFTWARE = "software"
    const val NONE = "none"

    /** The header gain in dB of a decoded stream, from its format's OpusHead (the app's libopus passes it on); 0 for anything else. */
    fun db(head: ByteArray?): Double = PhonePathReport.headerGainDb(head) ?: 0.0

    /** [db] as a multiplier. */
    fun scale(db: Double): Double = if (db == 0.0) 1.0 else 10.0.pow(db / 20)

    /**
     * A DAC's own volume, in 1/256 dB: [v] where the slider puts it, raised by [db] no higher than the DAC's top [max]
     * nor 0 dB (lowered by a gain under 0, no lower than its floor [min]).
     */
    fun dac(v: Int, min: Int, max: Int, db: Double): Int {
        val owed = (db * 256).roundToInt()
        if (owed <= 0) return maxOf(min, v + owed)
        val top = minOf(max, 0)
        return if (v >= top) v else minOf(top, v + owed)
    }

    /** A DAC without a volume of its own: the software gain [g] (the slider's) with [db] on it, never over ×1. */
    fun software(g: Double, db: Double): Double = if (g <= 0.0) g else minOf(1.0, g * scale(db))

    /** The dB a gain went from [before] to [after] (multipliers), as the signal path says it; 0 for none. */
    fun given(before: Double, after: Double): Double =
        if (before <= 0.0 || after <= 0.0 || before == after) 0.0 else (20 * log10(after / before) * 100).roundToInt() / 100.0
}
