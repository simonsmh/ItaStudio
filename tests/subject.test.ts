import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { assetById, heroes } from '../src/data/library'
import { details } from '../src/data/portraits'
import original from '../src/data/art.json'
import records from '../src/data/landmarks.json'
import {
  focusFromEyes,
  subjectBounds,
  suggestAssetFocus,
  suggestFocus,
  visibleBounds,
  withLandmarks,
} from '../src/studio/subject'
import { Studio } from '../src/studio/store'

test('catalogue annotations are tied to the right original, including one-eye and masked portraits', () => {
  let both = 0,
    single = 0
  const ids = new Set(heroes.map((a) => a.id))
  for (const [key, row] of Object.entries(records)) {
    assert.ok(ids.has(key), key)
    assert.ok([4, 6, 8].includes(row.length))
    assert.ok(row.every((v) => Number.isInteger(v) && v >= 0 && v <= 10000))
  }
  for (const a of heroes) {
    const b = subjectBounds(a)
    assert.ok(b && b.left < b.right && b.top < b.bottom, a.id)
    assert.equal(a.focus?.length, 3, a.id)
    const [x, y, width] = a.focus!
    assert.ok(
      x >= b.left && x <= b.right && y >= b.top && y <= b.bottom && width >= 0.02 && width <= 1,
      a.id,
    )
    for (const [u, v] of a.eyes ?? [])
      assert.ok(u >= b.left && u <= b.right && v >= b.top && v <= b.bottom, a.id)
    if (a.eyes?.length === 2) {
      both++
      const [[x1, y1], [x2, y2]] = a.eyes
      const drift = Math.hypot(x - (x1 + x2) / 2, ((y - (y1 + y2) / 2) * a.height) / a.width)
      assert.ok(drift < 0.035 * width, a.id)
    } else if (a.eyes?.length === 1) single++
    else assert.equal(a.eyes, undefined)
  }
  assert.ok(both >= 952 && single >= 93)
  assert.equal(assetById('exusiai')?.eyes?.length, 1)
  assert.equal(assetById('endmin')?.eyes, undefined)
  assert.equal(assetById('ak-286')?.eyes, undefined)
  assert.equal(subjectBounds({ id: '__proto__' }), undefined)
  assert.equal(subjectBounds({ id: 'unknown' }), undefined)
})

test('existing hand-reviewed eyes survive annotation, and an override suppresses them until reset', () => {
  for (const [id, info] of Object.entries(details)) {
    assert.deepEqual(assetById(id)?.eyes, info.eyes)
    assert.deepEqual(assetById(id)?.focus, info.focus)
  }
  for (const a of original.filter((a) => a.eyes)) {
    assert.deepEqual(assetById('v1-' + a.id)?.eyes, a.eyes)
    assert.deepEqual(assetById('v1-' + a.id)?.focus, a.focus)
  }
  const a = assetById('wu-shorekeeper')!
  assert.equal(withLandmarks(a), a)
  const s = new Studio()
  const originalEyes = s.asset(a.id).eyes
  assert.ok(originalEyes?.length)
  s.focusImage(a.id, { x: 0.63, y: 0.267, width: 0.21 })
  assert.equal(s.asset(a.id).eyes, undefined)
  assert.deepEqual(s.asset(a.id).focus, [0.63, 0.267, 0.21])
  s.focusImage(a.id, null)
  assert.equal(s.asset(a.id).eyes, originalEyes)
})

function pixels(width: number, height: number, draw: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      data[i] = 229
      data[i + 1] = 120
      data[i + 2] = 115
      data[i + 3] = draw(x, y)
    }
  return { width, height, data }
}

test('thin effects and one stray pixel do not displace the opaque anchor', () => {
  const p = pixels(100, 100, (x, y) =>
    x >= 60 && x < 80 && y >= 12 && y < 92 ? 255 : x === 0 && y === 0 ? 255 : 10,
  )
  assert.deepEqual(visibleBounds(p), { left: 0.6, right: 0.8, top: 0.12, bottom: 0.92 })
  const before = p.data.slice()
  const s = suggestFocus(p)
  assert.equal(s?.method, 'upper-body')
  assert.equal(s?.confidence, 'rough')
  assert.ok(Math.abs(s.x - 0.7) < 0.01 && s.y > 0.16 && s.y < 0.32)
  assert.deepEqual(before, p.data)
  const icon = suggestFocus(pixels(90, 90, (x, y) => (x >= 8 && x < 43 && y >= 45 && y < 80 ? 234 : 0)))
  assert.equal(icon?.method, 'silhouette')
  assert.ok(icon.x < 0.4 && icon.y > 0.5)
})

test('empty or malformed images and opaque swatches produce no invented eye position', () => {
  assert.equal(suggestFocus(pixels(80, 80, () => 255)), undefined)
  assert.equal(suggestFocus(pixels(70, 70, () => 0)), undefined)
  assert.equal(suggestFocus(pixels(110, 75, () => 8)), undefined)
  assert.equal(visibleBounds({ width: 16, height: 16, data: new Uint8Array(15) }), undefined)
  assert.equal(suggestFocus(pixels(257, 120, () => 0)), undefined)
})

test('a manual pair uses actual image distance, regardless of order or source aspect', () => {
  const a = { x: 0.18, y: 0.22 },
    b = { x: 0.24, y: 0.26 }
  const result = focusFromEyes(a, b, 0.5)!
  assert.deepEqual(result, focusFromEyes(b, a, 0.5))
  assert.ok(Math.abs(result.x - 0.21) < 1e-7 && Math.abs(result.y - 0.24) < 1e-7)
  assert.ok(Math.abs(result.width - 0.38) < 1e-7)
  assert.equal(focusFromEyes(a, a, 1), undefined)
  assert.equal(focusFromEyes(a, b, 0), undefined)
  assert.equal(focusFromEyes({ ...a, x: 1.2 }, b, 1), undefined)
})

test('only embedded raster upload previews may enter the local analysis', async () => {
  const prev = globalThis.Image
  const dom = globalThis.document
  let attempted = 0
  try {
    Object.assign(globalThis, {
      document: {},
      Image: class {
        constructor() {
          attempted++
        }
      },
    })
    for (const thumb of [
      'https://example.com/portrait.jpg',
      'blob:local',
      'data:image/svg+xml;base64,AAA',
      './art/lily.webp',
    ]) {
      assert.equal(await suggestAssetFocus({ type: 'custom', thumb }), undefined)
    }
    assert.equal(await suggestAssetFocus({ type: 'hero', thumb: 'data:image/webp;base64,AAA' }), undefined)
    assert.equal(attempted, 0)
  } finally {
    Object.assign(globalThis, { document: dom, Image: prev })
  }
})

test('a compressed local cutout gives a near-eye suggestion with no stored landmark input', async (t) => {
  const file = 'public/art/yae-full.webp'
  if (!existsSync(file)) return t.skip('optional offline art pack')
  const sharp = (await import('sharp')).default
  const thumb = await sharp(file).resize(432, 432, { fit: 'inside' }).webp({ quality: 92 }).toBuffer()
  const {
    data,
    info: { width, height },
  } = await sharp(thumb)
    .resize(256, 256, { fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const f = suggestFocus({ width, height, data })
  assert.equal(f?.method, 'contrast')
  const [x, y] = assetById('yae-full')!.focus!
  assert.ok(Math.abs(f.x - x) < 0.03 && Math.abs(f.y - y) < 0.03)
})
