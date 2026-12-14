package com.musicd.server.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.SettingsKept
import com.musicd.server.client.TimeMachineTiles
import com.musicd.server.client.TmPick
import com.musicd.server.client.TmTile
import com.musicd.server.client.WallPrefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/*
 * Audio Time Machine on Home (bug list item 611; the page's time-machine.js, style.css .tm-tiles): the strip under the
 * greeting is two rows of three small tiles, Album of the day at its right edge. Random Album is the first tile (its
 * switch in Settings → Home Screen); after it the owner's Time Machine tiles in their order (Settings → Audio Time
 * Machine). Each tile Random Album's dashed brass sleeve, its drawing and name in brass. On This Day's tap asks the
 * server for an album by its rule (TimeMachineRoutes.cs), offered as Random Album's is, with why it was chosen; the
 * others' (item 621) play at once and play on by their rule until the room is stopped or something else is played.
 */

/** The tiles as the server last said (kept on the phone with Settings' answers), read again on each visit to Home. */
internal object TmKept {
    var tiles by mutableStateOf(SettingsKept.last(TimeMachineTiles.PATH) { TimeMachineTiles.parse(it) } ?: emptyList())

    /** The tiles as the server says now; what is drawn stays when it can't say (a server from before item 610, offline). */
    suspend fun refresh(c: ServerClient?) {
        c ?: return
        withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.timeMachine() }.getOrNull() }?.let { tiles = it }
    }

    /** Tile [id] played on in [zone] (item 621): its album now and more by its rule until stopped or something else plays. */
    suspend fun play(c: ServerClient, id: String, zone: String): Result<TmPick> =
        withContext(Dispatchers.IO) { runCatching { TmPick.parse(c.post(TimeMachineTiles.PLAY_PATH, TimeMachineTiles.playBody(id, zone))) } }

    /** The album [id]'s rule chooses now. */
    suspend fun pick(c: ServerClient, id: String): Result<TmPick> =
        withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.timeMachinePick(id) } }
}

private val ICONS = mapOf("otd" to R.drawable.tm_otd, "turning" to R.drawable.tm_turning, "drift" to R.drawable.tm_drift, "ago" to R.drawable.tm_ago, "spin" to R.drawable.tm_spin)

/**
 * The strip ([random]: Random Album's tile on; [tiles]: the Time Machine's switched on; [busy]: the tile asking now),
 * 14 in from the screen's edges: the tiles in rows of three, 8 apart, as wide as the room beside today's album allows and
 * 480 at most, each row half the cover's height less the gap; [aotd] at the right edge, 144 wide (by the tile size), 12 on.
 */
@Composable
internal fun TimeMachineStrip(prefs: WallPrefs, spin: DiscSpin, random: Boolean, tiles: List<TmTile>, busy: String?, onRandom: () -> Unit, onTile: (TmTile) -> Unit,
                              aotd: (@Composable () -> Unit)?) {
    val cover = (144 * prefs.tile).dp
    val cells = (if (random) listOf<TmTile?>(null) else emptyList()) + tiles
    BoxWithConstraints(Modifier.fillMaxWidth().padding(horizontal = 14.dp)) {
        val room = maxWidth - (if (aotd != null) cover + 12.dp else 0.dp)
        val gridW = if (room > 480.dp) 480.dp else room
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
            if (cells.isNotEmpty()) Column(Modifier.width(gridW), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                for (r in cells.indices step 3) Row(Modifier.fillMaxWidth().height((cover - 8.dp) / 2), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (i in r until r + 3) {
                        val cell = Modifier.weight(1f).fillMaxHeight()
                        val t = cells.getOrNull(i)
                        when {
                            i >= cells.size -> Spacer(cell)
                            t == null -> RandomAlbumTile(prefs, spin, cell, onRandom)
                            else -> TmTileView(t, prefs, busy == t.id, cell) { onTile(t) }
                        }
                    }
                }
            }
            if (aotd != null) { Spacer(Modifier.weight(1f)); Box(Modifier.width(cover)) { aotd() } }
        }
    }
}

/** A tile's sleeve (.tm-tile): the raised ground, a dashed brass edge 10 round; dim while it asks ([dim]). */
private fun Modifier.sleeve(dim: Boolean): Modifier {
    val edge = paletteColor(Palette.ACCENT).copy(alpha = 0.6f)
    return alpha(if (dim) 0.6f else 1f).clip(RoundedCornerShape(10.dp)).drawBehind {
        val w = 1.dp.toPx(); val dash = 3.dp.toPx()
        drawRoundRect(paletteColor(Palette.BG_ELEV), cornerRadius = CornerRadius(10.dp.toPx()))
        drawRoundRect(edge, Offset(w / 2, w / 2), Size(size.width - w, size.height - w), CornerRadius(10.dp.toPx()), style = Stroke(w, pathEffect = PathEffect.dashPathEffect(floatArrayOf(dash, dash))))
    }
}

/** A tile's insides, centred 6 and 3 in, 4 apart. */
private fun Modifier.insides(): Modifier = padding(horizontal = 3.dp, vertical = 6.dp)

/** A tile's name (.tm-name): 11 at 600 in brass, two lines at most, centred. */
@Composable
private fun TileName(text: String, prefs: WallPrefs, modifier: Modifier = Modifier) {
    Text(text, modifier, color = MaterialTheme.colorScheme.secondary, fontSize = (11 * prefs.text).sp, lineHeight = (13.2 * prefs.text).sp,
        fontWeight = FontWeight.W600, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
}

/** Random Album's tile (the page's buildUnheardTile): its disc turning in the sleeve, 24 across, its name under it. */
@Composable
internal fun RandomAlbumTile(prefs: WallPrefs, spin: DiscSpin, modifier: Modifier, onTap: () -> Unit) {
    val brass = paletteColor(Palette.ACCENT)
    Box(modifier.parity("home.random-album", Contract.label("home.random-album")).sleeve(false).clickable(onClick = onTap).insides(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            // The page's disc: a 24-unit drawing, its rings and two short arcs.
            Canvas(Modifier.size((24 * prefs.tile).dp).graphicsLayer { rotationZ = spin.angle }) {
                val u = size.width / 24f
                val stroke = Stroke(1.6f * u, cap = StrokeCap.Round)
                val c = Offset(12 * u, 12 * u)
                drawCircle(brass, 10 * u, c, style = stroke)
                drawCircle(brass, 3.2f * u, c, style = stroke)
                drawCircle(brass, 0.9f * u, c)
                val r = 6.6f * u
                val arc = Size(2 * r, 2 * r); val at = Offset(c.x - r, c.y - r)
                drawArc(brass, 213.7f, 33.2f, false, at, arc, style = stroke)
                drawArc(brass, 33.7f, 33.2f, false, at, arc, style = stroke)
            }
            TileName("Random Album", prefs)
        }
    }
}

/** A Time Machine tile: its drawing and name, and in its corner how many albums it has to choose from today (.tm-count, 10 dim). */
@Composable
private fun TmTileView(t: TmTile, prefs: WallPrefs, busy: Boolean, modifier: Modifier, onTap: () -> Unit) {
    Box(modifier) {
        Box(Modifier.parity("home.tm-tile", Contract.label("home.tm-tile", 0, t.name)).fillMaxWidth().fillMaxHeight().sleeve(busy).clickable(onClick = onTap).insides(),
            contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Icon(painterResource(ICONS[t.id] ?: R.drawable.tm_ago), contentDescription = null, tint = paletteColor(Palette.ACCENT),
                    modifier = Modifier.parity("home.tm-icon").size((24 * prefs.tile).dp))
                TileName(t.name, prefs, Modifier.parity("home.tm-name"))
            }
        }
        if (t.counted) Text(t.count.toString(), Modifier.parity("home.tm-count").align(Alignment.TopEnd).padding(top = 4.dp, end = 6.dp), color = paletteColor(Palette.TEXT_DIM),
            fontSize = (10 * prefs.text).sp, lineHeight = (12 * prefs.text).sp, fontWeight = FontWeight.W700)
    }
}
