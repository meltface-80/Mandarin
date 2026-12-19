"use strict";
/*
 * fake-renderer.js — a UPnP/DLNA media renderer on loopback: its description,
 * ConnectionManager.GetProtocolInfo, a plain AVTransport and RenderingControl,
 * and — when asked for — the LinkPlay HTTP API a WiiM answers beside UPnP.
 *
 * Like the fake Sonos rooms, on Play it FETCHES the track it was given, the
 * way a device does, and records what came back: that is what proves a file
 * reaches a renderer bit-perfect, or converted to what the device takes. A
 * track "plays" in real time for as long as its DIDL says it lasts, then the
 * next URI (SetNextAVTransportURI) starts by itself — or, told not to honour
 * one, the renderer simply stops, as a device without that action would.
 */
const http = require("http");
const XML = require("./fake-xml");

function envelope(action, service, args) {
  const body = Object.entries(args || {}).map(([k, v]) => `<${k}>${XML.escape(v)}</${k}>`).join("");
  return `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>` +
    `<u:${action}Response xmlns:u="${service}">${body}</u:${action}Response></s:Body></s:Envelope>`;
}
function fault(code) {
  return `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><s:Fault>` +
    `<faultcode>s:Client</faultcode><faultstring>UPnPError</faultstring><detail>` +
    `<UPnPError xmlns="urn:schemas-upnp-org:control-1-0"><errorCode>${code}</errorCode></UPnPError>` +
    `</detail></s:Fault></s:Body></s:Envelope>`;
}

const SINK_WIIM = "http-get:*:audio/flac:*,http-get:*:audio/x-flac:*,http-get:*:audio/wav:*,http-get:*:audio/x-wav:*," +
  "http-get:*:audio/mp4:*,http-get:*:audio/mpeg:*,http-get:*:audio/aac:*,http-get:*:audio/ogg:*," +
  "http-get:*:audio/L16;rate=44100;channels=2:DLNA.ORG_PN=LPCM,http-get:*:audio/L16;rate=48000;channels=2:DLNA.ORG_PN=LPCM";

const AVT = "urn:schemas-upnp-org:service:AVTransport:1";
const RC = "urn:schemas-upnp-org:service:RenderingControl:1";
const CM = "urn:schemas-upnp-org:service:ConnectionManager:1";

class FakeRenderer {
  constructor({ name, manufacturer = "Acme", model = "Streamer", modelNumber = "1", udn, sink = SINK_WIIM,
                linkplay = null, dac = null, nested = false, urlBase = false, noAvTransport = false, setNext = true, namesNext = false, namesFirst = false,
                slowToName = 0, escapesUri = false, fetches = true, dacMisses = 0, nowMisses = 0 } = {}) {
    // dac: a Mandarin Bridge renderer's /dac.json "dac" part ({ rates, bits, dsd, … }, Renderers/MandarinBridge.cs), served with what plays now.
    // dacMisses: that many /dac.json asks, while it plays, left unanswered (503); nowMisses: that many said to play nothing
    // (now: null), as an app busy or between tracks says (item 314).
    this.dacMisses = dacMisses; this.nowMisses = nowMisses;
    // namesNext: GetPositionInfo names the next URI as soon as it is set, while the first goes on playing (a FiiO SR11, item 233).
    // namesFirst: GetPositionInfo and its events name the URI it was set to play all along, past the next it moved on to by
    // itself, its position from that one's start (a Chord Poly playing DSFs made of PCM, item 299).
    // slowToName: GetPositionInfo names the URI it played before for that many reads after a new one is set (item 150);
    // escapesUri: it names its URI with its &s escaped (item 305); fetches: false, it never pulls what it is told to play.
    Object.assign(this, { name, manufacturer, model, modelNumber, sink, linkplay, dac, nested, urlBase, noAvTransport, setNext, namesNext, namesFirst,
      slowToName, escapesUri, pulls: fetches });
    this.stale = 0; this.before = "";
    this.setUri = "";
    this.udn = udn || ("uuid:" + require("crypto").randomUUID());
    this.requests = [];
    this.log = [];              // AVTransport / RenderingControl actions, in order
    this.fetches = [];          // what the device pulled when told to play
    this.port = 0;
    // transport
    this.state = "NO_MEDIA_PRESENT";
    this.uri = ""; this.meta = "";
    // A length the device says of what it plays, whatever the track's is (a FiiO SR11 of a WAV whose length is open, item 245).
    this.reportedDuration = null;
    // At a track's end with nothing to follow, still PLAYING, its clock stopped at the end: a FiiO SR11 at the end of
    // a WAV whose length is left open (item 246) waits there for more that never comes.
    this.hangAtEnd = false; this.hung = false;
    this.nextUri = ""; this.nextMeta = "";
    this.actions = []; this.slow = {};
    this.position = 0; this.at = Date.now();
    this.volume = 25; this.muted = false;
    this.endTimer = null;
    this.subscribers = [];      // GENA: [{ sid, callback }]
    this.refusals = [];         // what was asked while offline: the action, or the method and path
    this.notified = 0;
  }

  /* NOTIFY every subscriber that the transport changed (LastChange). */
  notify() {
    const lc = XML.escape(`<Event xmlns="urn:schemas-upnp-org:metadata-1-0/AVT/"><InstanceID val="0"><TransportState val="${this.state}"/><CurrentTrackURI val="${XML.escape(this.named())}"/></InstanceID></Event>`);
    const body = `<?xml version="1.0"?><e:propertyset xmlns:e="urn:schemas-upnp-org:event-1-0"><e:property><LastChange>${lc}</LastChange></e:property></e:propertyset>`;
    for (const s of this.subscribers) {
      const u = new URL(s.callback);
      const req = http.request({ hostname: u.hostname, port: u.port || 80, path: u.pathname, method: "NOTIFY",
        headers: { "Content-Type": 'text/xml; charset="utf-8"', NT: "upnp:event", NTS: "upnp:propchange", SID: s.sid, SEQ: String(this.notified) } }, (res) => { res.resume(); });
      req.on("error", () => {});
      req.end(body);
      this.notified++;
    }
  }

  /* The URI the device says it plays: the one playing, or with namesFirst the one it was set to (item 299). */
  named() {
    const u = this.namesFirst && this.setUri ? this.setUri : this.uri;
    return this.escapesUri ? u.replace(/&/g, "&amp;") : u;
  }

  get location() { return `http://127.0.0.1:${this.port}/description.xml`; }

  // ------------------------------------------------------------ description

  service(name) {
    return `<service><serviceType>urn:schemas-upnp-org:service:${name}:1</serviceType><serviceId>urn:upnp-org:serviceId:${name}</serviceId>` +
      `<SCPDURL>/upnp/${name}.xml</SCPDURL><controlURL>${this.urlBase ? "" : "/"}upnp/control/${name}1</controlURL><eventSubURL>/upnp/event/${name}1</eventSubURL></service>`;
  }

  description() {
    const services = [this.noAvTransport ? "" : this.service("AVTransport"), this.service("RenderingControl"), this.service("ConnectionManager")].join("");
    const renderer = `<device><deviceType>urn:schemas-upnp-org:device:MediaRenderer:1</deviceType>` +
      `<friendlyName>${XML.escape(this.name)}</friendlyName><manufacturer>${XML.escape(this.manufacturer)}</manufacturer>` +
      `<modelName>${XML.escape(this.model)}</modelName><modelNumber>${XML.escape(this.modelNumber)}</modelNumber>` +
      `<UDN>${this.udn}</UDN><serviceList>${services}</serviceList></device>`;
    const device = this.nested
      ? `<device><deviceType>urn:schemas-upnp-org:device:Basic:1</deviceType><friendlyName>${XML.escape(this.name)} (root)</friendlyName>` +
        `<manufacturer>${XML.escape(this.manufacturer)}</manufacturer><modelName>TV</modelName><UDN>uuid:root-${this.udn.slice(5)}</UDN>` +
        `<deviceList>${renderer}</deviceList></device>`
      : renderer;
    return `<?xml version="1.0"?><root xmlns="urn:schemas-upnp-org:device-1-0"><specVersion><major>1</major><minor>0</minor></specVersion>` +
      (this.urlBase ? `<URLBase>http://127.0.0.1:${this.port}/</URLBase>` : "") + device + `</root>`;
  }

  // ------------------------------------------------------------ transport

  pos() { return this.state === "PLAYING" && !this.held && !this.hung ? this.position + (Date.now() - this.at) / 1000 : this.position; }
  /* Playing on, but the clock stopped: the track can't run out until
   * release(), however long the test takes (a restart of the server under
   * test, on a busy machine) — the tracks here are only a few seconds long. */
  hold() {
    if (this.held) return;
    this.position = this.pos(); this.held = true;
    if (this.endTimer) { clearTimeout(this.endTimer); this.endTimer = null; }
  }
  release() {
    if (!this.held) return;
    this.held = false; this.at = Date.now();
    if (this.state === "PLAYING") this.armEnd();
  }
  setPos(s) { this.position = s; this.at = Date.now(); this.hung = false; }
  duration() {
    const it = XML.parseItems(this.meta || "")[0] || {};
    return it.duration || 3;
  }

  fetchCurrent() {
    if (!this.uri || !this.pulls) return;
    const entry = { uri: this.uri, status: 0, type: "", bytes: 0, chunks: [], done: false };
    this.fetches.push(entry);
    const req = http.get(this.uri, (res) => {
      entry.status = res.statusCode;
      entry.type = res.headers["content-type"] || "";
      entry.length = res.headers["content-length"] || null;
      res.on("data", c => { entry.bytes += c.length; if (entry.bytes < 4 * 1024 * 1024) entry.chunks.push(c); });
      res.on("end", () => { entry.done = true; entry.body = Buffer.concat(entry.chunks); delete entry.chunks; });
    });
    req.on("error", (e) => { entry.error = e.message; entry.done = true; });
  }

  // Playing in real time: when the track's length is up, the next URI (if
  // one was set) starts by itself, else the device stops.
  armEnd() {
    if (this.endTimer) clearTimeout(this.endTimer);
    if (this.held) { this.endTimer = null; return; }
    const left = Math.max(0, this.duration() - this.pos());
    this.endTimer = setTimeout(() => {
      this.endTimer = null;
      if (this.state !== "PLAYING") return;
      if (this.nextUri) {
        this.log.push("auto-next");
        this.uri = this.nextUri; this.meta = this.nextMeta;
        this.nextUri = ""; this.nextMeta = "";
        this.setPos(0);
        this.fetchCurrent();
        this.armEnd();
        this.notify();
      } else if (this.hangAtEnd) {
        this.log.push("hung");
        this.position = this.duration(); this.hung = true;
      } else {
        this.log.push("ended");
        this.state = "STOPPED";
        this.setPos(0);
        this.notify();
      }
    }, left * 1000 + 20);
    this.endTimer.unref();
  }

  /* Off the network (offline = true): every request's connection dropped unanswered, each named in refusals. */

  /* Reads held from now on, each answered with what the device had when it was asked. */
  holdReads() { this.readGate = []; }
  /* The first n held reads answered, in the order asked; all of them, and no more holding, without n. */
  releaseReads(n) {
    const g = this.readGate || [];
    const go = n === undefined ? g.splice(0) : g.splice(0, n);
    if (n === undefined) this.readGate = null;
    for (const f of go) f();
  }

  handle(action, a) {
    this.log.push(action);
    switch (action) {
      case "GetProtocolInfo": return { Source: "", Sink: this.sink };
      case "GetTransportInfo": return { CurrentTransportState: this.state, CurrentTransportStatus: "OK", CurrentSpeed: "1" };
      case "GetPositionInfo": return {
        Track: this.uri ? "1" : "0", TrackDuration: XML.hms(this.uri ? (this.reportedDuration ?? this.duration()) : 0), TrackMetaData: this.meta, TrackURI: this.stale > 0 && this.stale-- ? this.before : this.namesNext && this.nextUri ? this.nextUri : this.named(),
        RelTime: XML.hms(this.pos()), AbsTime: "NOT_IMPLEMENTED", RelCount: "2147483647", AbsCount: "2147483647"
      };
      case "GetMediaInfo": return { NrTracks: this.uri ? "1" : "0", MediaDuration: XML.hms(this.duration()), CurrentURI: this.uri, CurrentURIMetaData: this.meta, NextURI: this.nextUri, NextURIMetaData: this.nextMeta, PlayMedium: "NETWORK", RecordMedium: "NOT_IMPLEMENTED", WriteStatus: "NOT_IMPLEMENTED" };
      case "SetAVTransportURI":
        if (this.endTimer) { clearTimeout(this.endTimer); this.endTimer = null; }
        this.before = this.uri; this.stale = this.slowToName;
        this.uri = this.setUri = a.CurrentURI; this.meta = a.CurrentURIMetaData || "";
        this.nextUri = ""; this.nextMeta = "";
        this.state = this.uri ? "STOPPED" : "NO_MEDIA_PRESENT";
        this.setPos(0);
        return {};
      case "SetNextAVTransportURI":
        if (!this.setNext) throw 401;
        this.nextUri = a.NextURI || ""; this.nextMeta = a.NextURIMetaData || "";
        return {};
      case "Play":
        if (!this.uri) throw 701;
        if (this.state !== "PLAYING") { this.setPos(this.state === "PAUSED_PLAYBACK" ? this.position : 0); this.state = "PLAYING"; this.fetchCurrent(); this.armEnd(); }
        return {};
      case "Pause":
        if (this.state === "PLAYING") { this.position = this.pos(); this.at = Date.now(); this.state = "PAUSED_PLAYBACK"; if (this.endTimer) { clearTimeout(this.endTimer); this.endTimer = null; } }
        return {};
      case "Stop":
        this.state = this.uri ? "STOPPED" : "NO_MEDIA_PRESENT"; this.setPos(0);
        if (this.endTimer) { clearTimeout(this.endTimer); this.endTimer = null; }
        return {};
      case "Seek":
        if (a.Unit !== "REL_TIME") throw 710;
        this.setPos(XML.toSeconds(a.Target));
        if (this.state === "PLAYING") this.armEnd();
        return {};
      case "GetVolume": return { CurrentVolume: String(this.volume) };
      case "SetVolume": this.volume = Number(a.DesiredVolume); return {};
      case "GetMute": return { CurrentMute: this.muted ? "1" : "0" };
      case "SetMute": this.muted = a.DesiredMute === "1" || a.DesiredMute === "true"; return {};
      default: throw 401;
    }
  }

  // ------------------------------------------------------------ http

  start() {
    this.server = http.createServer((req, res) => {
      // Its event subscriptions alone dropped unanswered (dropSubscribe): asked while it was off the network.
      if (this.offline || (this.dropSubscribe && req.method === "SUBSCRIBE")) {
        this.refusals.push((/#(\w+)/.exec(req.headers.soapaction || "") || [])[1] || req.method + " " + req.url);
        req.socket.destroy(); return;
      }
      const u = new URL(req.url, "http://x");
      this.requests.push({ method: req.method, path: u.pathname, query: u.search, soap: req.headers.soapaction || "" });
      if (req.method === "GET" && u.pathname === "/description.xml") {
        res.writeHead(200, { "Content-Type": "text/xml" });
        return res.end(this.description());
      }
      // Mandarin Bridge's recording of what it feeds the DAC, for the server's bit-perfect check (item 275): test/fake-capture.js.
      if (this.dac && this.dac.capture && /^\/capture((\/\d+)?\.wav(\.json)?|\/\d+)?$/.test(u.pathname)) return require("./fake-capture").handle(this, req, res, u);
      // A Bridge's own log (item 291, BridgeLog.kt): dac.log, its text, at /log, named in its /dac.json.
      if (this.dac && typeof this.dac.log === "string" && req.method === "GET" && u.pathname === "/log") {
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        // dac.logEndless(n): a log that never ends, its nth line every 50 ms until the asker hangs up (item 642).
        if (this.dac.logEndless) {
          let n = 0;
          const each = setInterval(() => res.write(this.dac.logEndless(n++)), 50);
          res.on("close", () => clearInterval(each));
          return;
        }
        return res.end(this.dac.log);
      }
      if (req.method === "GET" && u.pathname === "/dac.json") {
        if (!this.dac) { res.writeHead(404); return res.end(); }
        // What the DAC is being fed: read from the file the device fetched for the track playing, as the app reads its
        // own stream. Until that file is in, nothing (item 496): the last track's format was said for the new one where
        // its fetch was slow, as no Bridge would.
        const last = [...this.fetches].reverse().find(f => f.uri === this.uri && f.body && f.body.length > 42);
        const info = last ? require("./fixtures").probe(last.body) : null;
        const dsd = last && /\.dsf\b|\.dff\b/.test(last.uri) ? (this.dac.dsd || [64])[0] : 0;
        // renderer.nowExtra: more of what the app says it feeds its DAC (item 287: its words' bits, its volume, untouched).
        let now = this.state === "PLAYING" && (info || dsd) ? Object.assign({ rate: dsd ? dsd * 44100 / 32 : info.rate, bits: dsd ? 32 : info.bits, dsd, kind: dsd ? "dsd" : "pcm", transport: this.state }, this.nowExtra || {}) : null;
        if (now && this.dacMisses > 0) { this.dacMisses--; res.writeHead(503); return res.end(); }
        if (now && this.nowMisses > 0) { this.nowMisses--; now = null; }
        res.writeHead(200, { "Content-Type": "application/json" });
        // dac.platform, dac.bridgeVersion: which Bridge it says it is (item 412: a Linux one, its version).
        return res.end(JSON.stringify({ model: "Mandarin Bridge", version: this.dac.bridgeVersion || "0.2.0", platform: this.dac.platform, name: this.name, udn: this.udn, dac: Object.assign({ attached: true, permission: true }, this.dac), now,
          capture: this.dac.capture ? "/capture" : undefined, capture_parts: this.dac.captureParts ? true : undefined,
          log: typeof this.dac.log === "string" ? "/log" : undefined }));
      }
      if (req.method === "GET" && u.pathname === "/httpapi.asp") {
        if (!this.linkplay) { res.writeHead(404); return res.end(); }
        const cmd = u.searchParams.get("command");
        res.writeHead(200, { "Content-Type": "text/html" });
        if (cmd === "getStatusEx") {
          return res.end(JSON.stringify(Object.assign({
            uuid: "FF31F09E" + this.udn.slice(-8), DeviceName: this.name, project: "WiiM_Pro_Plus",
            firmware: "4.8.612345", hardware: "Allwinner-R329", MAC: "00:11:22:33:44:55"
          }, this.linkplay)));
        }
        if (cmd === "getMetaInfo") {
          // What the decoder is really running: read from the FLAC it fetched.
          const last = [...this.fetches].reverse().find(f => f.body && f.body.length > 42);
          const info = last ? require("./fixtures").probe(last.body) : null;
          return res.end(JSON.stringify({ metaData: info
            ? { title: "", artist: "", album: "", sampleRate: String(info.rate), bitDepth: String(info.bits), bitRate: "" }
            : {} }));
        }
        return res.end("unknown command");
      }
      if (req.method === "SUBSCRIBE") {
        if (req.headers.sid) {
          const s = this.subscribers.find(x => x.sid === req.headers.sid);
          res.writeHead(s ? 200 : 412, s ? { SID: s.sid, TIMEOUT: "Second-1800" } : {}); return res.end();
        }
        const cb = (/<([^>]+)>/.exec(req.headers.callback || "") || [])[1];
        if (!cb) { res.writeHead(412); return res.end(); }
        const sid = "uuid:sub-" + (this.subscribers.length + 1) + "-" + Date.now();
        this.subscribers.push({ sid, callback: cb });
        res.writeHead(200, { SID: sid, TIMEOUT: "Second-1800" }); res.end();
        setTimeout(() => this.notify(), 50);   // the initial event, as the spec asks
        return;
      }
      if (req.method === "UNSUBSCRIBE") {
        this.subscribers = this.subscribers.filter(x => x.sid !== req.headers.sid);
        res.writeHead(200); return res.end();
      }
      if (req.method === "POST") {
        const chunks = [];
        req.on("data", c => chunks.push(c));
        req.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8");
          const doc = XML.parse(body);
          const b = doc && doc.Envelope && doc.Envelope.Body;
          const [actionTag, node] = Object.entries(b || {}).find(([k]) => !k.startsWith("@")) || [];
          const args = {};
          for (const [k, v] of Object.entries(node || {})) if (!k.startsWith("@")) args[k] = XML.text(v);
          const service = u.pathname.endsWith("ConnectionManager1") ? CM : u.pathname.endsWith("RenderingControl1") ? RC : AVT;
          res.setHeader("Content-Type", 'text/xml; charset="utf-8"');
          if ((service === AVT && this.noAvTransport) || !actionTag) { res.statusCode = 404; return res.end(); }
          // Every action told, in order (item 264).
          this.actions.push(actionTag);
          const answer = () => {
            try {
              const before = this.state + "|" + this.uri;
              const out = this.handle(actionTag, args);
              // A slow device (holdReads): what it had when asked, answered only when the test lets it (releaseReads).
              if (this.readGate && /^Get(Position|Transport)Info$/.test(actionTag)) { this.readGate.push(() => res.end(envelope(actionTag, service, out))); return; }
              res.end(envelope(actionTag, service, out));
              if (this.state + "|" + this.uri !== before) this.notify();
            } catch (code) {
              res.statusCode = 500;
              res.end(fault(typeof code === "number" ? code : 501));
            }
          };
          // An action slow to answer (slow: { action: ms }: a FiiO SR11 fetches the track it is given before it answers).
          if (this.slow[actionTag]) setTimeout(answer, this.slow[actionTag]);
          else answer();
        });
        return;
      }
      res.writeHead(404); res.end();
    });
    return new Promise((resolve, reject) => {
      this.server.on("error", reject);
      this.server.listen(0, "127.0.0.1", () => { this.port = this.server.address().port; resolve(this); });
    });
  }

  stop() {
    if (this.endTimer) { clearTimeout(this.endTimer); this.endTimer = null; }
    return new Promise((resolve) => {
      if (!this.server) return resolve();
      if (this.server.closeAllConnections) this.server.closeAllConnections();
      this.server.close(() => resolve());
      this.server = null;
    });
  }
}

/* A renderer's id in the server's lists, from its UDN (Renderers/Discovery.cs IdFor). */
const idFor = (udn) => "UPNP_" + String(udn || "").replace(/^uuid:/i, "").trim();

module.exports = { FakeRenderer, SINK_WIIM, idFor };
