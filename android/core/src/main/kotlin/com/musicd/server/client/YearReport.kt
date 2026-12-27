package com.musicd.server.client

import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToInt

/*
 * The year in music (item 683): a report of the year so far (ReportRoutes.cs, Playback/ListenReport.cs), made by
 * Report on the stats page or Home's Stats tile, shown and kept only by Save, opened again or deleted (item 718); its
 * cards, as the screen reads and says them. Its look ([YearReport.season]) is the time of year it was made: christmas (1 December to
 * 6 January), winter, spring, summer, autumn or halloween (15 to 31 October, item 719).
 */

/** A report kept, as the stats page lists it: [auto] one made by itself on 24 December (before item 718), [seen] opened. */
data class ReportEntry(val id: Long, val made: Long, val year: Int, val season: String, val title: String, val auto: Boolean, val seen: Boolean)

/** The reports kept, the newest first, and [due]: the year's report's title from 24 December to 6 January until one is made then (Home's Stats tile says it), none else. */
data class ReportList(val reports: List<ReportEntry>, val due: String?) {
    companion object {
        fun parse(j: JSONObject): ReportList {
            val a = j.optJSONArray("reports")
            val list = (0 until (a?.length() ?: 0)).mapNotNull { a?.optJSONObject(it) }.map { r ->
                ReportEntry(r.optLong("id"), r.optLong("made"), r.optInt("year"), r.optString("season"), r.optString("title"), r.optBoolean("auto"), r.optBoolean("seen"))
            }
            return ReportList(list, Stats.text(j, "due").ifEmpty { null })
        }
    }
}

/**
 * A report whole: its [stats] (the stats page's numbers for the year it covers), [months] (each month's minutes,
 * January first), [streak] (the most days in a row with music), and the [day] and [part] of it heard most.
 */
data class YearReport(val id: Long, val year: Int, val season: String, val title: String, val made: Long, val from: Long, val to: Long,
                      val stats: Stats, val months: List<Long>, val streak: Int, val day: String?, val part: String?) {
    companion object {
        fun parse(j: JSONObject): YearReport {
            val m = j.optJSONArray("months")
            return YearReport(j.optLong("id"), j.optInt("year"), j.optString("season", YearReports.CHRISTMAS), j.optString("title"), j.optLong("made"),
                j.optLong("from"), j.optLong("to"), Stats.parse(j), (0 until 12).map { m?.optLong(it) ?: 0L }, j.optInt("streak"),
                Stats.text(j, "day").ifEmpty { null }, Stats.text(j, "part").ifEmpty { null })
        }
    }
}

/** What the report screen shows and says. */
object YearReports {
    const val CHRISTMAS = "christmas"

    /** The looks, by season, with their names. */
    val SEASONS = linkedMapOf("autumn" to "Autumn", "halloween" to "Halloween", "winter" to "Winter", CHRISTMAS to "Christmas", "spring" to "Spring", "summer" to "Summer")

    /** The cards, in order. */
    val CARDS = listOf("Hello", "Minutes", "Most played", "Top 10", "Genres", "Your months", "Summary")

    /** How long a card shows before the next, when it plays on by itself. */
    const val CARD_MS = 6000L

    /** The months' letters under their bars. */
    val MONTH_LETTERS = listOf("J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D")

    private val MONTHS = listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")

    fun reportsPath(): String = "/api/stats/reports"
    fun reportPath(id: Long): String = "/api/stats/report?id=$id"

    /** The season's name ("Christmas"); an unknown one, the Christmas look's. */
    fun seasonName(season: String): String = SEASONS[season] ?: SEASONS.getValue(CHRISTMAS)

    /** When it was made: “Made 24 December 2026”. */
    fun made(r: YearReport, zone: ZoneId, locale: Locale): String =
        "Made " + DateTimeFormatter.ofPattern("d MMMM yyyy", locale).format(Instant.ofEpochMilli(r.made).atZone(zone))

    /** A kept report's line on the stats page: its title, and when it was made (“24 Dec 2026”). */
    fun listed(e: ReportEntry, zone: ZoneId, locale: Locale): String =
        DateTimeFormatter.ofPattern("d MMM yyyy", locale).format(Instant.ofEpochMilli(e.made).atZone(zone))

    /** The span it covers: “1 January to 12 October” (to its last day). */
    fun span(r: YearReport, zone: ZoneId, locale: Locale): String {
        val f = DateTimeFormatter.ofPattern("d MMMM", locale)
        return f.format(Instant.ofEpochMilli(r.from).atZone(zone)) + " to " + f.format(Instant.ofEpochMilli(r.to - 1).atZone(zone))
    }

    /** The minutes in days and hours: “12 days, 19 hours”, “5 hours, 3 minutes”, “45 minutes”. */
    fun howLong(minutes: Long): String {
        fun n(v: Long, one: String) = if (v == 1L) "1 $one" else "$v ${one}s"
        val d = minutes / 1440
        val h = minutes % 1440 / 60
        val m = minutes % 60
        return when {
            d > 0 -> if (h > 0) n(d, "day") + ", " + n(h, "hour") else n(d, "day")
            h > 0 -> if (m > 0) n(h, "hour") + ", " + n(m, "minute") else n(h, "hour")
            else -> n(m, "minute")
        }
    }

    /** Under the minutes: “That's 12 days, 19 hours of music, across 214 albums.” */
    fun minutesLine(s: Stats): String = "That's ${howLong(s.minutes)} of music, across ${s.albums} " + (if (s.albums == 1) "album." else "albums.")

    /** How often, from the days between plays: “about every day”, “about every 4 days”, “about every 5 weeks”, “about every 3 months”; none with one play. */
    fun often(gapDays: Double?): String {
        val d = gapDays ?: return ""
        return when {
            d < 1.5 -> "about every day"
            d < 10 -> "about every ${d.roundToInt()} days"
            d < 60 -> (d / 7).roundToInt().let { if (it == 1) "about every week" else "about every $it weeks" }
            else -> (d / 30).roundToInt().let { if (it == 1) "about every month" else "about every $it months" }
        }
    }

    /** How many plays end to end: “1 play end to end”, “7 plays end to end”. */
    fun plays(n: Int): String = (if (n == 1) "1 play" else "$n plays") + " end to end"

    /** The most played album's line: “John Surman · 7 plays end to end, about every 5 weeks”. */
    fun mostPlayed(a: StatAlbum): String = listOf(a.artist, listOf(plays(a.plays), often(a.gapDays)).filter { it.isNotEmpty() }.joinToString(", "))
        .filter { it.isNotEmpty() }.joinToString(" · ")

    /** Under the top 10, when the first two have the same plays: why the first wins; else nothing. */
    fun tie(top: List<StatAlbum>): String {
        if (top.size < 2 || top[0].plays != top[1].plays) return ""
        val why = if (top[0].gapDays != null && top[1].gapDays != null) "its plays came closer together" else "it was played more recently"
        return "${top[0].title} beats ${top[1].title} on ${top[0].plays} each: $why."
    }

    /** The genres card's heading: “Mostly jazz”; none without a genre. */
    fun mostly(s: Stats): String = s.genreShares.firstOrNull { it.key != "other" }?.let { "Mostly " + it.title.lowercase(Locale.ROOT) } ?: ""

    /** The month heard most (0–11), none with nothing heard. */
    fun busiest(months: List<Long>): Int? = months.withIndex().filter { it.value > 0 }.maxByOrNull { it.value }?.index

    /** The months card's heading: “December was your biggest month”. */
    fun busiestLine(months: List<Long>): String = busiest(months)?.let { MONTHS[it] + " was your biggest month" } ?: "No music heard yet"

    /** The longest run and the favourite time: “Your longest run: 23 days in a row with music. Your favourite time: Sunday evenings.” */
    fun habits(r: YearReport): String {
        val run = if (r.streak <= 0) "" else "Your longest run: " + (if (r.streak == 1) "1 day" else "${r.streak} days in a row") + " with music."
        val time = if (r.day == null || r.part == null) "" else "Your favourite time: " + r.day.replaceFirstChar { it.titlecase(Locale.ROOT) } + " " + r.part + "s."
        return listOf(run, time).filter { it.isNotEmpty() }.joinToString(" ")
    }

    /** The summary card's top genre, as a word (“Jazz”), or a dash. */
    fun topGenre(s: Stats): String = s.genreShares.firstOrNull { it.key != "other" }?.title ?: "—"

    /** The summary card's picture's file name: “Mandarin 2026 in music.png”. */
    fun fileName(r: YearReport): String = "Mandarin ${r.year} in music.png"

    /** Home's Stats tile while the year's report is due: its title (“Your 2026 in music”). */
    fun tileWords(l: ReportList): String? = l.due

    fun keepPath(): String = "/api/stats/reports/keep"
    fun deletePath(): String = "/api/stats/reports/delete"

    /** The bin's question. */
    fun deleteAsk(title: String): String = "Delete “$title”?"

    /** The report filmed (Export video, item 720): “Mandarin 2026 in music.mp4”, in Movies/Mandarin. */
    fun videoName(r: YearReport): String = "Mandarin ${r.year} in music.mp4"

    /** The report as pages (Export PDF, item 720): “Mandarin 2026 in music.pdf”, in Download/Mandarin. */
    fun pdfName(r: YearReport): String = "Mandarin ${r.year} in music.pdf"

    /** How long a card is held before it is made a page: every part of the longest (Top 10's eleven) risen. */
    const val PAGE_MS = 3200L

    /**
     * The film's size from the report's [w]×[h] pixels on the screen: 720 wide, as every phone's encoder takes, the
     * height in step; both multiples of 16, as encoders like them, the height no more than 1920.
     */
    fun filmSize(w: Int, h: Int): Pair<Int, Int> {
        if (w <= 0 || h <= 0) return 720 to 1280
        val high = ((720L * h / w + 8) / 16 * 16).toInt()
        return 720 to high.coerceIn(16, 1920)
    }

    /** Said while the report is filmed: how far, of the whole (seven cards of six seconds). */
    fun filming(ms: Long): String = "Filming… ${(ms / 1000).coerceIn(0, CARDS.size * CARD_MS / 1000)} of ${CARDS.size * CARD_MS / 1000} s"

    /** Said while the report is made pages: which, 1 on. */
    fun paging(page: Int): String = "Making the PDF… page $page of ${CARDS.size}"

    /** Said once the film or the PDF is saved, or it couldn't be. */
    fun exported(video: Boolean, ok: Boolean): String = when {
        !ok -> if (video) "Couldn't film the report" else "Couldn't make the PDF"
        video -> "Saved to Movies/Mandarin"
        else -> "Saved to Download/Mandarin"
    }
}

/** The reports kept, and the one ready for Home (GET /api/stats/reports). */
fun ServerClient.yearReports(): ReportList = ReportList.parse(getJson(YearReports.reportsPath()))

/** A report kept, opened (and marked opened). */
fun ServerClient.yearReport(id: Long): YearReport = YearReport.parse(getJson(YearReports.reportPath(id)))

/** A report made now, shown and not kept (Report; item 718): it, and what Save sends back to keep it. */
fun ServerClient.makeYearReport(): Pair<YearReport, JSONObject> {
    val j = post(YearReports.reportsPath(), JSONObject().put("keep", false))
    return YearReport.parse(j) to j
}

/** A report made with [makeYearReport] kept, as it was made (Save): its id. */
fun ServerClient.keepYearReport(body: JSONObject): Long = post(YearReports.keepPath(), body).getLong("id")

/** A report kept deleted (the bin). */
fun ServerClient.deleteYearReport(id: Long) { post(YearReports.deletePath(), JSONObject().put("id", id)) }
