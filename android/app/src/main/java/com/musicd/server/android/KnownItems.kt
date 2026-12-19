package com.musicd.server.android

import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/**
 * What the phone's media service plays for a controller: only the albums the app offers (item 641). The service is
 * open to every controller (the lock screen, Bluetooth, Android Auto, a watch, widgets), and any app on the phone is
 * one; an item of anything else was played by Media3's own handling from whatever address it carried, and the player
 * sends the phone's sign-in with every request. Now it is refused.
 */
internal object KnownItems {
    /** An item the app doesn't offer, refused: set or added, the controller is told it couldn't be played. */
    fun <T> refused(): ListenableFuture<T> = Futures.immediateFailedFuture(UnsupportedOperationException("only the albums Mandarin offers are played"))
}
