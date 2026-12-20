package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

/** The album's review on the share card (item 663): carried unless UI Settings' switch has it off (`card.review`). */
class ShareCardReviewTest {
    private val j = JSONObject("""{"year":1959,"album":{"description":"Modal jazz at its height.","description_source":"AllMusic","score":9.5}}""")

    @Test fun `the review is carried while the switch is on or unsaid, and left out when it is off`() {
        assertEquals("a server that doesn't say: on", "Modal jazz at its height.", CardFields.parse(j).reviewText)
        assertEquals("AllMusic", CardFields.parse(j).reviewSource)
        val on = CardFields.parse(JSONObject(j.toString()).put("card", JSONObject().put("review", true)))
        assertEquals("Modal jazz at its height.", on.reviewText)
        val off = CardFields.parse(JSONObject(j.toString()).put("card", JSONObject().put("review", false).put("genres", true)))
        assertEquals(listOf("", ""), listOf(off.reviewText, off.reviewSource))
        assertEquals("the score stays", 9.5, off.score!!, 0.0)
        assertEquals("1959||||false", CardFields.parse(JSONObject("""{"year":1959,"card":{"review":false}}""")).signature)
        assertEquals("the switch's words", listOf("The share card carries the review", "The share card leaves the review out"),
            listOf(SetupSettings.shareReviewSaid(true), SetupSettings.shareReviewSaid(false)))
    }
}
