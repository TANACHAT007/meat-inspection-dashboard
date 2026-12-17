import test from 'node:test'
import assert from 'node:assert/strict'
import { preferCamera, camLabel } from '../src/services/camera.js'

const v = (label, id) => ({ kind: 'videoinput', label, deviceId: id })
test('prefers the USB webcam over built-in and phone cameras', () => {
  const d = [v('FaceTime HD Camera', 'a'), v('iPhone Camera', 'b'), v('C270 HD WEBCAM (046d:0825)', 'c')]
  assert.equal(preferCamera(d).deviceId, 'c')
})
test('falls back to a non-built-in, then to the first', () => {
  assert.equal(preferCamera([v('FaceTime HD Camera', 'a'), v('Some Camera', 'b')]).deviceId, 'b')
  assert.equal(preferCamera([v('FaceTime HD Camera', 'a')]).deviceId, 'a')
  assert.equal(preferCamera([]), null)
})
test('camLabel falls back to a number', () => { assert.equal(camLabel(v('', 'x'), 1), 'Camera 2') })
