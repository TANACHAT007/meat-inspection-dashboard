// Link to the ESP32 station: USB (Web Serial) or WiFi (HTTP polling to the board's own web server).
// Both transports speak the same line protocol: send("ADV 20") → the board answers with JSON lines {"ev":...}.
// Pure helpers are tested in tests/link.test.mjs.

export const fixNan = (l) => String(l).replace(/\bnan\b/gi, 'null')
export function parseLine(raw) { try { return JSON.parse(fixNan(raw)) } catch { return null } }

// splits a stream of text chunks into complete lines
export class LineSplitter {
  constructor(cb) { this.buf = ''; this.cb = cb }
  push(text) {
    this.buf += text
    let i
    while ((i = this.buf.indexOf('\n')) >= 0) { const l = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1); if (l) this.cb(l) }
    if (this.buf.length > 2000) this.buf = ''             // never grow on garbage
  }
}

export const isLocalHost = (h) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(String(h).replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
// "192.168.1.50", "http://meat-station.local/" … → "http://192.168.1.50"
export function wifiBase(host) {
  const h = String(host || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '')
  return h ? 'http://' + h : ''
}
// an https page cannot call a plain-http board unless the browser is told to allow it (or the page itself is http://localhost)
export const mixedContentRisk = (base, pageProtocol) => pageProtocol === 'https:' && base.startsWith('http:') && !isLocalHost(base)
export const cmdUrl = (base, key, c) => `${base}/cmd?k=${encodeURIComponent(key)}&c=${encodeURIComponent(c)}`
export const pollUrl = (base, key, since) => `${base}/poll?k=${encodeURIComponent(key)}&since=${since}`
// the board's IP can change after a router/board restart (DHCP): also try its mDNS name, and the last address that worked
export const MDNS_HOST = 'meat-station.local'
export function hostCandidates(host, last) {
  const out = []
  for (const h of [host, last, MDNS_HOST]) { const b = wifiBase(h); if (b && !out.includes(b)) out.push(b) }
  return out
}
// the board restarted (its sequence counter went back to 0): start reading from the beginning again
export const nextSince = (since, seq) => (Number.isFinite(seq) && seq < since ? 0 : seq)
export const validKey = (k) => /^\d{8}$/.test(String(k || '').trim())

export const POLL_MS = 250                              // how often the page asks the board for new lines (the board answers in ~30-110 ms)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const withTimeout = (p, ms, ctrl) => { const t = setTimeout(() => ctrl.abort(), ms); return p.finally(() => clearTimeout(t)) }

export class SerialLink {
  kind = 'usb'
  constructor({ onLine, onClose }) { this.onLine = onLine; this.onClose = onClose; this.port = null; this.writer = null; this.reader = null; this.open = false; this.heard = false }
  static supported() { return typeof navigator !== 'undefined' && 'serial' in navigator }
  async connect() {
    if (!SerialLink.supported()) throw new Error('no-serial')
    this.port = await navigator.serial.requestPort()
    await this.port.open({ baudRate: 115200 })
    this.writer = this.port.writable.getWriter(); this.open = true
    this._read()
    // opening the port resets the board (it needs ~3 s to boot): ask for STATUS until it answers, up to 8 s
    for (let t0 = Date.now(); Date.now() - t0 < 8000 && !this.heard;) { await sleep(700); try { await this.send('STATUS') } catch { break } }
  }
  async _read() {
    const dec = new TextDecoder(); const split = new LineSplitter((l) => { this.heard = true; this.onLine(l) })
    try {
      while (this.open && this.port.readable) {
        this.reader = this.port.readable.getReader()
        try { for (;;) { const { value, done } = await this.reader.read(); if (done) break; if (value) split.push(dec.decode(value, { stream: true })) } }
        finally { this.reader.releaseLock() }
      }
    } catch { /* unplugged */ }
    if (this.open) { this.open = false; this.onClose?.('lost') }
  }
  async send(cmd) { if (!this.open || !this.writer) throw new Error('not-open'); await this.writer.write(new TextEncoder().encode(cmd + '\n')) }
  async close() {
    this.open = false
    try { await this.reader?.cancel() } catch { /* ignore */ }
    try { this.writer?.releaseLock() } catch { /* ignore */ }
    try { await this.port?.close() } catch { /* ignore */ }
    this.onClose?.('closed')
  }
}

export class WifiLink {
  kind = 'wifi'
  constructor({ host, key, onLine, onClose }) { this.base = wifiBase(host); this.key = String(key || '').trim(); this.onLine = onLine; this.onClose = onClose; this.open = false; this.since = 0; this.fails = 0 }
  async _get(url, ms = 3000) {
    const c = new AbortController()
    return withTimeout(fetch(url, { signal: c.signal, cache: 'no-store' }), ms, c)
  }
  async connect() {
    if (!this.base) throw new Error('no-host')
    if (!validKey(this.key)) throw new Error('bad-key')
    let r
    // 15 s: Chrome may first ask “allow access to devices on your local network”
    try { r = await this._get(this.base + '/hello', 15000) } catch (e) { throw new Error(e.name === 'AbortError' ? 'timeout' : 'blocked') }   // TypeError = unreachable OR blocked as mixed content
    if (!r.ok) throw new Error('timeout')
    const t = await this._get(pollUrl(this.base, this.key, 0)); if (t.status === 401) throw new Error('bad-key')
    this.open = true; this._poll()
    await this.send('STATUS')
  }
  async _poll() {
    while (this.open) {
      try {
        const r = await this._get(pollUrl(this.base, this.key, this.since)); const j = await r.json()
        this.since = nextSince(this.since, j.seq); this.fails = 0
        for (const l of j.lines || []) this.onLine(l)
      } catch { if (++this.fails >= 6 && this.open) { this.open = false; this.onClose?.('lost'); return } }
      await new Promise((res) => { this._wake = res; this._timer = setTimeout(res, POLL_MS) })   // a command can wake this early (_kick)
    }
  }
  _kick() { clearTimeout(this._timer); this._wake?.() }
  async send(cmd) {
    if (!this.open) throw new Error('not-open')
    const r = await this._get(cmdUrl(this.base, this.key, cmd)); if (!r.ok) throw new Error('send-failed')
    this._kick(); setTimeout(() => this._kick(), 150)          // fetch the board's answer now instead of waiting for the next tick
  }
  async close() { this.open = false; this.onClose?.('closed') }
}

// Demo link: a pretend board so the whole Control page can be tried without any hardware.
export class SimLink {
  kind = 'demo'
  constructor({ onLine, onClose }) { this.onLine = onLine; this.onClose = onClose; this.open = false; this.s = { led: 0, moving: 0, duty: 50 }; this.t = null }
  _emit(o) { setTimeout(() => this.open && this.onLine(JSON.stringify(o)), 30) }
  _status() { const s = this.s; return { ev: 'status', state: 'idle', id: 0, moving: s.moving, ir: 0, power_ok: 1, k_full: 100, duty_pct: s.duty, speed: s.duty, d_cam: 35, d_sen: 65, d_clear: 100, as7341: 0, mlx90614: 0, auto: 0, led: s.led } }
  _stop() { clearTimeout(this.t); this.s.moving = 0 }
  _run(ms) { this._stop(); this.s.moving = 1; this.t = setTimeout(() => { this.s.moving = 0 }, ms) }
  async connect() { this.open = true; this._emit({ ev: 'boot', fw: 'demo (no board)' }); this._emit(this._status()) }
  async send(cmd) {
    if (!this.open) throw new Error('not-open')
    const [c, a] = String(cmd).trim().toUpperCase().split(/\s+/), n = parseFloat(a)
    if (c === 'LED') { this.s.led = parseFloat(String(cmd).trim().split(/\s+/)[2]) > 0 ? 1 : 0; this._emit({ ev: 'led_ok' }) }
    else if (c === 'ALLOFF') { this.s.led = 0; this._stop() }
    else if (c === 'SPEED') this.s.duty = Math.min(60, Math.max(20, n || 50))
    else if (c === 'JOG') { this._run(30000); this._emit({ ev: 'jog_start' }) }
    else if (c === 'ADV') { this._run(Math.min(15000, Math.abs(n || 0) / this.s.duty * 1000 + 250)); this._emit({ ev: 'adv_start' }) }
    else if (c === 'STOP') this._stop()
    else if (c === 'READ') this._emit({ ev: 'sensors', t_obj: 4.2, t_amb: 24.6, mq137_raw: 312, as: [120, 240, 480, 900, 1500, 1800, 1400, 800, 300, 90] })
    else if (c === 'NET') this._emit({ ev: 'net', mode: 'off', ssid: '', ip: '', ap: '', key: '00000000', rssi: 0 })
    this._emit(this._status())
  }
  async close() { this._stop(); this.open = false; this.onClose?.('closed') }
}
