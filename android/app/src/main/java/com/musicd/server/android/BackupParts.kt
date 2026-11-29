package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Palette
import com.musicd.server.client.ScreenPrefs
import org.json.JSONObject

/*
 * The pieces of Settings → Backup & restore (bug list item 92; SettingsBackup.kt draws the page with them), as the page
 * draws them (style.css .backup-item, .backup-restore, .backup-pass-in): a backup's card and its buttons, a sealed one's
 * passphrase field. And this phone's screen settings, the backup's "page" part under the page's own names ([BackupPage];
 * core ScreenPrefs, item 111), sent with Back up now as the page sends its own.
 */

/** This phone's screen settings for a backup, and put back from one, under the page's names so a browser's backup and the app's are one. */
internal object BackupPage {
    /** The screen settings and the room, as the page's backup part holds them. */
    fun ask(): JSONObject = ScreenPrefs.backup(NativeShell.prefs, NativeShell.zone)

    /** A backup's page part put back: the screen settings, and the room it names. */
    fun restore(page: JSONObject) {
        val (json, zone) = ScreenPrefs.restore(page, NativeShell.prefs)
        NativeShell.keepAll(json)
        NativeShell.keepZone(zone)
    }
}

/** What a passphrase field's text looks like, and how it is typed: 13, hidden, the phone's password keyboard. */
internal val PASS_STYLE = TextStyle(fontSize = 13.sp, lineHeight = 18.sp)
internal val PASS_KEYS = KeyboardOptions(keyboardType = KeyboardType.Password)
internal val PASS_HIDDEN = PasswordVisualTransformation()

/**
 * A backup's card (.backup-item): 12 round in its edge, 10 and 12 in; what it is in 16/700, then when and the rest in 13 dim,
 * then what a copy of the database holds ([parts]; none for a backup) in 12.5 dim.
 */
@Composable
internal fun BackupCard(title: String, meta: String, parts: String?, actions: @Composable () -> Unit, panel: (@Composable () -> Unit)?) {
    val shape = RoundedCornerShape(12.dp)
    Column(Modifier.fillMaxWidth().border(1.dp, paletteColor(Palette.BORDER), shape).padding(horizontal = 12.dp, vertical = 10.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, Modifier.parity("settings-backup.item-title"), color = paletteColor(Palette.TEXT), fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.W700)
            Text(meta, Modifier.parity("settings-backup.item-meta"), color = paletteColor(Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp)
            if (parts != null) Text(parts, Modifier.parity("settings-backup.item-parts"), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.5.sp, lineHeight = 16.875.sp)
        }
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) { actions() }
        panel?.let { RestorePanel(it) }
    }
}

/** A restore's panel (.backup-restore): 10 under a rule, 10 over it. */
@Composable
private fun RestorePanel(content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(top = 10.dp)) {
        Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.BORDER)))
        Column(Modifier.padding(top = 10.dp)) { content() }
    }
}
