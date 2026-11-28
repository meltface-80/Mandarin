package com.musicd.server.android

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build

/**
 * This device's HDMI output (item 551): a receiver or TV on an Android TV box's or a player's HDMI port, played to as
 * the Linux and Pi Bridge play theirs (item 545). Chosen under Play to on the Bridge's Settings; a USB DAC is played to
 * otherwise. Android lists the output (AudioManager), says what is on the other end where it knows (its name, the most
 * channels it plays, its rates, from the sink's EDID), and routes the Bridge's track to it. Mandarin is told the channels
 * (/dac.json's "channels"), so a 5.1 or 7.1 album goes as it is, every channel kept; Android's channel order for 5.1 and
 * 7.1 (FL FR FC LFE BL BR, then SL SR) is the files' own, so nothing is reordered. Where a TV says stereo with a
 * soundbar or receiver behind it that plays more, Channels on Settings says what that plays.
 */
internal object Hdmi {
    /** Android's types for an HDMI output: HDMI, HDMI ARC, HDMI eARC (Android 12). */
    private val TYPES = setOf(AudioDeviceInfo.TYPE_HDMI, AudioDeviceInfo.TYPE_HDMI_ARC, 29 /* TYPE_HDMI_EARC */)

    /** The PCM rates Mandarin knows that HDMI carries (LPCM over HDMI goes up to 192 kHz). */
    private val RATES = listOf(44100, 48000, 88200, 96000, 176400, 192000)

    /** Channels's choices: as the receiver or TV says, or stereo, 5.1, 7.1. */
    val CHOICES = listOf("auto", "2", "6", "8")

    /** An HDMI output: Android's device, its name, the most channels it says it plays, and the rates it takes. */
    class Out(val device: AudioDeviceInfo?, val name: String, val said: Int, val rates: List<Int>)

    /** Whether Android's output [type] is an HDMI one. */
    fun isHdmi(type: Int): Boolean = type in TYPES

    /** The most channels said, 8 at most (LPCM over HDMI); none said (Android doesn't know what is on the other end): 2. */
    fun channelsSaid(counts: IntArray): Int = counts.filter { it in 1..8 }.maxOrNull() ?: 2

    /** The channels played: Channels's choice where it is one ("2", "6", "8"), else what the receiver or TV says. */
    fun channels(said: Int, setting: String): Int = setting.toIntOrNull()?.takeIf { it in listOf(2, 6, 8) } ?: said

    /** "DENON-AVR (HDMI)": the name Android gives the output, where it is the sink's and not this device's own; else "HDMI". */
    fun nameOf(product: String?, model: String): String =
        product?.trim()?.takeIf { it.isNotEmpty() && !it.equals(model.trim(), ignoreCase = true) }?.let { "$it (HDMI)" } ?: "HDMI"

    /** Android's channel mask for [channels]: 5.1 and 7.1 in the files' own order. */
    fun mask(channels: Int): Int = when (channels) {
        1 -> AudioFormat.CHANNEL_OUT_MONO
        6 -> AudioFormat.CHANNEL_OUT_5POINT1
        8 -> AudioFormat.CHANNEL_OUT_7POINT1_SURROUND
        else -> AudioFormat.CHANNEL_OUT_STEREO
    }

    /** "5.1", "7.1", "Stereo": the channels in words, as the Linux Bridge's Now Playing says them. */
    fun layout(channels: Int): String = when (channels) {
        1 -> "Mono"; 2 -> "Stereo"; 6 -> "5.1"; 8 -> "7.1"; else -> "$channels channels"
    }

    /** The rates taken: those Android says the output takes (none said: any) that an app may give it at [channels]. */
    fun ratesTaken(said: List<Int>, takes: (Int) -> Boolean): List<Int> =
        RATES.filter { (said.isEmpty() || it in said) && runCatching { takes(it) }.getOrDefault(false) }

    /** This device's HDMI output with something on it, as Android lists it now; null where there is none. */
    fun find(c: Context): Out? {
        val am = c.getSystemService(AudioManager::class.java) ?: return null
        val d = runCatching { am.getDevices(AudioManager.GET_DEVICES_OUTPUTS) }.getOrDefault(emptyArray()).firstOrNull { isHdmi(it.type) } ?: return null
        val said = channelsSaid(d.channelCounts)
        val rates = ratesTaken(d.sampleRates.toList()) { r -> AudioTrack.getMinBufferSize(r, mask(said), AudioFormat.ENCODING_PCM_FLOAT) > 0 }
        return Out(d, nameOf(d.productName?.toString(), Build.MODEL ?: ""), said, rates)
    }

    /** Played to now: chosen under Play to, and there. */
    fun on(c: Context): Boolean = Store.playTo(c) == "hdmi" && find(c) != null

    /** The channels played to [o] now, by Channels's setting. */
    fun channelsOf(c: Context, o: Out): Int = channels(o.said, Store.hdmiChannels(c))
}
