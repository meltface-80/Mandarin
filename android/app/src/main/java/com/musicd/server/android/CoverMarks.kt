package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.musicd.server.client.CoverMark

/*
 * The streaming service's mark on a cover (bug list item 565, as Mallard's ServiceMark): Qobuz's Q or TIDAL's diamonds
 * at the cover's top right, none for a file of the library. Each screen keys it where it draws it ([modifier]: its
 * parity key), as the page's cover-mark.js does.
 */

/** The page's chip under the glyph, rgba(10, 14, 20, .62), and the glyph's white. */
private val CHIP = Color(0x9E0A0E14)
private val GLYPH = Color.White.copy(alpha = 0.92f)

/** [source]'s glyph: Qobuz's or TIDAL's drawing; null for anything else. */
internal fun serviceGlyph(source: String?): Int? = when (CoverMark.of(source)) { "qobuz" -> R.drawable.src_qobuz; "tidal" -> R.drawable.src_tidal; "spotify" -> R.drawable.src_spotify; else -> null }

/**
 * The mark at the top right of the cover this box is, IN PROPORTION to its side (core [CoverMark]): a tile's (the mini
 * player, the Shelf bar) or, [page], the album page's (an album's sleeve, Now playing's cover).
 */
@Composable
internal fun BoxScope.ServiceMark(source: String?, page: Boolean = false, modifier: Modifier = Modifier) {
    val icon = serviceGlyph(source) ?: return
    BoxWithConstraints(Modifier.matchParentSize()) {
        val side = if (maxWidth < maxHeight) maxWidth else maxHeight
        val m = CoverMark.sizes(side.value, page)
        Box(Modifier.align(Alignment.TopEnd).padding(m.inset.dp).then(modifier).size(m.chip.dp).clip(RoundedCornerShape(m.round.dp)).background(CHIP),
            contentAlignment = Alignment.Center) {
            Icon(painterResource(icon), contentDescription = null, tint = GLYPH, modifier = Modifier.size(m.glyph.dp))
        }
    }
}

/** An album tile's mark, top right: a 22 chip 6 in, a 13 glyph, 6 round (the page's .album-source; a tile is about 120). */
@Composable
internal fun BoxScope.TileMark(source: String?, modifier: Modifier = Modifier) {
    val icon = serviceGlyph(source) ?: return
    Box(Modifier.align(Alignment.TopEnd).padding(6.dp).then(modifier).size(22.dp).clip(RoundedCornerShape(6.dp)).background(CHIP), contentAlignment = Alignment.Center) {
        Icon(painterResource(icon), contentDescription = null, tint = GLYPH, modifier = Modifier.size(13.dp))
    }
}
