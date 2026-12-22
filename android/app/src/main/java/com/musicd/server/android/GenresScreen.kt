package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ParentGenre
import com.musicd.server.client.ServerClient
import com.musicd.server.client.SettingsLists
import com.musicd.server.client.WallFilter

/*
 * Genres (item 673, the owner's render): Home's Genres icon opens it. The parent genres only, the families the server
 * puts every genre in (GenreParents.cs: Rock, Metal, Alt. & Indie, Pop, … Soundtracks), those with albums, each a
 * tile in Settings' style: its own icon in brass in a square, its name and how many albums, three to a row (five on a
 * tablet held sideways), the whole of them on the screen at once. A tile opens random albums of its family, headed
 * with its name. Back to Home; the mini player and the row along the foot under it. The screens contract's `genres`.
 */

/** The genres screen: [onGenre] a family's wall, by its filter as the route carries it. */
@Composable
internal fun GenresScreen(zoneId: String, client: () -> ServerClient?, onBack: () -> Unit, onGenre: (String) -> Unit,
                          onNowPlaying: (String) -> Unit, onRoom: (String) -> Unit, onNav: (String) -> Unit, onPage: (String, String?) -> Unit) {
    var zone by remember(zoneId) { mutableStateOf(zoneId) }
    val room = followRoom(zone, client)
    val config = LocalConfiguration.current
    val columns = SettingsLists.columns(config.screenWidthDp, config.screenHeightDp)
    // Read with Home's rows; opened before they answered (or read long ago), asked for here.
    LaunchedEffect(Unit) { client()?.let { HomeKept.loadGenres(it) } }
    val families = HomeKept.genres.toList()
    Column(Modifier.fillMaxSize().background(paletteColor(Palette.BG))) {
        Row(Modifier.fillMaxWidth().padding(start = 20.dp, top = 12.dp, end = 18.dp, bottom = 2.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Box(Modifier.parity("genres.back", Contract.label("genres.back")).size(44.dp).clip(CircleShape).background(paletteColor(Palette.ACCENT)).clickable(onClick = onBack),
                contentAlignment = Alignment.Center) {
                Icon(painterResource(R.drawable.np_back), contentDescription = null, tint = paletteColor(Palette.ON_ACCENT), modifier = Modifier.size(20.dp))
            }
            Text("Genres", Modifier.parity("genres.title").weight(1f), color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 24.sp, lineHeight = 32.sp,
                letterSpacing = 0.01.em, maxLines = 1)
            if (families.isNotEmpty()) Text(if (families.size == 1) "1 genre" else "${families.size} genres", Modifier.parity("genres.count"),
                color = paletteColor(Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600, maxLines = 1)
        }
        Box(Modifier.weight(1f).fillMaxWidth().padding(start = 16.dp, top = 12.dp, end = 16.dp, bottom = 12.dp)) {
            if (families.isEmpty()) HomeKept.genresNote?.let {
                Text(it, Modifier.parity("genres.empty").padding(4.dp), color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp)
            }
            else FamilyGrid(families, columns) { onGenre(WallFilter.routeQuery(it.filter())) }
        }
        MiniPlayer(zone, room, client, onOpen = { onNowPlaying(zone) }, onRoom = { id -> zone = id; onRoom(id) }, onPage = onPage)
        TouchNav("home", onTap = onNav)
    }
}

/** The families, [columns] to a row; the rows as tall as all fifteen would be, so a library with fewer keeps the tiles' size. */
@Composable
private fun FamilyGrid(families: List<ParentGenre>, columns: Int, onTap: (ParentGenre) -> Unit) {
    val rows = families.chunked(columns)
    val room = (ALL_FAMILIES + columns - 1) / columns
    Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        for (row in rows) Row(Modifier.fillMaxWidth().weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            for (family in row) FamilyTile(family, Modifier.weight(1f).fillMaxHeight()) { onTap(family) }
            repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
        }
        repeat(maxOf(0, room - rows.size)) { Spacer(Modifier.weight(1f)) }
    }
}

/** A family's tile, as Settings' are: on the raised ground in a hairline frame, its brass icon in its square over its name and how many albums. */
@Composable
private fun FamilyTile(family: ParentGenre, modifier: Modifier, onTap: () -> Unit) {
    val card = RoundedCornerShape(12.dp)
    Column(modifier.parity("genres.genre", Contract.label("genres.genre", 0, family.title)).clip(card).background(paletteColor(Palette.BG_ELEV))
        .border(1.dp, paletteColor(Palette.BORDER), card).clickable(onClick = onTap).padding(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterVertically)) {
        TileSymbol(FAMILY_ICONS[family.key] ?: R.drawable.gn_world, 46)
        Text(family.title, color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.W600, textAlign = TextAlign.Center, maxLines = 2,
            overflow = TextOverflow.Ellipsis)
        Text(family.subtitle, color = paletteColor(Palette.TEXT_DIM), fontSize = 11.sp, lineHeight = 14.sp, fontWeight = FontWeight.W500, maxLines = 1)
    }
}

/** How many families there are (the server's GenreParents.All). */
private const val ALL_FAMILIES = 15

/** Each family's icon (the owner's render; the stats' genres too, item 681): an amp, a bolt, a cassette, a microphone, a pulse, a turntable, a heart, a horn, a harmonica, an acoustic guitar, a hat, piano keys, a sun, a globe, a clapperboard. */
internal val FAMILY_ICONS = mapOf("rock" to R.drawable.gn_rock, "metal" to R.drawable.gn_metal, "alt" to R.drawable.gn_alt, "pop" to R.drawable.gn_pop,
    "electronic" to R.drawable.gn_electronic, "hiphop" to R.drawable.gn_hiphop, "soul" to R.drawable.gn_soul, "jazz" to R.drawable.gn_jazz, "blues" to R.drawable.gn_blues,
    "folk" to R.drawable.gn_folk, "country" to R.drawable.gn_country, "classical" to R.drawable.gn_classical, "reggae" to R.drawable.gn_reggae,
    "world" to R.drawable.gn_world, "film" to R.drawable.gn_film)
