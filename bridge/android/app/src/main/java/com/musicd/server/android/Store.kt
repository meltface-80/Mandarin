package com.musicd.server.android

import android.content.Context
import android.os.Build
import android.provider.Settings
import java.util.UUID

/**
 * What the app remembers: the Bridge's name and identity on the network,
 * what keeps the device awake, and the USB settings Mandarin's driver reads.
 *
 * The USB functions are the ones Mandarin's UsbDriver, UsbDac and
 * UsbAudioSink call (Mandarin's android/app/…), with the same names and
 * meanings, so those files build here unchanged. The one difference: USB
 * direct is always on. This app plays through the driver or not at all.
 */
object Store {
    private const val PREFS = "mandarin-usb"
    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    // ------------------------------------------------------------- the Bridge

    /** The port the Bridge answers on (dac.json, its updates, its log): told to Mandarin in its hello. */
    const val PORT = 49494

    /** What the Bridge is called on the network (its SlimProto name, setd): what Mandarin's speaker list shows. */
    fun friendlyName(c: Context): String = prefs(c).getString("friendly_name", null)?.takeIf { it.isNotBlank() } ?: defaultName()
    fun setFriendlyName(c: Context, name: String) { prefs(c).edit().putString("friendly_name", name.trim()).apply() }

    /** Its maker and model ("FiiO R7 USB"), never the chip's maker a FiiO R7 gives as its own (item 439, OwnDac.bridgeName). */
    fun defaultName(): String = OwnDac.bridgeName(Build.MANUFACTURER ?: "", Build.MODEL ?: "", Build.BRAND ?: "")

    /**
     * The Bridge's UDN ("uuid:…"), made once and kept: its SlimProto MAC is made from it, the id Mandarin knows it by.
     * Made from the device's Android ID (item 321), the same for this app on this device after it is installed again,
     * where a random one was a new device to Mandarin each time; random only where the device gives none.
     */
    @Synchronized
    fun udn(c: Context): String {
        val p = prefs(c)
        p.getString("udn", null)?.let { return it }
        val u = "uuid:" + udnFrom(Settings.Secure.getString(c.contentResolver, Settings.Secure.ANDROID_ID))
        p.edit().putString("udn", u).commit()
        return u
    }

    /** The UUID made from the device's Android ID [id]: the same for the same id; random where there is none. */
    fun udnFrom(id: String?): String =
        if (id.isNullOrBlank()) UUID.randomUUID().toString() else UUID.nameUUIDFromBytes("mandarin-bridge:$id".toByteArray()).toString()

    /**
     * Whether Mandarin has played a track on this Bridge yet (item 430): until it has, Now Playing shows how to set it up,
     * the settings cog circled; once it has, never again. Set as a track begins (Slim.kt), never cleared.
     */
    fun playedOnce(c: Context): Boolean = prefs(c).getBoolean("played_once", false)
    fun setPlayedOnce(c: Context) { prefs(c).edit().putBoolean("played_once", true).apply() }

    // ------------------------------------------------------------- the device

    /** The screen stays on while the app is in front. The CPU and Wi-Fi are kept awake regardless, while the player runs. */
    fun keepScreenOn(c: Context): Boolean = prefs(c).getBoolean("keep_screen_on", false)
    fun setKeepScreenOn(c: Context, on: Boolean) { prefs(c).edit().putBoolean("keep_screen_on", on).apply() }

    /** The player starts when the device does. */
    fun startOnBoot(c: Context): Boolean = prefs(c).getBoolean("start_on_boot", true)
    fun setStartOnBoot(c: Context, on: Boolean) { prefs(c).edit().putBoolean("start_on_boot", on).apply() }

    /** Played through this device's own DAC with no DAC on the USB port (item 432, OwnDac.kt): null where never set. */
    fun ownDac(c: Context): Boolean? = prefs(c).let { if (it.contains("own_dac")) it.getBoolean("own_dac", false) else null }
    fun setOwnDac(c: Context, on: Boolean) { prefs(c).edit().putBoolean("own_dac", on).apply() }
    /** DSD to this device's own DAC as DoP (item 438, OwnDop.kt): off until it is tried. */
    fun ownDop(c: Context): Boolean = prefs(c).getBoolean("own_dop", false)
    fun setOwnDop(c: Context, on: Boolean) { prefs(c).edit().putBoolean("own_dop", on).apply() }

    /** Where the Bridge plays to (item 551): "usb" (a USB DAC, else this device's own), or "hdmi" (Hdmi.kt). */
    fun playTo(c: Context): String = prefs(c).getString("play_to", "usb") ?: "usb"
    fun setPlayTo(c: Context, to: String) { prefs(c).edit().putString("play_to", if (to == "hdmi") "hdmi" else "usb").apply() }
    /** The channels played over HDMI (item 551): "auto" (as the receiver or TV says), or "2", "6", "8". */
    fun hdmiChannels(c: Context): String = prefs(c).getString("hdmi_channels", "auto")?.takeIf { it in Hdmi.CHOICES } ?: "auto"
    fun setHdmiChannels(c: Context, v: String) { prefs(c).edit().putString("hdmi_channels", if (v in Hdmi.CHOICES) v else "auto").apply() }

    // --------------------------------------------------- USB (Mandarin's driver)

    /** The app plays through the driver alone (Mandarin's switch, Settings → Audio Devices → USB direct); not while HDMI is chosen and there (item 551). */
    fun usbDirect(c: Context): Boolean = !Hdmi.on(c)
    @Suppress("UNUSED_PARAMETER")
    fun setUsbDirect(c: Context, on: Boolean) {}
    /** The DAC's USB volume as last set (0–100), or -1 (forgotten): the driver then starts low. */
    fun usbVolume(c: Context): Int = prefs(c).getInt("usb_volume", -1)
    fun setUsbVolume(c: Context, pct: Int) { prefs(c).edit().putInt("usb_volume", if (pct < 0) -1 else pct.coerceIn(0, 100)).apply() }
    /** Fixed volume: the DAC at full, the amplifier for the level. Unset, it follows the DAC: fixed for one with no USB volume control. */
    fun usbFixed(c: Context, default: Boolean): Boolean = prefs(c).let { if (it.contains("usb_fixed")) it.getBoolean("usb_fixed", default) else default }
    fun setUsbFixed(c: Context, on: Boolean) { prefs(c).edit().putBoolean("usb_fixed", on).apply() }
    /** How DSD goes to the DAC: native, native_le (each 32-bit word reversed), dop, or pcm (converted on the server). */
    fun usbDsd(c: Context): String = prefs(c).getString("usb_dsd", "native") ?: "native"
    fun setUsbDsd(c: Context, mode: String) { prefs(c).edit().putString("usb_dsd", if (mode in listOf("native", "native_le", "dop", "pcm")) mode else "native").apply() }
    /** The USB audio device to play through, by UsbDac.key (vendor:product), where there is more than one (a FiiO R7's own DAC is one); null for the driver's own choice. */
    fun usbDevice(c: Context): String? = prefs(c).getString("usb_device", null)
    fun setUsbDevice(c: Context, key: String?) { prefs(c).edit().apply { if (key.isNullOrBlank()) remove("usb_device") else putString("usb_device", key) }.apply() }
    /** The most the USB volume may be set to (1–100). */
    fun usbLimit(c: Context): Int = prefs(c).getInt("usb_limit", 80).coerceIn(1, 100)
    fun setUsbLimit(c: Context, pct: Int) { prefs(c).edit().putInt("usb_limit", pct.coerceIn(1, 100)).apply() }
    /** The start-up volume Mandarin gives it as it starts (1–100), as Mandarin last told it (item 727: MandarinVolume). */
    fun startupVolume(c: Context): Int = prefs(c).getInt("startup_volume", 10).coerceIn(1, 100)
    fun setStartupVolume(c: Context, pct: Int) { prefs(c).edit().putInt("startup_volume", pct.coerceIn(1, 100)).apply() }
}
