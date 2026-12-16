#!/bin/bash
# os/test/firewall-test.sh [nftables.conf] — Mandarin OS's firewall (etc/nftables.conf) between two network namespaces,
# the box and a speaker on the home network (item 389): a speaker answers Mandarin's search for it (M-SEARCH) from a
# port of its own, as Sonos does, and the answer must reach the box (it didn't, and Sonos was never found); Mandarin's
# port answers; a port the system hands out answers (Spotify Connect, item 502); nothing answers on SSH's. Mandarin's
# ports answer the home network only (item 630): not an address outside it, nor an IPv6 prefix the box isn't on, and
# the home network's own IPv6 prefix once home-prefixes has put it in the firewall. Needs root, ip, nft, python3.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
CONF="${1:-$here/../mkosi.extra/etc/nftables.conf}"
PREFIXES="$here/../mkosi.extra/usr/lib/mandarin-os/home-prefixes"
T="$(mktemp -d)"
cleanup() { ip netns del fw-box 2>/dev/null; ip netns del fw-lan 2>/dev/null; rm -rf "$T"; }
trap cleanup EXIT
fail() { echo "FAIL: $*"; exit 1; }
ip netns add fw-box && ip netns add fw-lan && ip link add fw-a type veth peer name fw-b && ip link set fw-a netns fw-box && ip link set fw-b netns fw-lan \
  && ip -n fw-box addr add 192.168.77.2/24 dev fw-a && ip -n fw-lan addr add 192.168.77.3/24 dev fw-b \
  && ip -n fw-box link set fw-a up && ip -n fw-lan link set fw-b up && ip -n fw-box link set lo up || fail "the namespaces couldn't be made"
ip netns exec fw-box nft -f "$CONF" || fail "the firewall's rules don't load"

cat > "$T/speaker.py" <<'PY'
import socket
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("0.0.0.0", 1900)); s.settimeout(8)
try:
    d, addr = s.recvfrom(2048)
    a = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); a.bind(("0.0.0.0", 0))
    a.sendto(b"HTTP/1.1 200 OK\r\nST: urn:schemas-upnp-org:device:ZonePlayer:1\r\nLOCATION: http://192.168.77.3:1400/xml/device_description.xml\r\n\r\n", addr)
except socket.timeout:
    pass
PY
cat > "$T/search.py" <<'PY'
import socket, sys
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.bind(("0.0.0.0", 0)); s.settimeout(3)
s.sendto(b"M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: ssdp:all\r\n\r\n", ("192.168.77.3", 1900))
try:
    s.recvfrom(2048)
except socket.timeout:
    sys.exit(1)
PY
# Listening on IPv4 and IPv6 both, as Mandarin's own servers do (an IPv4-only one never saw an IPv6 sender, item 630);
# IPv4 alone where the kernel has no IPv6.
cat > "$T/listen.py" <<'PY'
import socket, sys
try:
    s = socket.socket(socket.AF_INET6); s.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0); host = "::"
except OSError:
    s = socket.socket(); host = "0.0.0.0"
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind((host, int(sys.argv[1]))); s.listen(1); s.settimeout(8)
try:
    c, _ = s.accept(); c.sendall(b"hello"); c.close()
except socket.timeout:
    pass
PY
cat > "$T/from.py" <<'PY'
import socket, sys
src, dst, port = sys.argv[1], sys.argv[2], int(sys.argv[3])
s = socket.socket(socket.AF_INET6 if ":" in dst else socket.AF_INET); s.settimeout(3)
try:
    s.bind((src, 0)); s.connect((dst, port)); s.recv(5); print("open")
except Exception:
    print("closed")
PY
cat > "$T/connect.py" <<'PY'
import socket, sys
try:
    socket.create_connection(("192.168.77.2", int(sys.argv[1])), timeout=3).recv(5); print("open")
except Exception:
    print("closed")
PY

ip netns exec fw-lan python3 "$T/speaker.py" & sleep 0.5
ip netns exec fw-box python3 "$T/search.py" || fail "a speaker's answer from a port of its own didn't reach the box (Sonos wouldn't be found)"
wait; echo "ok: a speaker's answer to Mandarin's search reaches the box"
for p in 3500 445; do
  ip netns exec fw-box python3 "$T/listen.py" "$p" & sleep 0.5
  [ "$(ip netns exec fw-lan python3 "$T/connect.py" "$p")" = open ] || fail "port $p isn't reachable from home"
  wait; echo "ok: port $p reachable from home"
done
# Spotify Connect (item 502): Soloist answers the Spotify app on a port the system hands it, from the ephemeral range.
ip netns exec fw-box python3 "$T/listen.py" 45123 & sleep 0.5
[ "$(ip netns exec fw-lan python3 "$T/connect.py" 45123)" = open ] || fail "a port the system hands out (Soloist's, for the Spotify app) isn't reachable from home"
wait; echo "ok: a port the system hands out reachable from home (Spotify Connect)"
ip netns exec fw-box python3 "$T/listen.py" 22 & sleep 0.5
[ "$(ip netns exec fw-lan python3 "$T/connect.py" 22)" = closed ] || fail "SSH's port is reachable, even with something listening on it"
kill %1 2>/dev/null; wait 2>/dev/null; echo "ok: SSH's port closed, even with something listening on it"
# Item 630: from outside the home network, Mandarin's ports are closed. The box with a public address beside its home
# one (as on a router's open port, or a box straight on the internet), and a sender from a public address.
ip -n fw-box addr add 203.0.113.2/24 dev fw-a && ip -n fw-lan addr add 203.0.113.9/24 dev fw-b || fail "the public addresses couldn't be added"
for p in 80 445 3483 3500 5357; do
  ip netns exec fw-box python3 "$T/listen.py" "$p" & sleep 0.5
  [ "$(ip netns exec fw-lan python3 "$T/from.py" 203.0.113.9 203.0.113.2 "$p")" = closed ] || fail "port $p is reachable from outside the home network (IPv4)"
  [ "$(ip netns exec fw-lan python3 "$T/from.py" 192.168.77.3 192.168.77.2 "$p")" = open ] || fail "port $p isn't reachable from home (IPv4)"
  wait; echo "ok: port $p from home only (IPv4)"
done
# IPv6: the home network's prefix (2001:db8:77::/64, the router's), and a sender from another one (2001:db8:99::3,
# reached through the router, as from the internet).
ip -n fw-box -6 addr add 2001:db8:77::2/64 dev fw-a nodad && ip -n fw-lan -6 addr add 2001:db8:77::3/64 dev fw-b nodad \
  && ip -n fw-lan -6 addr add 2001:db8:99::3/128 dev fw-b nodad && ip -n fw-box -6 route add 2001:db8:99::/64 via 2001:db8:77::3 \
  || fail "the IPv6 addresses couldn't be added"
ip netns exec fw-box python3 "$T/listen.py" 3500 & sleep 0.5
[ "$(ip netns exec fw-lan python3 "$T/from.py" 2001:db8:77::3 2001:db8:77::2 3500)" = closed ] || fail "before home-prefixes ran, port 3500 is reachable from a public IPv6 address"
kill %1 2>/dev/null; wait 2>/dev/null
ip netns exec fw-box python3 "$PREFIXES" || fail "home-prefixes failed"
ip netns exec fw-box nft list set inet mandarin own6 | grep -q '2001:db8:77::/64' || fail "home-prefixes didn't put the home network's prefix in the firewall"
! ip netns exec fw-box nft list set inet mandarin own6 | grep -q '2001:db8:99' || fail "home-prefixes put a prefix behind the router in the firewall"
for p in 80 445 3483 3500 5357; do
  ip netns exec fw-box python3 "$T/listen.py" "$p" & sleep 0.5
  [ "$(ip netns exec fw-lan python3 "$T/from.py" 2001:db8:77::3 2001:db8:77::2 "$p")" = open ] || fail "port $p isn't reachable from the home network's own IPv6 prefix"
  wait
  ip netns exec fw-box python3 "$T/listen.py" "$p" & sleep 0.5
  [ "$(ip netns exec fw-lan python3 "$T/from.py" 2001:db8:99::3 2001:db8:77::2 "$p")" = closed ] || fail "port $p is reachable from an IPv6 address outside the home network"
  kill %1 2>/dev/null; wait 2>/dev/null; echo "ok: port $p from home only (IPv6)"
done
echo PASS
