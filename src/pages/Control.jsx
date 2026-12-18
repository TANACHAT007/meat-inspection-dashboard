import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { zipStore } from '../services/zip'
import { frameStats, liveHint, measureLight } from '../services/light'
import { camLabel, preferCamera } from '../services/camera'
import { SerialLink, SimLink, WifiLink, hostCandidates, mixedContentRisk, parseLine, validKey, wifiBase } from '../services/link'

const TXT = {
  th: {
    title: 'ควบคุมเครื่อง', sub: 'ต่อบอร์ด ESP32 ด้วยสาย USB หรือ WiFi แล้วสั่งไฟ มอเตอร์ เซนเซอร์ และกล้องจากหน้านี้',
    usb: 'สาย USB', wifi: 'WiFi', conn: 'เชื่อมต่อ', disc: 'ตัดการเชื่อมต่อ', connected: 'เชื่อมต่อแล้ว', notConn: 'ยังไม่เชื่อมต่อ',
    host: 'ที่อยู่บอร์ด (IP หรือ meat-station.local)', key: 'รหัส 8 หลัก', keyHint: 'ดูรหัสได้จากกล่อง “ตั้งค่า WiFi” ตอนต่อ USB หรือสั่ง NET',
    usbHelp: 'ใช้ Chrome หรือ Edge บนคอมพิวเตอร์ ปิด Arduino Serial Monitor ก่อน', noSerial: 'เบราว์เซอร์นี้ไม่รองรับ Web Serial — ใช้ Chrome/Edge บนคอมพิวเตอร์ หรือเลือก WiFi',
    mixed: 'หน้านี้เปิดผ่าน https แต่บอร์ดเป็น http เบราว์เซอร์อาจบล็อก ถ้าต่อไม่ได้: (1) กดเปิดหน้าควบคุมที่บอร์ดโดยตรง หรือ (2) Chrome → ไอคอนล็อกหน้าเว็บ → การตั้งค่าเว็บไซต์ → เนื้อหาที่ไม่ปลอดภัย → อนุญาต',
    openBoard: 'เปิดหน้าควบคุมที่บอร์ด', errBlocked: 'ต่อไม่ได้: บอร์ดไม่ตอบหรือเบราว์เซอร์บล็อก (ดูคำแนะนำด้านบน) และคอมต้องอยู่ WiFi วงเดียวกับบอร์ด', errTimeout: 'บอร์ดไม่ตอบ ตรวจ IP, คอมต้องอยู่ WiFi วงเดียวกับบอร์ด และถ้า Chrome ถามสิทธิ์เข้าถึงอุปกรณ์ในเครือข่ายภายใน ให้กด “อนุญาต” แล้วลองใหม่',
    errKey: 'รหัสไม่ถูกต้อง (ต้องเป็นตัวเลข 8 หลัก)', errPort: 'เปิดพอร์ตไม่ได้ — ปิด Serial Monitor หรือโปรแกรมอื่นที่ใช้พอร์ตนี้ แล้วลองใหม่', errLost: 'การเชื่อมต่อหลุด', errPick: 'ไม่ได้เลือกพอร์ต',
    status: 'สถานะ', power: 'ไฟ 12 V', powerOk: 'มี', powerNo: 'ไม่มี (E-stop?)', tray: 'ถาด', trayYes: 'มี', trayNo: 'ว่าง', state: 'สถานะเครื่อง', speed: 'กำลังมอเตอร์',
    light: 'ไฟขาว (รีเลย์ เปิด/ปิด)', on: 'เปิด', off: 'ปิด', allOff: 'ปิดไฟทั้งหมด',
    motor: 'สายพาน', fwd: 'เดินหน้า', back: 'ถอย', mm: 'มม.', stop: 'หยุด', run: 'RUN (ป้อนอัตโนมัติ)', cal: 'สอบเทียบระยะ: สั่งเดิน 100 มม. แล้ววัดระยะจริงใส่ช่องนี้', calBtn: 'ปรับ', calMm: 'ระยะที่วัดได้ (มม.)',
    jogF: 'หมุนต่อเนื่อง ▶', jogB: '◀ หมุนต่อเนื่อง', jogNote: 'หมุนต่อเนื่องจนกดหยุด (สูงสุด 2 นาที) ถ้าหน้านี้ปิด/ลิงก์ขาดเกิน 6 วินาที บอร์ดหยุดเอง',
    lightOn: 'ไฟขาว: เปิดอยู่ (กดเพื่อปิด)', lightOff: 'ไฟขาว: ปิดอยู่ (กดเพื่อเปิดค้าง)',
    demo: 'ทดลอง (ไม่ต้องมีบอร์ด)', demoNote: 'โหมดทดลอง: บอร์ดจำลองอยู่ในหน้านี้ ปุ่มต่างๆ ตอบสนองจริงเพื่อลองใช้งาน แต่ไม่ได้สั่งไฟหรือมอเตอร์จริง ใช้ฝึกก่อนต่ออุปกรณ์ได้',
    adv: 'เดินตามระยะ / สอบเทียบ (ขั้นสูง)',
    reconnecting: 'ลิงก์หลุด — กำลังต่อใหม่อัตโนมัติ…',
    camPick: 'เลือกกล้อง', camZoom: 'ซูม', camZoomMin: 'ซูมออกสุด', camFull: 'เต็มมุมกล้อง (4:3, เห็นกว้างกว่า)', camDig: 'กล้องตัวนี้ไม่มีซูมในตัว — แถบนี้ซูมเข้าดูภาพในหน้าเว็บ (ไม่กระทบภาพที่เก็บ) ถ้าอยากเห็นกว้างขึ้นให้ติ๊ก "เต็มมุมกล้อง" หรือขยับกล้องให้ห่างขึ้น',
    quick: 'ปุ่มด่วน', needConnect: 'ยังไม่ได้เชื่อมต่อ — กดปุ่ม "เชื่อมต่อ" ด้านบนก่อน แล้วปุ่มด้านล่างจึงจะใช้ได้', noPowerWarn: 'สั่งแล้ว แต่ยังไม่เห็นไฟ 12 V ที่บอร์ด — รีเลย์/หลอดไฟอาจไม่ติดถ้าซัพพลายปิดอยู่', beltTurn: 'สายพาน', stopBig: 'หยุดทันที',
    shortMove: 'ระยะสั้นกว่า ~50 มม. มอเตอร์แทบไม่ขยับ (ใช้เวลาเร่งความเร็วราว 0.25 วินาที) ใช้ 100 มม. ขึ้นไปตอนทดสอบ',
    power12: 'ต้องมีไฟ 12 V และปล่อยปุ่ม E-stop ก่อน มอเตอร์ถึงจะหมุน มือห่างลูกกลิ้ง',
    sensors: 'เซนเซอร์', read: 'อ่านเซนเซอร์', temp: 'อุณหภูมิผิว / รอบข้าง', gas: 'MQ-137 (ดิบ)', spectral: 'AS7341 (10 ช่อง)', none: 'ไม่มีข้อมูล',
    wifiSet: 'ตั้งค่า WiFi ของบอร์ด (ต้องต่อ USB อยู่)', ssid: 'ชื่อ WiFi (SSID)', pass: 'รหัสผ่าน WiFi', send: 'ส่งให้บอร์ด', wifiOff: 'ปิด WiFi',
    wifiNote: 'ชื่อ WiFi ห้ามมีช่องว่าง ถ้าเชื่อมไม่ได้ใน 15 วินาที บอร์ดจะเปิดฮอตสปอต MeatStation-XXXX (รหัสผ่าน = รหัส 8 หลัก)', netInfo: 'บอร์ดรายงาน', useNet: 'ใช้ค่านี้เชื่อมต่อทาง WiFi',
    camera: 'กล้อง', camStart: 'เปิดกล้อง', camStop: 'ปิดกล้อง', snap: 'ถ่ายภาพ (เปิดไฟ → ถ่าย → ปิดไฟ)', mean: 'ความสว่างเฉลี่ย', save: 'บันทึก', camErr: 'เปิดกล้องไม่ได้ (ตรวจสิทธิ์กล้อง)',
    dataset: 'เก็บภาพสำหรับเทรน', card: 'รหัสการ์ด/ชิ้นเนื้อ', gradeLow: 'ไขมันน้อย', gradeMed: 'ปานกลาง', gradeHigh: 'ไขมันมาก', collect: 'ถ่ายเก็บ', exportZip: 'ส่งออก ZIP', clearAll: 'ลบทั้งหมด', images: 'ภาพ',
    dataNote: 'ภาพเก็บในหน้านี้เท่านั้น ส่งออก ZIP ก่อนปิดหน้า แล้วเทรนด้วย python train.py <โฟลเดอร์ที่แตก> (ป้ายเกรดเป็นการประเมินด้วยตา ไม่ใช่ผู้เชี่ยวชาญ)', wifi2: 'WiFi สำรอง (ไม่บังคับ)', sendBoth: 'ส่งให้บอร์ด',
    light2: 'ตรวจค่าแสง', steady: 'ไฟติดค้าง (ไม่ปิดไฟ ไม่กะพริบ)', steadyRun: 'เปิดไฟค้าง แล้ววัด', a_veryDark: 'ภาพมืดมากแม้เปิดไฟ — กล้องอาจชี้ผิดที่/ถูกบัง หรือแสงไม่ตกบริเวณที่กล้องมอง', liveMeter: 'ความสว่างสด', lcRun: 'ตรวจ (ไฟปิด 2 วิ → ไฟเปิด 3 วิ)', lcRunning: 'กำลังตรวจ…', lcNeed: 'ต้องเปิดกล้องและเชื่อมต่อบอร์ดก่อน',
    lcOff: 'ไฟปิด', lcOn: 'ไฟเปิด', lcDelta: 'สว่างขึ้น', lcClip: 'ขาวจ้า', lcUni: 'ความสม่ำเสมอ', lcFlick: 'กะพริบ', lcCast: 'โทนสี R/G/B', lcNote: 'ตัวเลขนี้ใช้เทียบก่อน/หลังปรับไฟ เกณฑ์เป็นกฎคร่าวๆ ยังไม่ผ่านการสอบเทียบ ไม่มีแผ่นขาว/เทาในภาพ ค่าสีจึงเป็นตัวเลขสัมพัทธ์',
    h_veryDark: 'มืดมาก — กล้องอาจชี้ผิดที่หรือถูกบัง', h_dark: 'ค่อนข้างมืด', h_clipped: 'มีส่วนขาวจ้า', h_bright: 'สว่างเกินไป', h_good: 'ความสว่างพอใช้',
    a_noChange: 'ไฟขาวแทบไม่ทำให้ภาพสว่างขึ้น — ตรวจรีเลย์ ไฟ 12 V ทิศของไฟ หรือว่ากล้องมองส่วนที่แสงไม่ตก', a_dark: 'ภาพมืด (เฉลี่ย < 70) — เพิ่มไฟ หรือเพิ่ม exposure กล้อง',
    a_clipped: 'มีพื้นที่ขาวจ้า (> 3 %) — ลดไฟ ใช้ตัวกระจายแสง หรือปรับมุมไฟหลบแสงสะท้อน', a_bright: 'สว่างเกินไป (เฉลี่ย > 200) — ลดแสงหรือ exposure',
    a_uneven: 'แสงไม่สม่ำเสมอ (ต่ำสุด/สูงสุด < 0.6) — ปรับตำแหน่งไฟหรือเพิ่มแผ่นกระจายแสง', a_flicker: 'ภาพสว่างไม่นิ่ง (> 3 %) — ล็อก exposure และ white balance ของกล้อง',
    a_cast: 'แสงมีโทนสี (R/G/B ต่างกัน > 15 %) — ใช้แผ่นขาว/เทาปรับสมดุลสี หรือเปลี่ยนสีอุณหภูมิของไฟ', a_ok: 'ค่าแสงอยู่ในเกณฑ์ใช้งานได้ตามกฎคร่าวๆ — บันทึกตัวเลขไว้เทียบหลังเปลี่ยนไฟ',
    log: 'บันทึกการสื่อสาร', clear: 'ล้าง', needConn: 'ต้องเชื่อมต่อก่อน',
  },
  en: {
    title: 'Machine control', sub: 'Connect the ESP32 by USB cable or WiFi, then drive the light, belt, sensors and camera from this page.',
    usb: 'USB cable', wifi: 'WiFi', conn: 'Connect', disc: 'Disconnect', connected: 'Connected', notConn: 'Not connected',
    host: 'Board address (IP or meat-station.local)', key: '8-digit key', keyHint: 'Shown in the “WiFi setup” box while on USB, or send NET',
    usbHelp: 'Use Chrome or Edge on a computer; close the Arduino Serial Monitor first', noSerial: 'This browser has no Web Serial — use Chrome/Edge on a computer, or pick WiFi',
    mixed: 'This page is https but the board is plain http, so the browser may block it. If it fails: (1) open the board’s own control page, or (2) Chrome → padlock → Site settings → Insecure content → Allow',
    openBoard: 'Open the board’s own page', errBlocked: 'Cannot connect: board silent or blocked by the browser (see above); the computer must be on the same WiFi as the board', errTimeout: 'Board did not answer — check the IP, that this computer is on the same WiFi, and if Chrome asks to allow access to devices on your local network, click Allow, then retry',
    errKey: 'Wrong key (8 digits)', errPort: 'Cannot open the port — close the Serial Monitor or other program using it, then retry', errLost: 'Connection lost', errPick: 'No port selected',
    status: 'Status', power: '12 V rail', powerOk: 'present', powerNo: 'missing (E-stop?)', tray: 'Tray', trayYes: 'present', trayNo: 'empty', state: 'Machine state', speed: 'Motor power',
    light: 'White light (relay on/off)', on: 'On', off: 'Off', allOff: 'All off',
    motor: 'Belt', fwd: 'Forward', back: 'Back', mm: 'mm', stop: 'Stop', run: 'RUN (auto feed)', cal: 'Calibrate: command 100 mm, measure the real distance, enter it here', calBtn: 'Apply', calMm: 'Measured distance (mm)',
    jogF: 'Run continuously ▶', jogB: '◀ Run continuously', jogNote: 'Turns until you press Stop (max 2 min). If this page closes or the link is silent for 6 s, the board stops by itself.',
    lightOn: 'White light: ON (press to turn off)', lightOff: 'White light: OFF (press to latch on)',
    demo: 'Demo (no board)', demoNote: 'Demo mode: a pretend board lives in this page. Buttons respond so you can practise, but no real light or motor is driven.',
    adv: 'Move by distance / calibrate (advanced)',
    reconnecting: 'Link lost — reconnecting automatically…',
    camPick: 'Choose camera', camZoom: 'Zoom', camZoomMin: 'Widest', camFull: 'Full sensor view (4:3, wider)', camDig: 'This camera has no built-in zoom — the bar zooms the on-screen view only (saved images are not affected). For a wider view tick "Full sensor view" or move the camera back',
    quick: 'Quick controls', needConnect: 'Not connected — press “Connect” above first, then these buttons work.', noPowerWarn: 'Command sent, but the board sees no 12 V — the relay/light will not turn on while the supply is off.', beltTurn: 'Belt', stopBig: 'Stop now',
    shortMove: 'Moves shorter than ~50 mm barely turn the motor (it needs ~0.25 s to ramp up) — use 100 mm or more when testing',
    power12: 'The motor only turns with 12 V present and the E-stop released. Keep hands off the roller.',
    sensors: 'Sensors', read: 'Read sensors', temp: 'Surface / ambient temp', gas: 'MQ-137 (raw)', spectral: 'AS7341 (10 channels)', none: 'no data',
    wifiSet: 'Board WiFi setup (needs USB)', ssid: 'WiFi name (SSID)', pass: 'WiFi password', send: 'Send to board', wifiOff: 'WiFi off',
    wifiNote: 'The SSID must not contain spaces. If the board cannot join within 15 s it opens a hotspot MeatStation-XXXX (password = the 8-digit key)', netInfo: 'Board reports', useNet: 'Use these values to connect over WiFi',
    camera: 'Camera', camStart: 'Start camera', camStop: 'Stop camera', snap: 'Snap (light on → capture → light off)', mean: 'Mean brightness', save: 'Save', camErr: 'Cannot open the camera (check permission)',
    dataset: 'Collect training images', card: 'Card / piece ID', gradeLow: 'Low fat', gradeMed: 'Medium', gradeHigh: 'High fat', collect: 'Capture', exportZip: 'Export ZIP', clearAll: 'Clear all', images: 'images',
    dataNote: 'Images live only on this page — export the ZIP before closing, then train with python train.py <unzipped folder> (grade labels are visual estimates, not expert grading)', wifi2: 'Backup WiFi (optional)', sendBoth: 'Send to board',
    light2: 'Light check', steady: 'Keep the light on (no off phase, no flicker)', steadyRun: 'Turn the light on and measure', a_veryDark: 'Very dark even with the light on — camera aimed wrong or blocked, or the light does not reach what it sees', liveMeter: 'Live brightness', lcRun: 'Check (light off 2 s → on 3 s)', lcRunning: 'Checking…', lcNeed: 'Start the camera and connect the board first',
    lcOff: 'Light off', lcOn: 'Light on', lcDelta: 'Brightness gain', lcClip: 'Clipped', lcUni: 'Uniformity', lcFlick: 'Flicker', lcCast: 'Cast R/G/B', lcNote: 'Use these numbers to compare before/after changing the lights. Thresholds are rough rules, not calibrated. No white/gray card in view, so colours are relative.',
    h_veryDark: 'Very dark — camera may be aimed wrong or blocked', h_dark: 'Rather dark', h_clipped: 'Some blown-out areas', h_bright: 'Too bright', h_good: 'Brightness OK',
    a_noChange: 'The white light barely brightens the picture — check the relay, the 12 V rail, the light direction, or that the camera looks where the light falls', a_dark: 'Dark picture (mean < 70) — add light or raise camera exposure',
    a_clipped: 'Blown-out areas (> 3 %) — lower the light, add a diffuser, or aim it away from glare', a_bright: 'Too bright (mean > 200) — lower the light or exposure',
    a_uneven: 'Uneven light (min/max < 0.6) — move the light or add a diffuser', a_flicker: 'Brightness is unstable (> 3 %) — lock the camera exposure and white balance',
    a_cast: 'Colour cast (R/G/B differ > 15 %) — use the white/gray card to balance, or change the light’s colour temperature', a_ok: 'Light is within the rough limits — save these numbers to compare after changes',
    log: 'Link log', clear: 'Clear', needConn: 'Connect first',
  },
}
const Btn = ({ on, children, ...p }) => <button className="btn-ghost text-sm disabled:opacity-40" disabled={!on} {...p}>{children}</button>
const load = () => { try { return JSON.parse(localStorage.getItem('mq_link') || '{}') } catch { return {} } }

export default function Control() {
  const { lang } = useI18n(); const L = TXT[lang] || TXT.th
  const [saved] = useState(load)
  const [mode, setMode] = useState(saved.mode || 'usb')
  const [host, setHost] = useState(saved.host || ''); const [key, setKey] = useState(saved.key || '')
  const [on, setOn] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const [st, setSt] = useState(null); const [sens, setSens] = useState(null); const [net, setNet] = useState(null); const [log, setLog] = useState([])
  const [card, setCard] = useState('P01'); const [grade, setGrade] = useState('medium'); const [data, setData] = useState([])
  const [ssid2, setSsid2] = useState(''); const [pass2, setPass2] = useState('')
  const [ssid, setSsid] = useState(''); const [pass, setPass] = useState(''); const [duty, setDuty] = useState(60); const [dist, setDist] = useState(100); const [calMm, setCalMm] = useState('')
  const link = useRef(null)
  const base = wifiBase(host)

  useEffect(() => { try { localStorage.setItem('mq_link', JSON.stringify({ mode, host, key })) } catch { /* ignore */ } }, [mode, host, key])
  const add = useCallback((s) => setLog((p) => [s, ...p].slice(0, 80)), [])
  const onLine = useCallback((raw) => {
    const j = parseLine(raw)
    if (!j) { add('← ' + raw); return }
    if (j.ev === 'status') { setSt(j); if (j.duty_pct != null) setDuty(j.duty_pct); return }
    if (j.ev === 'sensors') setSens(j)
    if (j.ev === 'net') setNet(j)
    if (j.ev !== 'pins') add('← ' + raw)
  }, [add])
  const retries = useRef(0); const modeRef = useRef(mode); const reconnectRef = useRef(null)
  const onClose = useCallback((why) => { setOn(false); setSt(null); if (why === 'lost') { setErr(L.errLost); if (modeRef.current === 'wifi' && retries.current < 5) { retries.current++; setErr(L.reconnecting); setTimeout(() => reconnectRef.current?.(), 2500 * retries.current) } } }, [L.errLost, L.reconnecting])

  const connectRef = useRef(null)
  useEffect(() => { modeRef.current = mode; reconnectRef.current = () => { if (!link.current) connectRef.current?.(true) } })   // always the latest closure
  const connect = async (auto = false) => {
    if (!auto) retries.current = 0
    setErr(''); setBusy(true)
    try {
      if (mode === 'wifi') {                                                  // try the typed address, the last one that worked, then meat-station.local
        let lastErr = null, ok = false
        const last = (() => { try { return JSON.parse(localStorage.getItem('mq_last_host') || '""') } catch { return '' } })()
        for (const base of hostCandidates(host, last)) {
          const l = new WifiLink({ host: base, key, onLine, onClose })
          try { link.current = l; await l.connect(); setOn(true); ok = true; retries.current = 0; try { localStorage.setItem('mq_last_host', JSON.stringify(base)) } catch { /* ignore */ } if (base !== wifiBase(host)) add('ℹ ' + base); break }
          catch (e) { lastErr = e; link.current = null; if (String(e.message) === 'bad-key') throw e }
        }
        if (!ok) throw lastErr || new Error('timeout')
      } else {
        const l = mode === 'demo' ? new SimLink({ onLine, onClose }) : new SerialLink({ onLine, onClose })
        if (mode === 'usb' && !SerialLink.supported()) throw new Error('no-serial')
        link.current = l; await l.connect(); setOn(true)
        if (mode === 'usb') await l.send('NET')
      }
    } catch (e) {
      link.current = null
      const m = String(e.message || e.name)
      setErr(m === 'no-serial' ? L.noSerial : m === 'bad-key' ? L.errKey : m === 'timeout' ? L.errTimeout : m === 'blocked' ? L.errBlocked
        : /selected|NotFound|Abort/i.test(m + e.name) ? L.errPick : mode === 'usb' ? L.errPort : L.errBlocked)
    }
    setBusy(false)
  }
  useEffect(() => { connectRef.current = connect })
  const disconnect = async () => { retries.current = 99; try { await link.current?.close() } catch { /* ignore */ } link.current = null }
  useEffect(() => () => { link.current?.close?.() }, [])
  const send = async (c) => {
    if (!link.current || !on) { setErr(L.needConn); return }
    add('→ ' + c); try { await link.current.send(c) } catch { setErr(L.errLost) }
  }
  useEffect(() => { if (!on) return undefined; const t = setInterval(() => link.current?.send('STATUS').catch(() => {}), 2500); return () => clearInterval(t) }, [on])

  // ---- camera
  const vid = useRef(null); const cnv = useRef(null); const stream = useRef(null)
  const [cam, setCam] = useState(false); const [shots, setShots] = useState([]); const [camErr, setCamErr] = useState('')
  const [camDevs, setCamDevs] = useState([]); const [camId, setCamId] = useState(() => { try { return localStorage.getItem('mq_cam') || '' } catch { return '' } })
  const [camFull, setCamFull] = useState(() => { try { return localStorage.getItem('mq_cam43') === '1' } catch { return false } }); const [camZoom, setCamZoom] = useState(null); const [dz, setDz] = useState(1)
  const openCam = (id, full) => navigator.mediaDevices.getUserMedia({ video: { ...(id ? { deviceId: { exact: id } } : {}), width: { ideal: 1280 }, height: { ideal: full ? 960 : 720 } } })     // 4:3 shows the whole sensor; 16:9 crops the top and bottom on most webcams
  const camStop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCam(false); setCamZoom(null); setDz(1) }
  const camStart = async (wanted, full = camFull) => {
    setCamErr(''); camStop()
    try {
      let id = typeof wanted === 'string' ? wanted : camId
      let s
      try { s = await openCam(id, full) } catch { if (!id) throw new Error('cam'); id = ''; s = await openCam('', full) }     // saved camera unplugged: fall back to the default
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); setCamDevs(devs)
      if (!id) {                                                                  // first time: pick the USB webcam, not the built-in / phone one
        const pref = preferCamera(devs)
        if (pref && s.getVideoTracks()[0]?.getSettings().deviceId !== pref.deviceId) { try { const s2 = await openCam(pref.deviceId, full); s.getTracks().forEach((t) => t.stop()); s = s2 } catch { /* keep the default */ } }
      }
      const used = s.getVideoTracks()[0]?.getSettings().deviceId || ''
      setCamId(used)                                                              // remembered only when the user picks one from the list (see the select)
      stream.current = s; vid.current.srcObject = s; await vid.current.play(); setCam(true)
      const tr = s.getVideoTracks()[0]; const zc = tr?.getCapabilities?.().zoom                  // webcams with hardware zoom (e.g. Logitech C920/C922/Brio): start fully zoomed out
      if (zc) { try { await tr.applyConstraints({ advanced: [{ zoom: zc.min }] }) } catch { /* keep the default */ } setCamZoom({ min: zc.min, max: zc.max, step: zc.step || 0.1, val: zc.min }) } else setCamZoom(null)
    } catch { setCamErr(L.camErr) }
  }
  useEffect(() => () => { stream.current?.getTracks().forEach((t) => t.stop()) }, [])
  const [steady, setSteady] = useState(true); const [live, setLive] = useState(null); const [lc, setLc] = useState(null); const [lcBusy, setLcBusy] = useState(false)
  const probe = useCallback(() => {            // small copy of the current frame → statistics
    const v = vid.current; if (!v || !v.videoWidth) return null
    const c = document.createElement('canvas'); c.width = 160; c.height = 90
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, 160, 90)
    return frameStats(g.getImageData(0, 0, 160, 90).data, 160, 90)
  }, [])
  useEffect(() => { if (!cam) return undefined; const t = setInterval(() => setLive(probe()), 500); return () => clearInterval(t) }, [cam, probe])
  const lightCheck = async () => {
    if (!cam || !on) { setErr(L.lcNeed); return }
    setLcBusy(true); setLc(null); setErr('')
    const take = async (n) => { const a = []; for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 250)); const s = probe(); if (s) a.push(s) } return a }
    try {
      let off = []
      if (!steady) { await send('ALLOFF'); await new Promise((r) => setTimeout(r, 2000)); off = await take(8) }
      await send('LED W 255'); await new Promise((r) => setTimeout(r, 3000)); const onS = await take(8)
      if (!steady) await send('ALLOFF')                // steady mode leaves the light ON
      if (onS.length) setLc(measureLight(off, onS))
    } finally { setLcBusy(false) }
  }
  const grab = () => {
    const v = vid.current; const c = cnv.current; c.width = v.videoWidth; c.height = v.videoHeight
    const g = c.getContext('2d'); g.drawImage(v, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data; let sum = 0, n = 0
    for (let i = 0; i < d.length; i += 64) { sum += (d[i] + d[i + 1] + d[i + 2]) / 3; n++ }
    return { url: c.toDataURL('image/jpeg', 0.92), mean: sum / n, t: Date.now() }
  }
  const snap = async () => {
    if (!cam) return
    const lit = on
    if (lit) { await send('LED W 255'); await new Promise((r) => setTimeout(r, 700)) }
    const s = grab(); if (lit) await send('LED W 0')
    setShots((p) => [s, ...p].slice(0, 12))
  }

  const collect = async () => {
    if (!cam) return
    const lit = on
    if (lit) { await send('LED W 255'); await new Promise((r) => setTimeout(r, 700)) }
    const s = grab(); if (lit) await send('LED W 0')
    setData((p) => [...p, { ...s, label: grade, card: card.trim() || 'card', led: lit ? 1 : 0, t_obj: sens?.t_obj ?? '', t_amb: sens?.t_amb ?? '', mq: sens?.mq137_raw ?? '' }])
    setShots((p) => [s, ...p].slice(0, 12))
  }
  const exportZip = async () => {
    if (!data.length) return
    const files = []; let csv = 'file,label,card,note,time,brightness,led,t_obj,t_amb,mq137\n'
    for (let i = 0; i < data.length; i++) {
      const a = data[i]; const fn = `images/${String(i + 1).padStart(4, '0')}.jpg`
      files.push({ name: fn, data: new Uint8Array(await (await fetch(a.url)).arrayBuffer()) })
      csv += [fn, a.label, a.card, '""', new Date(a.t).toISOString(), a.mean.toFixed(1), a.led, a.t_obj, a.t_amb, a.mq].join(',') + '\n'
    }
    files.unshift({ name: 'labels.csv', data: new TextEncoder().encode('\uFEFF' + csv) })
    const u = URL.createObjectURL(new Blob([zipStore(files)], { type: 'application/zip' }))
    const l = document.createElement('a'); l.href = u; l.download = `meat_dataset_${new Date().toISOString().slice(0, 10)}.zip`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000)
  }
  const [ledLocal, setLedLocal] = useState(false)
  const [ledPend, setLedPend] = useState(null)                                   // the state just asked for, until the board confirms it (or 2 s pass)
  const boardLed = on && st && st.led != null ? !!st.led : null
  const ledOn = ledPend != null && boardLed !== ledPend ? ledPend : (boardLed ?? ledLocal)     // show the press at once; the board's reported relay state takes over
  const toggleLed = async () => { const next = !ledOn; setLedLocal(next); setLedPend(next); setTimeout(() => setLedPend(null), 2000); await send(next ? 'LED W 255' : 'LED W 0'); await send('STATUS') }
  const wifiSend = () => { if (ssid.trim()) { send(`WIFI ${ssid.trim()} ${pass}`); if (ssid2.trim()) setTimeout(() => send(`WIFI 2 ${ssid2.trim()} ${pass2}`), 600) } }
  const useNet = () => { if (net?.ip) { setMode('wifi'); setHost(net.ip); setKey(net.key); disconnect() } }
  const num = (v, d = 0) => (v == null || Number.isNaN(Number(v)) ? '—' : Number(v).toFixed(d))
  const pill = (txt, ok) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ok === true ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200' : ok === false ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' : 'bg-black/5 dark:bg-white/10'}`}>{txt}</span>
  const inp = 'rounded-lg border border-black/10 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-ink-800'

  return (
    <div className="flex flex-col gap-5">
      <div><h1 className="text-2xl">{L.title}</h1><p className="muted text-sm">{L.sub}</p></div>

      <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center gap-2 rounded-2xl border border-black/5 bg-white/85 px-3 py-2 shadow-soft backdrop-blur dark:border-white/10 dark:bg-ink-800/85">
        {pill(on ? `${mode === 'usb' ? 'USB' : mode === 'wifi' ? 'WiFi' : 'DEMO'} · ${L.connected}` : L.notConn, on ? true : undefined)}
        {on && st && <span className="num text-sm font-medium">{st.state}{st.moving ? ' ●' : ''}</span>}
        {on && st && pill(st.power_ok ? L.powerOk : L.powerNo, !!st.power_ok)}
        <button className="ml-auto h-10 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white shadow-sm transition active:scale-95 disabled:opacity-40" disabled={!on} onClick={() => send('STOP')} aria-label={L.stopBig}>■ {L.stopBig}</button>
      </div>

      <section className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          {!on && <div className="inline-flex rounded-xl bg-black/5 p-1 dark:bg-white/10">
            {['usb', 'wifi', 'demo'].map((m) => <button key={m} disabled={on} onClick={() => { setMode(m); setErr('') }} className={`rounded-lg px-4 py-1.5 text-sm font-medium disabled:opacity-60 ${mode === m ? 'bg-white shadow dark:bg-ink-700' : ''}`}>{m === 'usb' ? L.usb : m === 'wifi' ? L.wifi : L.demo}</button>)}
          </div>}
          {on && <span className="muted text-sm">{mode === 'wifi' ? base : mode === 'usb' ? 'USB' : 'DEMO'}</span>}
          <div className="ml-auto">{on ? <button className="btn-ghost text-sm" onClick={disconnect}>{L.disc}</button> : <button className="btn-primary text-sm" disabled={busy || (mode === 'wifi' && (!base || !validKey(key)))} onClick={connect}>{busy ? '…' : L.conn}</button>}</div>
        </div>
        {mode === 'usb' && !on && <p className="muted mt-3 text-sm">{L.usbHelp}</p>}
        {mode === 'demo' && <p className="mt-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-900/30 dark:text-sky-100">{L.demoNote}</p>}
        {mode === 'wifi' && !on && (
          <div className="mt-3 flex flex-col gap-2">
            <div className="flex flex-wrap gap-2"><input className={`${inp} min-w-56 flex-1`} placeholder={L.host} value={host} onChange={(e) => setHost(e.target.value)} />
              <input className={`${inp} num w-40`} placeholder={L.key} inputMode="numeric" maxLength={8} value={key} onChange={(e) => setKey(e.target.value.replace(/\D/g, ''))} /></div>
            <p className="muted text-xs">{L.keyHint}</p>
            {base && mixedContentRisk(base, location.protocol) && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{L.mixed} <a className="underline" href={base + '/'} target="_blank" rel="noopener noreferrer">{L.openBoard} →</a></div>}
          </div>)}
        {err && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/30 dark:text-red-100">{err}</div>}
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-lg">{L.quick}</h2>
        {!on && <div className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{L.needConnect}</div>}
        <div className="grid grid-cols-3 gap-3">
          <button className={`col-span-3 flex h-20 items-center justify-center gap-3 rounded-2xl text-lg font-semibold transition active:scale-[0.98] disabled:opacity-40 ${ledOn ? 'bg-amber-400 text-black shadow-[0_0_28px_rgba(251,191,36,0.55)]' : 'border border-black/10 bg-black/[0.03] dark:border-white/15 dark:bg-white/5'}`} disabled={!on} onClick={toggleLed}><span className="text-2xl">💡</span>{ledOn ? L.lightOn : L.lightOff}</button>
          <button className="col-span-1 h-16 rounded-2xl border border-black/10 bg-black/[0.03] text-base font-medium transition active:scale-95 disabled:opacity-40 dark:border-white/15 dark:bg-white/5" disabled={!on} onClick={() => send('JOG -1')}>◀ {L.beltTurn}</button>
          <div className="col-span-1 flex items-center justify-center rounded-2xl bg-black/[0.03] text-sm dark:bg-white/5"><span className="muted">{L.speed}</span>&nbsp;<span className="num font-semibold">{st ? num(st.duty_pct) + ' %' : '—'}</span></div>
          <button className="col-span-1 h-16 rounded-2xl border border-black/10 bg-black/[0.03] text-base font-medium transition active:scale-95 disabled:opacity-40 dark:border-white/15 dark:bg-white/5" disabled={!on} onClick={() => send('JOG 1')}>{L.beltTurn} ▶</button>
        </div>
        <p className="muted mt-2 text-xs">{L.jogNote}</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-lg">{L.status}</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><div className="muted">{L.state}</div><div className="num text-lg font-semibold">{st ? st.state + (st.moving ? ' ●' : '') : '—'}</div></div>
            <div><div className="muted">{L.power}</div>{st ? pill(st.power_ok ? L.powerOk : L.powerNo, !!st.power_ok) : '—'}</div>
            <div><div className="muted">{L.tray}</div>{st ? pill(st.ir ? L.trayYes : L.trayNo, st.ir ? true : undefined) : '—'}</div>
            <div><div className="muted">{L.speed}</div><div className="num text-lg font-semibold">{st ? num(st.duty_pct) + ' %' : '—'}</div></div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-lg">{L.light}</h2>
          <div className="flex flex-wrap gap-2"><Btn on={on} onClick={() => send('ALLOFF')}>{L.allOff}</Btn></div>
          <h2 className="mb-2 mt-5 text-lg">{L.sensors}</h2>
          <Btn on={on} onClick={() => send('READ')}>{L.read}</Btn>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="muted">{L.temp}</dt><dd className="num">{sens ? `${num(sens.t_obj, 1)} / ${num(sens.t_amb, 1)} °C` : L.none}</dd>
            <dt className="muted">{L.gas}</dt><dd className="num">{sens ? sens.mq137_raw : L.none}</dd>
            <dt className="muted">{L.spectral}</dt><dd className="num break-all">{sens?.as ? sens.as.join(' ') : L.none}</dd>
          </dl>
        </section>

        <section className="card p-5">
          <h2 className="mb-1 text-lg">{L.motor}</h2><p className="muted mb-3 text-xs">{L.power12}</p>
          <label className="text-sm">{L.speed}: <span className="num font-semibold">{duty} %</span>
            <input type="range" min="20" max="60" value={duty} disabled={!on} onChange={(e) => setDuty(+e.target.value)} onPointerUp={() => send('SPEED ' + duty)} onKeyUp={() => send('SPEED ' + duty)} className="mt-1 w-full" /></label>
          <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">{L.adv}</summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input type="number" min="1" max="500" value={dist} onChange={(e) => setDist(Math.abs(+e.target.value) || 1)} className={`${inp} num w-24`} /><span className="muted text-sm">{L.mm}</span>{[50, 100, 200].map((v) => <button key={v} className="btn-ghost !px-2 text-xs" onClick={() => setDist(v)}>{v}</button>)}
            <Btn on={on} onClick={() => send('ADV ' + dist)}>{L.fwd}</Btn><Btn on={on} onClick={() => send('ADV -' + dist)}>{L.back}</Btn>
            <Btn on={on} onClick={() => send('JOG -1')}>{L.jogB}</Btn><Btn on={on} onClick={() => send('JOG 1')}>{L.jogF}</Btn>
            <button className="btn-primary !bg-red-600 text-sm disabled:opacity-40" disabled={!on} onClick={() => send('STOP')}>{L.stop}</button><Btn on={on} onClick={() => send('RUN')}>{L.run}</Btn>
          </div>
          <p className="muted mt-2 text-xs">{L.jogNote}</p>
          {dist < 50 && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{L.shortMove}</p>}
          <p className="muted mt-4 text-xs">{L.cal}</p>
          <div className="mt-1 flex gap-2"><input type="number" placeholder={L.calMm} value={calMm} onChange={(e) => setCalMm(e.target.value)} className={`${inp} num w-44`} /><Btn on={on} onClick={() => calMm && send('CAL ' + calMm)}>{L.calBtn}</Btn></div>
          {st?.k_full != null && <p className="muted mt-2 text-xs">k_full = {st.k_full} mm/s</p>}
          </details>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-lg">{L.camera}</h2>
          <div className="flex flex-wrap gap-2">
            {cam ? <button className="btn-ghost text-sm" onClick={camStop}>{L.camStop}</button> : <button className="btn-primary text-sm" onClick={() => camStart()}>{L.camStart}</button>}
            {camDevs.length > 1 && <select className={`${inp} max-w-64`} value={camId} onChange={(e) => { setCamId(e.target.value); try { localStorage.setItem('mq_cam', e.target.value) } catch { /* ignore */ } camStart(e.target.value) }} aria-label={L.camPick}>{camDevs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{camLabel(d, i)}</option>)}</select>}
            <button className="btn-ghost text-sm disabled:opacity-40" disabled={!cam} onClick={snap}>{L.snap}</button>
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={camFull} onChange={(e) => { const v = e.target.checked; setCamFull(v); try { localStorage.setItem('mq_cam43', v ? '1' : '0') } catch { /* ignore */ } if (cam) camStart(camId, v) }} />{L.camFull}</label>
          {cam && (camZoom
            ? <div className="mt-2 flex items-center gap-3 text-sm"><span className="muted">{L.camZoom}</span><input type="range" className="flex-1" min={camZoom.min} max={camZoom.max} step={camZoom.step} value={camZoom.val} onChange={(e) => { const z = Number(e.target.value); setCamZoom((c) => ({ ...c, val: z })); stream.current?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ zoom: z }] }).catch(() => {}) }} aria-label={L.camZoom} /><button className="btn-ghost text-xs" onClick={() => { const z = camZoom.min; setCamZoom((c) => ({ ...c, val: z })); stream.current?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ zoom: z }] }).catch(() => {}) }}>{L.camZoomMin}</button></div>
            : <div className="mt-2 text-sm"><div className="flex items-center gap-3"><span className="muted">{L.camZoom}</span><span className="text-xs">1×</span><input type="range" className="flex-1" min={1} max={4} step={0.1} value={dz} onChange={(e) => setDz(Number(e.target.value))} aria-label={L.camZoom} /><span className="text-xs">4×</span><span className="num w-10 text-right">{dz.toFixed(1)}×</span><button className="btn-ghost text-xs" onClick={() => setDz(1)}>1×</button></div><p className="muted mt-1 text-xs">{L.camDig}</p></div>)}
          {camErr && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{camErr}</p>}
          <div className={`mt-3 overflow-hidden rounded-xl bg-black ${cam ? '' : 'hidden'}`}><video ref={vid} muted playsInline className="w-full" style={{ transform: `scale(${camZoom ? 1 : dz})`, transformOrigin: 'center' }} /></div><canvas ref={cnv} className="hidden" />
          {cam && live && <div className="mt-2 text-sm"><div className="flex items-center justify-between"><span className="muted">{L.liveMeter}</span><span className="num">{live.mean.toFixed(0)} / 255 · {L.lcClip} {live.clipped.toFixed(1)} %</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"><div className={`h-full ${live.mean < 70 ? 'bg-amber-500' : live.mean > 200 || live.clipped > 3 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, (live.mean / 255) * 100)}%` }} /></div>
            <div className="muted mt-1 text-xs">{L['h_' + liveHint(live)]}</div></div>}
          <div className="mt-4 border-t border-black/5 pt-3 dark:border-white/10"><h3 className="mb-2 font-medium">{L.light2}</h3>
            <button className="btn-primary text-sm disabled:opacity-40" disabled={!cam || !on || lcBusy} onClick={lightCheck}>{lcBusy ? L.lcRunning : steady ? L.steadyRun : L.lcRun}</button>
            <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={steady} disabled={lcBusy} onChange={(e) => setSteady(e.target.checked)} />{L.steady}</label>
            {(!cam || !on) && <p className="muted mt-1 text-xs">{L.lcNeed}</p>}
            {lc && <div className="mt-3 text-sm"><dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="muted">{L.lcOff} / {L.lcOn}</dt><dd className="num">{lc.rep.meanOff == null ? `${lc.rep.meanOn} / 255` : `${lc.rep.meanOff} → ${lc.rep.meanOn} (${L.lcDelta} ${lc.rep.delta})`}</dd>
              <dt className="muted">{L.lcClip}</dt><dd className="num">{lc.rep.clipped} %</dd><dt className="muted">{L.lcUni}</dt><dd className="num">{lc.rep.uniformity}</dd>
              <dt className="muted">{L.lcFlick}</dt><dd className="num">{lc.rep.flicker} %</dd><dt className="muted">{L.lcCast}</dt><dd className="num">{lc.rep.cast.join(' / ')}</dd></dl>
              <ul className="mt-2 list-disc pl-5">{lc.advice.map((c) => <li key={c} className={c === 'ok' ? 'text-emerald-700 dark:text-emerald-300' : ''}>{L['a_' + c]}</li>)}</ul>
              <p className="muted mt-2 text-xs">{L.lcNote}</p></div>}</div>
          <div className="mt-4 border-t border-black/5 pt-3 dark:border-white/10"><h3 className="mb-2 font-medium">{L.dataset}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <input className={`${inp} w-28`} placeholder={L.card} value={card} onChange={(e) => setCard(e.target.value.replace(/[\s,"]/g, ''))} />
              <select className={inp} value={grade} onChange={(e) => setGrade(e.target.value)}><option value="low">{L.gradeLow}</option><option value="medium">{L.gradeMed}</option><option value="high">{L.gradeHigh}</option></select>
              <button className="btn-primary text-sm disabled:opacity-40" disabled={!cam} onClick={collect}>{L.collect}</button>
              <span className="muted num text-sm">{data.length} {L.images}</span></div>
            <div className="mt-2 flex gap-2"><button className="btn-ghost text-sm disabled:opacity-40" disabled={!data.length} onClick={exportZip}>{L.exportZip}</button><button className="btn-ghost text-sm disabled:opacity-40" disabled={!data.length} onClick={() => setData([])}>{L.clearAll}</button></div>
            <p className="muted mt-2 text-xs">{L.dataNote}</p></div>
          {shots.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{shots.map((s) => (
            <a key={s.t} href={s.url} download={`shot_${s.t}.jpg`} className="block text-xs"><img src={s.url} alt="" className="rounded-lg" /><span className="muted">{L.mean} {num(s.mean)} · {L.save}</span></a>))}</div>}
        </section>
      </div>

      {on && mode === 'usb' && (
        <section className="card p-5">
          <h2 className="mb-1 text-lg">{L.wifiSet}</h2><p className="muted mb-3 text-xs">{L.wifiNote}</p>
          <div className="flex flex-wrap gap-2"><input className={`${inp} w-48`} placeholder={L.ssid} value={ssid} onChange={(e) => setSsid(e.target.value.replace(/\s/g, ''))} />
            <input className={`${inp} w-48`} type="password" placeholder={L.pass} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" />
            <input className={`${inp} w-48`} placeholder={`${L.wifi2} · SSID`} value={ssid2} onChange={(e) => setSsid2(e.target.value.replace(/\s/g, ''))} />
            <input className={`${inp} w-48`} type="password" placeholder={L.pass} value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="off" />
            <button className="btn-primary text-sm" onClick={wifiSend}>{L.send}</button><button className="btn-ghost text-sm" onClick={() => send('WIFI OFF')}>{L.wifiOff}</button></div>
          {net && <div className="mt-3 rounded-xl bg-black/5 p-3 text-sm dark:bg-white/10"><b>{L.netInfo}</b>: {net.mode} · IP <span className="num">{net.ip || '—'}</span> · {L.key} <span className="num">{net.key}</span>{net.ap ? ` · hotspot ${net.ap}` : ''}{net.ssid ? ` · ${net.ssid} (${net.rssi} dBm)` : ''}
            {net.ip && <div><button className="btn-ghost mt-2 text-sm" onClick={useNet}>{L.useNet}</button></div>}</div>}
        </section>)}

      <section className="card p-5">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-lg">{L.log}</h2><button className="btn-ghost text-sm" onClick={() => setLog([])}>{L.clear}</button></div>
        <pre className="num max-h-56 overflow-auto whitespace-pre-wrap break-all text-xs">{log.join('\n') || '—'}</pre>
      </section>
    </div>
  )
}
