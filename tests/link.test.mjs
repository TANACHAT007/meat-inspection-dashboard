import test from 'node:test'
import assert from 'node:assert/strict'
import { hostCandidates, nextSince, SimLink, LineSplitter, parseLine, wifiBase, mixedContentRisk, cmdUrl, pollUrl, validKey, isLocalHost } from '../src/services/link.js'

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

test('SimLink answers like a board', async () => {
  const lines = []; const l = new SimLink({ onLine: (x) => lines.push(JSON.parse(x)) }); await l.connect()
  await l.send('LED W 255'); await new Promise((r) => setTimeout(r, 80))
  assert.equal(lines.filter((x) => x.ev === 'status').pop().led, 1)
  await l.send('SPEED 100'); await l.send('JOG 1'); await new Promise((r) => setTimeout(r, 80))
  const st = lines.filter((x) => x.ev === 'status').pop(); assert.equal(st.duty_pct, 60); assert.equal(st.moving, 1)
  await l.send('STOP'); await new Promise((r) => setTimeout(r, 80)); assert.equal(lines.filter((x) => x.ev === 'status').pop().moving, 0)
  await l.close()
})

test('hostCandidates: typed host, last good host, then mDNS name, no duplicates', () => {
  assert.deepEqual(hostCandidates('192.168.1.170', '192.168.1.179'), ['http://192.168.1.170', 'http://192.168.1.179', 'http://meat-station.local'])
  assert.deepEqual(hostCandidates('', ''), ['http://meat-station.local'])
  assert.deepEqual(hostCandidates('meat-station.local', 'http://meat-station.local'), ['http://meat-station.local'])
})
test('nextSince restarts after a board reboot', () => {
  assert.equal(nextSince(50, 60), 60); assert.equal(nextSince(50, 3), 0); assert.equal(nextSince(0, 0), 0)
})
