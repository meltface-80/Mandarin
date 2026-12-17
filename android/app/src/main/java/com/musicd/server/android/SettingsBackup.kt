package com.musicd.server.android

import android.app.Activity
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.BackupEntry
import com.musicd.server.client.BackupSettings
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.SettingsKept
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.Date

/*
 * Settings → Backup & restore natively (the group T of old/plan-android-native.md, T9; bug list item 92; one whole backup
 * since item 553), as the page's (docs/specs/screens.json, settings-backup; settings-backup.js): Back up every day, off
 * until switched on, and while on its time of day and its folder, each kept on the server as it is changed; Back up now,
 * the whole of it with this screen's settings and the app's; Restore, every backup the server keeps and its copies of the
 * database, newest first, each with Restore… (all it holds, asked first; a sealed one, made before item 553, asks its
 * passphrase, then Restore now), Download (a backup, saved to this phone, not a copy) and Delete (asked first). A restore
 * is made beside the app's lane of changes (ServerWrites, item 85), and once the server is back from its restart the app
 * starts again on what was restored, as the page reloads.
 */

/** The server's backups, its schedule and its copies of the database: kept as last read (item 198). */
private const val BACKUPS = "/api/backup"
private const val SCHEDULE = "/api/backup/schedule"

/** Settings' Backup & restore ([client]: the server's, [onBack]: back to Settings). */
@Composable
internal fun SettingsBackup(client: () -> ServerClient?, onBack: () -> Unit) {
    val context = LocalContext.current
    val activity = context as? MainActivity
    val scope = rememberCoroutineScope()
    // As last seen, then the server's (item 198): before, no switch and no backups until the server answered.
    var info by remember { mutableStateOf(SettingsKept.last(BACKUPS)) }
    var note by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var keeping by remember { mutableStateOf(false) }
    // The folder as typed, and whether it is being typed (the server's answer drawn into it only while it isn't).
    var dir by remember { mutableStateOf(BackupSettings.folder(info?.optJSONObject("schedule"))) }
    var typing by remember { mutableStateOf(false) }
    // A sealed backup's panel open (its key) and its passphrase; the question asked; the ⓘ's help.
    var open by remember { mutableStateOf<String?>(null) }
    var panelPass by remember { mutableStateOf("") }
    // Who is signed in, for Download's password asked again (item 642): none asked with no account.
    var who by remember { mutableStateOf<com.musicd.server.client.Account.Status?>(null) }
    var ask by remember { mutableStateOf<Pair<String, () -> Unit>?>(null) }
    var tip by remember { mutableStateOf<String?>(null) }
    val dates = remember { java.text.SimpleDateFormat(android.text.format.DateFormat.getBestDateTimePattern(java.util.Locale.getDefault(), "yMMMdhhmm"), java.util.Locale.getDefault()) }
    val date = { ms: Long -> dates.format(Date(ms)) }
    suspend fun load() {
        val c = client() ?: return
        withContext(Dispatchers.IO) { runCatching { c.getJson(BACKUPS) }.getOrNull() }?.let { info = it; if (!typing) dir = BackupSettings.folder(it.optJSONObject("schedule")) }
    }
    LaunchedEffect(Unit) {
        client()?.let { c -> who = withContext(Dispatchers.IO) { runCatching { com.musicd.server.client.Account(c).status() }.getOrNull() } }
        load()
    }
    LaunchedEffect(tip) { val t = tip ?: return@LaunchedEffect; delay(minOf(25_000L, 4_000L + t.split(Regex("\\s+")).size * 220L)); tip = null }
    // A restore or a delete asked first (the page's yes-or-no sheet), [yes] once answered so.
    fun askFirst(question: String, yes: () -> Unit) { ask = question to yes }

    // A change to the schedule kept (the page's saveSchedule): the server's answer drawn, or what is wrong with it said.
    fun keep(change: JSONObject) {
        val c = client() ?: return
        keeping = true
        val made = ServerWrites.write { c.post(SCHEDULE, change) }
        scope.launch {
            ServerWrites.await(made).onSuccess { j ->
                j.optJSONObject("schedule")?.let { s ->
                    info = JSONObject((info ?: JSONObject()).toString()).put("schedule", s)
                    if (!typing) dir = BackupSettings.folder(s)
                    note = BackupSettings.scheduled(s)
                }
            }.onFailure {
                setupToast(context, com.musicd.server.client.Failure.said(it, "Couldn't keep that"))
                if (!typing) dir = BackupSettings.folder(info?.optJSONObject("schedule"))
            }
            keeping = false
        }
    }
    fun keepDir() { if (dir.trim() != BackupSettings.folder(info?.optJSONObject("schedule"))) keep(JSONObject().put("dir", dir.trim())) }

    // A restore's answer (the page's finishRestore): this phone's screen settings and the app's put back, then
    // the app starts again on them, once the server is back from its restart where it restarts.
    fun finish(j: JSONObject) {
        if (!j.optBoolean("ok")) { busy = false; BackupSettings.restoreSaid(j)?.let { setupToast(context, it) }; return }
        j.optJSONObject("page")?.let { BackupPage.restore(it) }
        j.optJSONObject("app")?.let { a -> runCatching { AppBackup.import(context, a) }.getOrNull()?.let { j.put("app_result", it) } }
        val said = BackupSettings.restoreSaid(j)
        scope.launch {
            if (j.optBoolean("restarting")) {
                note = "Restoring… Mandarin is restarting with the restored settings. The app starts again when it's back." + (said?.let { " $it" } ?: "")
                val c = client()
                var wasDown = false
                while (c != null) {
                    delay(1_000)
                    val up = withContext(Dispatchers.IO) { runCatching { c.getJson("/api/health") }.isSuccess }
                    if (up && wasDown) break
                    if (!up) wasDown = true
                }
            } else { said?.let { setupToast(context, it) }; delay(if (said != null) 2_500 else 300) }
            (context as? Activity)?.recreate()
        }
    }
    // A restore made beside the lane ([made]: the call; item 390: a long one held every change after it), its answer finished here.
    fun restoreAside(made: () -> JSONObject) {
        busy = true; open = null
        val f = ServerWrites.aside { runCatching(made).getOrElse { JSONObject().put("ok", false).put("error", com.musicd.server.client.Failure.said(it, "Restore failed")) } }
        scope.launch { ServerWrites.await(f).onSuccess(::finish).onFailure { busy = false; setupToast(context, "Couldn't reach the server") } }
    }
    // A restore of all [b] holds made beside the lane (item 390: a long one held every change after it), asked first; a sealed
    // one's passphrase asked before that, in its panel.
    fun restore(b: BackupEntry) {
        if (b.sealed && open != keyOf(b)) { open = keyOf(b); panelPass = ""; return }
        askFirst(BackupSettings.restoreQuestion(b, date)) {
            val p = if (b.sealed) panelPass else ""
            val c = client() ?: return@askFirst
            restoreAside { c.post("/api/backup/restore/" + Uri.encode(b.id), if (p.isNotEmpty()) JSONObject().put("passphrase", p) else JSONObject(), 600_000) }
        }
    }

    Box(Modifier.fillMaxSize()) {
        SettingsFrame {
            SettingsHead(Modifier.parity("settings-backup.back", Contract.label("settings-backup.back")).clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back,
                "Backup & restore", Modifier.parity("settings-backup.heading"))
            Block {
                val sch = info?.optJSONObject("schedule")
                val on = sch?.optBoolean("on") == true
                SetupRow("Back up every day", Modifier.parity("settings-backup.title"),
                    Modifier.parity("settings-backup.info", Contract.label("settings-backup.info", 0, "Back up every day")).clickable { tip = BackupSettings.BACKUP_INFO }) {
                    Toggle(on, Modifier.parity("settings-backup.auto", Contract.label("settings-backup.auto")).clickable(enabled = sch != null && !keeping) {
                        keep(JSONObject().put("on", !on))
                    }, known = sch != null)
                }
                // While it is on (.backup-when): its time of day and its folder, their names in a column of their own.
                if (on) Row(Modifier.padding(top = 10.dp, bottom = 4.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    val at = sch?.optString("at").orEmpty().ifEmpty { "03:00" }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.height(37.dp), contentAlignment = Alignment.CenterStart) {
                            Text("At", Modifier.parity("settings-backup.at-name"), color = paletteColor(Palette.TEXT_DIM), fontSize = 13.5.sp, lineHeight = 18.sp)
                        }
                        Box(Modifier.height(34.dp), contentAlignment = Alignment.CenterStart) {
                            Text("In the folder", Modifier.parity("settings-backup.dir-name"), color = paletteColor(Palette.TEXT_DIM), fontSize = 13.5.sp, lineHeight = 18.sp)
                        }
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        TimeBox(at, Modifier.parity("settings-backup.at", Contract.label("settings-backup.at")).clickable(enabled = !keeping) {
                            pickTime(context, at) { t -> keep(JSONObject().put("at", t)) }
                        })
                        BasicTextField(dir, { dir = it }, Modifier.parity("settings-backup.dir", Contract.label("settings-backup.dir")).fillMaxWidth()
                            .onFocusChanged { typing = it.isFocused; if (!it.isFocused) keepDir() }, singleLine = true,
                            textStyle = PASS_STYLE.copy(color = paletteColor(Palette.TEXT)), cursorBrush = SolidColor(paletteColor(Palette.ACCENT)),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { keepDir() }),
                            decorationBox = { inner -> FieldBox(dir.isEmpty(), "Mandarin's data folder", inner) })
                    }
                }
                Row(Modifier.padding(top = 12.dp)) {
                    SetupButton("Back up now", busy, Modifier.parity("settings-backup.to-server", Contract.label("settings-backup.to-server")).clickable(enabled = !busy) {
                        val c = client() ?: return@clickable
                        busy = true; note = "Backing up…"
                        scope.launch {
                            // The whole of it on the server, with this screen's settings and the app's (the page sends its own).
                            val body = JSONObject().put("page", BackupPage.ask()).put("app", AppBackup.export(context))
                            val r = withContext(Dispatchers.IO) { runCatching { c.post("/api/backup/save", body, 600_000) } }
                            busy = false
                            r.onSuccess { j -> val b = j.optJSONObject("backup"); note = BackupSettings.backedUp(b?.optLong("bytes") ?: 0, b?.optLong("created") ?: 0, date); load() }
                                .onFailure { note = ""; setupToast(context, com.musicd.server.client.Failure.said(it, "Backup failed")) }
                        }
                    })
                }
                if (note.isNotEmpty()) Text(note, Modifier.parity("settings-backup.note").padding(top = 6.dp), color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, lineHeight = 17.4.sp)
            }
            Block {
                BackupTitle("Restore", Modifier.parity("settings-backup.info", Contract.label("settings-backup.info", 0, "Restore")).clickable { tip = BackupSettings.RESTORE_INFO })
                val list = BackupSettings.list(info)
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (info != null && list.isEmpty()) Text(BackupSettings.EMPTY, Modifier.parity("settings-backup.empty").padding(top = 6.dp), color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, lineHeight = 17.4.sp)
                    for (b in list) BackupItem(b, date, open == keyOf(b) || open == DL + keyOf(b), busy,
                        onRestore = { restore(b) },
                        // With an account, its password first, in the card's panel (item 642).
                        onDownload = {
                            if (who?.setupRequired == true) download(activity, context, b, scope)
                            else { open = if (open == DL + keyOf(b)) null else DL + keyOf(b); panelPass = "" }
                        },
                        onDelete = {
                            askFirst(BackupSettings.deleteQuestion(b, date)) {
                                scope.launch {
                                    withContext(Dispatchers.IO) { runCatching { client()?.deleteBackup(b.id) } }
                                    load()
                                }
                            }
                        }) {
                        if (open == DL + keyOf(b)) {
                            BasicTextField(panelPass, { panelPass = it }, Modifier.parity("settings-backup.download-pass", Contract.label("settings-backup.download-pass")).padding(bottom = 10.dp).fillMaxWidth(),
                                singleLine = true, textStyle = PASS_STYLE.copy(color = paletteColor(Palette.TEXT)), cursorBrush = SolidColor(paletteColor(Palette.ACCENT)),
                                visualTransformation = PASS_HIDDEN, keyboardOptions = PASS_KEYS, decorationBox = { inner -> FieldBox(panelPass.isEmpty(), "Your password", inner) })
                            SetupButton("Download now", busy, Modifier.parity("settings-backup.download-go", Contract.label("settings-backup.download-go")).clickable(enabled = !busy) {
                                val c = client() ?: return@clickable
                                busy = true
                                scope.launch {
                                    val r = withContext(Dispatchers.IO) { runCatching { com.musicd.server.client.Account(c).reauth(who?.username.orEmpty(), panelPass) } }
                                    busy = false
                                    r.onSuccess { open = null; panelPass = ""; download(activity, context, b, scope) }
                                        .onFailure { setupToast(context, com.musicd.server.client.Failure.said(it, "Couldn't check the password")) }
                                }
                            })
                        } else {
                            BasicTextField(panelPass, { panelPass = it }, Modifier.parity("settings-backup.restore-pass", Contract.label("settings-backup.restore-pass")).padding(bottom = 10.dp).fillMaxWidth(),
                                singleLine = true, textStyle = PASS_STYLE.copy(color = paletteColor(Palette.TEXT)), cursorBrush = SolidColor(paletteColor(Palette.ACCENT)),
                                visualTransformation = PASS_HIDDEN, keyboardOptions = PASS_KEYS, decorationBox = { inner -> FieldBox(panelPass.isEmpty(), BackupSettings.SEALED, inner) })
                            SetupButton("Restore now", busy, Modifier.parity("settings-backup.go", Contract.label("settings-backup.go")).clickable(enabled = !busy) { restore(b) })
                        }
                    }
                }
            }
        }
        ask?.let { (q, yes) -> ConfirmDialog(q) { ok -> ask = null; if (ok) yes() } }
        tip?.let { InfoTip(it, Modifier.parity("settings-backup.info")) }
    }
}

private fun keyOf(b: BackupEntry) = b.where + ":" + b.id

/** A card's panel open for Download's password (item 642), beside its key. */
private const val DL = "download:"

/**
 * One backup's card: what, when and the rest, Restore… (a sealed one's passphrase and Restore now under it while open),
 * Download (a backup, not a copy of the database: item 410) and Delete; a copy says what it holds.
 */
@Composable
private fun BackupItem(b: BackupEntry, date: (Long) -> String, opened: Boolean, busy: Boolean, onRestore: () -> Unit, onDownload: () -> Unit, onDelete: () -> Unit,
                       panel: @Composable () -> Unit) {
    BackupCard(BackupSettings.title(b, date), BackupSettings.meta(b, date), if (b.isCopy) BackupSettings.COPY_PARTS else null, actions = {
        SetupButton("Restore…", busy, Modifier.parity("settings-backup.restore", Contract.label("settings-backup.restore")).clickable(enabled = !busy, onClick = onRestore))
        if (!b.isCopy) SetupButton("Download", false, Modifier.parity("settings-backup.download", Contract.label("settings-backup.download")).clickable(onClick = onDownload))
        SetupButton("Delete", busy, Modifier.parity("settings-backup.delete", Contract.label("settings-backup.delete")).clickable(enabled = !busy, onClick = onDelete))
    }, panel = if (opened) panel else null)
}

/** One of the server's backups saved to this phone, where you choose (Android's "save as"). */
private fun download(activity: MainActivity?, context: android.content.Context, b: BackupEntry, scope: kotlinx.coroutines.CoroutineScope) {
    val a = activity ?: return
    a.chooseBackupFile(AppBackup.fileName()) { uri ->
        if (uri == null) return@chooseBackupFile
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { AppBackup.download(context, b.id, uri) }.getOrElse { JSONObject().put("ok", false).put("error", it.message) } }
            setupToast(context, if (r.optBoolean("ok")) "Saved: " + BackupSettings.bytes(r.optLong("bytes")) else r.optString("error").ifEmpty { "Couldn't save the backup" })
        }
    }
}

/** A block's title with its ⓘ (.settings-block-title): 13 in 700, spaced, in capitals, faint, the ⓘ's 32 beside it; 10 under it. */
@Composable
private fun BackupTitle(text: String, info: Modifier) {
    Row(Modifier.padding(bottom = 10.dp).heightIn(min = 32.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text.uppercase(), Modifier.parity("settings-backup.title"), color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp,
            fontWeight = FontWeight.W700, letterSpacing = 0.06.em)
        Box(info.size(32.dp).padding(start = 4.dp), contentAlignment = Alignment.Center) { Text("ⓘ", color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 13.sp) }
    }
}

/** A field's look (.settings-token-input): 34 tall, 8 round on the raised ground, 10 in, its [hint] faint while [empty]. */
@Composable
private fun FieldBox(empty: Boolean, hint: String, inner: @Composable () -> Unit) {
    val shape = RoundedCornerShape(8.dp)
    Box(Modifier.fillMaxWidth().height(34.dp).clip(shape).background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, paletteColor(Palette.BORDER), shape).padding(horizontal = 10.dp),
        contentAlignment = Alignment.CenterStart) {
        if (empty) Text(hint, color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1)
        inner()
    }
}
