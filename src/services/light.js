// Light check for the tunnel lighting, done in the browser from the camera preview (same idea as host/meatqa/lightcheck.py).
// frameStats() reads one RGBA frame; measureLight() compares white-light OFF vs ON frames and returns numbers + advice CODES
// (the page turns the codes into Thai/English text). Rules of thumb for this project, USER_UNVALIDATED — compare before/after changes.
export function frameStats(rgba, w, h) {
  let sum = 0, clip = 0, dark = 0, r = 0, g = 0, b = 0; const n = w * h
  const cells = new Float64Array(9); const cnt = new Float64Array(9)
  for (let y = 0; y < h; y++) {
    const cy = Math.min(2, Math.floor((y * 3) / h))
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; const R = rgba[i], G = rgba[i + 1], B = rgba[i + 2]
      const l = 0.299 * R + 0.587 * G + 0.114 * B
      sum += l; r += R; g += G; b += B
      if (l >= 250) clip++; if (l <= 20) dark++
      const c = cy * 3 + Math.min(2, Math.floor((x * 3) / w)); cells[c] += l; cnt[c]++
    }
  }
  return { mean: sum / n, clipped: (100 * clip) / n, dark: (100 * dark) / n, cells: Array.from(cells, (v, k) => v / Math.max(cnt[k], 1)), rgb: [r / n, g / n, b / n] }
}
const avg = (a) => a.reduce((s, v) => s + v, 0) / Math.max(a.length, 1)
const std = (a) => { const m = avg(a); return Math.sqrt(avg(a.map((v) => (v - m) ** 2))) }
const r1 = (v) => Math.round(v * 10) / 10; const r2 = (v) => Math.round(v * 100) / 100

export function measureLight(off, on) {
  const hasOff = off.length > 0                    // steady mode: the light stays on, no OFF baseline
  const meanOff = hasOff ? avg(off.map((s) => s.mean)) : null; const meanOn = avg(on.map((s) => s.mean))
  const cells = Array.from({ length: 9 }, (_, k) => avg(on.map((s) => s.cells[k])))
  const rgb = [0, 1, 2].map((k) => avg(on.map((s) => s.rgb[k]))); const rm = Math.max(avg(rgb), 1e-6)
  const rep = {
    meanOff: hasOff ? r1(meanOff) : null, meanOn: r1(meanOn), delta: hasOff ? r1(meanOn - meanOff) : null, clipped: r2(avg(on.map((s) => s.clipped))), dark: r2(avg(on.map((s) => s.dark))),
    uniformity: r2(Math.min(...cells) / Math.max(Math.max(...cells), 1e-6)), flicker: r2((100 * std(on.map((s) => s.mean))) / Math.max(meanOn, 1e-6)),
    cast: rgb.map((v) => r2(v / rm)),                                  // R, G, B relative to their mean (1.0 = neutral)
  }
  const advice = []
  if (hasOff && rep.delta < 25) advice.push('noChange')
  if (!hasOff && rep.meanOn < 15) advice.push('veryDark')
  if (rep.meanOn < 70) advice.push('dark')
  if (rep.clipped > 3) advice.push('clipped')
  if (rep.meanOn > 200) advice.push('bright')
  if (rep.uniformity < 0.6) advice.push('uneven')
  if (rep.flicker > 3) advice.push('flicker')
  if (Math.max(...rep.cast) - Math.min(...rep.cast) > 0.15) advice.push('cast')
  if (!advice.length) advice.push('ok')
  return { rep, advice }
}

// one-line hint for the live meter while aiming the camera
export function liveHint(s) {
  if (s.mean < 15) return 'veryDark'
  if (s.mean < 70) return 'dark'
  if (s.clipped > 3) return 'clipped'
  if (s.mean > 200) return 'bright'
  return 'good'
}
