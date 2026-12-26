"""shoot.py: the site's screenshots, taken from Mandarin Remote in an Android emulator (.github/workflows/screenshots.yml).

The app is driven as a person would, through adb: it is connected to the demo server (tools/screens/serve.js, on the
emulator's host, 10.0.2.2), signed in, and each screen opened by tapping what it shows; each screen is kept as a PNG,
with what the screen held (uiautomator's dump) beside it, so a step that missed can be put right. A step that misses
is said and the next one tried.
    python3 tools/screens/shoot.py <out folder>
"""
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

OUT = sys.argv[1] if len(sys.argv) > 1 else "screens-out"
APP = "com.musicd.server.remote"
USER, PASS = "tester", "correct horse battery staple"
os.makedirs(OUT, exist_ok=True)
log = open(os.path.join(OUT, "steps.txt"), "w")


def say(*a):
    line = " ".join(str(x) for x in a)
    print(line, flush=True)
    log.write(line + "\n")
    log.flush()


def adb(*args, out=False):
    r = subprocess.run(["adb", *args], capture_output=True, timeout=60)
    return r.stdout if out else r.returncode


def dump():
    """The screen's nodes: (text, description, class, clickable, (x, y) of its middle)."""
    for _ in range(3):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        raw = adb("exec-out", "cat", "/sdcard/ui.xml", out=True)
        try:
            root = ET.fromstring(raw)
            break
        except ET.ParseError:
            time.sleep(1)
    else:
        return [], b""
    nodes = []
    for n in root.iter("node"):
        b = re.findall(r"\d+", n.get("bounds", ""))
        if len(b) != 4:
            continue
        x1, y1, x2, y2 = map(int, b)
        nodes.append((n.get("text", ""), n.get("content-desc", ""), n.get("class", ""), n.get("clickable") == "true", ((x1 + x2) // 2, (y1 + y2) // 2), (x1, y1, x2, y2)))
    return nodes, raw


def find(pattern, timeout=20, cls=None):
    """The first node whose text or description matches [pattern], waited for."""
    rx = re.compile(pattern, re.I)
    end = time.time() + timeout
    while True:
        nodes, _ = dump()
        for n in nodes:
            if (rx.search(n[0]) or rx.search(n[1])) and (cls is None or cls in n[2]):
                return n
        if time.time() > end:
            return None
        time.sleep(1)


def tap(pattern, timeout=20):
    n = find(pattern, timeout)
    if not n:
        raise LookupError(f"nothing reads /{pattern}/")
    adb("shell", "input", "tap", str(n[4][0]), str(n[4][1]))
    say(f"  tapped '{n[0] or n[1]}'")
    time.sleep(2)


def tap_at(x, y):
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(2)


def type_into(index, text):
    """[text] typed into the screen's [index]th text box."""
    boxes = [n for n in dump()[0] if "EditText" in n[2]]
    if len(boxes) <= index:
        raise LookupError(f"no text box {index} (there are {len(boxes)})")
    tap_at(*boxes[index][4])
    adb("shell", "input", "text", text.replace(" ", "%s"))
    time.sleep(1)


def swipe_up(fraction=0.5):
    adb("shell", "input", "swipe", "540", "1800", "540", str(int(1800 - 1400 * fraction)), "400")
    time.sleep(2)


def shot(name):
    png = adb("exec-out", "screencap", "-p", out=True)
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(png)
    nodes, raw = dump()
    with open(os.path.join(OUT, name + ".xml"), "wb") as f:
        f.write(raw)
    words = [n[0] or n[1] for n in nodes if (n[0] or n[1])]
    say(f"  kept {name}: " + " | ".join(words)[:1500])


def step(name, fn):
    say(f"step {name}")
    try:
        fn()
    except Exception as e:  # one step missing doesn't lose the rest
        say(f"  MISSED {name}: {e}")
        shot("missed-" + name)


def connect():
    adb("shell", "monkey", "-p", APP, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(8)
    shot("00-start")
    tap(r"Type its address instead", 60)
    type_into(0, "10.0.2.2")
    shot("00-address")
    tap(r"^Connect$")
    time.sleep(4)
    shot("00-signin")
    type_into(0, USER)
    type_into(1, PASS)
    adb("shell", "input", "keyevent", "111")   # the keyboard away
    tap(r"^Sign in$")
    time.sleep(10)
    # Any first-run question answered (notifications, battery): allowed.
    for _ in range(3):
        n = find(r"^(Allow|OK|Not now|Skip|Continue)$", 3)
        if not n:
            break
        tap_at(*n[4])


def home():
    time.sleep(5)
    shot("01-home")
    swipe_up(0.6)
    shot("01-home-more")
    swipe_up(-0.6)


def album():
    tap(r"Low Tide Lanterns", 20)
    time.sleep(4)
    shot("02-album")
    swipe_up(0.5)
    shot("02-album-tracks")


def play():
    tap(r"^Play( Now)?$", 10)
    time.sleep(3)
    n = find(r"This phone|On this phone|Phone", 5)
    if n:
        tap_at(*n[4])
    time.sleep(6)
    shot("03-playing-mini")
    tap(r"Lantern Song", 10)
    time.sleep(4)
    shot("03-now-playing")
    n = find(r"kHz", 5)
    if n:
        tap_at(*n[4])
        time.sleep(3)
        shot("04-signal-path")
        adb("shell", "input", "keyevent", "4")
        time.sleep(2)
    adb("shell", "input", "keyevent", "4")
    time.sleep(2)


def back_home():
    for _ in range(4):
        if find(r"^Home$", 2):
            tap(r"^Home$", 2)
            return
        adb("shell", "input", "keyevent", "4")
        time.sleep(2)


def tile(pattern, name):
    def go():
        back_home()
        for _ in range(4):
            if find(pattern, 3):
                break
            swipe_up(0.5)
        tap(pattern, 5)
        time.sleep(5)
        shot(name)
    return go


def bar(pattern, name):
    def go():
        back_home()
        tap(pattern, 10)
        time.sleep(4)
        shot(name)
    return go


step("connect", connect)
step("home", home)
step("album", album)
step("play", play)
step("search", bar(r"^Search$", "05-search"))
step("settings", bar(r"^Settings$", "06-settings"))
step("stats", tile(r"^Stats$", "07-stats"))
step("genres", tile(r"^Genres$", "08-genres"))
step("artists", tile(r"^Artists$", "09-artists"))
step("time-machine", tile(r"Time Machine", "10-time-machine"))
say("done")
