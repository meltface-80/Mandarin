package com.musicd.server.client

/**
 * The volume Mandarin made in the stream it sends Mandarin Bridge for Android (item 727; the server's SlimLevel.cs), as
 * Roon makes it: the Bridge hands its DAC what comes and does nothing else to it. Each run of Mandarin's PCM (its
 * serial) is made at a level, 16.16 as audg says a gain: what its address says to begin with (lv=), and from which of
 * its frames the level changes as the slider moves (mlev). The Bridge holds seconds of it, made at the old level: what
 * it holds is scaled by the level the slider asks now (audg's gain, cubed as the server cubes it: the Bridge's loudness
 * curve, 10% at −60 dB) over the level it was made at, so a move is heard at once; where the two are the same, which
 * they are once what was held has played, the samples go on untouched (a gain of exactly 1). Muted, or at 0%, the
 * gain is 0. A run Mandarin didn't make at a level (fixed volume, an MQA track sent untouched) is never here.
 */
object MadeLevels {
    const val UNITY = 65536L

    private class Run { val parts = ArrayList<LongArray>() }   // from frame, level; in order of frame
    private val runs = LinkedHashMap<Int, Run>()
    @Volatile private var gain = UNITY   // audg's, 16.16
    @Volatile private var target = UNITY

    /** The level for audg's [gain] (16.16): the gain cubed, rounded, as the server works it out; 0 for 0. */
    fun cubed(gain: Long): Long {
        val g = gain.coerceIn(0, UNITY)
        return if (g == 0L) 0 else maxOf(1L, (g * g * g + (1L shl 31)) ushr 32)
    }

    /** audg's [gain] (16.16): the level asked from now. */
    fun asked(gain: Long) { this.gain = gain.coerceIn(0, UNITY); target = cubed(this.gain) }

    /** The slider as audg last said it, 0–100. */
    fun percent(): Int = Math.round(gain * 100.0 / UNITY).toInt()

    /** Run [serial] set, made at [level] from its start (its address's lv=). */
    fun begin(serial: Int, level: Long) {
        synchronized(runs) {
            runs[serial] = Run().also { it.parts.add(longArrayOf(0, level)) }
            while (runs.size > 8) runs.remove(runs.keys.first())
        }
    }

    /** Run [serial] made at [level] from its frame [from] on (mlev); from 0, all said of it before no longer holds. */
    fun made(serial: Int, from: Long, level: Long) {
        synchronized(runs) {
            val r = runs[serial] ?: return
            val f = maxOf(0L, from)
            r.parts.removeAll { it[0] >= f }
            r.parts.add(longArrayOf(f, level))
        }
    }

    /** Whether run [serial] was made at a level here. */
    fun has(serial: Int): Boolean = synchronized(runs) { runs.containsKey(serial) }

    private val SERIAL = Regex("/([0-9]+)\\.pcm(?:[?#]|$)")
    private val LEVEL = Regex("[?&]lv=([0-9]+)")

    /** The run [uri] is, by its address (".../3.pcm?..."): its serial; null where it says none. */
    fun serialIn(uri: String): Int? = SERIAL.find(uri)?.groupValues?.get(1)?.toIntOrNull()

    /** The level [uri]'s run was made at, by its address (lv=, 16.16, no more than [UNITY]); null where it says none. */
    fun levelIn(uri: String): Long? = LEVEL.find(uri.substringBefore('#'))?.groupValues?.get(1)?.toLongOrNull()?.coerceAtMost(UNITY)

    /** The run a format's id names ([RUN] and its serial, as the Bridge's extractor names it); null for any other. */
    fun serialOf(id: String?): Int? = id?.takeIf { it.startsWith(RUN) }?.substring(RUN.length)?.toIntOrNull()?.takeIf { has(it) }
    const val RUN = "mandarin-run:"

    /**
     * The gain for run [serial] from its frame [frame]: the level asked over the level it was made at there (exactly 1
     * where they are the same); and the frame from which that changes (Long.MAX_VALUE: not within what is said).
     */
    fun gainAt(serial: Int, frame: Long): Pair<Double, Long> = synchronized(runs) {
        val parts = runs[serial]?.parts ?: return 1.0 to Long.MAX_VALUE
        var i = 0
        while (i + 1 < parts.size && parts[i + 1][0] <= frame) i++
        val next = if (i + 1 < parts.size) parts[i + 1][0] else Long.MAX_VALUE
        ratio(target, parts[i][1]) to next
    }

    /** [asked] over [level]: 1 where the same, 0 for silence. */
    fun ratio(asked: Long, level: Long): Double = when {
        asked == level -> 1.0
        asked == 0L || level <= 0L -> 0.0
        else -> asked.toDouble() / level
    }

    /** Everything forgotten (a test's start). */
    fun clear() { synchronized(runs) { runs.clear(); gain = UNITY; target = UNITY } }
}
