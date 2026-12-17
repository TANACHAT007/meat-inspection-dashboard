import test from 'node:test'
import assert from 'node:assert/strict'
import { frameStats, measureLight, liveHint } from '../src/services/light.js'

const frame = (v, w = 30, h = 30, rgb = [1, 1, 1]) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = v * rgb[0]; d[i * 4 + 1] = v * rgb[1]; d[i * 4 + 2] = v * rgb[2]; d[i * 4 + 3] = 255 } return frameStats(d, w, h) }

test('frameStats: mean, clipped and dark percentages', () => {
  const s = frame(128); assert.ok(Math.abs(s.mean - 128) < 1); assert.equal(s.clipped, 0)
  assert.equal(frame(255).clipped, 100); assert.equal(frame(5).dark, 100)
})
test('good light: no complaints', () => {
  const { rep, advice } = measureLight([frame(8), frame(8)], [frame(150), frame(151)])
  assert.ok(rep.delta > 100); assert.deepEqual(advice, ['ok'])
})
test('light that does nothing and a dark picture are flagged', () => {
  const { advice } = measureLight([frame(10), frame(10)], [frame(11), frame(12)])
  assert.ok(advice.includes('noChange')); assert.ok(advice.includes('dark'))
})
test('clipping, flicker and colour cast are flagged', () => {
  assert.ok(measureLight([frame(5)], [frame(255)]).advice.includes('clipped'))
  assert.ok(measureLight([frame(5)], [frame(100), frame(160), frame(100), frame(160)]).advice.includes('flicker'))
  assert.ok(measureLight([frame(5)], [frame(150, 30, 30, [0.7, 1, 1.3])]).advice.includes('cast'))
})
test('liveHint thresholds', () => {
  assert.equal(liveHint({ mean: 5, clipped: 0 }), 'veryDark'); assert.equal(liveHint({ mean: 120, clipped: 0 }), 'good'); assert.equal(liveHint({ mean: 120, clipped: 9 }), 'clipped')
})
test('steady mode (no OFF frames): no delta, still judges brightness', () => {
  const a = measureLight([], [frame(120), frame(121)]); assert.equal(a.rep.delta, null); assert.deepEqual(a.advice, ['ok'])
  assert.ok(measureLight([], [frame(5)]).advice.includes('veryDark'))
})
