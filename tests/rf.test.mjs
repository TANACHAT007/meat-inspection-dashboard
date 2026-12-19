import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { features, predict } from '../src/services/rf.js'
const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/rf_parity.json', import.meta.url)))
const model = JSON.parse(fs.readFileSync(new URL('../src/assets/rf_model.json', import.meta.url)))
const rgba = (b64) => { const rgb = Buffer.from(b64, 'base64'), out = new Uint8Array(rgb.length / 3 * 4); for (let i = 0; i < rgb.length / 3; i++) { out[i * 4] = rgb[i * 3]; out[i * 4 + 1] = rgb[i * 3 + 1]; out[i * 4 + 2] = rgb[i * 3 + 2]; out[i * 4 + 3] = 255 } return out }
test('JS features match the Python features (fixtures)', () => {
  for (const x of fx) {
    const ft = features(rgba(x.rgb_b64))
    ft.forEach((v, i) => assert.ok(Math.abs(v - x.features[i]) <= Math.max(0.6, Math.abs(x.features[i]) * 0.03), `${x.file} feature ${i}: js ${v.toFixed(3)} py ${x.features[i].toFixed(3)}`))
  }
})
test('JS forest gives the same top class as Python on the fixtures', () => {
  for (const x of fx) {
    const p = predict(model, features(rgba(x.rgb_b64))), top = (o) => Object.keys(o).sort((a, b) => o[b] - o[a])[0]
    assert.equal(top(p), top(x.proba), `${x.file} js ${JSON.stringify(p)} py ${JSON.stringify(x.proba)}`)
  }
})
