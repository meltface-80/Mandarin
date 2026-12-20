package com.musicd.server.android

import android.content.Context
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.musicd.server.client.Contract
import com.musicd.server.client.Export
import com.musicd.server.client.Menu
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ShellRoute
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/*
 * What Settings does as well as open its pages (bug list item 670: the side menu's, until it and Settings were made one
 * screen, SettingsGrid.kt): Restart and Shut down asked from the power button, Pitchfork opened, the Offline switch, Rescan
 * library and Export library; each said "Offline" for a moment instead where it needs the server and the app is offline
 * (item 571).
 */

/**
 * A tile or the power button's choice ([what], its key in the contract): Restart and Shut down ask and show the server's
 * time away natively (PowerOver.kt, item 96); Pitchfork opens over Home, the screens between taken away with it (item 199).
 */
internal fun settingsTap(nav: NavHostController, what: String, context: Context) {
    AppLog.line("SETTINGS", "item $what")
    if (offlineSays(context, what)) return
    if (what.startsWith("power-")) { PowerKept.asking.value = what; return }
    if (what == "pitchfork") overHome(nav, ShellRoute.pitchfork("", NativeShell.zone))
}

/**
 * Offline, a tile that needs the server ([what], its key: Pitchfork, Rescan, Export) says "Offline" for a moment and
 * Settings stays, as Mallard's does (item 571), rather than opening a screen with nothing to show. True when it said so.
 */
internal fun offlineSays(context: Context, what: String): Boolean {
    if (!Menu.offlineStops(what, OfflineNow.on)) return false
    AppLog.line("SETTINGS", "$what offline: said Offline")
    Toast.makeText(context, Menu.OFFLINE, Toast.LENGTH_SHORT).show()
    return true
}

/**
 * Where a rescan and an export go on (their toasts, a scan waited for): not Settings' own, so they outlive the screen, as
 * they outlived the side menu with the shell's.
 */
internal val settingsWork = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

/** The Offline switch's own movement (style.css, .18s), seen through before the screens change under it. */
internal const val OFFLINE_SWITCH_MS = 220L

/**
 * The Offline mode switch (item 98's row): the app goes onto the phone's music or back onto the server, the native screens
 * staying in front either way (item 109).
 */
internal fun switchOffline(activity: MainActivity, on: Boolean, scope: CoroutineScope) {
    scope.launch {
        delay(OFFLINE_SWITCH_MS)
        Store.setOfflineMode(activity, on)
        activity.offlineModeChanged()
    }
}

/** The power button: red, deeper red while its drop-down is open. */
@Composable
internal fun PowerButton(open: Boolean, onPower: () -> Unit) {
    val red = if (open) Color(0xFFB71C1C) else Color(0xFFD32F2F)
    Box(Modifier.parity("settings.power", Contract.label("settings.power")).size(44.dp).clip(CircleShape).background(red).border(1.dp, red, CircleShape).clickable(onClick = onPower),
        contentAlignment = Alignment.Center) {
        Icon(painterResource(R.drawable.mn_power), contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
    }
}

/** The power button's drop-down: Restart; Shut down where the server can. */
@Composable
internal fun PowerPop(info: JSONObject?, modifier: Modifier, onItem: (String) -> Unit) {
    val shape = RoundedCornerShape(12.dp)
    Column(modifier.width(190.dp).shadow(12.dp, shape).clip(shape).background(MaterialTheme.colorScheme.surfaceVariant)
        .border(1.dp, MaterialTheme.colorScheme.outline, shape).padding(6.dp)) {
        Text(Contract.label("settings.power-restart"), Modifier.parity("settings.power-restart", Contract.label("settings.power-restart")).then(POWER_ITEM).clickable { onItem("power-restart") }
            .padding(horizontal = 12.dp, vertical = 11.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 21.sp, maxLines = 1)
        if (Menu.canShutDown(info)) Text(Contract.label("settings.power-shutdown"), Modifier.parity("settings.power-shutdown", Contract.label("settings.power-shutdown")).then(POWER_ITEM)
            .clickable { onItem("power-shutdown") }.padding(horizontal = 12.dp, vertical = 11.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 21.sp, maxLines = 1)
    }
}

/** A drop-down item: the drop-down's width, its corners 8 when pressed. */
private val POWER_ITEM = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp))

/** Offline mode across the screen, in a card as the tiles are: its icon, "Offline Mode - On" or "- Off" (item 98), its switch. */
@Composable
internal fun OfflineRow(on: Boolean, onTap: () -> Unit) {
    val accent = paletteColor(Palette.ACCENT)
    val card = RoundedCornerShape(12.dp)
    Row(Modifier.parity("settings.offline", Contract.label("settings.offline")).fillMaxWidth().clip(card).background(paletteColor(Palette.BG_ELEV))
        .border(1.dp, paletteColor(Palette.BORDER), card).clickable(onClick = onTap).padding(horizontal = 14.dp, vertical = 11.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(painterResource(R.drawable.mn_offline), contentDescription = null, tint = accent, modifier = Modifier.size(22.dp))
        Text(Menu.offlineSub(on), Modifier.parity("settings.offline-sub").weight(1f), color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 21.sp,
            fontWeight = FontWeight.W600, maxLines = 1)
        val track = if (on) accent else paletteColor(Palette.BG_ELEV_2)
        Box(Modifier.width(46.dp).height(28.dp).clip(CircleShape).background(track).border(1.dp, if (on) Color.Transparent else paletteColor(Palette.BORDER), CircleShape)
            .padding(horizontal = 3.dp), contentAlignment = Alignment.CenterStart) {
            Box(Modifier.offset(x = if (on) 18.dp else 0.dp).size(22.dp).clip(CircleShape).background(if (on) Color.White else paletteColor(Palette.TEXT_FAINT)))
        }
    }
}

/**
 * Export library (item 436): the server's CSV of the library's own files written where the save dialog was pointed
 * ([uri]), then what went in, counted from the file, as the page says it.
 */
internal fun exportTo(context: Context, client: () -> ServerClient?, scope: CoroutineScope, uri: Uri) {
    val c = client() ?: return
    fun toast(text: String) = Toast.makeText(context, text, Toast.LENGTH_LONG).show()
    toast(Export.EXPORTING)
    scope.launch {
        val bytes = withContext(Dispatchers.IO) { runCatching { c.exportCsv() }.getOrNull() }
        if (bytes == null) { toast(Export.FAILED); return@launch }
        val written = withContext(Dispatchers.IO) { runCatching { context.contentResolver.openOutputStream(uri, "wt")!!.use { it.write(bytes) } }.isSuccess }
        if (!written) { toast(Export.NOT_WRITTEN); return@launch }
        toast(Export.doneText(Export.counts(String(bytes, Charsets.UTF_8)), Export.fileName(java.time.LocalDate.now())))
    }
}

/** Rescan library, as the page's rescanLibrary: its toasts, and a scan still going waited for, then how it ended said. */
internal fun rescan(context: Context, client: () -> ServerClient?, scope: CoroutineScope) {
    val c = client() ?: return
    fun toast(text: String) = Toast.makeText(context, text, Toast.LENGTH_LONG).show()
    toast("Scanning your music folder…")
    scope.launch {
        // The server answers within 8 s, or says it goes on (ScanRoutes.cs).
        val r = withContext(Dispatchers.IO) { runCatching { Menu.rescan(c.post("/api/library/rescan", JSONObject(), 20_000)) }.getOrNull() }
        if (r == null) { toast("Rescan failed"); return@launch }
        toast(r.text)
        if (!r.going) return@launch
        val until = System.currentTimeMillis() + 60 * 60 * 1000L
        while (System.currentTimeMillis() < until) {
            delay(2_500)
            val st = withContext(Dispatchers.IO) { runCatching { c.getJson("/api/status") }.getOrNull() } ?: continue
            val end = Menu.scanEnded(st) ?: continue
            toast(end.text)
            return@launch
        }
    }
}
