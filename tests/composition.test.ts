import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cars } from '../src/data/library'
import { loadGuide, planningGuide } from '../src/engine/guides'
import { trimOpenings } from '../src/engine/openings'
import { evaluateComposition, improveComposition } from '../src/studio/composition'
import { makeLayer, projectTemplate, textDecal, transfer } from '../src/studio/layout'
import { faces, type Asset, type Decal, type Project } from '../src/studio/types'
import { vectorDecal } from '../src/studio/vector'

const asset: Asset = {
  id: 'portrait-test',
  name: 'Test',
  game: '',
  type: 'custom',
  image: '',
  thumb: '',
  width: 1024,
  height: 1024,
  focus: [0.5, 0.5, 0.65],
  eyes: [
    [0.4, 0.5],
    [0.6, 0.5],
  ],
}
const face = makeLayer({
  assetId: asset.id,
  x: 0.412,
  y: 0.52,
  width: 0.112,
  generated: true,
  slot: 'main',
})
const number = textDecal('07', 'left', {
  x: 0.39,
  y: 0.54,
  width: 0.1,
  ratio: 2,
  generated: true,
  slot: 'title',
  color: '#ffffff',
})
const cover = vectorDecal(
  'left',
  { shape: 'rect', fill: '#eeeeee' },
  { x: 0.4, y: 0.52, width: 0.022, ratio: 0.9 },
)
function project(...layers: Decal[]): Project {
  const p = projectTemplate(true)
  return { ...p, hero: asset.id, uploads: [asset], layers, paint: { ...p.paint, base: '#ffffff' } }
}
test.before(async () => {
  const saved = globalThis.fetch
  globalThis.fetch = async (url) => new Response(readFileSync('public/' + String(url)))
  try {
    for (const id of ['model3', 'ae86', 'mclaren-p1']) {
      const car = cars.find((c) => c.id === id)!
      assert.ok(await loadGuide(car), id)
    }
  } finally {
    globalThis.fetch = saved
  }
})

test('Incomplete measurements and empty designs do not receive perfect scores', () => {
  const p = { ...project(face), carId: 'pending-import' }
  assert.equal(evaluateComposition(p).measured, false)
  assert.equal(evaluateComposition(p).sampling, 'none')
  assert.equal(evaluateComposition(p).score, 0)
  assert.equal(improveComposition(p), p)
  assert.equal(evaluateComposition(project()).score, 0)
  assert.equal(evaluateComposition(project({ ...face, visible: false })).score, 0)
})

test('Real guides report the usable paint on all six faces, including glass roofs and carbon bumpers', () => {
  const s = evaluateComposition(project(face))
  assert.ok(s.measured)
  assert.equal(s.sampling, 'bounds')
  assert.deepEqual(Object.keys(s.faces), faces)
  assert.ok(s.faces.roof.limited)
  assert.ok(!evaluateComposition({ ...project(face), carId: 'ae86' }).faces.roof.limited)
  const small = evaluateComposition({ ...project(face), carId: 'mclaren-p1' })
  assert.ok(small.faces.front.limited && small.faces.rear.limited)
  assert.ok(small.faces.front.paintable < 10 && small.faces.left.paintable > 18)
  const rails = vectorDecal('roof', { shape: 'rect', fill: '#ee3377' }, { width: 1 })
  assert.equal(evaluateComposition(project(face, rails)).score, s.score)
})

test('An overprint on one pupil counts, a lower, hidden or transparent layer does not', () => {
  const clear = evaluateComposition(project(face))
  for (const p of [
    project(cover, face),
    project(face, { ...cover, visible: false }),
    project(face, { ...cover, opacity: 0 }),
  ]) {
    assert.equal(evaluateComposition(p).details.legibility, clear.details.legibility)
  }
  const p = project(face, cover),
    original = structuredClone(p)
  const result = evaluateComposition(p)
  const issue = result.issues.find((i) => i.code === 'eyes')
  assert.equal(issue?.layerId, face.id)
  assert.equal(issue?.otherId, cover.id)
  assert.ok(Math.abs(issue!.at[0] - 0.4008) < 0.001)
  assert.ok(result.details.legibility < clear.details.legibility)
  assert.ok(evaluateComposition(project(face, { ...cover, opacity: 0.3 })).score > result.score)
  const improved = improveComposition(p)
  assert.deepEqual(p, original)
  assert.equal(improved.layers[1], cover)
  assert.ok(evaluateComposition(improved).score > result.score)
  assert.equal(evaluateComposition(improved).issues.length, 0)
})

test('Anchors and generated companions move together across a measured door seam', () => {
  const main = { ...face, x: 0.521 }
  const rim = { ...cover, generated: true, slot: 'main-ring', x: 0.49 }
  const p = project(rim, main, transfer(rim, 'right'), transfer(main, 'right'))
  assert.ok(evaluateComposition(p).issues.some((i) => i.code === 'seam'))
  const next = improveComposition(p)
  assert.deepEqual(
    next.layers.map((l) => l.id),
    p.layers.map((l) => l.id),
  )
  const [a, b, c, d] = next.layers
  assert.ok(Math.abs(1 - b.x - d.x) < 1e-7)
  assert.ok(Math.abs(1 - a.x - c.x) < 1e-7)
  assert.ok(Math.abs((b.x - a.x) / b.width - (main.x - rim.x) / main.width) < 1e-7)
  assert.equal(evaluateComposition(next).issues.length, 0)
  assert.equal(improveComposition(next), next)
})

test('Manual, edited, locked and grouped content stays untouched, including companions', () => {
  for (const protect of [
    { generated: false },
    { edited: true as const },
    { locked: true },
    { group: 'user' },
  ]) {
    const p = project({ ...face, x: 0.521, ...protect })
    assert.ok(evaluateComposition(p).issues.every((i) => !i.automatic))
    assert.equal(improveComposition(p), p)
    const pair = project(
      { ...cover, generated: true, slot: 'main-frame', ...protect },
      { ...face, x: 0.521 },
    )
    assert.equal(improveComposition(pair), pair)
    const lettering = project({ ...number, ...protect })
    assert.equal(improveComposition(lettering), lettering)
  }
})

test('A handle, a user exclusion and an overridden eye position are distinct', () => {
  const hole = trimOpenings(planningGuide('model3', 'left')!)[1]
  const handle = { ...face, x: (hole.x0 + hole.x1) * 0.5, y: (hole.y0 + hole.y1) * 0.5 }
  assert.ok(evaluateComposition(project(handle)).issues.some((i) => i.code === 'opening'))
  const p = project(face)
  p.zones = [
    {
      id: 'no-print',
      carId: p.carId,
      face: 'left',
      shape: 'ellipse',
      x: 0.4,
      y: 0.52,
      width: 0.03,
      height: 0.09,
    },
  ]
  const report = evaluateComposition(p)
  assert.ok(report.issues.some((i) => i.code === 'eyes'))
  assert.ok(!report.issues.some((i) => i.code === 'opening'))
  assert.ok(evaluateComposition(improveComposition(p)).score > report.score)
  p.focuses = [{ assetId: asset.id, x: 0.74, y: 0.5, width: 0.24 }]
  const custom = evaluateComposition(p).layers[0]
  assert.equal(custom.eyeRisk, undefined)
  assert.ok(custom.at[0] > 0.43)
})

test('Race number contrast uses the stack below it. Reversed or undersized type is flagged', () => {
  const pale = project(number)
  const bad = evaluateComposition(pale)
  assert.equal(bad.layers[0].contrast, 0)
  assert.ok(bad.issues.some((i) => i.code === 'contrast'))
  const corrected = improveComposition(pale)
  assert.ok(evaluateComposition(corrected).score > bad.score)
  assert.equal(corrected.layers[0].text, number.text)
  const back = vectorDecal('left', { shape: 'rect', fill: '#141829' }, { x: 0.39, y: 0.54, width: 0.16 })
  const good = evaluateComposition(project(back, number))
  assert.equal(good.layers[0].contrast, 100)
  assert.ok(
    evaluateComposition(project(back, { ...number, flipX: true })).issues.some(
      (i) => i.code === 'reversed',
    ),
  )
  assert.ok(
    evaluateComposition(project({ ...number, width: 0.005 })).issues.some((i) => i.code === 'small'),
  )
})

test('Repeated opaque layers do not increase the measured ink area', () => {
  const one = evaluateComposition(project(cover))
  const many = evaluateComposition(
    project(...Array.from({ length: 40 }, (_, i) => ({ ...cover, id: 'copy-' + i }))),
  )
  assert.deepEqual(one.faces, many.faces)
  assert.equal(one.score, many.score)
})

test('Pixel sampling respects the transparent centre of an oversized, rotated PNG', async () => {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const previousImage = Object.getOwnPropertyDescriptor(globalThis, 'Image')
  const { loadImage } = await import('../src/engine/print')
  // A deterministic decoded-alpha fixture. No extra DOM or native-canvas
  // dependency in the Node suite. The transforms are applied by the sampler.
  let src = ''
  const idle = () => {}
  const ctx = {
    save: idle,
    restore: idle,
    scale: idle,
    translate: idle,
    rotate: idle,
    clearRect: idle,
    drawImage: (image: { src: string }) => {
      src = image.src
    },
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(w * h * 4)
      assert.ok(w <= 192 && h <= 192)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const hole = src === 'ring.png' && Math.hypot(i / w - 0.5, j / h - 0.5) < 0.23
          data[(j * w + i) * 4 + 3] = hole ? 0 : 255
        }
      return { data }
    },
  }
  Object.assign(globalThis, {
    document: { createElement: () => ({ getContext: () => ctx }) },
    Image: class {
      src = ''
      async decode() {}
    },
  })
  try {
    await Promise.all(['ring.png', 'solid.png', 'face.png'].map(loadImage))
    const top = makeLayer({
      ...face,
      id: 'top',
      generated: false,
      slot: undefined,
      assetId: 'ring',
      width: 0.8,
      rotation: 36,
      flipX: true,
    })
    const p = project(face, top)
    const layer = { ...asset, focus: undefined, eyes: undefined, width: 8192, height: 8192 }
    p.uploads = [
      { ...asset, image: 'face.png' },
      { ...layer, id: 'ring', image: 'ring.png' },
      { ...layer, id: 'solid', image: 'solid.png' },
    ]
    const scene = evaluateComposition(p)
    assert.equal(scene.sampling, 'pixels')
    assert.equal(scene.layers[0].hidden, 0)
    const solid = evaluateComposition({ ...p, layers: [face, { ...top, assetId: 'solid' }] })
    assert.equal(solid.layers[0].hidden, 100)
    assert.ok(solid.score < scene.score)
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument)
    else Reflect.deleteProperty(globalThis, 'document')
    if (previousImage) Object.defineProperty(globalThis, 'Image', previousImage)
    else Reflect.deleteProperty(globalThis, 'Image')
  }
})

test('Repeated slot names cannot turn a manual label into an automatic repair target', () => {
  const original = { ...number, x: 0.6, color: '#111111' }
  const manual = { ...number, id: 'typed-by-user', generated: false }
  const p = project(original, manual)
  const update = improveComposition(p)
  assert.equal(update.layers[1], manual)
  assert.ok(!evaluateComposition(p).issues.some((i) => i.layerId === manual.id && i.automatic))
  const skin = { ...project(number), skin: { carId: 'model3', assetId: 'unlit-uv', opacity: 1 } }
  assert.equal(improveComposition(skin), skin)
})

test('Small type gets only a bounded increase at its existing centre with clearance', () => {
  const label = { ...number, width: 0.008, color: '#121212' }
  const p = project(label)
  assert.ok(evaluateComposition(p).issues.some((i) => i.code === 'small'))
  const next = improveComposition(p)
  const adjusted = next.layers[0]
  assert.ok(adjusted.width > label.width && adjusted.width <= 1.2 * label.width)
  assert.equal(adjusted.x, label.x)
  assert.equal(adjusted.y, label.y)
  assert.ok(!evaluateComposition(next).issues.some((i) => i.code === 'small'))
  const tiny = project({ ...label, width: 0.005 })
  assert.equal(improveComposition(tiny), tiny)
})
