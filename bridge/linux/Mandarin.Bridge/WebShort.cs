// WebShort.cs — the Raspberry Pi image's page (bug list item 711), at its address (http://<it>:49494/): short, nothing
// to set. Its name, the DAC, what plays, and its volume as Mandarin's Settings → Audio Devices set it (software volume,
// start-up volume, volume limit: Volume.cs) beside the level it plays at now, so the two can be checked against each
// other. Everything is set in Mandarin; the page reads /api/state every two seconds.
namespace Mandarin.Bridge;

internal static class WebShort
{
    public const string Page = """
        <!doctype html>
        <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Mandarin Bridge</title>
        <style>
        :root { color-scheme: light dark; --bg: #f6f4f1; --card: #fff; --ink: #1d1b19; --dim: #6b655e; --line: #e4dfd8; --brand: #e8772e; }
        @media (prefers-color-scheme: dark) { :root { --bg: #141312; --card: #1e1c1a; --ink: #f1ede8; --dim: #a39b92; --line: #34302c; } }
        * { box-sizing: border-box; }
        body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
        main { max-width: 560px; margin: 0 auto; padding: 24px 16px 48px; }
        h1 { font-size: 24px; margin: 0 0 4px; } .sub { color: var(--dim); margin: 0 0 20px; font-size: 14px; }
        section { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 16px; margin-bottom: 14px; }
        h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 0 0 10px; }
        .status { font-size: 18px; font-weight: 600; } .dim { color: var(--dim); font-size: 14px; }
        table { width: 100%; border-collapse: collapse; } td { padding: 8px 0; border-top: 1px solid var(--line); } tr:first-child td { border-top: 0; }
        td:last-child { text-align: right; font-weight: 600; }
        </style></head>
        <body><main>
        <h1 id="name">Mandarin Bridge</h1>
        <p class="sub" id="version"></p>
        <section><h2>Now</h2><div class="status" id="status">…</div><div class="dim" id="dac"></div><div class="dim" id="track"></div></section>
        <section><h2>Volume</h2>
          <table>
            <tr><td>Software volume</td><td id="software">…</td></tr>
            <tr><td>Start-up volume</td><td id="startup">…</td></tr>
            <tr><td>Volume limit</td><td id="limit">…</td></tr>
            <tr><td>Playing at now</td><td id="level">…</td></tr>
          </table>
          <p class="dim" id="told"></p>
          <p class="dim">Set in Mandarin: Settings → Audio Devices → this Bridge. This page shows what the Bridge was given, to check that it matches.</p>
        </section>
        <section><h2>Mandarin</h2><div class="dim" id="mandarin"></div></section>
        <script>
        const $ = id => document.getElementById(id);
        function show(s) {
          $("name").textContent = s.name; $("version").textContent = "Mandarin Bridge " + s.version;
          $("status").textContent = s.status;
          const cur = (s.dacs || []).find(d => d.key === s.dac);
          $("dac").textContent = cur ? cur.name + " · " + cur.takes : "No USB DAC plugged in";
          $("track").textContent = s.track && s.track.title ? s.track.title + (s.track.artist ? " · " + s.track.artist : "") : "";
          const v = s.volume || {};
          $("software").textContent = v.software_volume ? "On" : "Off (fixed: untouched)";
          $("startup").textContent = v.startup_volume + " / 100";
          $("limit").textContent = v.volume_limit == null ? "None" : v.volume_limit + " / 100";
          $("level").textContent = v.level + " / 100" + (v.db == null ? " (silent)" : v.db === 0 ? " (untouched)" : " (" + v.db + " dB)");
          $("told").textContent = v.told ? "Given by Mandarin " + new Date(v.told).toLocaleString() : "Not given by Mandarin since the Bridge started: as it last was";
          $("mandarin").textContent = s.mandarin ? "Played by Mandarin at " + s.mandarin.at + ", heard " + s.mandarin.seconds_ago + " s ago" : "Not connected to Mandarin";
        }
        async function tick() { try { show(await (await fetch("/api/state", { cache: "no-store" })).json()); } catch (e) { $("status").textContent = "Not answering"; } }
        tick(); setInterval(tick, 2000);
        </script>
        </main></body></html>
        """;
}
