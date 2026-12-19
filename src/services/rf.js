// RandomForest grading ported from the host program (08_firmware/host/meatqa/mlgrade.py).
// features(): 17 colour/texture statistics of a 160x120 RGBA frame (already cropped to the meat region and downsized).
// Trees come from src/assets/rf_model.json (export_web_model.py). Honest limit: trained on 14 photos, labels judged by eye.
const W = 160, H = 120
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
const q8 = (v) => Math.max(0, Math.min(255, Math.round(v)))
const pct = (arr, p) => { const s = Float64Array.from(arr).sort(); const k = (s.length - 1) * p / 100, lo = Math.floor(k), hi = Math.ceil(k); return s[lo] + (s[hi] - s[lo]) * (k - lo) }
const mean = (a) => { let s = 0; for (const v of a) s += v; return s / a.length }
const std = (a) => { const m = mean(a); let s = 0; for (const v of a) s += (v - m) ** 2; return Math.sqrt(s / a.length) }

export function features(data, w = W, h = H) {
  const n = w * h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n); let sS = 0, sV = 0
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]
    const R = lin(r), G = lin(g), Bl = lin(b)
    const fx = f((0.4124564 * R + 0.3575761 * G + 0.1804375 * Bl) / 0.95047), fy = f(0.2126729 * R + 0.7151522 * G + 0.072175 * Bl), fz = f((0.0193339 * R + 0.119192 * G + 0.9503041 * Bl) / 1.08883)
    L[i] = q8((116 * fy - 16) * 255 / 100) * 100 / 255            // OpenCV stores 8-bit Lab as L*255/100, a+128, b+128
    A[i] = q8(500 * (fx - fy) + 128) - 128; B[i] = q8(200 * (fy - fz) + 128) - 128
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sV += mx; sS += mx ? q8(255 * (mx - mn) / mx) : 0
  }
  let fat = 0; for (let i = 0; i < n; i++) if (A[i] < 12 || L[i] > 75) fat++
  let tex = 0                                                     // Sobel 3x3 on L, border = reflect-101 (OpenCV default)
  const at = (x, y) => L[(y < 0 ? -y : y >= h ? 2 * h - 2 - y : y) * w + (x < 0 ? -x : x >= w ? 2 * w - 2 - x : x)]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))
    const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))
    tex += Math.hypot(gx, gy)
  }
  return [mean(L), std(L), mean(A), std(A), mean(B), std(B), pct(L, 10), pct(L, 50), pct(L, 90), pct(A, 10), pct(A, 50), pct(A, 90), sS / n, sV / n, fat / n, tex / n]
}

// Crop the middle 80 % of a canvas source and downsize to 160x120, then return RGBA bytes.
export function frameData(ctx, src, sw, sh) {
  ctx.drawImage(src, sw * 0.1, sh * 0.1, sw * 0.8, sh * 0.8, 0, 0, W, H)
  return ctx.getImageData(0, 0, W, H).data
}

export function predict(model, ft) {
  const k = model.classes.length, p = new Array(k).fill(0)
  for (const t of model.trees) { let i = 0; while (t.l[i] !== -1) i = ft[t.f[i]] <= t.t[i] ? t.l[i] : t.r[i]; for (let c = 0; c < k; c++) p[c] += t.v[i][c] }
  const s = p.reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(model.classes.map((c, j) => [c, p[j] / s]))
}
