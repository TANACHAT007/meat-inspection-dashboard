import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { GRADES } from '../config'
import { frameFeatures } from '../services/frame'
import { features as rfFeatures, frameData, predict as rfPredict } from '../services/rf'
import { preferCamera } from '../services/camera'
import { loadModel, proba, saveModel, trainAll } from '../services/train'

const TXT = {
  th: {
    title: 'ตรวจเนื้อด้วยกล้อง', sub: 'ถ่ายเนื้อจริงจากกล้อง → สอนเกรด → ตรวจสดทันที ทั้งหมดทำในเบราว์เซอร์ ไม่ต้องใช้บอร์ด',
    camStart: 'เปิดกล้อง', camStop: 'ปิดกล้อง', camErr: 'เปิดกล้องไม่ได้ — อนุญาตกล้องในเบราว์เซอร์ และปิดโปรแกรมอื่นที่ใช้กล้องอยู่', noCam: 'เปิดกล้องก่อน แล้วจะเห็นผลตรวจสดตรงนี้',
    live: 'ผลตรวจสด', rule: 'ตามกฎ (ลายมัน %)', ml: 'โมเดลที่เทรนเอง', srcLbl: 'ตัวตัดสินเกรด', srcRule: 'กฎ', srcOwn: 'โมเดลที่คุณสอน', srcRf: 'RandomForest', rfNote: 'RandomForest เทรนจากภาพเนื้อ 14 ภาพ (ป้ายจากสายตา ไม่ใช่ผู้เชี่ยวชาญ) ใช้ลักษณะสี+ผิว 16 ค่าเหมือนโปรแกรมฝั่งคอม — ใช้เทียบ/สาธิต ไม่ใช่ผลรับรอง', rfLoading: 'กำลังโหลดโมเดล…', noOwn: 'ยังไม่มีโมเดลที่คุณสอน (เก็บตัวอย่าง แล้วเทรนด้านล่าง)', conf: 'ความมั่นใจ', mb: 'ลายมัน', glare: 'แสงสะท้อน', roi: 'กรอบสีเขียว = ส่วนที่ใช้วิเคราะห์ (ตรงกลางภาพ 70%)',
    logIt: 'บันทึกผลชิ้นนี้', logN: 'บันทึกแล้ว', csv: 'ส่งออก CSV', clearLog: 'ล้างบันทึก',
    teach: '1) สอนเกรดด้วยเนื้อจริง', teachHint: 'วางเนื้อ/การ์ดใต้กล้อง ดูแล้วกดเกรดที่คุณเห็นว่าใช่ ยิ่งเก็บหลากหลาย แสงเหมือนตอนใช้งานจริง ยิ่งดี',
    add: 'เก็บเป็น', samples: 'ตัวอย่างที่เก็บ', none: 'ยังไม่มีตัวอย่าง', del: 'ลบ', clearAll: 'ล้างตัวอย่างทั้งหมด', clearSure: 'กดอีกครั้งเพื่อยืนยัน',
    train: '2) เทรนโมเดล', trainBtn: 'เทรนจากตัวอย่างที่เก็บ', need: 'ต้องมีอย่างน้อย 3 ตัวอย่างต่อเกรด (ตอนนี้', trainAcc: 'ความแม่นบนชุดทดสอบ', thr: 'เกณฑ์ลายมัน %', lr: 'โมเดลสี + ลายมัน', use: 'ใช้โมเดลนี้', inUse: 'กำลังใช้', resetModel: 'กลับไปใช้กฎ',
    warn: 'ป้ายเกรดมาจากการประเมินด้วยตาของคุณ ไม่ใช่ผู้เชี่ยวชาญ และชุดตัวอย่างเล็ก ผลนี้ใช้เปรียบเทียบ/สาธิตได้ แต่ยังไม่ใช่การรับรองความแม่นยำ', trained: 'เทรนเมื่อ', n: 'ตัวอย่าง', needLr: 'โมเดลสี + ลายมันจะปรากฏเมื่อมีตัวอย่างรวมตั้งแต่ ~15 ใบขึ้นไป (มีน้อยกว่านั้นใช้ได้แค่เกณฑ์ลายมัน %)',
  },
  en: {
    title: 'Inspect meat with the camera', sub: 'Show real meat to the camera → teach the grades → inspect live. Everything runs in the browser; no board needed.',
    camStart: 'Start camera', camStop: 'Stop camera', camErr: 'Cannot open the camera — allow it in the browser and close other apps using it', noCam: 'Start the camera to see the live result here',
    live: 'Live result', rule: 'Rule (marbling %)', ml: 'Your trained model', srcLbl: 'Grader', srcRule: 'Rule', srcOwn: 'Your model', srcRf: 'RandomForest', rfNote: 'RandomForest trained on 14 meat photos (labels judged by eye, not expert grading) using the same 16 colour+texture features as the PC program — for comparison/demo, not a certified result', rfLoading: 'Loading model…', noOwn: 'No model of yours yet (collect samples, then train below)', conf: 'Confidence', mb: 'Marbling', glare: 'Glare', roi: 'Green frame = analysed area (centre 70 %)',
    logIt: 'Log this piece', logN: 'logged', csv: 'Export CSV', clearLog: 'Clear log',
    teach: '1) Teach the grades with real meat', teachHint: 'Put meat / a card under the camera, look, and press the grade you judge it to be. More variety, with the same light as in use, is better.',
    add: 'Save as', samples: 'Saved samples', none: 'No samples yet', del: 'Delete', clearAll: 'Clear all samples', clearSure: 'Press again to confirm',
    train: '2) Train the model', trainBtn: 'Train from saved samples', need: 'Need at least 3 samples per grade (now', trainAcc: 'Accuracy on the test set', thr: 'Marbling threshold %', lr: 'Colour + marbling model', use: 'Use this model', inUse: 'In use', resetModel: 'Back to the rule',
    warn: 'Grade labels are your own visual judgement, not an expert\'s, and the sample set is small. Good for comparison and demos, not a validated accuracy.', trained: 'Trained', n: 'samples', needLr: 'The colour + marbling model appears with about 15 or more samples in total (fewer: only the marbling threshold)',
  },
}
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d } catch { return d } }
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode / full */ } }
const SK = 'mq_samples_v1'; const LK = 'mq_inspect_log_v1'
const now = () => Date.now()                      // module level: keeps the React purity lint quiet (only called from event handlers)
const ruleK = (mb) => Math.max(0, GRADES.findIndex((g) => mb < g.max))
const oneHot = (k) => [0, 1, 2].map((i) => (i === k ? 1 : 0))

export default function Inspect() {
  const { lang, t, fmt } = useI18n(); const L = TXT[lang] || TXT.th
  const vid = useRef(null); const cnv = useRef(null); const stream = useRef(null); const sm = useRef(null)
  const [cam, setCam] = useState(false); const [camErr, setCamErr] = useState(false)
  const [feat, setFeat] = useState(null)
  const [samples, setSamples] = useState(() => lsGet(SK, [])); const [log, setLog] = useState(() => lsGet(LK, []))
  const [src, setSrc] = useState(() => lsGet('mq_gradesrc', 'rule')); const [rf, setRf] = useState(null); const rfRef = useRef(null); const cnv2 = useRef(null)
  const [model, setModel] = useState(loadModel); const [res, setRes] = useState(null); const [sure, setSure] = useState(false)
  const name = (k) => t('grade_' + GRADES[k].key)

  const camStop = () => { stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null; sm.current = null; setCam(false); setFeat(null) }
  const open = (id) => navigator.mediaDevices.getUserMedia({ video: { ...(id ? { deviceId: { exact: id } } : {}), width: { ideal: 1280 }, height: { ideal: 960 } } })
  const camStart = async () => {
    setCamErr(false); camStop()
    try {
      let s = await open('')
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); const pref = preferCamera(devs)
      if (pref && s.getVideoTracks()[0]?.getSettings().deviceId !== pref.deviceId) { try { const s2 = await open(pref.deviceId); s.getTracks().forEach((x) => x.stop()); s = s2 } catch { /* keep the default */ } }
      stream.current = s; vid.current.srcObject = s; await vid.current.play(); setCam(true)
    } catch { setCamErr(true) }
  }
  useEffect(() => () => { stream.current?.getTracks().forEach((x) => x.stop()) }, [])
  useEffect(() => { if (src === 'rf' && !rf) import('../assets/rf_model.json').then((m) => { rfRef.current = m.default; setRf(m.default) }).catch(() => setSrc('rule')) }, [src, rf])
  const pick = (v) => { setSrc(v); lsSet('mq_gradesrc', v) }

  const grab = () => {                                   // current frame -> features (+ a small thumbnail)
    const v = vid.current; if (!v || !v.videoWidth) return null
    const c = cnv.current; c.width = 160; c.height = 120
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, 160, 120)
    const f = frameFeatures(g.getImageData(0, 0, 160, 120).data, 160, 120); if (!f) return null
    let rfp = null
    const rfm = rfRef.current
    if (rfm) { const c2 = cnv2.current; c2.width = 160; c2.height = 120; const g2 = c2.getContext('2d', { willReadFrequently: true }); const p = rfPredict(rfm, rfFeatures(frameData(g2, v, v.videoWidth, v.videoHeight))); rfp = GRADES.map((gr) => p[gr.key] ?? 0) }
    return { f, rfp, thumb: () => { const t2 = document.createElement('canvas'); t2.width = 64; t2.height = 48; t2.getContext('2d').drawImage(c, 0, 0, 64, 48); return t2.toDataURL('image/jpeg', 0.6) } }
  }
  useEffect(() => {
    if (!cam) return undefined
    const id = setInterval(() => {
      const r = grab(); if (!r) return
      const p = sm.current; const f = r.f
      const rfp = r.rfp ? (p?.rfp ? r.rfp.map((v, i) => p.rfp[i] * 0.5 + v * 0.5) : r.rfp) : null
      const s = p ? { rfp, mb: p.mb * 0.5 + f.mb * 0.5, L: p.L * 0.5 + f.L * 0.5, a: p.a * 0.5 + f.a * 0.5, b: p.b * 0.5 + f.b * 0.5, glare: f.glare } : { ...f, rfp }
      sm.current = s; setFeat(s)
    }, 500)
    return () => clearInterval(id)
  }, [cam])

  const pr = useMemo(() => (feat ? (src === 'own' && model ? proba(model, feat) : src === 'rf' && feat.rfp ? feat.rfp : oneHot(ruleK(feat.mb))) : null), [feat, model, src])
  const k = pr ? pr.indexOf(Math.max(...pr)) : -1
  const addSample = (y) => { const r = grab(); if (!r) return; const next = [...samples, { id: now(), y, ...r.f, thumb: r.thumb() }].slice(-300); setSamples(next); lsSet(SK, next); setRes(null) }
  const delSample = (id) => { const next = samples.filter((x) => x.id !== id); setSamples(next); lsSet(SK, next); setRes(null) }
  const clearAll = () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 3000); return } setSamples([]); lsSet(SK, []); setRes(null); setSure(false) }
  const counts = [0, 1, 2].map((c) => samples.filter((x) => x.y === c).length)
  const enough = counts.every((c) => c >= 3)
  const train = () => setRes(trainAll(samples.map(({ mb, L: l, a, b, y }) => ({ mb, L: l, a, b, y })), 7))
  const use = (m, acc) => { const mm = { ...m, trainedAt: Date.now(), n: samples.length, testAcc: acc, sample: false }; saveModel(mm); setModel(mm) }
  const resetModel = () => { try { localStorage.removeItem('mq_model_v1') } catch { /* ignore */ } setModel(null) }
  const addLog = () => { if (!feat) return; const next = [...log, { t: now(), g: k, mb: feat.mb, conf: pr[k] }].slice(-1000); setLog(next); lsSet(LK, next) }
  const csv = () => {
    const rows = ['time,grade,marbling_pct,confidence', ...log.map((x) => `${new Date(x.t).toISOString()},${GRADES[x.g].key},${x.mb.toFixed(1)},${x.conf.toFixed(2)}`)].join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' })); a.download = 'inspect_log.csv'; a.click()
  }
  const lrOk = !!res?.logreg
  const logCounts = [0, 1, 2].map((c) => log.filter((x) => x.g === c).length)

  return (
    <div className="flex flex-col gap-5">
      <div><h1 className="text-2xl">{L.title}</h1><p className="muted text-sm">{L.sub}</p></div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <div className="flex flex-wrap items-center gap-2">
            {cam ? <button className="btn-ghost text-sm" onClick={camStop}>{L.camStop}</button> : <button className="btn-primary text-sm" onClick={camStart}>{L.camStart}</button>}
            <span className="muted text-xs">{model ? `${L.ml} · ${L.trained} ${new Date(model.trainedAt).toLocaleDateString()} · ${model.n ?? '?'} ${L.n}` : L.rule}</span>
          </div>
          {camErr && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{L.camErr}</p>}
          <div className={`relative mt-3 overflow-hidden rounded-xl bg-black ${cam ? '' : 'hidden'}`}>
            <video ref={vid} muted playsInline className="w-full" />
            <div className="pointer-events-none absolute rounded border-2 border-emerald-400/80" style={{ left: '15%', right: '15%', top: '15%', bottom: '15%' }} />
          </div>
          <canvas ref={cnv} className="hidden" /><canvas ref={cnv2} className="hidden" />
          {cam && <p className="muted mt-1 text-xs">{L.roi}</p>}
          <div className="mt-3 rounded-xl border border-black/5 p-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2"><span className="muted text-xs">{L.live} · {L.srcLbl}</span>
              {[['rule', L.srcRule], ['own', L.srcOwn], ['rf', L.srcRf]].map(([v, lb]) => <button key={v} onClick={() => pick(v)} className={`rounded-full border px-3 py-1 text-xs ${src === v ? 'border-emerald-500 bg-emerald-500/15 font-semibold' : 'border-black/10 dark:border-white/15'}`}>{lb}</button>)}</div>
            {src === 'rf' && <p className="muted mt-1 text-xs">{rf ? L.rfNote : L.rfLoading}</p>}
            {src === 'own' && !model && <p className="muted mt-1 text-xs">{L.noOwn}</p>}
            {feat && pr ? (<>
              <div className="mt-1 flex items-baseline gap-3"><span className="text-3xl font-semibold" style={{ color: GRADES[k].color }}>{name(k)}</span><span className="num muted text-sm">{L.conf} {fmt(pr[k] * 100, 0)}%</span></div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">{pr.map((p, i) => <div key={i} style={{ width: `${p * 100}%`, background: GRADES[i].color }} />)}</div>
              <div className="num mt-2 grid grid-cols-3 gap-2 text-sm">{pr.map((p, i) => <div key={i}><span className="muted">{name(i)}</span> {fmt(p * 100, 0)}%</div>)}</div>
              <div className="num muted mt-2 text-xs">{L.mb} {fmt(feat.mb, 1)}% · L* {fmt(feat.L, 0)} · a* {fmt(feat.a, 0)} · b* {fmt(feat.b, 0)} · {L.glare} {fmt(feat.glare, 0)}%</div>
              <div className="mt-3 flex flex-wrap items-center gap-2"><button className="btn-primary text-sm" onClick={addLog}>{L.logIt}</button>
                <span className="num muted text-xs">{L.logN} {log.length} · {[0, 1, 2].map((i) => `${name(i)} ${logCounts[i]}`).join(' · ')}</span>
                {log.length > 0 && <><button className="btn-ghost text-xs" onClick={csv}>{L.csv}</button><button className="btn-ghost text-xs" onClick={() => { setLog([]); lsSet(LK, []) }}>{L.clearLog}</button></>}</div>
            </>) : <p className="muted mt-1 text-sm">{L.noCam}</p>}
          </div>
        </section>
        <div className="flex flex-col gap-5">
          <section className="card p-5">
            <h2 className="text-lg">{L.teach}</h2><p className="muted mb-3 text-sm">{L.teachHint}</p>
            <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <button key={i} className="btn-ghost text-sm disabled:opacity-40" style={{ borderColor: GRADES[i].color }} disabled={!cam} onClick={() => addSample(i)}>{L.add} {name(i)}<span className="num muted block text-xs">{counts[i]}</span></button>)}</div>
            <div className="muted mb-1 mt-4 text-sm">{L.samples} ({samples.length})</div>
            {samples.length ? <div className="flex max-h-48 flex-wrap gap-1.5 overflow-auto">{[...samples].reverse().map((s) => (
              <button key={s.id} className="relative overflow-hidden rounded border-2" style={{ borderColor: GRADES[s.y].color }} title={`${name(s.y)} · ${L.mb} ${s.mb.toFixed(1)}% · ${L.del}`} onClick={() => delSample(s.id)}><img src={s.thumb} width={64} height={48} alt={name(s.y)} /></button>))}</div> : <p className="muted text-sm">{L.none}</p>}
            {samples.length > 0 && <button className="btn-ghost mt-2 text-xs" onClick={clearAll}>{sure ? L.clearSure : L.clearAll}</button>}
          </section>
          <section className="card p-5">
            <h2 className="mb-2 text-lg">{L.train}</h2>
            <button className="btn-primary text-sm disabled:opacity-40" disabled={!enough} onClick={train}>{L.trainBtn}</button>
            {!enough && <p className="muted mt-2 text-sm">{L.need} {counts.map((c, i) => `${name(i)} ${c}`).join(' · ')})</p>}
            {res && (<div className="mt-3 flex flex-col gap-3 text-sm">
              {[['edges', L.thr], ...(lrOk ? [['logreg', L.lr]] : [])].map(([key, label]) => { const r = res[key]; return (
                <div key={key} className="rounded-xl border border-black/5 p-3 dark:border-white/10"><div className="font-medium">{label}{key === 'edges' && <span className="num muted"> · {r.model.edges[0]} / {r.model.edges[1]} %</span>}</div>
                  <div className="num mt-1">{L.trainAcc}: <b>{fmt(r.test.acc * 100, 1)}%</b> <span className="muted">({res.test} {L.n})</span></div>
                  <button className="btn-ghost mt-2 text-xs" onClick={() => use(r.model, r.test.acc)}>{model && model.kind === r.model.kind ? L.inUse : L.use}</button></div>) })}
            </div>)}
            {res && !lrOk && <p className="muted mt-2 text-xs">{L.needLr}</p>}
            {model && <button className="btn-ghost mt-3 text-xs" onClick={resetModel}>{L.resetModel}</button>}
            <p className="muted mt-3 text-xs">{L.warn}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
