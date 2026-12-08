package com.musicd.server.client

import org.json.JSONObject
import java.io.InputStream
import java.security.MessageDigest

/**
 * What the phone says it received and how it plays it (bug list item 583), for the server to check against what it
 * sent and say in the phone's signal path (the server's PhoneHeard.cs and PhonePath.cs, item 582). Mallard's phone
 * said its path and was ticked on its word; this one sends the file's length and, once the whole file is on the
 * phone, its SHA-256, which the server compares with the file it sent. Read from the player itself: the decoder
 * Media3 chose, the format it gave out, an Opus file's header gain as the decoder was handed it, the chain's mark,
 * the volume levelling and DSP the phone applies, and where the samples went (the app's USB driver, or Android's
 * audio); since item 585, where the header's gain was given back and any samples held at full scale on the way to a
 * USB DAC.
 */
object PhonePathReport {
    /** The chain's mark in an Opus file the server made (OpusChain.cs's Mark). */
    const val MARK_KEY = "MANDARIN"

    data class Heard(
        val trackId: Long,
        val opus: Boolean,
        val bytes: Long,
        val sha256: String?,
        val decoder: String?,
        val pcm: String?,
        val rate: Int,
        val channels: Int,
        val headerGainDb: Double?,
        val made: String?,
        val gainDb: Double?,
        val usb: Boolean,
        val outRate: Int,
        val outBits: Int,
        val dsp: Boolean,
        /** Where an Opus header's gain went (item 585: OpusGain's FLOAT, DAC, SOFTWARE or NONE), and how many dB of it. */
        val gainBy: String? = null,
        val gainBackDb: Double? = null,
        /** Samples held at full scale on the way to a USB DAC this track (PcmWords.clipped). */
        val clipped: Long = 0,
    )

    /** The report as the server reads it (POST /api/phone/path). */
    fun toJson(h: Heard): JSONObject = JSONObject()
        .put("track_id", h.trackId)
        .put("form", if (h.opus) "opus" else "original")
        .put("bytes", h.bytes)
        .put("sha256", h.sha256 ?: JSONObject.NULL)
        .put("decoder", h.decoder ?: JSONObject.NULL)
        .put("pcm", h.pcm ?: JSONObject.NULL)
        .put("rate", h.rate)
        .put("channels", h.channels)
        .put("header_gain_db", h.headerGainDb ?: JSONObject.NULL)
        .put("made", h.made ?: JSONObject.NULL)
        .put("gain_db", h.gainDb ?: 0.0)
        .put("out", if (h.usb) "usb" else "android")
        .put("out_rate", h.outRate)
        .put("out_bits", h.outBits)
        .put("dsp", h.dsp)
        .put("gain_by", h.gainBy ?: JSONObject.NULL)
        .put("gain_back_db", h.gainBackDb ?: JSONObject.NULL)
        .put("clipped", h.clipped)

    /**
     * OpusHead's output gain in dB (RFC 7845: bytes 16–17, Q7.8, little-endian, signed), from the header the decoder
     * is initialised with; null where [head] isn't an OpusHead.
     */
    fun headerGainDb(head: ByteArray?): Double? {
        if (head == null || head.size < 19 || String(head, 0, 8, Charsets.US_ASCII) != "OpusHead") return null
        val q78 = ((head[16].toInt() and 0xff) or (head[17].toInt() shl 8)).toShort()
        return q78 / 256.0
    }

    /**
     * The chain's mark ("MANDARIN=f64") among an Ogg Opus file's first bytes [start] (its OpusTags), or null. A Vorbis
     * comment is a 32-bit little-endian length and then the text.
     */
    fun made(start: ByteArray): String? {
        val key = ("$MARK_KEY=").toByteArray(Charsets.US_ASCII)
        var i = indexOf(start, "OpusTags".toByteArray(Charsets.US_ASCII), 0)
        if (i < 0) return null
        while (true) {
            i = indexOf(start, key, i + 1)
            if (i < 4) return null
            val len = (start[i - 4].toInt() and 0xff) or ((start[i - 3].toInt() and 0xff) shl 8) or
                ((start[i - 2].toInt() and 0xff) shl 16) or ((start[i - 1].toInt() and 0xff) shl 24)
            if (len in key.size..200 && i + len <= start.size) return String(start, i, len, Charsets.UTF_8)
        }
    }

    /** "float", "16", "24" or "32" for the PCM a decoder gives out: Media3's C.ENCODING_PCM_* ([floatCode] its float's), else null. */
    fun pcm(encoding: Int, floatCode: Int, bits16: Int, bits24: Int, bits32: Int): String? = when (encoding) {
        floatCode -> "float"
        bits16 -> "16"
        bits24 -> "24"
        bits32 -> "32"
        else -> null
    }

    /** The app's USB driver's "44100/24" as its rate and depth; null for DSD or nothing. */
    fun usb(described: String?): Pair<Int, Int>? {
        val m = Regex("""^(\d+)/(\d+)$""").find(described ?: return null) ?: return null
        return m.groupValues[1].toInt() to m.groupValues[2].toInt()
    }

    /** The SHA-256 of [parts] read one after another, in lowercase hex; and their length. */
    fun sha256(parts: Sequence<() -> InputStream>): Pair<String, Long> {
        val md = MessageDigest.getInstance("SHA-256")
        val buf = ByteArray(64 * 1024)
        var total = 0L
        for (open in parts) open().use { s ->
            while (true) {
                val n = s.read(buf)
                if (n < 0) break
                md.update(buf, 0, n)
                total += n
            }
        }
        return md.digest().joinToString("") { "%02x".format(it) } to total
    }

    private fun indexOf(hay: ByteArray, needle: ByteArray, from: Int): Int {
        outer@ for (i in from.coerceAtLeast(0)..hay.size - needle.size) {
            for (j in needle.indices) if (hay[i + j] != needle[j]) continue@outer
            return i
        }
        return -1
    }
}

/** What the phone received and how it plays it, for the server to check (item 583). */
fun ServerClient.phonePath(h: PhonePathReport.Heard) {
    post("/api/phone/path", PhonePathReport.toJson(h))
}
