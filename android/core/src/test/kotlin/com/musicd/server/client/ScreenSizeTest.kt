package com.musicd.server.client

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The app on a phone, a tablet and a foldable (item 221): a phone (a foldable folded among them) held upright whatever
 * its rotation setting; a tablet, and a foldable opened, turning freely.
 */
class ScreenSizeTest {
    @Test fun aPhoneIsHeldUprightATabletOrAnOpenedFoldableTurns() {
        assertTrue("a Nothing Phone 2a (412 dp)", ScreenSize.portraitOnly(412))
        assertTrue("a Pixel Fold folded (about 400 dp)", ScreenSize.portraitOnly(400))
        assertTrue("a small phone", ScreenSize.portraitOnly(320))
        assertFalse("a Pixel Fold opened (about 673 dp)", ScreenSize.portraitOnly(673))
        assertFalse("a 7-inch tablet (600 dp)", ScreenSize.portraitOnly(600))
        assertFalse("a 10-inch tablet (800 dp)", ScreenSize.portraitOnly(800))
    }
}
