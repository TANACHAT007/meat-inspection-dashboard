import test from 'node:test'
import assert from 'node:assert/strict'
import { frameFeatures, rgbToLab } from '../src/services/frame.js'

const solid = (r, g, b, w = 40, h = 30) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255 } return d }
test('rgbToLab: white ~ L100, black ~ L0, red has high a*', () => {
  assert.ok(Math.abs(rgbToLab(255, 255, 255)[0] - 100) < 0.5); assert.ok(rgbToLab(0, 0, 0)[0] < 0.5); assert.ok(rgbToLab(200, 40, 40)[1] > 40)
})
test('a red frame has no fat; a pale-pink frame is mostly fat', () => {
  const red = frameFeatures(solid(170, 40, 50), 40, 30); assert.ok(red.mb < 1 && red.a > 30)
  const pale = frameFeatures(solid(235, 215, 205), 40, 30); assert.ok(pale.mb > 90)
})
test('pure-white glare is excluded; a frame that is all glare returns null', () => {
  assert.equal(frameFeatures(solid(255, 255, 255), 40, 30), null)
})
test('half red / half pale gives marbling near 50 %', () => {
  const w = 40, h = 30, d = solid(170, 40, 50, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) { const i = (y * w + x) * 4; d[i] = 235; d[i + 1] = 215; d[i + 2] = 205 }
  const r = frameFeatures(d, w, h, 1); assert.ok(r.mb > 40 && r.mb < 60, String(r.mb))
})
