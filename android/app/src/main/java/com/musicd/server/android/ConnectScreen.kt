package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerAddress

/*
 * The setup screen (ConnectActivity) in Mandarin's own look (item 606): the app's graphite and brass, its serif title,
 * and Settings' own fields and buttons (FieldBox, PrimaryButton, SetupButton), not Android's plain widgets. The app's
 * alone, so the shell's (docs/specs/screens.json), not a screen of the contract: the page has no such screen. The port,
 * the address (left empty, the server is looked for on the Wi-Fi), the away address; Connect; the servers found, a
 * button each; Sign in to Tailscale, away with the phone's own not signed in (item 607); and, under a rule, Use
 * offline: the music on this phone with no server.
 */

/** What the setup screen shows and has typed into it (ConnectActivity's, which acts on it). */
internal class ConnectState {
    var port by mutableStateOf("")
    var host by mutableStateOf("")
    var away by mutableStateOf("")
    var status by mutableStateOf("")
    var busy by mutableStateOf(false)
    /** Away, and the phone not signed in to its own Tailscale (item 607): Sign in to Tailscale is offered. */
    var tailscale by mutableStateOf(false)
    val found = mutableStateListOf<ServerAddress>()
}

/**
 * The setup screen: [onConnect] to the server typed or looked for, [onFound] one of those found, [onTailscale] the
 * phone's own Tailscale to sign in to (away, item 607), [onOffline] the phone's music.
 */
@Composable
internal fun ConnectScreen(s: ConnectState, onConnect: () -> Unit, onFound: (ServerAddress) -> Unit, onTailscale: () -> Unit, onOffline: () -> Unit) {
    val dim = paletteColor(Palette.TEXT_DIM)
    val name = TextStyle(color = dim, fontSize = 12.5.sp, lineHeight = 16.sp, fontWeight = FontWeight.W600)
    val faint = TextStyle(color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, lineHeight = 16.sp)
    val named = Modifier.padding(top = 18.dp, bottom = 6.dp)
    val hinted = Modifier.padding(top = 6.dp)
    val typed = TextStyle(color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 18.sp)
    Box(Modifier.fillMaxSize().background(paletteColor(Palette.BG)).systemBarsPadding().imePadding()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(start = 20.dp, top = 28.dp, end = 20.dp, bottom = 24.dp)) {
            Text("Mandarin", color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 34.sp, lineHeight = 40.sp)
            Text("Connect to your Mandarin server, or play the music on this phone.", Modifier.padding(top = 8.dp), color = dim, fontSize = 14.sp, lineHeight = 20.sp)

            Text("Port", named, style = name)
            BasicTextField(s.port, { v -> s.port = v.filter(Char::isDigit) }, Modifier.fillMaxWidth(), singleLine = true, textStyle = typed,
                cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Next),
                decorationBox = { inner -> FieldBox(s.port.isEmpty(), "${ServerAddress.DEFAULT_PORT}", inner) })
            Text("Address", named, style = name)
            BasicTextField(s.host, { s.host = it }, Modifier.fillMaxWidth(), singleLine = true, textStyle = typed,
                cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next),
                decorationBox = { inner -> FieldBox(s.host.isEmpty(), "Looked for on your Wi-Fi when left empty", inner) })
            Text("Away from home", named, style = name)
            BasicTextField(s.away, { s.away = it }, Modifier.fillMaxWidth(), singleLine = true, textStyle = typed,
                cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go), keyboardActions = KeyboardActions(onGo = { onConnect() }),
                decorationBox = { inner -> FieldBox(s.away.isEmpty(), "Found by itself when the server has Tailscale", inner) })
            Text("The server's Tailscale address, e.g. 100.101.102.103 or musicd.tail1234.ts.net. Off your Wi-Fi, Connect reaches it over this phone's own Tailscale.",
                hinted, style = faint)

            PrimaryButton(if (s.busy) "Connecting…" else "Connect", !s.busy,
                Modifier.padding(top = 20.dp).fillMaxWidth()
                    .clip(RoundedCornerShape(999.dp)).clickable(enabled = !s.busy, onClick = onConnect))
            if (s.status.isNotEmpty()) Text(s.status, Modifier.padding(top = 14.dp), color = dim, fontSize = 13.sp, lineHeight = 18.sp)
            if (s.tailscale) SetupButton("Sign in to Tailscale", false, Modifier.padding(top = 12.dp).fillMaxWidth()
                .clip(RoundedCornerShape(8.dp)).clickable(onClick = onTailscale))
            for (a in s.found)
                SetupButton(a.toString(), s.busy, Modifier.padding(top = 8.dp).fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp)).clickable(enabled = !s.busy) { onFound(a) })

            SettingsDivider(above = 26, below = 20)
            Text("No server here?", color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600)
            Text("Play the music on this phone now. To connect to your server later, switch Offline mode off in the menu.",
                hinted, style = faint)
            SetupButton("Use offline", false, Modifier.padding(top = 12.dp).fillMaxWidth()
                .clip(RoundedCornerShape(8.dp)).clickable(onClick = onOffline))
        }
    }
}
