"""history.py: a year of listening laid down in the demo library's database (tools/screens/serve.js), so Stats,
Recently played and Your year in music have something to show: each album heard all through a number of times,
spread over the year, the first albums most often, and four of them today.
    python3 tools/screens/history.py <data>/musicd.db
"""
import sqlite3
import sys
import time

db = sqlite3.connect(sys.argv[1])
now = int(time.time() * 1000)
day = 86400 * 1000
albums = db.execute("SELECT id, title, artist FROM albums ORDER BY id").fetchall()
rows = []
for n, (album, title, artist) in enumerate(albums):
    tracks = db.execute("SELECT id, title, duration FROM tracks WHERE album_id = ? ORDER BY disc_no, track_no", (album,)).fetchall()
    times = max(1, 12 - n)
    for k in range(times):
        start = now - (3 + (n * 17 + k * 29) % 340) * day + (n * 3600 * 1000)
        if n < 4 and k == 0:
            start = now - (4 - n) * 3600 * 1000   # today: Recently played
        at = start
        for track, name, secs in tracks:
            rows.append((album, track, name, artist, title, "Living Room", at, secs))
            at += int(secs * 1000)
db.executemany("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts, secs) VALUES(?, ?, ?, ?, ?, ?, ?, ?)", rows)
db.commit()
print(f"screens: {len(rows)} plays laid down")
