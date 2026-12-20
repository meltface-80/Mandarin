package com.musicd.server.android

import com.musicd.server.client.Finder
import com.musicd.server.client.ServerAddress
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ServerId
import com.musicd.server.client.ServerSearch
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.SocketTimeoutException
import java.net.URL

/**
 * Finding Mandarin on the home network with nothing typed (bug list item 655; core ServerSearch): the question sent
 * by broadcast to SlimProto's discovery port, each Mandarin that answers checked (/api/health) and asked its id
 * (/api/ping); where none answers, the phone's /24 asked on Mandarin's own port and the one last used ([Finder]).
 * Blocking: off the main thread.
 */
internal object ServerLook {
    /** A server found: where it is, its name, its id (null: a server from before ids). */
    class Found(val address: ServerAddress, val name: String, val id: String?)

    /** Every Mandarin found, nearest way first; [onFound] told of each as it is. */
    fun look(lastPort: Int, onFound: (Found) -> Unit = {}): List<Found> {
        val heard = broadcast(1800)
        val found = heard.mapNotNull { (address, name) -> confirm(address, name) }
        if (found.isNotEmpty()) { found.forEach(onFound); return found }
        // Nothing answered the broadcast (a server in Docker without the host's network, or a router that keeps it from
        // Wi-Fi): the phone's own /24 asked on Mandarin's port.
        val mine = Net.localIpv4()
        val hosts = mine.take(2).flatMap { runCatching { Finder.candidates(it) }.getOrDefault(emptyList()) }.distinct()
        val out = ArrayList<Found>()
        for (port in listOf(ServerAddress.DEFAULT_PORT, lastPort).distinct()) {
            val hits = Finder.find(hosts) { h -> runCatching { ServerClient(ServerAddress(h, port), 900).health(); true }.getOrDefault(false) }
            for (h in hits) confirm(ServerAddress(h, port), "Mandarin")?.let { out += it; onFound(it) }
            if (out.isNotEmpty()) break
        }
        return out
    }

    /** The phone's own server where it has moved from [was]: only the one answering with the id kept ([id]), item 667. */
    fun moved(was: ServerAddress, id: String?): ServerAddress? =
        if (id == null) null else ServerSearch.moveTo(was, id, look(was.port).map { it.address to it.id })

    /** The id the server at [address] answers /api/ping with, or null. Blocking. */
    fun idOf(address: ServerAddress): String? = runCatching {
        val c = URL(address.baseUrl + "/api/ping").openConnection() as HttpURLConnection
        c.connectTimeout = 1500; c.readTimeout = 1500
        try { if (c.responseCode == 200) ServerId.of(c.inputStream.bufferedReader().use { it.readText() }) else null } finally { c.disconnect() }
    }.getOrNull()

    /** The question sent twice, to every broadcast address this phone has; the Mandarins that answered, by address. */
    private fun broadcast(ms: Long): List<Pair<ServerAddress, String>> {
        val out = LinkedHashMap<String, Pair<ServerAddress, String>>()
        runCatching {
            DatagramSocket().use { s ->
                s.broadcast = true
                s.soTimeout = 250
                val q = ServerSearch.request()
                val to = targets()
                fun ask() = to.forEach { a -> runCatching { s.send(DatagramPacket(q, q.size, a, ServerSearch.PORT)) } }
                ask()
                val from = System.currentTimeMillis()
                var again = true
                val buf = ByteArray(1500)
                while (System.currentTimeMillis() - from < ms) {
                    if (again && System.currentTimeMillis() - from > 600) { again = false; ask() }   // a lost packet asked again
                    val p = DatagramPacket(buf, buf.size)
                    try { s.receive(p) } catch (e: SocketTimeoutException) { continue }
                    val answer = ServerSearch.parse(p.data, p.length) ?: continue
                    val host = (p.address as? Inet4Address)?.hostAddress ?: continue
                    out[host] = ServerAddress(host, answer.port) to answer.name
                }
            }
        }
        return out.values.toList()
    }

    /** 255.255.255.255 and each network's own broadcast address (a /24's .255), the phone's Wi-Fi first. */
    private fun targets(): List<InetAddress> {
        val out = ArrayList<InetAddress>()
        runCatching {
            for (ni in NetworkInterface.getNetworkInterfaces()?.toList().orEmpty()) {
                if (!ni.isUp || ni.isLoopback) continue
                for (ia in ni.interfaceAddresses) ia.broadcast?.let { out += it }
            }
        }
        out += InetAddress.getByName("255.255.255.255")
        return out.distinct()
    }

    /** A server that answered, checked: it answers /api/health; its id from /api/ping. */
    private fun confirm(address: ServerAddress, name: String): Found? {
        if (runCatching { ServerClient(address, 1500).health() }.isFailure) return null
        return Found(address, name, idOf(address))
    }
}
