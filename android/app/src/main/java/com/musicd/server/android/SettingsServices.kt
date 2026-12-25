package com.musicd.server.android

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.DefaultService
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ServiceAccount
import com.musicd.server.client.ServiceSettings
import com.musicd.server.client.SettingsKept
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.text.DateFormat
import java.util.Date
import androidx.compose.material3.Icon
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import com.musicd.server.client.SettingsRow

/*
 * Settings → Services natively (the group T of old/plan-android-native.md, T4; bug list item 87), as the page's
 * (docs/specs/screens.json, settings-services; settings-services.js paintQobuz and paintTidal; style.css #qobuz-signed,
 * .settings-token-input, .tidal-auth-pending): Qobuz and Tidal, each under its title with its ⓘ. Signed out, Qobuz's email
 * and password and Sign in, Tidal's Sign in on tidal.com, which opens tidal.com with a code to type there, and is waited for
 * (asked again every two seconds) until it lands. Signed in, the stream quality, the favourites in the library on or off,
 * Update library now, Sign out, and what the library holds of the service, asked again while it is being brought in.
 * Each change is made on the app's lane of changes to what Home shows (ServerWrites, item 85). Services itself is a list:
 * Qobuz and Tidal a row each, each opening its own page (item 449).
 */


/**
 * Settings' Services ([onBack]: back to Settings, [onOpen]: a service's own page): Qobuz, Tidal and Spotify, a row
 * each (items 449, 497, 586); under them the default service with its ⓘ (item 522, [DefaultServiceBlock]).
 */
@Composable
internal fun SettingsServices(client: () -> ServerClient?, onBack: () -> Unit, onOpen: (String) -> Unit) {
    var info by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(info) { val t = info ?: return@LaunchedEffect; delay(minOf(25_000L, 4_000L + t.split(Regex("\\s+")).size * 220L)); info = null }
    Box(Modifier.fillMaxSize()) {
        SettingsFrame {
            SettingsHead(Modifier.parity("settings-services.back", Contract.label("settings-services.back")).clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back,
                "Services", Modifier.parity("settings-services.heading"))
            Column(Modifier.padding(horizontal = 4.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                val qobuz = com.musicd.server.client.SettingsRow("qobuz", "Qobuz")
                SettingsNavRow(qobuz, Modifier.parity("settings-services.qobuz", Contract.label("settings-services.qobuz")).clip(RoundedCornerShape(10.dp)).clickable { onOpen(qobuz.pane) })
                val tidal = com.musicd.server.client.SettingsRow("tidal", "Tidal")
                SettingsNavRow(tidal, Modifier.parity("settings-services.tidal", Contract.label("settings-services.tidal")).clip(RoundedCornerShape(10.dp)).clickable { onOpen(tidal.pane) })
                val spotify = com.musicd.server.client.SettingsRow("spotify", "Spotify")
                SettingsNavRow(spotify, Modifier.parity("settings-services.spotify", Contract.label("settings-services.spotify")).clip(RoundedCornerShape(10.dp)).clickable { onOpen(spotify.pane) })
            }
            SettingsDivider(18, 18)
            DefaultServiceBlock(client) { info = it }
        }
        info?.let { InfoTip(it, Modifier.parity("settings-services.default-info")) }
    }
}

/**
 * The default service (item 522; settings-default-service.js): the service whose albums an artist's page shows after the
 * library's, None or one the server offers (one not signed in saying so), read as Services opens; a choice saved, or what
 * went wrong said and the server's read again.
 */
@Composable
private fun DefaultServiceBlock(client: () -> ServerClient?, info: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var d by remember { mutableStateOf(SettingsKept.last(DefaultService.PATH) { DefaultService.parse(it) } ?: DefaultService.parse(JSONObject())) }
    suspend fun load() { val c = client() ?: return; withContext(Dispatchers.IO) { runCatching { c.defaultService() }.getOrNull() }?.let { d = it } }
    LaunchedEffect(Unit) { load() }
    fun save(service: String) {
        val c = client() ?: return
        d = d.copy(service = service)
        scope.launch {
            withContext(Dispatchers.IO) { runCatching { c.saveDefaultService(service) } }
                .onSuccess { d = it }.onFailure { setupToast(context, com.musicd.server.client.Failure.said(it, "Couldn't save")); load() }
        }
    }
    val name = "Default service"
    Block {
        SetupRow(name, Modifier.parity("settings-services.default-name"), Modifier.parity("settings-services.default-info", Contract.label("settings-services.default-info", 0, name)).clickable { info(DefaultService.INFO) }) {
            SelectBox(choiceWords(d.choices, d.service), d.choices, null, Modifier.parity("settings-services.default", Contract.label("settings-services.default")).clickable {
                pickChoice(context, d.choices, d.service) { v -> save(v) }
            })
        }
    }
}

/** One service's own page ([service]: "qobuz" or "tidal"; [onBack]: back to Services), as the page's (item 449). */
@Composable
internal fun SettingsService(service: String, client: () -> ServerClient?, onBack: () -> Unit) {
    var info by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(info) { val t = info ?: return@LaunchedEffect; delay(minOf(25_000L, 4_000L + t.split(Regex("\\s+")).size * 220L)); info = null }
    Box(Modifier.fillMaxSize()) {
        SettingsFrame {
            SettingsHead(Modifier.parity("settings-service.back", Contract.label("settings-service.back")).clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back,
                ServiceSettings.name(service), Modifier.parity("settings-service.heading"))
            Block { ServiceBlock(service, client) { info = it } }
        }
        info?.let { InfoTip(it, Modifier.parity("settings-service.info")) }
    }
}

/** One service's block: its title and ⓘ, then signed out or signed in as the server says ([service]: "qobuz" or "tidal"). */
@Composable
private fun ServiceBlock(service: String, client: () -> ServerClient?, info: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val tidal = service == "tidal"
    val name = ServiceSettings.name(service)
    val dates = remember { DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT) }
    // As last seen, then the server's (item 198): before, the service's name alone until the server answered.
    var account by remember { mutableStateOf(keptSetting(service)?.let { j -> runCatching { ServiceSettings.parse(service, j, { dates.format(Date(it)) }) }.getOrNull() }) }
    var busy by remember { mutableStateOf(false) }
    var updating by remember { mutableStateOf(false) }
    var said by remember { mutableStateOf<String?>(null) }
    fun show(j: JSONObject) { account = ServiceSettings.parse(service, j, { dates.format(Date(it)) }); said = null }
    suspend fun load() { readSetting(client, service)?.let(::show) }
    // Asked again while a Tidal sign-in is waited for, or the library is being brought in (the page's two and four seconds).
    LaunchedEffect(Unit) { while (true) { untilOnScreen(); load(); delay(if (account?.again == true) (if (tidal) 2_000L else 4_000L) else 30_000L) } }
    // A change to the account, made on the lane: its answer shown, or what went wrong said and the account read again.
    fun change(path: String, body: JSONObject = JSONObject(), timeout: Int = 20_000, done: (JSONObject) -> Unit = ::show) {
        val c = client() ?: return
        val call = { c.post("/api/settings/$service$path", body, timeout).also { j -> j.optString("error").takeIf { it.isNotEmpty() }?.let { throw IllegalStateException(it) } } }
        // Update library now runs for minutes: beside the lane, so a change asked meanwhile (a device's switch) isn't held (item 390).
        val made = if (timeout > ServerWrites.LANE_MOST) ServerWrites.aside(call) else ServerWrites.write(call)
        scope.launch {
            ServerWrites.await(made).onSuccess(done).onFailure { busy = false; updating = false; said = null; setupToast(context, com.musicd.server.client.Failure.said(it, "Couldn't reach the server")); load() }
        }
    }
    val a = account
    ServiceTitle("Account", Modifier.parity("settings-service.title"),
        Modifier.parity("settings-service.info", Contract.label("settings-service.info", 0, "Account")).clickable { info(if (tidal) ServiceSettings.TIDAL_INFO else ServiceSettings.QOBUZ_INFO) })
    if (a == null) return
    if (!a.connected) {
        if (!tidal) {
            var email by remember { mutableStateOf("") }
            var password by remember { mutableStateOf("") }
            fun signIn() {
                if (busy) return
                if (email.isBlank() || password.isEmpty()) { setupToast(context, "Your Qobuz email and password"); return }
                busy = true; said = "Signing in…"
                change("/signin", JSONObject().put("username", email.trim()).put("password", password), 60_000) { j -> busy = false; password = ""; setupToast(context, "Signed in to Qobuz"); show(j) }
            }
            val field = TextStyle(color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 18.sp)
            BasicTextField(email, { email = it }, Modifier.parity("settings-service.email", Contract.label("settings-service.email")).fillMaxWidth(), singleLine = true, textStyle = field,
                cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                decorationBox = { inner -> FieldBox(email.isEmpty(), "Qobuz email", inner) })
            BasicTextField(password, { password = it }, Modifier.parity("settings-service.password", Contract.label("settings-service.password")).padding(top = 8.dp).fillMaxWidth(), singleLine = true,
                textStyle = field, cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Go), keyboardActions = KeyboardActions(onGo = { signIn() }),
                decorationBox = { inner -> FieldBox(password.isEmpty(), "Password", inner) })
            SetupButton("Sign in", busy, Modifier.parity("settings-service.signin", Contract.label("settings-service.signin")).padding(top = 8.dp).clickable(enabled = !busy) { signIn() })
        } else if (a.pendingUrl.isNullOrEmpty()) {
            SetupButton("Sign in on tidal.com", busy, Modifier.parity("settings-service.signin", Contract.label("settings-service.signin", 1)).clickable(enabled = !busy) {
                busy = true
                // For hi-res (item 561): Tidal's sign-in opened, its address afterwards pasted back below.
                change("/signin", JSONObject().put("hires", true)) { j -> busy = false; show(j); account?.pendingUrl?.let { open(context, it) } }
            })
        } else {
            // The sign-in under way (.tidal-auth-pending): the note, the link to open, where to paste the address Tidal shows
            // after it, Done and Cancel (item 561).
            val url = a.pendingUrl.orEmpty()
            var pasted by remember { mutableStateOf("") }
            fun done() {
                if (busy) return
                if (pasted.isBlank()) { setupToast(context, "Paste the address Tidal showed after signing in"); return }
                busy = true
                change("/signin", JSONObject().put("url", pasted.trim()), 30_000) { j -> busy = false; pasted = ""; show(j) }
            }
            val box = RoundedCornerShape(10.dp)
            Column(Modifier.padding(top = 16.dp, bottom = 10.dp).fillMaxWidth().clip(box).background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, paletteColor(Palette.BORDER), box).padding(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(ServiceSettings.TIDAL_NOTE, Modifier.parity("settings-service.tidal-note").fillMaxWidth(), color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, lineHeight = 17.4.sp)
                Text(a.linkText, Modifier.parity("settings-service.tidal-link", Contract.label("settings-service.tidal-link", 0, a.linkText)).clickable { open(context, url) },
                    color = paletteColor(Palette.ACCENT_TEXT), fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.W600, textDecoration = TextDecoration.Underline, textAlign = TextAlign.Center)
                BasicTextField(pasted, { pasted = it }, Modifier.parity("settings-service.tidal-paste", Contract.label("settings-service.tidal-paste")).fillMaxWidth(), singleLine = true,
                    textStyle = TextStyle(color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 18.sp), cursorBrush = SolidColor(paletteColor(Palette.ACCENT)),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { done() }),
                    decorationBox = { inner -> FieldBox(pasted.isEmpty(), "https://tidal.com/android/login/auth?code=…", inner) })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SetupButton("Done", busy, Modifier.parity("settings-service.tidal-done", Contract.label("settings-service.tidal-done")).clickable(enabled = !busy) { done() })
                    SetupButton("Cancel", false, Modifier.parity("settings-service.tidal-cancel", Contract.label("settings-service.tidal-cancel")).clickable { change("/signin/cancel") { scope.launch { load() } } })
                }
            }
        }
        val status = said ?: a.status
        if (status.isNotEmpty()) StatusLine(status, Modifier.parity("settings-service.status").padding(top = if (tidal && a.pendingUrl != null) 0.dp else 4.dp))
        return
    }
    StatusLine(a.status, Modifier.parity("settings-service.status"))
    Column(Modifier.padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        val qualityName = "Stream quality"
        ServiceRow(qualityName, Modifier.parity("settings-service.info", Contract.label("settings-service.info", 0, qualityName))
            .clickable { info(if (tidal) ServiceSettings.TIDAL_QUALITY_INFO else ServiceSettings.QOBUZ_QUALITY_INFO) }) {
            val choices = ServiceSettings.qualities(service)
            SelectBox(choiceWords(choices, a.quality), choices, null, Modifier.parity("settings-service.quality", Contract.label("settings-service.quality", 0, name)).clickable {
                pickChoice(context, choices, a.quality) { v -> account = a.copy(quality = v); change("", JSONObject().put("quality", v)) }
            }, width = 187.5.dp)
        }
        val importName = ServiceSettings.importName(service)
        ServiceRow(importName, Modifier.parity("settings-service.info", Contract.label("settings-service.info", 0, importName))
            .clickable { info(if (tidal) ServiceSettings.TIDAL_IMPORT_INFO else ServiceSettings.QOBUZ_IMPORT_INFO) }) {
            Toggle(a.import, Modifier.parity("settings-service.import", Contract.label("settings-service.import", if (tidal) 1 else 0)).clickable {
                val on = !a.import
                account = a.copy(import = on)
                // The walls and Home read afresh as each opens: the albums are in or out.
                change("", JSONObject().put("import", on)) { j -> show(j); HomeKept.reset() }
            })
        }
    }
    Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        if (a.import) SetupButton("Update library now", updating, Modifier.parity("settings-service.update", Contract.label("settings-service.update")).clickable(enabled = !updating) {
            updating = true; said = null
            account = a.copy(importStatus = ServiceSettings.importing(service))
            change("/import", timeout = 600_000) { j -> updating = false; setupToast(context, ServiceSettings.updated(service, j)); scope.launch { load() } }
        })
        SetupButton("Sign out", busy, Modifier.parity("settings-service.signout", Contract.label("settings-service.signout")).clickable(enabled = !busy) {
            busy = true
            change("/signout") { busy = false; setupToast(context, "Signed out of $name"); scope.launch { load() } }
        })
    }
    StatusLine(a.importStatus, Modifier.parity("settings-service.import-status").padding(top = 4.dp))
}

/** A block's title with its ⓘ (.settings-block-title): 13 in 700, spaced, in capitals, faint, the ⓘ's 32 beside it; 10 under it. */
@Composable
internal fun ServiceTitle(text: String, modifier: Modifier, info: Modifier) {
    Row(Modifier.padding(bottom = 10.dp).heightIn(min = 32.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text.uppercase(), modifier, color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, letterSpacing = 0.06.em)
        Box(info.size(32.dp).padding(start = 4.dp), contentAlignment = Alignment.Center) { Text("ⓘ", color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 13.sp) }
    }
}

/**
 * A signed-in row (#qobuz-signed .settings-row): 44 tall at least, its name in 16 with its ⓘ after it, the ⓘ on the next
 * line where the name leaves it no room (as the page's inline one goes), [control] on the right, 16 from them.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ServiceRow(name: String, info: Modifier, control: @Composable () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        FlowRow(Modifier.weight(1f), itemVerticalAlignment = Alignment.CenterVertically) {
            Text(name, Modifier.parity("settings-service.name"), color = paletteColor(Palette.TEXT), fontSize = 16.sp, lineHeight = 22.sp)
            Box(info.size(32.dp).padding(start = 4.dp), contentAlignment = Alignment.Center) { Text("ⓘ", color = paletteColor(Palette.TEXT_FAINT), fontSize = 16.sp, lineHeight = 16.sp) }
        }
        control()
    }
}

/** What is said of the account (.settings-token-status): 11 dim. */
@Composable
internal fun StatusLine(text: String, modifier: Modifier) {
    Text(text, modifier, color = paletteColor(Palette.TEXT_DIM), fontSize = 11.sp, lineHeight = 15.sp)
}

/** A field's ground (.settings-token-input): 34 tall, 8 round on the raised ground, 10 and 7 in, its [hint] faint while empty. */
@Composable
internal fun FieldBox(empty: Boolean, hint: String, inner: @Composable () -> Unit) {
    val shape = RoundedCornerShape(8.dp)
    Box(Modifier.fillMaxWidth().height(34.dp).clip(shape).background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, paletteColor(Palette.BORDER), shape).padding(horizontal = 10.dp),
        contentAlignment = Alignment.CenterStart) {
        if (empty) Text(hint, color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1)
        inner()
    }
}

private fun open(context: android.content.Context, url: String) { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } }

/** A service's row (#settings-overlay .settings-nav-item): 13 and 12 in, its 22 brass icon, 14 on, its name in 15/500. */
@Composable
private fun SettingsNavRow(row: SettingsRow, modifier: Modifier) {
    Row(modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Icon(painterResource(R.drawable.st_services), contentDescription = null, tint = paletteColor(Palette.ACCENT), modifier = Modifier.size(22.dp))
        Text(row.title, Modifier.weight(1f), color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 18.75.sp, fontWeight = FontWeight.W500, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
