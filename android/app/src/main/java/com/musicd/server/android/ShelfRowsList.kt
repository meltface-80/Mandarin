package com.musicd.server.android

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ShelfCase
import com.musicd.server.client.ShelfRows
import kotlin.math.floor
import kotlin.math.roundToInt

/*
 * The Shelf as rows on a phone or a tablet held upright (item 569, as Mallard's items 250, 252 and 256): the albums run
 * down the screen as spines lying down, swiped up and down. ShelfScreen draws this in the stage's place while core
 * ShelfRows.page says the screen is upright; the page's shelf-rows.js draws the same rows. Each row: a small cover, the
 * artist over the album, and at the right edge the genre over "quality • year". A tap opens the album view as a tap on
 * the case in front does. The album in front is marked, and a spin (the bar's Spin) is followed: the list keeps the
 * album in front in its middle until the shelf lands.
 */

/** The shelf's albums in its order, one row each; a tap opens that album's page, as a tap on the case in front does. */
@Composable
internal fun ShelfRowsList(shelf: ShelfControl, client: () -> ServerClient?, onTouch: () -> Unit, modifier: Modifier = Modifier) {
    val list = shelf.list
    shelfClock(shelf)   // the stage isn't drawn: the shelf's motion (a spin) runs from here
    // entering, the album in front is at the top
    val state = rememberLazyListState(ShelfRows.front(shelf.p, shelf.n))
    LaunchedEffect(state.isScrollInProgress) { if (state.isScrollInProgress) onTouch() }
    // A new shelf (the choices changed): from the album in front.
    LaunchedEffect(shelf.rev) { if (shelf.n > 0 && shelf.mode == "idle") state.scrollToItem(ShelfRows.front(shelf.p, shelf.n)) }
    // The shelf moving on its own (a spin), followed frame by frame: the album in front in the middle, gliding between
    // albums, held at either end.
    LaunchedEffect(state) {
        snapshotFlow { shelf.p }.collect { p ->
            val n = shelf.n
            val info = state.layoutInfo
            val first = info.visibleItemsInfo.firstOrNull()
            if ((shelf.mode != "spin" && shelf.mode != "spring") || n == 0 || first == null) return@collect
            val rowPx = (first.size + info.mainAxisItemSpacing).coerceAtLeast(1)
            val shown = ((info.viewportEndOffset - info.viewportStartOffset) / rowPx).coerceAtLeast(1)
            val top = ShelfRows.topFor(ShelfRows.front(p, n), n, shown)
            val at = if (top > 0 && top < n - shown) top + (p - p.roundToInt()) else top.toFloat()
            val i = floor(at).toInt()
            state.scrollToItem(i, ((at - i) * rowPx).roundToInt())
        }
    }
    val front = ShelfRows.front(shelf.p, shelf.n)
    // Put somewhere at once (the playing record, brought to the front far off): that album brought to the top, if it is off the screen.
    LaunchedEffect(front) { if (shelf.mode == "idle" && shelf.n > 0 && state.layoutInfo.visibleItemsInfo.none { it.index == front }) state.scrollToItem(front) }
    LazyColumn(modifier, state = state, contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        itemsIndexed(list, key = { i, a -> "${a.offset}:$i" }) { i, a -> ShelfRow(shelf, a, i, i == front, client, onTouch) }
    }
}

@Composable
private fun ShelfRow(shelf: ShelfControl, a: ShelfCase, i: Int, front: Boolean, client: () -> ServerClient?, onTouch: () -> Unit) {
    val shape = RoundedCornerShape(8.dp)
    val genre = remember(a, shelf.lib) { ShelfRows.genre(shelf.lib, a) }
    // the album in front (where the bar's count stands, where a spin lands): brass-edged
    Row(Modifier.parity("shelf.row", Contract.label("shelf.row", 0, a.baseTitle, a.artist)).fillMaxWidth().height(60.dp).clip(shape)
        .background(paletteColor(if (front) Palette.ACCENT_SOFT else Palette.BG_ELEV)).border(1.dp, if (front) SHELF_BRASS_DIM else paletteColor(Palette.BORDER), shape)
        .clickable { onTouch(); shelf.bringTo(i, open = true) }.padding(start = 4.dp, end = 12.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        val cover = rememberCover(a.imageKey, 120, client)
        Box(Modifier.size(52.dp).clip(RoundedCornerShape(4.dp)).background(paletteColor(Palette.BG_ELEV_2))) {
            cover?.let { c -> Image(c, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(52.dp)) }
        }
        Column(Modifier.weight(1f)) {
            Text(a.artist, color = paletteColor(Palette.TEXT), fontSize = 15.sp, fontWeight = FontWeight.W700, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(a.baseTitle, color = paletteColor(Palette.TEXT_DIM), fontSize = 13.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        // on the right, both lines to its edge: the genre over "quality • year"
        Column(Modifier.widthIn(max = 160.dp), horizontalAlignment = Alignment.End) {
            Text(genre, color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.End)
            Text(buildAnnotatedString {
                a.format?.takeIf { it.isNotEmpty() }?.let { withStyle(SpanStyle(color = paletteColor(Palette.ACCENT_TEXT), fontWeight = FontWeight.W700)) { append(it) } }
                if (!a.format.isNullOrEmpty() && a.year != null) append(" • ")
                a.year?.let { append(it.toString()) }
            }, color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, maxLines = 1, textAlign = TextAlign.End)
        }
    }
}
