package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ReportEntry
import com.musicd.server.client.ReportList
import com.musicd.server.client.ServerClient
import com.musicd.server.client.YearReports
import com.musicd.server.client.deleteYearReport
import com.musicd.server.client.yearReports
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.ZoneId
import java.util.Locale

/*
 * The year in music on the stats page (item 683): Report beside the title, making one now (ReportScreen.kt), and the
 * reports kept at the foot, the newest first, each its title, its season and when it was made, tapped to open again,
 * and its bin at the end: "Delete “Your 2026 in music”?" asked in the Yes-or-No box (ConfirmDialog.kt), Yes deleting
 * it (item 718).
 */

/** Report: the year in music made now. */
@Composable
internal fun ReportButton(onTap: () -> Unit) {
    Box(Modifier.parity("stats.report", Contract.label("stats.report")).height(38.dp).clip(RoundedCornerShape(19.dp)).background(paletteColor(Palette.ACCENT))
        .clickable(onClick = onTap).padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
        Text("Report", color = paletteColor(Palette.ON_ACCENT), fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, maxLines = 1)
    }
}

/** The reports kept, read again each time the page shows and after one is deleted; nothing while there are none. */
@Composable
internal fun PastReports(client: () -> ServerClient?, onReport: (Long) -> Unit) {
    var list by remember { mutableStateOf<ReportList?>(null) }
    var reads by remember { mutableIntStateOf(0) }
    var deleting by remember { mutableStateOf<ReportEntry?>(null) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(reads) {
        val c = client() ?: return@LaunchedEffect
        list = withContext(Dispatchers.IO) { runCatching { c.yearReports() }.getOrNull() }
    }
    deleting?.let { e ->
        ConfirmDialog(YearReports.deleteAsk(e.title)) { yes ->
            deleting = null
            val c = client()
            if (yes && c != null) scope.launch { withContext(Dispatchers.IO) { runCatching { c.deleteYearReport(e.id) } }; reads++ }
        }
    }
    val reports = list?.reports.orEmpty()
    if (reports.isEmpty()) return
    Text("Your reports", Modifier.parity("stats.heading").padding(top = 6.dp), color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 18.sp,
        lineHeight = 24.sp, maxLines = 1)
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(paletteColor(Palette.BG_ELEV))
        .border(1.dp, paletteColor(Palette.BORDER), RoundedCornerShape(12.dp)).padding(horizontal = 12.dp, vertical = 4.dp)) {
        for (e in reports) {
            val look = ReportLooks.of(e.season)
            Row(Modifier.parity("stats.past", Contract.label("stats.past", 0, e.title)).fillMaxWidth().clickable { onReport(e.id) }.padding(vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(34.dp).clip(CircleShape).background(ReportLooks.ground(look)), contentAlignment = Alignment.Center) {
                    Box(Modifier.size(10.dp).clip(CircleShape).background(look.accent))
                }
                Column(Modifier.weight(1f)) {
                    Text(e.title, color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(YearReports.seasonName(e.season) + " · " + YearReports.listed(e, ZoneId.systemDefault(), Locale.getDefault()), color = paletteColor(Palette.TEXT_DIM),
                        fontSize = 12.5.sp, lineHeight = 17.sp, maxLines = 1)
                }
                Box(Modifier.parity("stats.delete", Contract.label("stats.delete", 0, e.title)).size(40.dp).clip(CircleShape).clickable { deleting = e },
                    contentAlignment = Alignment.Center) {
                    Icon(painterResource(R.drawable.dl_bin), null, Modifier.size(20.dp), tint = paletteColor(Palette.TEXT_DIM))
                }
            }
        }
    }
}
