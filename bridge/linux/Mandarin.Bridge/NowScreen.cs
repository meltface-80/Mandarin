// NowScreen.cs — the Bridge's Now Playing screen (item 546), made for the TV or the receiver's screen on its HDMI port:
// the Pi starts it full screen at boot (bridge/pi: cage and cog), and any browser may open it (http://<it>:49494/now).
// The cover large on the left over its own blurred colour, the title in a serif, the artist in brass, the album; how
// it goes out ("5.1 · 24-bit / 96 kHz · DENON-AVR (HDMI)"); where in the track, moving between reads. With nothing
// playing, the Bridge's name and the time. It reads /api/now every second; nothing on it is touched.
namespace Mandarin.Bridge;

internal static class NowScreen
{
    public const string Page = """
        <!doctype html>
        <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Now Playing — Mandarin Bridge</title>
        <style>
        :root { --ink: #f4efe6; --dim: rgba(244,239,230,.62); --brass: #d4ad62; --bg: #0d0e10; }
        * { box-sizing: border-box; margin: 0; }
        html, body { height: 100%; background: var(--bg); color: var(--ink); overflow: hidden; cursor: none;
          font-family: "Manrope", "Inter", "Segoe UI", "DejaVu Sans", system-ui, sans-serif; }
        #back { position: fixed; inset: -10vh; background: center / cover no-repeat; filter: blur(60px) saturate(1.3) brightness(.38); transform: scale(1.1); transition: background-image 1s; }
        main { position: relative; height: 100%; display: flex; align-items: center; gap: 6vw; padding: 8vh 7vw; }
        #cover { flex: none; width: min(62vh, 44vw); aspect-ratio: 1; border-radius: 1.2vh; background: #22252a center / cover no-repeat; box-shadow: 0 3vh 8vh rgba(0,0,0,.55); }
        #words { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1.6vh; }
        #title { font-family: "Young Serif", Georgia, "DejaVu Serif", serif; font-size: clamp(28px, 7vh, 96px); line-height: 1.08; overflow-wrap: anywhere;
          display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        #artist { color: var(--brass); font-size: clamp(18px, 4vh, 52px); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #album { color: var(--dim); font-size: clamp(16px, 3vh, 40px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #how { margin-top: 2vh; display: flex; flex-wrap: wrap; gap: 1.2vh; }
        .chip { border: 1px solid rgba(212,173,98,.55); color: var(--brass); border-radius: 99px; padding: .5vh 1.6vh; font-size: clamp(13px, 2.2vh, 28px); font-weight: 600; }
        .chip.quiet { border-color: rgba(244,239,230,.25); color: var(--dim); font-weight: 500; }
        #bar { margin-top: 5vh; height: .7vh; min-height: 4px; border-radius: 99px; background: rgba(244,239,230,.16); overflow: hidden; }
        #fill { height: 100%; width: 0; background: var(--brass); }
        #times { display: flex; justify-content: space-between; color: var(--dim); font-size: clamp(13px, 2.2vh, 28px); font-variant-numeric: tabular-nums; margin-top: 1vh; }
        #idle { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2vh; }
        #clock { font-family: "Young Serif", Georgia, "DejaVu Serif", serif; font-size: clamp(48px, 18vh, 220px); font-variant-numeric: tabular-nums; }
        #named { color: var(--brass); font-size: clamp(18px, 3.4vh, 44px); font-weight: 600; }
        #waiting { color: var(--dim); font-size: clamp(14px, 2.4vh, 30px); }
        .paused #cover { opacity: .55; } .paused #fill { background: var(--dim); }
        </style></head>
        <body>
        <div id="back"></div>
        <main id="playing" hidden>
          <div id="cover"></div>
          <div id="words"><div id="title"></div><div id="artist"></div><div id="album"></div><div id="how"></div>
            <div id="bar"><div id="fill"></div></div><div id="times"><span id="at">0:00</span><span id="length"></span></div></div>
        </main>
        <div id="idle"><div id="clock"></div><div id="named">Mandarin Bridge</div><div id="waiting"></div></div>
        <script>
        const $ = (id) => document.getElementById(id);
        const LAYOUT = { 1: "Mono", 2: "Stereo", 3: "2.1", 4: "4.0", 5: "5.0", 6: "5.1", 7: "6.1", 8: "7.1" };
        let now = null, readAt = 0;
        const clock = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x; };
        function how(n) {
          const chips = [];
          if (n.channels) chips.push(LAYOUT[n.channels] || n.channels + " channels");
          if (n.kind === "dsd" || n.kind === "dop") chips.push("DSD" + n.dsd + (n.kind === "dop" ? " (DoP)" : ""));
          else if (n.rate) chips.push((n.bits ? n.bits + "-bit / " : "") + (n.rate / 1000).toFixed(n.rate % 1000 ? 1 : 0) + " kHz");
          return chips;
        }
        function show(n) {
          now = n; readAt = performance.now();
          const on = n.state !== "idle" && n.title;
          $("playing").hidden = !on; $("idle").hidden = on;
          document.body.classList.toggle("paused", n.state === "paused");
          $("named").textContent = n.name || "Mandarin Bridge";
          $("waiting").textContent = n.mandarin ? (n.output ? "Ready on " + n.output : "No output: plug in a DAC or a screen") : "Looking for Mandarin on the network…";
          if (!on) return;
          if ($("title").textContent !== n.title) { $("title").textContent = n.title; }
          $("artist").textContent = n.artist || ""; $("album").textContent = n.album || "";
          const art = n.art ? 'url("' + n.art.replace(/"/g, "%22") + '")' : "";
          if ($("cover").dataset.art !== (n.art || "")) { $("cover").dataset.art = n.art || ""; $("cover").style.backgroundImage = art; $("back").style.backgroundImage = art; }
          const how2 = $("how"); how2.textContent = "";
          for (const t of how(n)) { const s = document.createElement("span"); s.className = "chip"; s.textContent = t; how2.append(s); }
          if (n.output) { const s = document.createElement("span"); s.className = "chip quiet"; s.textContent = n.output; how2.append(s); }
          $("length").textContent = n.duration ? clock(n.duration) : "";
          $("bar").hidden = !n.duration;
        }
        function frame() {
          $("clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          if (now && now.state !== "idle") {
            const at = (now.seconds || 0) + (now.state === "playing" ? (performance.now() - readAt) / 1000 : 0);
            const s = now.duration ? Math.min(at, now.duration) : at;
            $("at").textContent = clock(s);
            if (now.duration) $("fill").style.width = (100 * s / now.duration).toFixed(2) + "%";
          }
          requestAnimationFrame(frame);
        }
        async function tick() { try { show(await (await fetch("/api/now", { cache: "no-store" })).json()); } catch (e) { /* the Bridge restarting: the last shown kept */ } }
        tick(); setInterval(tick, 1000); requestAnimationFrame(frame);
        </script>
        </body></html>
        """;
}
