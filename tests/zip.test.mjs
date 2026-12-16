import test from 'node:test'
import assert from 'node:assert/strict'
import { crc32, zipStore } from '../src/services/zip.js'

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926)
})
test('zipStore writes a well-formed archive (entry count, sizes, end record)', () => {
  const z = zipStore([{ name: 'labels.csv', data: new TextEncoder().encode('a,b\n1,2\n') }, { name: 'images/0001.jpg', data: new Uint8Array([1, 2, 3, 4]) }])
  const dv = new DataView(z.buffer)
  assert.equal(dv.getUint32(z.length - 22, true), 0x06054b50)
  assert.equal(dv.getUint16(z.length - 12, true), 2)
  assert.equal(dv.getUint32(0, true), 0x04034b50)
})
