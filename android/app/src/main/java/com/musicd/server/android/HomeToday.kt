package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.AlbumSummary
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.TmTile
import com.musicd.server.client.WallPrefs

/*
 * Home's first row (item 677, the owner's ask): laid out as the icons under it are, [cols] to a row, each place a Home
 * tile's size. Random Album and the Audio Time Machine's tiles share one place, two to a row in three rows; today's
 * album is the next, a card as the icons are: its cover inset, a hairline, and its title under it.
 */

/** The row: the small tiles' place (when any is on), then today's album ([aotd], when it is on), the rest of the row left empty. */
@Composable
internal fun TodayRow(cols: Int, prefs: WallPrefs, spin: DiscSpin, random: Boolean, tiles: List<TmTile>, busy: String?, onRandom: () -> Unit, onTile: (TmTile) -> Unit,
                      aotd: AlbumSummary?, coverPx: Int, client: () -> ServerClient?, onToday: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        var used = 0
        if (random || tiles.isNotEmpty()) {
            used++
            Box(Modifier.weight(1f)) {
                HomeTileRoom(prefs)
                TimeMachineGrid(prefs, spin, random, tiles, busy, onRandom, onTile, Modifier.matchParentSize())
            }
        }
        if (aotd != null) { used++; TodayCard(aotd, prefs, coverPx, client, Modifier.weight(1f), onToday) }
        repeat(maxOf(0, cols - used)) { Spacer(Modifier.weight(1f)) }
    }
}

/** A Home icon's size, as HomeIconView draws one (a square inset 10, a hairline, a 17sp line of its name padded 10 above and below): unseen and unspoken, for the small tiles to fill. */
@Composable
private fun HomeTileRoom(prefs: WallPrefs) {
    Column(Modifier.fillMaxWidth().alpha(0f).clearAndSetSemantics {}) {
        Box(Modifier.fillMaxWidth().padding(10.dp)) { Box(Modifier.fillMaxWidth().aspectRatio(1f)) }
        HorizontalDivider()
        val line = with(LocalDensity.current) { (17 * prefs.text).sp.toDp() }
        Spacer(Modifier.height(line + 20.dp))
    }
}

/** Today's album as a Home icon (item 677): its cover inset 10 with ★ Today on it, a hairline, its title in a line; a tap opens it. */
@Composable
private fun TodayCard(a: AlbumSummary, prefs: WallPrefs, coverPx: Int, client: () -> ServerClient?, modifier: Modifier, onOpen: () -> Unit) {
    val cover = rememberTileCover(a.imageKey, coverPx, client)
    val card = RoundedCornerShape(12.dp)
    Column(modifier.parity("home.album", Contract.label("home.album", if (a.subtitle.isEmpty()) 1 else 0, a.title.ifEmpty { "Untitled" }, a.subtitle)).clip(card)
        .background(paletteColor(Palette.BG_ELEV)).border(1.dp, paletteColor(Palette.BORDER), card).clickable(onClick = onOpen)) {
        Box(Modifier.fillMaxWidth().padding(10.dp)) {
            TileArt(a, cover, false, Modifier.fillMaxWidth().aspectRatio(1f), today = "★ Today", dl = null, corner = CARD_COVER_CORNER)
        }
        HorizontalDivider(color = paletteColor(Palette.BORDER))
        Text(a.title.ifEmpty { "Untitled" }, Modifier.parity("home.album-title").padding(horizontal = 12.dp, vertical = 10.dp), color = MaterialTheme.colorScheme.onSurface,
            fontSize = (13 * prefs.text).sp, lineHeight = (17 * prefs.text).sp, fontWeight = FontWeight.W600, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
