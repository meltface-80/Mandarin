package com.musicd.server.android

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Export
import com.musicd.server.client.Menu
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.SettingsLists
import com.musicd.server.client.SettingsRow
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.withContext
import org.json.JSONObject
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.setValue

/*
 * Settings, one screen (bug list item 670, the owner's three-column render): the side menu and Settings' list made one,
 * Setup's pages among the rest, all of it seen at once with nothing to scroll. ✕, Settings and the red power button at
 * the head; the Offline switch; Rescan library with how old the library is and its Rescan; the tiles, three to a row
 * (five on a tablet on its side), each a card as Home's are (item 666) with its brass icon over its name; the server's
 * version and View on GitHub; the row along the foot with Settings lit. Listen later, History, Bookmarks, Qobuz and
 * Tidal are Home's icons, so not here.
 */

/** Settings' foot as last read (item 122). */
private var lastVersion = com.musicd.server.client.SettingsKept.last("/api/update/status") { SettingsLists.version(it) } ?: "Mandarin"

/**
 * Settings' first screen ([onClose]: back where it was opened from; [open]: one of its pages; [act]: a tile or power
 * choice that isn't a page, settingsTap; [onNav]: the row's buttons).
 */
@Composable
internal fun SettingsHome(client: () -> ServerClient?, onClose: () -> Unit, open: (String) -> Unit, act: (String) -> Unit, onNav: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var version by rememberSaveable { mutableStateOf(lastVersion) }
    // The Rescan line as last seen (item 122), then the server's.
    val kept = remember { Store.menuKept(context) }
    var sub by remember { mutableStateOf(Menu.rescanSub(Menu.keptStatus(kept), System.currentTimeMillis())) }
    var offline by remember { mutableStateOf(Store.offlineMode(context)) }
    var power by remember { mutableStateOf(false) }
    var powerInfo by remember { mutableStateOf<JSONObject?>(null) }
    // Export library (item 436): where to save the file asked first.
    val saveAs = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri -> if (uri != null) exportTo(context, client, settingsWork, uri) }
    LaunchedEffect(Unit) {
        val c = client() ?: return@LaunchedEffect
        val (status, update) = withContext(Dispatchers.IO) {
            val st = async { runCatching { c.getJson("/api/status") }.getOrNull() }
            val up = async { runCatching { SettingsLists.version(c.updateStatus()) }.getOrNull() }
            st.await() to up.await()
        }
        update?.let { version = it; lastVersion = it }
        if (status != null) { sub = Menu.rescanSub(status, System.currentTimeMillis()); Store.setMenuKept(context, Menu.keep(status)) }
    }
    LaunchedEffect(power) {
        val c = client() ?: return@LaunchedEffect
        if (power) powerInfo = withContext(Dispatchers.IO) { runCatching { c.getJson("/api/system/power") }.getOrNull() } ?: powerInfo
    }
    val tap: (String) -> Unit = { pane ->
        when {
            pane == "export" -> { if (!offlineSays(context, "export")) saveAs.launch(Export.fileName(java.time.LocalDate.now())) }
            pane in SettingsLists.ACTIONS -> act(pane)
            else -> open(pane)
        }
    }
    val config = LocalConfiguration.current
    val columns = SettingsLists.columns(config.screenWidthDp, config.screenHeightDp)
    // The tiles in the owner's order, rearranged by a long press (item 674); Back while they wobble leaves them as kept.
    val arrange = remember { Arrange(context) }
    BackHandler(enabled = arrange.editing) { arrange.cancel() }
    Box(Modifier.fillMaxSize().background(paletteColor(Palette.BG)).systemBarsPadding()) {
        Column(Modifier.fillMaxSize()) {
            Column(Modifier.weight(1f).padding(start = 16.dp, top = 12.dp, end = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth().padding(start = 4.dp, bottom = 2.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.parity("settings.close", Contract.label("settings.close")).size(44.dp).clip(CircleShape).background(paletteColor(Palette.ACCENT)).clickable(onClick = onClose),
                        contentAlignment = Alignment.Center) {
                        Icon(painterResource(R.drawable.np_close), contentDescription = null, tint = paletteColor(Palette.ON_ACCENT), modifier = Modifier.size(20.dp))
                    }
                    Text("Settings", Modifier.parity("settings.heading").weight(1f), color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 24.sp, lineHeight = 32.sp,
                        letterSpacing = 0.01.em, maxLines = 1)
                    if (arrange.editing) ArrangeOk { arrange.done() } else PowerButton(power) { power = !power }
                }
                OfflineRow(offline) {
                    offline = !offline
                    (context as? MainActivity)?.let { switchOffline(it, offline, scope) }
                }
                RescanStrip(sub) { if (!offlineSays(context, "rescan")) rescan(context, client, settingsWork) }
                TileGrid(arrange, columns, Modifier.weight(1f), tap)
                Foot(version)
            }
            TouchNav("settings", onTap = onNav)
        }
        if (power) {
            Box(Modifier.fillMaxSize().parity("settings.power-close", Contract.label("settings.power-close")).clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { power = false })
            PowerPop(powerInfo, Modifier.align(Alignment.TopEnd).padding(top = 64.dp, end = 16.dp)) { power = false; act(it) }
        }
    }
}

/** Rescan library across the screen, in a card: its icon, its name over how old the library is, and its Rescan. */
@Composable
private fun RescanStrip(sub: String, onRescan: () -> Unit) {
    val card = RoundedCornerShape(12.dp)
    Row(Modifier.parity("settings.rescan", Contract.label("settings.rescan")).fillMaxWidth().clip(card).background(paletteColor(Palette.BG_ELEV))
        .border(1.dp, paletteColor(Palette.BORDER), card).clickable(onClick = onRescan).padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        TileSymbol(R.drawable.mn_rescan, 38)
        Column(Modifier.weight(1f)) {
            Text(Contract.label("settings.rescan"), color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600, maxLines = 1)
            if (sub.isNotEmpty()) Text(sub, Modifier.parity("settings.rescan-sub"), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 16.sp, maxLines = 1,
                overflow = TextOverflow.Ellipsis)
        }
        Text("Rescan", Modifier.clip(RoundedCornerShape(999.dp)).background(paletteColor(Palette.ACCENT)).padding(horizontal = 14.dp, vertical = 7.dp),
            color = paletteColor(Palette.ON_ACCENT), fontSize = 13.sp, lineHeight = 17.sp, fontWeight = FontWeight.W700, maxLines = 1)
    }
}

/** The tiles, [columns] to a row, the rows sharing the height left so the whole of Settings is on the screen at once. */
@Composable
private fun TileGrid(arrange: Arrange, columns: Int, modifier: Modifier, onTap: (String) -> Unit) {
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        for ((r, row) in arrange.order.toList().chunked(columns).withIndex()) {
            Row(Modifier.fillMaxWidth().weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                for ((c, tile) in row.withIndex()) key(tile.pane) {
                    Tile(tile, Modifier.weight(1f).fillMaxHeight().arranged(arrange, tile, r * columns + c)
                        .then(if (!arrange.editing) Modifier else Modifier.parity("settings.move", Contract.label("settings.move", 0, tile.title)).pointerInput(tile.pane) { dragTile(arrange, tile.pane) }),
                        arrange.editing, arrange::start) { onTap(tile.pane) }
                }
                repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

/** A tile (Home's card, item 666; a long press starts the rearranging, item 674): on the raised ground in a hairline frame, rounded, its brass icon in its own square over its name. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun Tile(tile: SettingsRow, modifier: Modifier, editing: Boolean, onLongPress: () -> Unit, onTap: () -> Unit) {
    val card = RoundedCornerShape(12.dp)
    Column(modifier.parity("settings.item", Contract.label("settings.item", 0, tile.title)).clip(card).background(paletteColor(Palette.BG_ELEV))
        .border(1.dp, paletteColor(Palette.BORDER), card).combinedClickable(enabled = !editing, onLongClick = onLongPress, onClick = onTap).padding(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically)) {
        TileSymbol(TILE_ICONS[tile.pane] ?: R.drawable.st_ui, 46)
        Text(tile.title, color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.W600, textAlign = TextAlign.Center, maxLines = 2,
            overflow = TextOverflow.Ellipsis)
    }
}

/** A tile's icon (Settings', and the Genres screen's, item 673): brass, in a square of the lighter ground [size] across. */
@Composable
internal fun TileSymbol(icon: Int, size: Int) {
    Box(Modifier.size(size.dp).clip(RoundedCornerShape((size / 5).dp)).background(paletteColor(Palette.BG_ELEV_2)), contentAlignment = Alignment.Center) {
        Icon(painterResource(icon), contentDescription = null, tint = paletteColor(Palette.ACCENT), modifier = Modifier.size((size / 2).dp))
    }
}

/** The foot: the server's version on the left, View on GitHub on the right. */
@Composable
private fun Foot(version: String) {
    val context = LocalContext.current
    Row(Modifier.fillMaxWidth().padding(start = 4.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
        Text(version, Modifier.parity("settings.version").weight(1f, fill = false), color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1)
        Spacer(Modifier.width(16.dp))
        val pill = RoundedCornerShape(999.dp)
        Row(Modifier.parity("settings.repo", Contract.label("settings.repo")).clip(pill).background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, paletteColor(Palette.BORDER), pill)
            .clickable { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(SettingsLists.REPO))) } }.padding(horizontal = 14.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(painterResource(R.drawable.st_github), contentDescription = null, tint = paletteColor(Palette.TEXT_DIM), modifier = Modifier.size(16.dp))
            Text("View on GitHub", color = paletteColor(Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp)
        }
    }
}

private val TILE_ICONS = mapOf("account" to R.drawable.st_account, "folders" to R.drawable.st_folders, "streaming" to R.drawable.st_services, "playback" to R.drawable.st_audio,
    "identify" to R.drawable.st_scanner, "export" to R.drawable.mn_export, "backup" to R.drawable.st_backup, "homescreen" to R.drawable.st_homescreen, "ui" to R.drawable.st_ui,
    "smartpicks" to R.drawable.st_smartpicks, "timemachine" to R.drawable.st_timemachine, "pitchfork" to R.drawable.mn_pitchfork, "downloads" to R.drawable.st_downloads,
    "away" to R.drawable.st_away, "system" to R.drawable.st_updates)
