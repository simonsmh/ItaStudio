import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import { blurAlpha, blurSupport, outlineAlpha } from '../src/engine/effectPixels'
import { effectArea, effectGeometry, effectMargin } from '../src/engine/layerCompositor'
import {
  layerEffectsSchema,
  gradientAxis,
  maxMaskPoints,
  maxMaskStrokes,
  maxPolygonPoints,
  type LayerEffects,
  type LayerMask,
} from '../src/studio/layerEffects'
import { addStroke, extendStroke, maskCenter, moveMask, polygonPick } from '../src/studio/maskEdit'
import { parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'
import { transfer } from '../src/studio/layout'

const effects: LayerEffects = {
  blend: 'multiply',
  mask: {
    shape: 'rectangle',
    x: 0.29,
    y: 0.35,
    width: 0.42,
    height: 0.8,
    invert: true,
    feather: 0.01,
    strokes: [{ mode: 'erase', radius: 0.05, points: [{ x: 0.1, y: 0.7 }] }],
  },
  shadow: { x: 0.03, y: -0.025, blur: 0.015, color: '#180b31', opacity: 0.6 },
  outline: { color: '#f4c6ff', width: 0.012, opacity: 0.8 },
  gradient: { from: '#6351c2', to: '#f7def1', angle: 22, opacity: 0.84 },
}

test('layer effects validate portable, bounded WebMCP shapes and reject executable or malformed input', () => {
  assert.deepEqual(layerEffectsSchema.parse({}), {})
  assert.deepEqual(layerEffectsSchema.parse(effects), effects)
  const json = z.toJSONSchema(layerEffectsSchema, {
    target: 'draft-7',
    io: 'input',
  })
  assert.ok(json.properties?.mask)
  assert.equal(json.additionalProperties, false)
  for (const fx of [
    { blend: 'destination-out' },
    { filter: 'url(#img)' },
    { mask: { shape: 'svg', src: 'file://example' } },
    { mask: { shape: 'ellipse', width: 0 } },
    { mask: { shape: 'polygon', points: [{ x: 0.1, y: 0.2 }] } },
    {
      mask: {
        shape: 'polygon',
        points: Array(maxPolygonPoints + 1).fill({ x: 0.5, y: 0.2 }),
      },
    },
    {
      mask: {
        shape: 'brush',
        strokes: [{ mode: 'restore', radius: 0.03, points: [{ x: -0.1, y: 1 }] }],
      },
    },
    {
      mask: {
        shape: 'brush',
        strokes: Array(maxMaskStrokes + 1).fill(effects.mask!.strokes![0]),
      },
    },
    {
      mask: {
        shape: 'brush',
        strokes: [
          {
            mode: 'erase',
            radius: 0.5,
            points: Array(maxMaskPoints + 1).fill({ x: 0.1, y: 0.1 }),
          },
        ],
      },
    },
    { outline: { color: '#ffffff', width: 1 } },
    { gradient: { from: 'transparent', to: '#336688' } },
    { gradient: { from: '#000000', to: '#000000', angle: NaN } },
    { shadow: { color: '#ffffff', blur: 0.1, x: -0.8, y: 0 } },
  ])
    assert.equal(layerEffectsSchema.safeParse(fx).success, false)
})

test('local masks and styles round-trip, mirror once, and share normal undo and lock semantics', () => {
  const s = new Studio()
  const l = s.project.layers.find((d) => d.face === 'left' && d.kind === 'image' && !d.locked)!
  assert.ok(l)
  const changed = s.update(l.id, { effects })
  const duplicate = transfer(changed, 'right')
  assert.equal(duplicate.flipX, !changed.flipX)
  assert.equal(duplicate.x, 1 - changed.x)
  assert.deepEqual(duplicate.effects, changed.effects)
  const portable = parseProject(JSON.parse(JSON.stringify(s.project)))
  assert.deepEqual(portable.layers.find((d) => d.id === l.id)?.effects, effects)
  s.update(l.id, { rotation: 47, flipY: true })
  assert.ok(s.undo())
  assert.deepEqual(s.layer(l.id), changed)
  assert.ok(s.undo())
  assert.deepEqual(s.layer(l.id), l)
  assert.ok(s.redo())
  s.update(l.id, { locked: true })
  assert.throws(() => s.update(l.id, { effects: {} }), /锁/)
})

test('polygon editing inserts on the nearest edge and long brush drags stay reversible and bounded', () => {
  const square: LayerMask = {
    shape: 'polygon',
    points: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
  }
  const p = polygonPick(square, { x: 0.04, y: 0.1 }, 800, 200, 3)
  assert.equal(p.index, 1)
  assert.equal(p.mask.points?.length, 5)
  assert.equal(square.points!.length, 4)
  const chosen = polygonPick(p.mask, { x: 0.04, y: 0.11 }, 800, 200, 4)
  assert.equal(chosen.index, 1)
  assert.equal(chosen.mask.points?.length, 5)
  assert.deepEqual(maskCenter(moveMask(p.mask, { x: 0.2, y: 0.15 }, 1), 1), {
    x: 0.2,
    y: 0.15,
  })
  const start = addStroke({ shape: 'brush', invert: true }, 'erase', 0.06, {
    x: 0,
    y: 0.3,
  })
  let m = start
  for (let i = 1; i <= 1024; i++) m = extendStroke(m, { x: i / 1024, y: 0.3 }, 1280, 256)
  const stroke = m.strokes![0]
  assert.equal(stroke.mode, 'restore')
  assert.equal(start.strokes![0].points.length, 1)
  assert.deepEqual(stroke.points.at(0), { x: 0, y: 0.3 })
  assert.deepEqual(stroke.points.at(-1), { x: 1, y: 0.3 })
  assert.ok(stroke.points.length <= maxMaskPoints)
  assert.ok(layerEffectsSchema.safeParse({ mask: m }).success)
})

test('effect radii scale with print dimensions, shadows follow rotation and flips, fades span the artwork', () => {
  const regular = effectGeometry(effects, 1024, 400, {
    a: 1,
    b: 0,
    c: 0,
    d: 1,
    e: 20,
    f: 35,
  })
  assert.equal(regular.dx, 12)
  assert.equal(regular.dy, -10)
  const rotated = effectGeometry(effects, 2048, 800, {
    a: 0,
    b: -1,
    c: -1,
    d: 0,
    e: 0,
    f: 0,
  })
  assert.equal(rotated.dx, 20)
  assert.equal(rotated.dy, -24)
  assert.equal(rotated.radius, regular.radius * 2)
  assert.equal(rotated.sigma, regular.sigma * 2)
  assert.equal(rotated.feather, regular.feather * 2)
  assert.ok(effectMargin(effects, 800) > Math.hypot(rotated.dx, rotated.dy) + 3 * rotated.sigma)
  assert.deepEqual(gradientAxis(400, 90, 0), [0, 45, 400, 45])
  const [x1, y1, x2, y2] = gradientAxis(500, 170, 40)
  const t = (x: number, y: number) =>
    ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)
  assert.ok(Math.abs(t(0, 0)) < 1e-12 && Math.abs(t(500, 170) - 1) < 1e-12)
})

function sample(width: number, height: number, alpha: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data[4 * (y * width + x) + 3] = alpha(x, y)
  return { data, width, height } as ImageData
}
const pixel = (image: ImageData, x: number, y: number) => image.data[4 * (y * image.width + x) + 3]

test('a circular contour is radial at every angle and does not outline transparent image noise', () => {
  const image = sample(37, 31, (x, y) => (x === 11 && y === 12 ? 255 : x > 26 ? 8 : 0))
  outlineAlpha(image, 5, '#a52ed4', 0.8)
  for (let y = 0; y < 31; y++)
    for (let x = 0; x < 37; x++) {
      const r = Math.hypot(x - 11, y - 12)
      const expected = 204 * Math.min(1, Math.max(0, 5.5 - r))
      assert.ok(Math.abs(pixel(image, x, y) - expected) <= 0.51)
    }
  const i = 4 * (12 * 37 + 11)
  assert.deepEqual(Array.from(image.data.slice(i, i + 4)), [165, 46, 212, 204])
})

test('distance transform agrees with exact nearest opaque samples and resets reused workspaces', () => {
  const opacity = (x: number, y: number) => ((x * 283 + y * 379) % 127 < 3 ? 255 : 0)
  for (const [width, height] of [
    [30, 39],
    [1, 58],
    [65, 1],
    [18, 20],
    [1, 1],
  ]) {
    const image = sample(width, height, opacity)
    const seeds: number[][] = []
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (opacity(x, y)) seeds.push([x, y])
    outlineAlpha(image, 4.8, '#ffffff', 1)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const d = Math.min(...seeds.map(([u, v]) => Math.hypot(u - x, v - y)))
        assert.ok(Math.abs(pixel(image, x, y) - 255 * Math.min(1, Math.max(0, 5.3 - d))) <= 0.51)
      }
    const empty = sample(width, height, () => 0)
    outlineAlpha(empty, 8, '#000000', 1)
    assert.ok(empty.data.every((n) => n === 0))
  }
})

test('blur preserves opaque fields and has subpixel, symmetric and bounded support', () => {
  for (const sigma of [0.35, 1, 4.8, 12]) {
    const size = blurSupport(sigma) * 4 + 41
    const mid = (size - 1) / 2
    const image = sample(size, size, (x) => (x < mid ? 255 : 0))
    blurAlpha(image, sigma)
    assert.equal(pixel(image, mid - blurSupport(sigma) - 1, mid), 255)
    assert.equal(pixel(image, mid + blurSupport(sigma), mid), 0)
    assert.ok(pixel(image, mid, mid) > 0)
    for (let i = 0; i < 10; i++) {
      const sum = pixel(image, mid + i, mid) + pixel(image, mid - i - 1, mid)
      assert.ok(Math.abs(sum - 255) <= 1)
    }
  }
})

test('translated 32K tile windows share the same downsampling lattice and contiguous blur/outline edges', () => {
  const core = { x: 16005, y: 4230, w: 329, h: 211, scale: 1 }
  const frame = { e: 13784.37, f: 3672.96 }
  for (const scale of [1, 2, 4, 8, 16, 32, 64]) {
    const a = effectArea(core, frame, scale, 11)
    const b = effectArea(
      { ...core, x: 4, y: 4 },
      { e: frame.e - core.x + 4, f: frame.f - core.y + 4 },
      scale,
      11,
    )
    assert.equal(b.x, a.x - core.x + 4)
    assert.equal(b.y, a.y - core.y + 4)
    assert.equal(a.w, b.w)
    assert.equal(a.h, b.h)
    assert.ok(core.x - a.x >= 11 * scale && a.x + a.w * scale - core.x - core.w >= 11 * scale)
  }
  const shape = (x: number, y: number) => (Math.hypot(x - 63, y - 35) < 29 || (x < 23 && y > 62) ? 255 : 0)
  for (const [radius, blur] of [
    [7.5, true],
    [0.7, true],
    [18.8, false],
  ] as const) {
    const margin = (blur ? blurSupport(radius) : Math.ceil(radius)) + 2
    const render = (x: number, y: number, w: number, h: number) => {
      const field = sample(w + 2 * margin, h + 2 * margin, (u, v) => shape(x + u - margin, y + v - margin))
      if (blur) blurAlpha(field, radius)
      else outlineAlpha(field, radius, '#66bbff', 0.7)
      return field
    }
    const all = render(0, 0, 128, 96)
    for (const x of [0, 64])
      for (const y of [0, 48]) {
        const tile = render(x, y, 64, 48)
        for (let i = 0; i < 64; i++)
          for (let j = 0; j < 48; j++) {
            assert.equal(pixel(tile, i + margin, j + margin), pixel(all, i + x + margin, j + y + margin))
          }
      }
  }
})

test('a keyline preserves translucent interiors and fully transparent cutouts', () => {
  const layer = sample(32, 32, (x, y) => (x >= 8 && x < 24 && y >= 8 && y < 24 ? 128 : 0))
  outlineAlpha(layer, 4, '#ffffff', 1)
  assert.equal(pixel(layer, 16, 16), 0)
  assert.equal(pixel(layer, 8, 16), 0)
  assert.equal(pixel(layer, 7, 16), 128)
  assert.equal(pixel(layer, 1, 16), 0)
})

test('A keyline on a feathered stencil keeps the same ink density at 2K and 16K', () => {
  for (const k of [1, 8]) {
    const w = 48 * k,
      h = 14 * k
    const layer = sample(w, h, (x) => (x < 24 * k ? 255 : 0))
    blurAlpha(layer, 1.47 * k)
    outlineAlpha(layer, 11.8 * k, '#12ff98', 1)
    assert.ok(pixel(layer, 30 * k, 7 * k) >= 242)
    assert.equal(pixel(layer, 45 * k, 7 * k), 0)
  }
})
