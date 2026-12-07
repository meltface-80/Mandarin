package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette

/*
 * Add to Home, offered by a section pill held in a service's browser (item 568; Mallard's HomeAddPop.kt, its items 270
 * and 272): the zone picker's popover — 252 wide on its raised ground, its edge, corners of 14 — the pill's name as its
 * title, then one boxed Add to Home. ABOVE the pill held; under it only where there is no room above. The page's
 * home-services.js draws the same (#home-add-pop). The screens contract's `service-browser`.
 */

/** Above [anchor] (the pill held), [gap] off it, from its left edge; kept on screen; under it when it can't fit above. */
private class AbovePill(private val gap: Int) : PopupPositionProvider {
    override fun calculatePosition(anchorBounds: IntRect, windowSize: IntSize, layoutDirection: LayoutDirection, popupContentSize: IntSize): IntOffset {
        val x = anchorBounds.left.coerceAtMost(windowSize.width - popupContentSize.width - gap).coerceAtLeast(gap)
        val above = anchorBounds.top - popupContentSize.height - gap
        return IntOffset(x, if (above >= gap) above else anchorBounds.bottom + gap)
    }
}

/** The popover for the pill [title], while [open]; [onAdd] when Add to Home is tapped. Placed in the pill it belongs to. */
@Composable
internal fun HomeAddPop(title: String, open: Boolean, onDismiss: () -> Unit, onAdd: () -> Unit) {
    if (!open) return
    val gap = with(LocalDensity.current) { 6.dp.roundToPx() }
    val at = remember(gap) { AbovePill(gap) }
    Popup(popupPositionProvider = at, onDismissRequest = onDismiss, properties = PopupProperties(focusable = true)) {
        val shape = RoundedCornerShape(14.dp)
        Column(Modifier.width(252.dp).shadow(16.dp, shape).clip(shape).background(paletteColor(Palette.BG_ELEV))
                .border(1.dp, MaterialTheme.colorScheme.outline, shape).padding(start = 10.dp, top = 10.dp, end = 10.dp, bottom = 14.dp)) {
            Text(title.uppercase(), Modifier.parity("service-browser.add-home-title").padding(start = 8.dp, top = 2.dp, end = 8.dp, bottom = 10.dp),
                color = paletteColor(Palette.TEXT_FAINT), fontSize = 11.sp, lineHeight = 15.sp, letterSpacing = 0.08.em, maxLines = 1, overflow = TextOverflow.Ellipsis)
            val box = RoundedCornerShape(10.dp)
            Row(Modifier.parity("service-browser.add-home", Contract.label("service-browser.add-home")).fillMaxWidth().clip(box)
                    .border(1.dp, MaterialTheme.colorScheme.outline, box).clickable(onClick = onAdd).padding(horizontal = 12.dp, vertical = 11.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(painterResource(R.drawable.tn_home), contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                Text(Contract.label("service-browser.add-home"), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 20.sp)
            }
        }
    }
}
