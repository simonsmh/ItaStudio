import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faces, printRatios } from '../src/studio/types'
import { constrain, fitFace, magnify } from '../src/ui/conceptCamera'

const origin = { x: 0, y: 0, zoom: 1 }
test('all six proof sheets fit desktop, narrow portrait and landscape before zoom', () => {
  for (const frame of [
    { width: 1080, height: 560 },
    { width: 292, height: 295 },
    { width: 445, height: 129 },
  ]) {
    for (const face of faces) {
      const sheet = fitFace(frame, face)
      assert.ok(sheet.width + 28 <= frame.width + 1e-8)
      assert.ok(sheet.height + 32 <= frame.height + 1e-8)
      assert.ok(Math.abs(sheet.width / sheet.height - printRatios[face]) < 1e-8)
      const fit = constrain(frame, face, { x: 9000, y: 8000, zoom: 0.16 })
      assert.ok(Math.abs(fit.x) + Math.abs(fit.y) < 1e-8)
      assert.equal(fit.zoom, 1)
    }
  }
})

test('wheel zoom keeps the cursor on the same point and allows panning across a tall roof', () => {
  const frame = { width: 828, height: 332 }
  const next = magnify(frame, 'left', origin, 2, { x: 110, y: 24 })
  assert.deepEqual(next, { x: -110, y: -24, zoom: 2 })
  assert.equal((110 - next.x) / next.zoom, 110)
  assert.equal((24 - next.y) / next.zoom, 24)
  const roof = constrain(frame, 'roof', { x: 2000, y: 2000, zoom: 2 })
  assert.equal(roof.x, 0)
  assert.equal(roof.y, 150)
  assert.equal(magnify(frame, 'left', origin, 90).zoom, 6)
})

test('zoom limits keep each proposal recoverable after a pan or resize', () => {
  const frame = { width: 294, height: 228 }
  for (const face of faces) {
    const box = fitFace(frame, face)
    for (const scale of [1, 1.3, 2.75, 6]) {
      const bound = constrain(frame, face, { zoom: scale, x: -10000, y: 10000 })
      assert.ok(Math.abs(bound.x) <= (box.width * scale) / 2)
      assert.ok(Math.abs(bound.y) <= (box.height * scale) / 2)
      assert.equal(bound.zoom, scale)
      const reset = magnify(frame, face, bound, 0.01)
      assert.ok(Math.abs(reset.x) + Math.abs(reset.y) < 1e-8)
      assert.equal(reset.zoom, 1)
    }
  }
})
