package com.musicd.server.android

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient

/**
 * Settings, natively (the group T of old/plan-android-native.md, T1; bug list item 76): its tiles, one screen
 * (SettingsGrid.kt, item 670: the side menu's and Setup's with them), and every page it opens. [pane]: "home", or a page
 * the app draws ("account", in SettingsPanes.kt); [onAct]: a tile or power choice that isn't a page (settingsTap);
 * [onNav]: the row along the foot.
 */
@Composable
internal fun SettingsScreen(pane: String, client: () -> ServerClient?, onBack: () -> Unit, onOpen: (String) -> Unit, onAct: (String) -> Unit, onNav: (String) -> Unit) {
    BackHandler(onBack = onBack)
    when (pane) {
        "account" -> SettingsAccount(client, onBack)
        "playback" -> SettingsAudio(client, onBack)
        "backup" -> SettingsBackup(client, onBack)
        "system" -> SettingsUpdates(client, onBack)
        "streaming" -> SettingsServices(client, onBack, onOpen)
        "qobuz", "tidal" -> SettingsService(pane, client, onBack)
        "spotify" -> SettingsSpotify(client, onBack)
        "downloads" -> SettingsDownloads(client, onBack)
        "downloads-albums" -> SettingsDownloads(client, onBack, albums = true)   // its albums at once (item 110)
        "folders" -> SettingsFolders(client, onBack)
        "identify" -> SettingsScanner(client, onBack)
        "timemachine" -> SettingsTimeMachine(client, onBack)
        in SETUP_PANES -> SettingsSetupPane(pane, client, onBack)
        else -> SettingsHome(client, onBack, onOpen, onAct, onNav)
    }
}

/**
 * A Settings screen's ground (#settings-overlay > .settings-sheet): the raised colour over the whole screen, 20 in at
 * the sides, 14 at the top and 16 at the foot; its insides scrolled ([scroll]) unless they keep a foot of their own.
 */
@Composable
internal fun SettingsFrame(scroll: Boolean = true, content: @Composable ColumnScope.() -> Unit) {
    Box(Modifier.fillMaxSize().background(paletteColor(Palette.BG)).systemBarsPadding()) {
        Column(Modifier.fillMaxSize().let { if (scroll) it.verticalScroll(rememberScrollState()) else it }.padding(start = 20.dp, top = 14.dp, end = 20.dp, bottom = 16.dp), content = content)
    }
}


/** A rule between two blocks of a page (.settings-divider), and the room round it. */
@Composable
internal fun SettingsDivider(above: Int = 22, below: Int = 22) {
    Spacer(Modifier.height(above.dp))
    Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.BORDER)))
    Spacer(Modifier.height(below.dp))
}
