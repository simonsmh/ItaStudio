import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { assetById, cars } from '../src/data/library'
import { loadGuide } from '../src/engine/guides'
import { conceptIds, makeConcept } from '../src/studio/concepts'
import { parseProject } from '../src/studio/files'
import { inspectArtwork } from '../src/studio/inspection'
import { focusBox, layerBounds, makeLayer, projectTemplate } from '../src/studio/layout'
import { isSide, type Asset, type Decal, type Project } from '../src/studio/types'
import { protectedAt } from '../src/studio/zones'

const lily = assetById('lily')!
async function measured(id: string) {
  const original = globalThis.fetch
  globalThis.fetch = async (url) => new Response(readFileSync('public/' + String(url)))
  try {
    assert.ok(await loadGuide(cars.find((c) => c.id === id)!))
  } finally {
    globalThis.fetch = original
  }
  return { ...projectTemplate(true), carId: id }
}
function onDoor(p: Project, slot: string) {
  return p.layers.filter((l) => isSide(l.face) && l.slot === slot)
}

test('three deterministic compositions fit real doors, hood vents, roof panels and bumper strips', async () => {
  for (const car of ['model3', 'mclaren-p1', 'ae86', 'urus', 'cybertruck', 'challenger']) {
    const p = await measured(car)
    for (const name of ['lily', 'v1-acheron', 'kaltsit', 'wu-shorekeeper', 'endmin']) {
      const a = assetById(name)!
      for (const id of conceptIds) {
        const q = makeConcept(p, a, id)
        const where = [car, name, id].join('/')
        assert.equal(inspectArtwork(q).needReview, 0, where)
        assert.equal(q.layers.length, new Set(q.layers.map((l) => l.id)).size)
        assert.equal(q.layers.length, parseProject(JSON.parse(JSON.stringify(q))).layers.length)
        assert.ok(q.layers.every((l) => l.generated && l.visible && !l.locked))
        for (const face of ['hood', 'front', 'rear'])
          assert.ok(
            q.layers.some((l) => l.face === face),
            where,
          )
        if (['model3', 'mclaren-p1', 'cybertruck'].includes(car))
          assert.ok(!q.layers.some((l) => l.face === 'roof'), where)
        if (['ae86', 'urus'].includes(car))
          assert.ok(
            q.layers.some((l) => l.face === 'roof'),
            where,
          )
        for (const role of ['main', 'title']) assert.equal(onDoor(q, role).length, 2, where)
        for (const d of q.layers.filter((l) => l.kind === 'text' || l.slot === 'concept-number'))
          assert.ok(!d.flipX && !d.flipY)
        const [left, right] = onDoor(q, 'main')
        assert.equal(q.settings.mirror, id !== 'asymmetric')
        if (id !== 'asymmetric') {
          assert.ok(Math.abs(1 - left.x - right.x) < 1e-6, where)
          assert.ok(Math.abs(left.y - right.y) < 1e-6, where)
          assert.equal(left.width, right.width)
        }
      }
    }
  }
})

test('the lead flank determines the split. Protected content and the source project stay intact', async () => {
  const p = await measured('model3')
  const first = makeConcept(p, lily, 'circuit')
  const backdrop = {
    ...first.layers.find((l) => l.face === 'left' && l.slot === 'background')!,
    locked: true,
  }
  const manual = { ...onDoor(first, 'main')[0], generated: false, id: 'hand' }
  const edited = { ...onDoor(first, 'title')[0], id: 'adjusted', edited: true as const }
  const group = { ...first.layers.find((l) => l.face === 'front')!, id: 'grouped', group: 'keeper' }
  const fixed = [backdrop, manual, edited, group]
  const source = {
    ...first,
    layers: [...fixed, makeLayer({ id: 'obsolete', generated: true, face: 'rear' })],
  }
  const before = structuredClone(source)
  const q = makeConcept(source, lily, 'gallery')
  assert.deepEqual(source, before)
  assert.deepEqual(makeConcept(source, lily, 'gallery'), q)
  assert.deepEqual(
    q.layers.filter((d) => fixed.some((l) => l.id === d.id)),
    fixed,
  )
  assert.ok(!q.layers.some((d) => d.id === 'obsolete'))
  assert.equal(q.layers.filter((d) => d.assetId === lily.id && d.face === 'left').length, 1)
  assert.equal(q.layers.filter((d) => d.kind === 'text' && d.face === 'left').length, 1)
  const split = makeConcept(p, lily, 'asymmetric', 'right')
  const [lead, reply] = onDoor(split, 'main')
  assert.equal(lead.face, 'right')
  assert.ok(split.layers.some((d) => d.face === 'left' && d.slot === 'concept-reverse'))
  assert.ok(Math.abs(focusBox(lily, lead).x + focusBox(lily, reply).x - 1) > 0.1)
  assert.notEqual(split.paint.paintEffect, q.paint.paintEffect)
  assert.notEqual(split.wheels?.style, first.wheels?.style)
})

test('an exclusion on one side steers both twins. A full-width thin brush is not a full door obstruction', async () => {
  const p = await measured('model3')
  const stroke = makeLayer({
    assetId: 'vector',
    kind: 'pattern',
    name: 'ink',
    width: 1,
    ratio: 4,
    vector: {
      shape: 'brush',
      stroke: '#f9a741',
      strokeWidth: 0.008,
      nodes: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.24 },
        { x: 1, y: 1 },
      ],
    },
  })
  p.layers = [stroke]
  p.zones = [
    {
      id: 'avoid',
      carId: p.carId,
      face: 'right',
      shape: 'rect',
      x: 0.4,
      y: 0.43,
      width: 0.1,
      height: 0.28,
    },
  ]
  const q = makeConcept(p, lily, 'circuit')
  const pair = onDoor(q, 'main')
  assert.equal(pair.length, 2)
  assert.equal(inspectArtwork(q).needReview, 0)
  for (const d of pair) {
    const focus = focusBox(lily, d)
    assert.ok(!protectedAt(q, focus))
    const x = d.face === 'left' ? focus.x : 1 - focus.x
    const line = x < 0.5 ? 0.48 * x : 0.24 + (x - 0.5) * 1.52
    assert.ok(Math.abs(focus.y - line) > 0.04)
  }
  assert.deepEqual(q.zones, p.zones)
  assert.strictEqual(q.layers.at(-1), stroke)
})

test('imports keep the marked subject or the complete unmarked logo and retain custom wheel limits', async () => {
  const p = await measured('model3')
  const upload: Asset = {
    id: 'mine',
    name: 'ORBIT.png',
    type: 'custom',
    width: 1536,
    height: 769,
    game: 'local',
    image: 'data:image/png;base64,AAAA',
    thumb: 'data:image/png;base64,AAAA',
    colors: ['#da6221'],
  }
  p.uploads = [upload]
  for (const [width, height] of [
    [1536, 769],
    [2000, 114],
    [342, 2140],
  ]) {
    const plain = { ...upload, width, height }
    const q = makeConcept({ ...p, uploads: [plain] }, plain, 'gallery')
    const pair = onDoor(q, 'main')
    assert.equal(pair.length, 2)
    for (const l of pair) {
      assert.equal(l.flipX, false)
      assert.equal(l.ratio, width / height)
      const b = layerBounds(l)
      assert.ok(b.x0 >= 0 && b.x1 <= 1 && b.y0 >= 0 && b.y1 <= 1)
    }
  }
  p.focuses = [{ assetId: upload.id, x: 0.79, y: 0.36, width: 0.16 }]
  const q = makeConcept(p, upload, 'circuit')
  assert.deepEqual(q.focuses, p.focuses)
  assert.equal(inspectArtwork(q).needReview, 0)
  const marked = assetById(upload.id, q)!
  const [left, right] = onDoor(q, 'main')
  assert.ok(Math.abs(1 - focusBox(marked, left).x - focusBox(marked, right).x) < 1e-6)
  for (const l of [left, right]) {
    const f = focusBox(marked, l)
    assert.ok(Math.abs(f.x - l.x) > 0.075)
  }
  const local = { ...cars[0], id: 'local', source: 'data:model/gltf-binary;base64,AAAA' }
  const wheels = { style: 'stock', finish: 'matte' } as const
  assert.equal(
    makeConcept({ ...p, carId: local.id, cars: [local], wheels }, upload, 'asymmetric').wheels,
    wheels,
  )
})

test('a full project is rejected before any hand-placed layer can be lost', async () => {
  const p = await measured('model3')
  const layers: Decal[] = Array.from({ length: 240 }, (_, i) =>
    makeLayer({ id: 'lock-' + i, locked: true, generated: true, visible: false }),
  )
  assert.throws(() => makeConcept({ ...p, layers }, lily, 'gallery'), /240/)
  assert.equal(layers.length, 240)
})
