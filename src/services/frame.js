// Camera frame -> the four features the web model uses: marbling %, mean L*, a*, b* of the meat region.
// Same split rule as the host program (fat = pale + low a*), but with a FIXED a* threshold instead of Otsu, so it is a lighter approximation.
// A model trained on features from THIS function must also be used with this function (the Train/Inspect pages do).
export const FAT_A = 15; export const FAT_MIN_L = 52; export const GLARE_L = 95; export const GLARE_CHROMA = 6

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
export function rgbToLab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b)
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047, y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B, z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883
  const fx = f(x), fy = f(y), fz = f(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}
// data: RGBA bytes (canvas ImageData), roi: fraction of width/height kept in the middle (default 70 %)
export function frameFeatures(data, w, h, roi = 0.7) {
  const x0 = Math.floor((w * (1 - roi)) / 2), x1 = w - x0, y0 = Math.floor((h * (1 - roi)) / 2), y1 = h - y0
  let n = 0, glare = 0, fat = 0, sL = 0, sa = 0, sb = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * w + x) * 4; const [L, a, b] = rgbToLab(data[i], data[i + 1], data[i + 2])
    if (L > GLARE_L && Math.hypot(a, b) < GLARE_CHROMA) { glare++; continue }
    n++; sL += L; sa += a; sb += b; if (a <= FAT_A && L > FAT_MIN_L) fat++
  }
  if (n < 50) return null
  return { mb: (100 * fat) / n, L: sL / n, a: sa / n, b: sb / n, glare: (100 * glare) / (glare + n), n }
}
