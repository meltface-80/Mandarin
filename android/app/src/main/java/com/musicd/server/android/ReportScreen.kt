package com.musicd.server.android

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Failure
import com.musicd.server.client.Contract
import com.musicd.server.client.ServerClient
import com.musicd.server.client.YearReport
import com.musicd.server.client.YearReports
import com.musicd.server.client.keepYearReport
import com.musicd.server.client.makeYearReport
import com.musicd.server.client.yearReport
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/*
 * The year in music (item 683), as the mock-up agreed: a report's seven cards one after another over the whole screen,
 * in its season's look (ReportLooks.kt: its ground, and its leaves, snow, petals or specks of light drifting across,
 * Christmas's lights, summer's sun). Bars along the top fill as each card shows (six seconds, then the next); tapping
 * the right of the screen goes on, the left back; Pause holds it; ✕ closes it. [id] a report kept, or none (0) for one
 * made now (Report, or Home's Stats tile), shown and not kept until Save at the top keeps it, no question asked (item
 * 718); a kept one's Save reads Saved. The summary card's Export video and Export PDF (item 720, ReportExport.kt) film
 * the report's own layer as it plays from the first card, or make each card a page, the controls hidden meanwhile and
 * how far it has got said over the foot, with Stop. The cards are ReportCards.kt's. The screens contract's `year-report`.
 */

/** A report, opened ([id]) or made now (0). */
@Composable
internal fun ReportScreen(id: Long, client: () -> ServerClient?, onBack: () -> Unit) {
    var report by remember { mutableStateOf<YearReport?>(null) }
    // What Save sends back to keep a report made now; none once kept, or for one opened kept.
    var unkept by remember { mutableStateOf<JSONObject?>(null) }
    var said by remember { mutableStateOf<String?>(if (id > 0) "Opening your report…" else "Making your report…") }
    BackHandler(onBack = onBack)
    LaunchedEffect(id) {
        val c = client() ?: run { said = "Not connected"; return@LaunchedEffect }
        val r = withContext(Dispatchers.IO) { runCatching { if (id > 0) c.yearReport(id) to null else c.makeYearReport() } }
        r.onSuccess { (made, body) -> report = made; unkept = body; said = null }.onFailure { e -> said = "Couldn't make the report: " + Failure.said(e, "no answer") }
    }
    val look = ReportLooks.of(report?.season ?: YearReports.CHRISTMAS)
    // The report's own layer (all but what's said of an export over it), filmed or made pages by an export (item 720).
    val layer = rememberGraphicsLayer()
    val context = LocalContext.current
    val density = LocalDensity.current
    val view = LocalView.current
    val scope = rememberCoroutineScope()
    var exporting by remember { mutableStateOf<ReportExportKind?>(null) }
    var run by remember { mutableIntStateOf(0) }
    var page by remember { mutableStateOf<Int?>(null) }
    var ended by remember { mutableStateOf(false) }
    var words by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(exporting) {
        val kind = exporting ?: return@LaunchedEffect
        val r = report ?: return@LaunchedEffect
        view.keepScreenOn = true
        try {
            val ok = if (kind == ReportExportKind.VIDEO) filmReport(context, layer, density, YearReports.videoName(r), { ended }) { words = it }
            else pageReport(context, layer, YearReports.pdfName(r), { page = it }) { words = it }
            val done = YearReports.exported(kind == ReportExportKind.VIDEO, ok)
            scope.launch { words = done; delay(3000); if (exporting == null && words == done) words = null }
        } finally {
            view.keepScreenOn = false
            page = null
            exporting = null
        }
    }
    fun export(kind: ReportExportKind) {
        if (exporting != null) return
        ended = false
        page = null
        words = null
        if (kind == ReportExportKind.VIDEO) run++
        exporting = kind
    }
    Box(Modifier.fillMaxSize()) {
        Box(Modifier.fillMaxSize().drawWithContent { layer.record { this@drawWithContent.drawContent() }; drawLayer(layer) }.background(ReportLooks.ground(look))) {
            SeasonFx(look, Modifier.fillMaxSize())
            val r = report
            if (r == null) {
                Text(said.orEmpty(), Modifier.parity("year-report.note").align(Alignment.Center).padding(24.dp), color = Color.White, fontSize = 16.sp, lineHeight = 22.sp,
                    textAlign = TextAlign.Center)
                Close(Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(12.dp), onBack)
            } else key(run) {
                Story(r, look, client, onBack, Shown(exporting != null, page, { ended = true }, ::export)) { Keep(unkept, client) { unkept = null } }
            }
        }
        words?.let { ReportExporting(it, if (exporting != null) ({ exporting = null; words = null }) else null, Modifier.align(Alignment.BottomCenter)) }
    }
}

/** How the story is shown: [exporting] (the controls hidden, the taps off), [page] the card held for a PDF's page, [ended] said once the last card has had its time, [export] the summary's Export buttons. */
private class Shown(val exporting: Boolean, val page: Int?, val ended: () -> Unit, val export: (ReportExportKind) -> Unit)

/** The cards, one at a time, the bars and the controls over them. */
@Composable
private fun Story(r: YearReport, look: ReportLook, client: () -> ServerClient?, onBack: () -> Unit, how: Shown, keep: @Composable () -> Unit) {
    val last = YearReports.CARDS.size - 1
    var at by remember { mutableIntStateOf(0) }
    var playing by remember { mutableStateOf(true) }
    val shown = remember { Animatable(0f) }
    val begun = remember { intArrayOf(-1) }
    val page = how.page
    val showing = page ?: at
    LaunchedEffect(at, playing, page) {
        // A new card starts its bar from nothing; Play after Pause goes on from where it was held; a card held for a
        // PDF's page waits.
        if (page != null) return@LaunchedEffect
        if (begun[0] != at) { shown.snapTo(0f); begun[0] = at }
        if (!playing) return@LaunchedEffect
        shown.animateTo(1f, tween(((1f - shown.value) * YearReports.CARD_MS).toInt(), easing = LinearEasing))
        if (at < last) at++ else { playing = false; how.ended() }
    }
    fun go(to: Int) { at = to.coerceIn(0, last); if (!playing) playing = true }
    Box(Modifier.fillMaxSize()) {
        // The taps either side first, so under the card: a button on it (Share card, Save) takes its own tap, and a
        // tap anywhere else falls through to them (item 684). Then the card, its parts rising in turn (ReportCards.kt).
        Row(Modifier.fillMaxSize().padding(top = 90.dp)) {
            Box(Modifier.parity("year-report.previous", Contract.label("year-report.previous")).weight(2f).fillMaxHeight().clickable(enabled = !how.exporting, indication = null,
                interactionSource = remember { MutableInteractionSource() }) { go(at - 1) })
            Box(Modifier.parity("year-report.next", Contract.label("year-report.next")).weight(3f).fillMaxHeight().clickable(enabled = !how.exporting, indication = null,
                interactionSource = remember { MutableInteractionSource() }) { if (at < last) go(at + 1) })
        }
        key(showing) { ReportCard(showing, r, look, client, if (how.exporting) null else how.export, Modifier.fillMaxSize().statusBarsPadding().padding(start = 24.dp, end = 24.dp, top = 96.dp, bottom = 40.dp)) }
        Column(Modifier.fillMaxWidth().statusBarsPadding().padding(start = 14.dp, end = 10.dp, top = 10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.parity("year-report.bars").fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                for (i in 0..last) {
                    val fill = when { i < showing -> 1f; i == showing -> if (page != null) 1f else shown.value; else -> 0f }
                    Box(Modifier.weight(1f).height(3.dp).clip(RoundedCornerShape(2.dp)).background(Color.White.copy(alpha = 0.25f))) {
                        if (fill > 0f) Box(Modifier.fillMaxWidth(fill).fillMaxHeight().background(Color.White))
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Mandarin · ${showing + 1} of ${last + 1}", Modifier.parity("year-report.count").weight(1f), color = Color.White.copy(alpha = 0.75f), fontSize = 13.sp,
                    lineHeight = 18.sp, maxLines = 1)
                // Hidden while the report is filmed or made pages: the film and the pages are the report alone.
                if (!how.exporting) {
                    keep()
                    val words = if (playing) "Pause" else "Play"
                    Box(Modifier.parity("year-report.pause", Contract.label("year-report.pause", if (playing) 0 else 1)).height(36.dp).clip(RoundedCornerShape(18.dp))
                        .background(Color.White.copy(alpha = 0.16f)).clickable { playing = !playing }.padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                        Text(words, color = Color.White, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600, maxLines = 1)
                    }
                    Close(Modifier, onBack)
                }
            }
        }
    }
}

/**
 * Save (item 718): a report made now kept as it was made, at once, no question; then, as for a report opened kept,
 * Saved, which does nothing. [body] what to send back, none once kept; [kept] said once it is.
 */
@Composable
private fun Keep(body: JSONObject?, client: () -> ServerClient?, kept: () -> Unit) {
    val scope = rememberCoroutineScope()
    var words by remember { mutableStateOf<String?>(null) }
    val saved = body == null
    Box(Modifier.parity("year-report.keep", Contract.label("year-report.keep", if (saved) 1 else 0)).height(36.dp).clip(RoundedCornerShape(18.dp))
        .background(if (saved) Color.White.copy(alpha = 0.10f) else Color.White).clickable(enabled = !saved && words == null) {
            val b = body ?: return@clickable
            val c = client() ?: return@clickable
            scope.launch {
                words = "Saving…"
                val ok = withContext(Dispatchers.IO) { runCatching { c.keepYearReport(b) }.isSuccess }
                if (ok) { kept(); words = null } else { words = "Couldn't save"; delay(2000); words = null }
            }
        }.padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
        Text(words ?: if (saved) "Saved" else "Save", color = if (saved) Color.White.copy(alpha = 0.75f) else Color(0xFF111111), fontSize = 13.sp, lineHeight = 18.sp,
            fontWeight = FontWeight.W700, maxLines = 1)
    }
}

/** ✕: the report closed, back to where it was opened from. */
@Composable
private fun Close(modifier: Modifier, onBack: () -> Unit) {
    Box(modifier.parity("year-report.back", Contract.label("year-report.back")).size(40.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.16f))
        .clickable(onClick = onBack), contentAlignment = Alignment.Center) {
        Text("✕", color = Color.White, fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600)
    }
}
