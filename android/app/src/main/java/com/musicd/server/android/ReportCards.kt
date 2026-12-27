package com.musicd.server.android

import android.app.Activity
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.ListenStats
import com.musicd.server.client.ServerClient
import com.musicd.server.client.StatAlbum
import com.musicd.server.client.YearReport
import com.musicd.server.client.YearReports
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.ZoneId
import java.util.Locale

/*
 * The year in music's cards (item 683, ReportScreen.kt), as the mock-up's: Hello (when it was made, its title, the span
 * it covers), Minutes (counted up), Most played (its cover on a spinning record), Top 10 (each rising in turn), Genres
 * (bars growing), Your months (a bar a month, the biggest in the accent; the longest run and favourite time) and the
 * Summary, shared as a picture (ReportCardPainter.kt) through Android's share sheet or saved to Pictures, or the whole
 * report exported as a film or a PDF (item 720, ReportExport.kt). Each part of a card rises into place in turn.
 */

private val Dim = Color.White.copy(alpha = 0.78f)

/** Card [at] of report [r]; [export] the summary's Export buttons, none while it is being exported (its buttons then left out). */
@Composable
internal fun ReportCard(at: Int, r: YearReport, look: ReportLook, client: () -> ServerClient?, export: ((ReportExportKind) -> Unit)?, modifier: Modifier) {
    Column(modifier.parity("year-report.card"), verticalArrangement = Arrangement.Center) {
        when (at) {
            0 -> Hello(r, look)
            1 -> Minutes(r, look)
            2 -> MostPlayed(r, look, client)
            3 -> Top(r, look, client)
            4 -> Genres(r, look)
            5 -> Months(r, look)
            else -> Summary(r, look, client, export)
        }
    }
}

/** Its [content] rising into place, [order] parts after the card's first. */
@Composable
private fun Rise(order: Int, content: @Composable () -> Unit) {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(order * 220L); a.animateTo(1f, tween(650, easing = FastOutSlowInEasing)) }
    Box(Modifier.graphicsLayer { alpha = a.value; translationY = (1f - a.value) * 18.dp.toPx() }) { content() }
}

@Composable
private fun Small(words: String, look: ReportLook) =
    Text(words, Modifier.parity("year-report.words").padding(bottom = 6.dp), color = look.gold, fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.W600)

@Composable
private fun Big(words: String, size: TextUnit = 30.sp) =
    Text(words, Modifier.parity("year-report.words").padding(bottom = 8.dp), color = Color.White, fontFamily = youngSerif, fontSize = size, lineHeight = size * 1.15f)

@Composable
private fun Line(words: String, size: TextUnit = 15.sp) {
    if (words.isNotEmpty()) Text(words, Modifier.parity("year-report.words").padding(top = 6.dp), color = Dim, fontSize = size, lineHeight = size * 1.4f)
}

@Composable
private fun Hello(r: YearReport, look: ReportLook) {
    val zone = ZoneId.systemDefault()
    Rise(0) { Small(YearReports.made(r, zone, Locale.getDefault()), look) }
    Rise(1) { Big(r.title, 36.sp) }
    Rise(2) { Line(YearReports.span(r, zone, Locale.getDefault()) + ". Here's what you played.") }
    Rise(3) { Line("Tap to begin") }
}

@Composable
private fun Minutes(r: YearReport, look: ReportLook) {
    val n = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(300); n.animateTo(r.stats.minutes.toFloat(), tween(1600, easing = FastOutSlowInEasing)) }
    Rise(0) { Small("You listened for", look) }
    Rise(1) { Text(ListenStats.figure(n.value.toLong()), color = Color.White, fontSize = 64.sp, lineHeight = 68.sp, fontWeight = FontWeight.W800, maxLines = 1) }
    Rise(2) { Big("minutes") }
    Rise(3) { Line(YearReports.minutesLine(r.stats)) }
}

@Composable
private fun MostPlayed(r: YearReport, look: ReportLook, client: () -> ServerClient?) {
    val first = r.stats.topAlbums.firstOrNull()
    Rise(0) { Small("Your most played album", look) }
    if (first == null) { Rise(1) { Big("Nothing played end to end yet") }; return }
    Rise(1) { Record(first, look, client) }
    Rise(2) { Big(first.title, 28.sp) }
    Rise(3) { Line(YearReports.mostPlayed(first)) }
}

/** The album's cover, with a record spinning half out of its sleeve behind it. */
@Composable
private fun Record(a: StatAlbum, look: ReportLook, client: () -> ServerClient?) {
    val cover = rememberCover(a.imageKey, 600, client)
    val turn by rememberInfiniteTransition(label = "disc").animateFloat(0f, 360f, infiniteRepeatable(tween(3000, easing = LinearEasing), RepeatMode.Restart), label = "turn")
    Box(Modifier.parity("year-report.record").fillMaxWidth(0.78f).aspectRatio(1.28f).padding(bottom = 18.dp)) {
        Canvas(Modifier.fillMaxHeight().aspectRatio(1f).align(Alignment.CenterEnd).rotate(turn)) {
            drawCircle(Color(0xFF151515))
            var g = size.minDimension / 2 - 3.dp.toPx()
            while (g > size.minDimension * 0.2f) { drawCircle(Color(0xFF242424), g, style = Stroke(1.dp.toPx())); g -= 4.dp.toPx() }
            drawCircle(look.accent, size.minDimension * 0.15f)
            drawCircle(Color(0xFF151515), size.minDimension * 0.02f, Offset(size.width / 2, size.height / 2))
        }
        Box(Modifier.fillMaxHeight().aspectRatio(1f).clip(RoundedCornerShape(6.dp)).background(look.bottom)) {
            cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
        }
    }
}

@Composable
private fun Top(r: YearReport, look: ReportLook, client: () -> ServerClient?) {
    val top = r.stats.topAlbums
    Rise(0) { Small("Your top ${top.size.coerceAtLeast(1)}", look) }
    if (top.isEmpty()) { Rise(1) { Big("Nothing played end to end yet") }; return }
    top.forEachIndexed { i, a ->
        Rise(1 + i) {
            Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("${i + 1}", Modifier.width(22.dp), color = look.gold, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W800)
                SmallCover(a.imageKey, 34, look, client)
                Column(Modifier.weight(1f)) {
                    Text(a.title, color = Color.White, fontSize = 14.sp, lineHeight = 17.sp, fontWeight = FontWeight.W700, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(a.artist, color = Dim, fontSize = 12.5.sp, lineHeight = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Text("${a.plays}", color = Color.White, fontSize = 13.sp, lineHeight = 17.sp, fontWeight = FontWeight.W600)
            }
        }
    }
    Rise(top.size + 1) { Line(listOf("Plays end to end.", YearReports.tie(top)).filter { it.isNotEmpty() }.joinToString(" "), 13.sp) }
}

@Composable
private fun SmallCover(key: String?, size: Int, look: ReportLook, client: () -> ServerClient?) {
    val cover = rememberCover(key, 120, client)
    Box(Modifier.parity("year-report.cover").size(size.dp).clip(RoundedCornerShape(4.dp)).background(look.top)) {
        cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
    }
}

/** A bar growing to [to] (0–1) of its width, [order] after the card's first part. */
@Composable
private fun Grow(to: Float, order: Int, colour: Color, modifier: Modifier, across: Boolean = true) {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(order * 150L + 300); a.animateTo(to, tween(1200, easing = FastOutSlowInEasing)) }
    Box(modifier.clip(RoundedCornerShape(if (across) 6.dp else 3.dp)).background(Color.White.copy(alpha = 0.18f)), contentAlignment = Alignment.BottomStart) {
        if (a.value > 0f) Box((if (across) Modifier.fillMaxWidth(a.value).fillMaxHeight() else Modifier.fillMaxWidth().fillMaxHeight(a.value)).background(colour))
    }
}

@Composable
private fun Genres(r: YearReport, look: ReportLook) {
    val shares = r.stats.genreShares
    Rise(0) { Small("What you listened to", look) }
    if (shares.isEmpty()) { Rise(1) { Big("No genres heard yet") }; return }
    Rise(1) { Big(YearReports.mostly(r.stats)) }
    val most = shares.maxOf { it.percent }.coerceAtLeast(1)
    shares.forEachIndexed { i, g ->
        Rise(2 + i) {
            Column(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                Text("${g.title} · ${g.percent}%", color = Color.White, fontSize = 14.sp, lineHeight = 19.sp)
                Grow(g.percent / most.toFloat(), i, look.accent, Modifier.fillMaxWidth().height(12.dp).padding(top = 4.dp))
            }
        }
    }
}

@Composable
private fun Months(r: YearReport, look: ReportLook) {
    val most = r.months.maxOrNull()?.coerceAtLeast(1) ?: 1
    val busiest = YearReports.busiest(r.months)
    Rise(0) { Small("When you listened", look) }
    Rise(1) { Big(YearReports.busiestLine(r.months), 26.sp) }
    Rise(2) {
        Column {
            Row(Modifier.fillMaxWidth().height(120.dp).padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
                r.months.forEachIndexed { i, m ->
                    Grow(m / most.toFloat(), i, if (i == busiest) look.accent else Color.White.copy(alpha = 0.45f), Modifier.weight(1f).fillMaxHeight(), across = false)
                }
            }
            Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                for (l in YearReports.MONTH_LETTERS) Text(l, Modifier.weight(1f), color = Dim, fontSize = 11.sp, lineHeight = 14.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            }
        }
    }
    Rise(3) { Line(YearReports.habits(r)) }
}

@Composable
private fun Summary(r: YearReport, look: ReportLook, client: () -> ServerClient?, export: ((ReportExportKind) -> Unit)?) {
    val first = r.stats.topAlbums.firstOrNull()
    val cover = rememberCover(first?.imageKey, 600, client)
    Rise(0) { Small(r.title, look) }
    Rise(1) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Color.Black.copy(alpha = 0.22f))
            .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(18.dp)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (first != null) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(64.dp).clip(RoundedCornerShape(6.dp)).background(look.top)) {
                    cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
                }
                Column(Modifier.weight(1f)) {
                    Text(first.title, color = Color.White, fontSize = 18.sp, lineHeight = 22.sp, fontWeight = FontWeight.W700, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(first.artist + " · most played", color = Dim, fontSize = 13.sp, lineHeight = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            for (pair in ReportCardPainter.figures(r).chunked(2)) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                for ((n, what) in pair) Column(Modifier.weight(1f)) {
                    Text(n, color = Color.White, fontSize = 24.sp, lineHeight = 28.sp, fontWeight = FontWeight.W800, maxLines = 1)
                    Text(what, color = Dim, fontSize = 12.5.sp, lineHeight = 16.sp, maxLines = 1)
                }
            }
        }
    }
    Rise(2) { Line("Share it, or press Report on Stats to make a new one at any time.") }
    if (export != null) Rise(3) {
        Column {
            ShareRow(r, look, cover)
            ExportRow(export)
        }
    }
}

/** Export video and Export PDF (item 720): the report filmed as it plays, or each card a page; the screen says how far. */
@Composable
private fun ExportRow(export: (ReportExportKind) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.parity("year-report.video", Contract.label("year-report.video")).weight(1f).height(44.dp).clip(RoundedCornerShape(22.dp))
            .background(Color.White.copy(alpha = 0.16f)).clickable { export(ReportExportKind.VIDEO) }, contentAlignment = Alignment.Center) {
            Text(Contract.label("year-report.video"), color = Color.White, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, maxLines = 1)
        }
        Box(Modifier.parity("year-report.pdf", Contract.label("year-report.pdf")).weight(1f).height(44.dp).clip(RoundedCornerShape(22.dp))
            .background(Color.White.copy(alpha = 0.16f)).clickable { export(ReportExportKind.PDF) }, contentAlignment = Alignment.Center) {
            Text(Contract.label("year-report.pdf"), color = Color.White, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, maxLines = 1)
        }
    }
}

/** Share card (Android's share sheet) and Save picture (Pictures/Mandarin): the summary drawn as a picture; what happened said a moment on the button. */
@Composable
private fun ShareRow(r: YearReport, look: ReportLook, cover: ImageBitmap?) {
    val activity = LocalContext.current as? Activity
    val scope = rememberCoroutineScope()
    var shareWords by remember { mutableStateOf("Share card") }
    var saveWords by remember { mutableStateOf("Save picture") }
    fun picture(): ByteArray = ReportCardPainter.png(r, look, cover?.asAndroidBitmap())
    Row(Modifier.fillMaxWidth().padding(top = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.parity("year-report.share", Contract.label("year-report.share")).weight(1f).height(44.dp).clip(RoundedCornerShape(22.dp)).background(Color.White)
            .clickable {
                val a = activity ?: return@clickable
                scope.launch {
                    val ok = withContext(Dispatchers.IO) { runCatching { picture() }.getOrNull() }?.let { ShareBridge(a).shareImage(it, YearReports.fileName(r), r.title) } == true
                    if (!ok) { shareWords = "Couldn't share"; delay(2000); shareWords = "Share card" }
                }
            }, contentAlignment = Alignment.Center) {
            Text(shareWords, color = Color(0xFF111111), fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, maxLines = 1)
        }
        Box(Modifier.parity("year-report.save", Contract.label("year-report.save")).weight(1f).height(44.dp).clip(RoundedCornerShape(22.dp))
            .background(Color.White.copy(alpha = 0.16f)).clickable {
                val a = activity ?: return@clickable
                scope.launch {
                    val ok = withContext(Dispatchers.IO) { runCatching { ShareBridge(a).save(picture(), YearReports.fileName(r), "image/png") }.getOrDefault(false) }
                    saveWords = if (ok) "Saved to Pictures" else "Couldn't save"
                    delay(2500)
                    saveWords = "Save picture"
                }
            }, contentAlignment = Alignment.Center) {
            Text(saveWords, color = Color.White, fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, maxLines = 1)
        }
    }
}
