package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Palette
import com.musicd.server.client.ZonePicker

/*
 * Play on's parts in Mallard's zone picker look (bug list item 573; Mallard's PlayOnParts.kt, its items 195 and 214),
 * drawn as the page's public/zone-picker.css draws them, with core ZonePicker's numbers: small-capital titles, boxed
 * buttons (an outlined brass glyph over its word), the rooms as rows with the one playing here a brass pill, and
 * hairlines between the sections. A button's or a room's [modifier] is its key and its tap (Modifier.parity(…)
 * .clickable { … }), given where it is drawn, inside its rounded corners.
 */

/** A section's title (.np-popover-title): 11, capitals spaced .08em, faint. */
@Composable
internal fun PopTitle(text: String, modifier: Modifier = Modifier) {
    Text(text.uppercase(), modifier.padding(start = 8.dp, top = 2.dp, end = 8.dp, bottom = 8.dp),
        fontSize = ZonePicker.TITLE_TEXT.sp, lineHeight = 15.sp, letterSpacing = 0.08.em, color = paletteColor(Palette.TEXT_FAINT))
}

/** The hairline between sections (.zone-all-row's border-bottom, .zone-tools-row's border-top): 10 below a row of buttons, 8 above what follows. */
@Composable
internal fun PopHairline(top: Int = 10, bottom: Int = 8) {
    Box(Modifier.padding(top = top.dp, bottom = bottom.dp).fillMaxWidth().height(1.dp).background(paletteColor(Palette.PANEL_HAIRLINE)))
}

/** A row of boxed buttons (.zone-all-row, .zone-tools-row): 6 apart, 4 in from each side. */
@Composable
internal fun PopButtons(content: @Composable RowScope.() -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), horizontalArrangement = Arrangement.spacedBy(ZonePicker.BUTTON_GAP.dp), content = content)
}

/** One boxed button (.zone-all-btn): an 18 brass glyph over its [word] at 11/600, on the raised ground in the brass edge, corners of 10. */
@Composable
internal fun RowScope.PopButton(icon: Int, word: String, modifier: Modifier) {
    val shape = RoundedCornerShape(ZonePicker.BUTTON_CORNER.dp)
    Column(Modifier.weight(1f).clip(shape).background(paletteColor(Palette.BG_ELEV)).border(1.dp, paletteColor(Palette.GLASS_EDGE), shape).then(modifier)
            .padding(horizontal = 4.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Icon(painterResource(icon), contentDescription = null, tint = paletteColor(Palette.ACCENT_TEXT), modifier = Modifier.size(ZonePicker.BUTTON_GLYPH.dp))
        Text(word, fontSize = ZonePicker.BUTTON_TEXT.sp, lineHeight = 15.sp, fontWeight = FontWeight.W600, color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
    }
}

/** A room (.np-device-item): 15, 10 of padding, corners of 8; the one playing here (.is-current) brass and bold on the soft brass; a group's outputs under its name. */
@Composable
internal fun PopRoom(name: String, outputs: String?, here: Boolean, modifier: Modifier) {
    val shape = RoundedCornerShape(ZonePicker.ROOM_CORNER.dp)
    Column(Modifier.fillMaxWidth().clip(shape).let { if (here) it.background(paletteColor(Palette.ACCENT_SOFT)) else it }
            .then(modifier).padding(10.dp)) {
        Text(name, fontSize = ZonePicker.ROOM_TEXT.sp, lineHeight = 19.sp, fontWeight = if (here) FontWeight.W600 else FontWeight.W400,
            color = if (here) paletteColor(Palette.ACCENT_TEXT) else MaterialTheme.colorScheme.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (outputs != null) Text(outputs, Modifier.padding(top = 2.dp), fontSize = 12.sp, lineHeight = 15.sp, color = paletteColor(Palette.TEXT_FAINT),
            maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
