import test from 'node:test'
import assert from 'node:assert/strict'
import { LineSplitter, parseLine, wifiBase, mixedContentRisk, cmdUrl, pollUrl, validKey, isLocalHost } from '../src/services/link.js'

test('LineSplitter joins chunks and drops blank lines', () => {
  const got = []; const s = new LineSplitter((l) => got.push(l))
  s.push('{"ev":"po'); s.push('ng"}\r\n\n{"ev":"status"}\n{"ev"')
  assert.deepEqual(got, ['{"ev":"pong"}', '{"ev":"status"}'])
})
test('parseLine accepts nan and rejects boot garbage', () => {
  assert.equal(parseLine('{"t":nan}').t, null)
  assert.equal(parseLine('ets Jun  8 2016 rst:0x1'), null)
})
test('wifiBase normalises what people type', () => {
  assert.equal(wifiBase('192.168.1.50'), 'http://192.168.1.50')
  assert.equal(wifiBase(' http://meat-station.local/ '), 'http://meat-station.local')
  assert.equal(wifiBase(''), '')
})
test('mixed-content risk only for https pages calling a non-local http board', () => {
  assert.equal(mixedContentRisk('http://192.168.1.50', 'https:'), true)
  assert.equal(mixedContentRisk('http://192.168.1.50', 'http:'), false)
  assert.equal(mixedContentRisk('http://localhost:8080', 'https:'), false)
  assert.ok(isLocalHost('127.0.0.1:5173'))
})
test('urls are encoded and key must be 8 digits', () => {
  assert.equal(cmdUrl('http://x', '12345678', 'LED W 255'), 'http://x/cmd?k=12345678&c=LED%20W%20255')
  assert.equal(pollUrl('http://x', '12345678', 7), 'http://x/poll?k=12345678&since=7')
  assert.ok(validKey('12345678')); assert.ok(!validKey('1234')); assert.ok(!validKey('abcdefgh'))
})
