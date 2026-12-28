package com.musicd.server.android

import android.content.Context
import org.json.JSONObject
import java.time.Instant

/**
 * The Bridge's volume settings, Mandarin's (item 727), as Mandarin Bridge for Linux and the Pi has them (its Volume.cs):
 * set in Mandarin's Settings → Audio Devices, on this player, and told to it (POST /api/volume) as it connects and
 * whenever they change; the Bridge keeps them and shows them, and /dac.json says them back ("volume"), so Mandarin sees
 * they match. Mandarin makes the volume in the stream it sends (MadeLevels); the settings are:
 * - software volume (Mandarin's Fixed volume switch off): taken where a USB DAC plays, its Fixed volume the opposite;
 *   to the device's own output or HDMI the volume is that output's, so Mandarin's is fixed there, whatever is said;
 * - the start-up volume (10 by default): what Mandarin gives it as it starts, shown here;
 * - the volume limit (none, or 1–99): the most Mandarin plays it at, and the most the DAC's own volume goes to for DSD.
 */
object MandarinVolume {
    @Volatile private var told: Instant? = null

    /** What /dac.json says ("volume"); [usb]: a USB DAC plays (not HDMI, not the device's own output). */
    fun json(c: Context, usb: Boolean): JSONObject {
        val limit = Store.usbLimit(c)
        return JSONObject().put("software_volume", usb && !UsbDriver.fixed(c)).put("startup_volume", Store.startupVolume(c))
            .put("volume_limit", if (limit < 100) limit else JSONObject.NULL).put("level", com.musicd.server.client.MadeLevels.percent())
            .put("told", told?.toString() ?: JSONObject.NULL)
    }

    /** Mandarin's settings ([body]: software_volume, startup_volume 1–100, volume_limit 1–99 or null for none); why not, or null. */
    fun set(c: Context, body: String, usb: Boolean): String? {
        val o = runCatching { JSONObject(body.ifBlank { "{}" }) }.getOrNull() ?: return "not JSON"
        var startup: Int? = null
        if (o.has("startup_volume")) {
            val u = o.optDouble("startup_volume", Double.NaN)
            if (u.isNaN() || u < 1 || u > 100 || Math.floor(u) != u) return "startup_volume must be a whole number from 1 to 100"
            startup = u.toInt()
        }
        var limit: Int? = null
        val hasLimit = o.has("volume_limit")
        if (hasLimit && !o.isNull("volume_limit")) {
            val l = o.optDouble("volume_limit", Double.NaN)
            if (l.isNaN() || l < 1 || l > 99 || Math.floor(l) != l) return "volume_limit must be a whole number from 1 to 99, or null for none"
            limit = l.toInt()
        }
        // Fixed volume only where a USB DAC plays, and only as a change: elsewhere Mandarin's is fixed by the output.
        if (usb && o.has("software_volume") && !o.optBoolean("software_volume") != UsbDriver.fixed(c)) Store.setUsbFixed(c, !o.optBoolean("software_volume"))
        startup?.let { Store.setStartupVolume(c, it) }
        if (hasLimit) Store.setUsbLimit(c, limit ?: 100)
        told = Instant.now()
        UsbDriver.settingsChanged()
        return null
    }
}
