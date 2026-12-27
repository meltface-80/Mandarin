package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale

/** The year in music (item 683): a report read as the server answers it, and said as its cards say it. */
class YearReportTest {
    private val zone = ZoneId.of("Europe/London")
    private fun ms(y: Int, m: Int, d: Int) = LocalDateTime.of(y, m, d, 0, 0).atZone(zone).toInstant().toEpochMilli()
    private val made = ms(2026, 10, 12) + 3_600_000
    private val json = JSONObject("""{"id":4,"year":2026,"season":"autumn","title":"Your autumn in music","made":$made,"from":${ms(2026, 1, 1)},"to":$made,
        "minutes":18420,"albums":214,"albums_through":57,"genres":11,
        "top_albums":[{"offset":3,"title":"Invisible Threads","artist":"John Surman","image_key":"k3","plays":7,"gap_days":36.4,"minutes":400,"sittings":9},
                      {"offset":5,"title":"The Out-Of-Towners","artist":"Keith Jarrett","image_key":null,"plays":7,"gap_days":50.0,"minutes":470,"sittings":8}],
        "genre_shares":[{"key":"jazz","title":"Jazz","minutes":8000,"percent":46},{"key":"other","title":"Other","minutes":200,"percent":2}],
        "months":[38,31,44,52,40,36,61,48,57,66,0,0],"streak":23,"day":"sunday","part":"evening"}""")

    @Test fun `a report as the server answers it`() {
        val r = YearReport.parse(json)
        assertEquals(4L, r.id)
        assertEquals("autumn", r.season)
        assertEquals(18420L, r.stats.minutes)
        assertEquals(listOf(7, 7), r.stats.topAlbums.map { it.plays })
        assertEquals(36.4, r.stats.topAlbums[0].gapDays!!, 0.0)
        assertEquals(12, r.months.size)
        assertEquals(66L, r.months[9])
        assertEquals(23, r.streak)
    }

    @Test fun `said as the cards say it`() {
        val r = YearReport.parse(json)
        assertEquals("Made 12 October 2026", YearReports.made(r, zone, Locale.UK))
        assertEquals("1 January to 12 October", YearReports.span(r, zone, Locale.UK))
        assertEquals("That's 12 days, 19 hours of music, across 214 albums.", YearReports.minutesLine(r.stats))
        assertEquals("John Surman · 7 plays end to end, about every 5 weeks", YearReports.mostPlayed(r.stats.topAlbums[0]))
        assertEquals("Invisible Threads beats The Out-Of-Towners on 7 each: its plays came closer together.", YearReports.tie(r.stats.topAlbums))
        assertEquals("Mostly jazz", YearReports.mostly(r.stats))
        assertEquals("October was your biggest month", YearReports.busiestLine(r.months))
        assertEquals("Your longest run: 23 days in a row with music. Your favourite time: Sunday evenings.", YearReports.habits(r))
        assertEquals("Mandarin 2026 in music.png", YearReports.fileName(r))
        assertEquals("Autumn", YearReports.seasonName(r.season))
        assertEquals("Halloween", YearReports.seasonName("halloween"))
        assertEquals("Mandarin 2026 in music.mp4", YearReports.videoName(r))
        assertEquals("Mandarin 2026 in music.pdf", YearReports.pdfName(r))
    }

    @Test fun `the report filmed and made pages (item 720)`() {
        // A 1080×2400 phone: 720 wide, the height in step and a multiple of 16.
        assertEquals(720 to 1600, YearReports.filmSize(1080, 2400))
        assertEquals(720 to 1280, YearReports.filmSize(1080, 1920))
        assertEquals(720 to 1920, YearReports.filmSize(1080, 4000))
        assertEquals(720 to 400, YearReports.filmSize(2560, 1440))
        assertEquals(720 to 1280, YearReports.filmSize(0, 0))
        assertEquals("Filming… 0 of 42 s", YearReports.filming(0))
        assertEquals("Filming… 12 of 42 s", YearReports.filming(12_400))
        assertEquals("Filming… 42 of 42 s", YearReports.filming(50_000))
        assertEquals("Making the PDF… page 3 of 7", YearReports.paging(3))
        assertEquals("Saved to Movies/Mandarin", YearReports.exported(video = true, ok = true))
        assertEquals("Saved to Download/Mandarin", YearReports.exported(video = false, ok = true))
        assertEquals("Couldn't film the report", YearReports.exported(video = true, ok = false))
        assertEquals("Couldn't make the PDF", YearReports.exported(video = false, ok = false))
    }

    @Test fun `how long and how often`() {
        assertEquals("45 minutes", YearReports.howLong(45))
        assertEquals("1 hour", YearReports.howLong(60))
        assertEquals("5 hours, 3 minutes", YearReports.howLong(303))
        assertEquals("2 days", YearReports.howLong(2880))
        assertEquals("", YearReports.often(null))
        assertEquals("about every day", YearReports.often(1.0))
        assertEquals("about every 4 days", YearReports.often(4.2))
        assertEquals("about every week", YearReports.often(8.0 + 2))
        assertEquals("about every 3 months", YearReports.often(92.0))
        assertEquals("1 play end to end", YearReports.plays(1))
        // One play each: the latest wins, and the line says so; different plays, nothing to say.
        val a = StatAlbum(1, "A", "X", null, 10, 1)
        assertEquals("A beats B on 1 each: it was played more recently.", YearReports.tie(listOf(a, a.copy(title = "B"))))
        assertEquals("", YearReports.tie(listOf(a.copy(plays = 2), a)))
    }

    @Test fun `the reports kept and the year's report due for Home`() {
        // The newest first; the year's report due (item 718): the tile bears its title.
        val l = ReportList.parse(JSONObject("""{"reports":[{"id":10,"made":$made,"year":2026,"season":"christmas","title":"Your winter in music","auto":false,"seen":true},
            {"id":9,"made":$made,"year":2026,"season":"christmas","title":"Your 2026 in music","auto":true,"seen":false}],"due":"Your 2026 in music"}"""))
        assertEquals(listOf(10L, 9L), l.reports.map { it.id })
        assertEquals("Your 2026 in music", YearReports.tileWords(l))
        assertEquals("12 Oct 2026", YearReports.listed(l.reports[1], zone, Locale.UK))
        // None due, or an older server's answer (a report made by itself waiting, "ready"): no title, the tile as ever.
        assertNull(YearReports.tileWords(ReportList.parse(JSONObject("""{"reports":[],"due":null}"""))))
        assertNull(YearReports.tileWords(ReportList.parse(JSONObject("""{"reports":[],"ready":9}"""))))
        assertEquals("Delete “Your 2026 in music”?", YearReports.deleteAsk("Your 2026 in music"))
        // Nothing heard: no busiest month, no habits.
        val empty = YearReport.parse(JSONObject("""{"id":1,"year":2026,"season":"spring","months":[0,0,0,0,0,0,0,0,0,0,0,0],"streak":0,"day":null,"part":null}"""))
        assertEquals("No music heard yet", YearReports.busiestLine(empty.months))
        assertEquals("", YearReports.habits(empty))
    }
}
