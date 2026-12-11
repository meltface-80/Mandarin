package com.musicd.server.android

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogWindowProvider
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.TmPreset
import com.musicd.server.client.TmSettings

/*
 * Settings → Audio Time Machine's presets (bug list item 614; the page's time-machine-presets.js): six boxes across the
 * top of the screen in Home's tiles' dashed brass sleeves, 1 to 6 or the name each is given, one row of six (two rows
 * of three on a phone). A tap on one holding settings loads them; a long press, or a tap on an empty one, asks its name
 * and saves the screen's settings in it. The one in use is filled with brass.
 */

/** The six boxes: [inUse] (1–6) lit; [onLoad] with a box's slot (1–6), [onAsk] with its place (0–5) to save into it. */
@Composable
internal fun TmPresets(presets: List<TmPreset?>, inUse: Int?, onLoad: (Int) -> Unit, onAsk: (Int) -> Unit) {
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val across = if (maxWidth < 480.dp) 3 else 6
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            presets.indices.chunked(across).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (i in row) PresetBox(presets[i], i, inUse == i + 1, Modifier.weight(1f), { onLoad(i + 1) }, { onAsk(i) })
                }
            }
        }
    }
}

/** A box (.tm-preset): its name, two lines at most, and in its corner its number when it has a name; dim while empty. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun PresetBox(p: TmPreset?, i: Int, on: Boolean, modifier: Modifier, onLoad: () -> Unit, onAsk: () -> Unit) {
    val brass = paletteColor(Palette.ACCENT)
    val ink = if (on) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.secondary
    Box(modifier.heightIn(min = 52.dp).alpha(if (p == null) 0.6f else 1f).clip(RoundedCornerShape(10.dp)).drawBehind {
        val w = 1.dp.toPx(); val dash = 3.dp.toPx(); val round = CornerRadius(10.dp.toPx())
        if (on) drawRoundRect(brass, cornerRadius = round)
        else {
            drawRoundRect(paletteColor(Palette.BG_ELEV), cornerRadius = round)
            drawRoundRect(brass.copy(alpha = 0.6f), Offset(w / 2, w / 2), Size(size.width - w, size.height - w), round, style = Stroke(w, pathEffect = PathEffect.dashPathEffect(floatArrayOf(dash, dash))))
        }
    }.parity("settings-timemachine.preset", Contract.label("settings-timemachine.preset", if (p == null) 0 else 1, TmSettings.presetName(p, i))).combinedClickable(onLongClick = onAsk, onClick = if (p == null) onAsk else onLoad)
        .padding(horizontal = 3.dp, vertical = 6.dp), contentAlignment = Alignment.Center) {
        Text(TmSettings.presetName(p, i), color = ink, fontSize = 13.sp, lineHeight = 15.6.sp, fontWeight = FontWeight.W600, textAlign = TextAlign.Center,
            maxLines = 2, overflow = TextOverflow.Ellipsis)
        if (p?.name != null) Text((i + 1).toString(), Modifier.align(Alignment.TopEnd).padding(end = 3.dp), color = if (on) ink else paletteColor(Palette.TEXT_DIM),
            fontSize = 10.sp, lineHeight = 12.sp, fontWeight = FontWeight.W700)
    }
}

/**
 * A preset's name asked for (the page's #tm-preset-overlay): "Save to preset 3" over a field holding its name now, all of
 * it chosen to type over; Cancel and Save side by side, Save in brass. In ConfirmDialog's box, the screen under a veil.
 */
@Composable
internal fun PresetDialog(i: Int, p: TmPreset?, onCancel: () -> Unit, onSave: (String) -> Unit) {
    val given = p?.name.orEmpty()
    var typed by remember { mutableStateOf(TextFieldValue(given, TextRange(0, given.length))) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    Dialog(onDismissRequest = onCancel) {
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        SideEffect { window?.setDimAmount(0.55f) }
        val box = RoundedCornerShape(18.dp)
        Column(Modifier.width(340.dp).clip(box).background(MaterialTheme.colorScheme.surfaceVariant).border(1.dp, MaterialTheme.colorScheme.outline, box)
            .padding(start = 20.dp, top = 22.dp, end = 20.dp, bottom = 16.dp)) {
            Text("Save to preset " + (i + 1) + (if (p != null) "?" else ""), Modifier.parity("settings-timemachine.preset-title").fillMaxWidth().padding(bottom = 14.dp),
                color = MaterialTheme.colorScheme.onSurface, fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.W600, textAlign = TextAlign.Center)
            Box(Modifier.fillMaxWidth().height(44.dp).clip(RoundedCornerShape(10.dp)).background(paletteColor(Palette.BG_ELEV_2))
                .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(10.dp)).padding(horizontal = 12.dp), contentAlignment = Alignment.CenterStart) {
                BasicTextField(typed, { if (it.text.length <= 24) typed = it }, Modifier.parity("settings-timemachine.preset-name", Contract.label("settings-timemachine.preset-name"))
                    .fillMaxWidth().focusRequester(focus), singleLine = true, keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { onSave(typed.text) }),
                    textStyle = TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp), cursorBrush = SolidColor(MaterialTheme.colorScheme.primary))
            }
            Row(Modifier.fillMaxWidth().padding(top = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                val button = RoundedCornerShape(12.dp)
                Box(Modifier.parity("settings-timemachine.preset-close", Contract.label("settings-timemachine.preset-close")).weight(1f).height(44.dp).clip(button)
                    .background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, MaterialTheme.colorScheme.outline, button).clickable(onClick = onCancel), contentAlignment = Alignment.Center) {
                    Text(Contract.label("settings-timemachine.preset-close"), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.W600)
                }
                Box(Modifier.parity("settings-timemachine.preset-save", Contract.label("settings-timemachine.preset-save")).weight(1f).height(44.dp).clip(button)
                    .background(MaterialTheme.colorScheme.primary).clickable { onSave(typed.text) }, contentAlignment = Alignment.Center) {
                    Text(Contract.label("settings-timemachine.preset-save"), color = MaterialTheme.colorScheme.onPrimary, fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.W600)
                }
            }
        }
    }
}
