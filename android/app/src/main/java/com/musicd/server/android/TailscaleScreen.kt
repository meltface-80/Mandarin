package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Palette

/*
 * The phone's own Tailscale (TailscaleTestActivity) in Mandarin's own look (item 607): Settings' frame and head, its
 * fields and buttons, not Android's plain widgets. The app's alone, so the shell's (docs/specs/screens.json): the page
 * has no such screen. What the engine says; Sign in to Tailscale until it is connected; the server's Tailscale address
 * and Test connection, each step of it a line below; and signing this phone out.
 */

/** What the Tailscale screen shows and has typed into it (TailscaleTestActivity's, which acts on it). */
internal class TailscaleState {
    /** The engine's state, said plainly, with this phone's addresses. */
    var state by mutableStateOf("Tailscale: starting…")
    /** Connected to the tailnet: no sign-in to offer. */
    var running by mutableStateOf(false)
    var target by mutableStateOf("")
    /** A word on the last thing asked for (no sign-in link yet, an address without its port). */
    var note by mutableStateOf("")
    /** Test connection's steps, one a line. */
    var log by mutableStateOf("")
}

/** The Tailscale screen: [onBack], [onSignIn] to the tailnet, [onTest] the way to the server, [onSignOut] this phone. */
@Composable
internal fun TailscaleScreen(s: TailscaleState, onBack: () -> Unit, onSignIn: () -> Unit, onTest: () -> Unit, onSignOut: () -> Unit) {
    val dim = paletteColor(Palette.TEXT_DIM)
    val faint = TextStyle(color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, lineHeight = 16.sp)
    val name = TextStyle(color = dim, fontSize = 12.5.sp, lineHeight = 16.sp, fontWeight = FontWeight.W600)
    val typed = TextStyle(color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 18.sp)
    SettingsFrame {
        SettingsHead(Modifier.clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back, "Tailscale", Modifier)
        Text("Mandarin's own Tailscale connection — no Tailscale app, no VPN. Sign in with the same account as your " +
            "server, once. Away from home (mobile data, other Wi-Fi) the app then reaches your whole library through it.", style = faint)
        Text(s.state, Modifier.padding(top = 16.dp), color = paletteColor(Palette.TEXT), fontSize = 14.sp, lineHeight = 20.sp)
        if (!s.running) PrimaryButton("Sign in to Tailscale", true, Modifier.padding(top = 14.dp).fillMaxWidth()
            .clip(RoundedCornerShape(999.dp)).clickable(onClick = onSignIn))
        if (s.note.isNotEmpty()) StatusLine(s.note, Modifier.padding(top = 8.dp))

        SettingsDivider(above = 22, below = 4)
        Text("Server's Tailscale address", Modifier.padding(top = 14.dp, bottom = 6.dp), style = name)
        BasicTextField(s.target, { s.target = it }, Modifier.fillMaxWidth(), singleLine = true, textStyle = typed,
            cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go), keyboardActions = KeyboardActions(onGo = { onTest() }),
            decorationBox = { inner -> FieldBox(s.target.isEmpty(), "e.g. 100.101.102.103:3500", inner) })
        SetupButton("Test connection", false, Modifier.padding(top = 12.dp).fillMaxWidth()
            .clip(RoundedCornerShape(8.dp)).clickable(onClick = onTest))
        SetupButton("Sign this phone out of Tailscale", false, Modifier.padding(top = 8.dp).fillMaxWidth()
            .clip(RoundedCornerShape(8.dp)).clickable(onClick = onSignOut))
        if (s.log.isNotEmpty()) SelectionContainer {
            Text(s.log, Modifier.padding(top = 16.dp), color = dim, fontSize = 11.sp, lineHeight = 15.sp, fontFamily = FontFamily.Monospace)
        }
    }
}
