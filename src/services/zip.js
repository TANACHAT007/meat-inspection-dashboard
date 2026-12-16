// Minimal ZIP writer (STORE, no compression) — enough to export the captured training images + labels.csv. Tested in tests/zip.test.mjs.
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
export const crc32 = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 }
const u16 = (v) => [v & 255, (v >> 8) & 255]
const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]

// files: [{ name: 'a/b.jpg', data: Uint8Array }] → Uint8Array of the .zip
export function zipStore(files) {
  const enc = new TextEncoder(); const parts = []; const cd = []; let off = 0
  for (const f of files) {
    const name = enc.encode(f.name); const crc = crc32(f.data); const size = f.data.length
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), 0, 0, ...name])   // flag bit 11 = UTF-8 names
    parts.push(lh, f.data)
    cd.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off), ...name]))
    off += lh.length + size
  }
  const cdSize = cd.reduce((a, x) => a + x.length, 0)
  const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), 0, 0])
  const all = [...parts, ...cd, end]; const out = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let p = 0
  for (const x of all) { out.set(x, p); p += x.length }
  return out
}
