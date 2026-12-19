package com.musicd.server.android

import android.app.Activity

/**
 * The USB DAC's settings (Settings → Audio Devices, this phone's page: SettingsUsb): permission asked, USB direct, fixed
 * volume, the limit, how DSD goes, which device, and the diagnostics copied for a report. Once the page's bridge in the
 * WebView (window.MusicdUsb), which is gone (item 111); what only the page asked went with it (item 648). [setDevice]
 * is kept, though no screen offers it yet: the way to choose between several USB audio devices.
 */
class UsbBridge(private val activity: Activity) {
    fun request() { activity.runOnUiThread { UsbDac.requestPermission(activity) } }

    fun setDirect(on: Boolean) {
        Store.setUsbDirect(activity, on)
        if (on) UsbDriver.forgetVolume(activity)
        activity.runOnUiThread { PhonePlayerService.current?.usbChanged() }
    }

    /** Fixed volume: the DAC at full, the amplifier for the level. */
    fun setFixed(on: Boolean) {
        Store.setUsbFixed(activity, on)
        UsbDriver.settingsChanged()
        activity.runOnUiThread { PhonePlayerService.current?.usbVolumeChanged() }
    }

    /** The volume limit, 1–100: the slider can't go above it. */
    fun setLimit(pct: Int) {
        Store.setUsbLimit(activity, pct)
        UsbDriver.settingsChanged()
        activity.runOnUiThread { PhonePlayerService.current?.usbVolumeChanged() }
    }

    /** How DSD goes to the DAC: native, native_le, dop or pcm (Store.usbDsd). */
    fun setDsdMode(mode: String) {
        Store.setUsbDsd(activity, mode)
        activity.runOnUiThread { PhonePlayerService.current?.usbChanged(true) }
    }

    /** Which USB audio device to play through (UsbDac.key), where Android lists more than one. */
    fun setDevice(key: String) {
        Store.setUsbDevice(activity, key)
        UsbDriver.close()
        UsbDac.refresh(activity)
        activity.runOnUiThread { PhonePlayerService.current?.usbChanged(true) }
    }

    fun diagnostics(): String = UsbDac.diagnostics(activity)
}
