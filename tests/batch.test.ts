import assert from 'node:assert/strict'
import test from 'node:test'
import { z } from 'zod'
import {
  applyBatch,
  batchSchema,
  expandGroups,
  selectionBounds,
  selectionUnits,
  transformLayers,
  type BatchCommand,
} from '../src/studio/batch'
import { parseProject } from '../src/studio/files'
import { layerBounds, makeLayer } from '../src/studio/layout'
import { Studio } from '../src/studio/store'
import { faces, printRatios, type Decal, type Face } from '../src/studio/types'

function decal(id: string, x: number, patch: Partial<Decal> = {}) {
  return makeLayer({
    id,
    name: id,
    kind: 'text',
    text: id,
    ratio: 2,
    width: 0.1,
    x,
    ...patch,
  })
}
function create(layers = [decal('a', 0.15), decal('b', 0.4), decal('c', 0.8), decal('d', 0.92)]) {
  const s = new Studio()
  s.change({ layers }, null)
  return s
}
const ids = (layers: readonly Decal[]) => layers.map((l) => l.id)
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + ' vs ' + b)

test('WebMCP receives a strict JSON schema and rejects ambiguous batch instructions', () => {
  const schema = z.toJSONSchema(z.object({ command: batchSchema }), {
    target: 'draft-7',
    io: 'input',
  })
  assert.ok(schema.properties?.command)
  assert.ok(
    batchSchema.safeParse({
      action: 'transform',
      origin: { x: 0.5, y: 0.5 },
      scale: 0.7,
      rotation: 13,
    }).success,
  )
  for (const command of [
    { action: 'transform', dx: Infinity },
    { action: 'transform', scale: 0 },
    { action: 'move' },
    { action: 'hide', opacity: 1 },
    { action: 'align', edge: 'middle' },
    { action: 'distribute', axis: 'z' },
    { action: 'opacity', opacity: -0.1 },
    { action: 'delete', ids: ['a'] },
    { action: 'reorder', target: '', where: 'below' },
  ])
    assert.ok(!batchSchema.safeParse(command).success)
})

test('grouped click, modifier toggle and exact member editing remain local to one face', () => {
  const s = create([
    decal('a', 0.2, { group: 'shared' }),
    decal('b', 0.5),
    decal('c', 0.65, { group: 'shared' }),
    decal('d', 0.7, { group: 'shared', face: 'right' }),
    decal('e', 0.3, { group: 'shared', face: 'right' }),
  ])
  s.select('c')
  assert.deepEqual(s.selectedIds, ['a', 'c'])
  assert.equal(s.selected?.id, 'c')
  s.select('b', true)
  assert.deepEqual(s.selectedIds, ['a', 'c', 'b'])
  s.select('a', true)
  assert.deepEqual(s.selectedIds, ['b'])
  s.select('b', true)
  assert.equal(s.selected, undefined)
  s.selectMany(['a', 'a'])
  assert.deepEqual(s.selectedIds, ['a'])
  s.select('a', true)
  assert.deepEqual(s.selectedIds, ['a', 'c'])
  assert.throws(() => s.selectMany(['a', 'd']), /同一车面/)
  assert.throws(() => s.selectMany(['a', 'missing']), /不存在/)
  assert.throws(() => s.selectMany(['a'], 'b'), /主图层/)
  assert.deepEqual(s.selectedIds, ['a', 'c'])
  assert.deepEqual(expandGroups(s.project.layers, ['e']), ['d', 'e'])
  s.select('e', true)
  assert.equal(s.state.face, 'right')
  assert.deepEqual(s.selectedIds, ['d', 'e'])
  s.face('hood')
  assert.deepEqual(s.selectedIds, [])
})

test('group membership round trips, isolated duplication detaches and removing a member leaves no orphan', () => {
  const s = create()
  s.selectMany(['a', 'b'], 'a')
  s.batch({ action: 'group' })
  assert.ok(s.layer('a').group)
  assert.equal(s.layer('a').group, s.layer('b').group)
  const p = parseProject(JSON.parse(JSON.stringify(s.project)))
  assert.equal(p.layers[0].group, s.layer('a').group)
  s.selectMany(['a'])
  const copy = s.duplicate('a')
  assert.equal(copy.group, undefined)
  s.remove('a')
  assert.equal(s.layer('b').group, undefined)
  s.undo()
  assert.ok(s.layer('b').group)
  s.update('a', { face: 'hood' })
  assert.equal(s.layer('a').group, undefined)
  assert.equal(s.layer('b').group, undefined)
})

test('3D picks and flat desk bounds use physical angles for all six faces', () => {
  for (const face of faces) {
    const aspect = printRatios[face]
    const a = decal('a', 0.39, { face, y: 0.42, rotation: 19 }),
      b = decal('b', 0.59, { face, y: 0.53, rotation: -4 })
    const layers = [a, b],
      origin = { x: 0.5, y: 0.5 }
    const result = transformLayers(layers, {
      origin,
      rotation: 90,
      scale: 1.5,
      dx: 0.1,
      dy: -0.09,
    })
    for (const [i, l] of result.entries()) {
      near(l.x, 0.6 - (1.5 * (layers[i].y - 0.5)) / aspect)
      near(l.y, 0.41 + 1.5 * (layers[i].x - 0.5) * aspect)
      near(l.width, 0.15)
      near(l.rotation, layers[i].rotation + 90)
    }
    const bounds = selectionBounds(layers)
    near(bounds.left, Math.min(layerBounds(a).x0, layerBounds(b).x0))
    near(bounds.bottom, Math.max(layerBounds(a).y1, layerBounds(b).y1))
    near(bounds.x, bounds.left + bounds.width * 0.5)
    near(bounds.y, bounds.top + bounds.height * 0.5)
  }
})

test('large translations and scales clamp the group together and do not re-anchor a generated layer on opacity changes', () => {
  const a = decal('a', 0.25, {
      fitOrigin: { carId: 'model3', x: 0.2, y: 0.5, width: 0.1 },
    }),
    b = decal('b', 0.75, { width: 0.2 })
  const s = create([a, b])
  s.selectMany(['a', 'b'])
  s.batch({ action: 'opacity', opacity: 0.7 })
  assert.deepEqual(s.layer('a').fitOrigin, a.fitOrigin)
  const [p, q] = s.batch({ action: 'transform', dx: 8, dy: -8 })
  near(p.x, 1.5)
  near(q.x, 2)
  near(p.y, -2)
  near(q.y, -2)
  assert.equal(p.fitOrigin, undefined)
  const [large, small] = transformLayers([a, b], { scale: 1800 })
  near(small.width / large.width, 2)
  near((small.x - large.x) / large.width, 5)
  assert.ok(large.x >= -1 && small.x <= 2)
  const [tinyA, tinyB] = transformLayers([a, b], { scale: 0.00001 })
  near(tinyA.width, 0.001)
  near(tinyB.width, 0.002)
})

test('a continuous gesture, cancellation, undo and redo restore both layer data and selected IDs', () => {
  const s = create()
  s.selectMany(['b', 'a'], 'b')
  const before = s.project,
    initial = [s.layer('a'), s.layer('b')]
  s.begin()
  for (let i = 1; i <= 50; i++) s.batch({ action: 'transform', dx: i / 500, rotation: i }, initial)
  s.finish()
  const after = s.project
  near(s.layer('b').rotation, 50)
  assert.deepEqual(s.selectedIds, ['b', 'a'])
  assert.ok(s.undo())
  assert.equal(s.project, before)
  assert.deepEqual(s.selectedIds, ['b', 'a'])
  assert.equal(s.selected?.id, 'b')
  s.redo()
  assert.equal(s.project, after)
  s.begin()
  s.batch({ action: 'delete' })
  assert.deepEqual(s.selectedIds, [])
  s.finish(true)
  assert.equal(s.project, after)
  assert.deepEqual(s.selectedIds, ['b', 'a'])
  s.batch({ action: 'delete' })
  assert.deepEqual(s.selectedIds, [])
  s.undo()
  assert.equal(s.selected?.id, 'b')
  assert.deepEqual(s.selectedIds, ['b', 'a'])
  s.redo()
  assert.deepEqual(s.selectedIds, [])
})

test('a locked member blocks the entire edit, while copies unlock and appearance toggles remain available', () => {
  const s = create()
  s.selectMany(['a', 'b'])
  s.batch({ action: 'group' })
  s.update('a', { locked: true })
  const before = s.project
  for (const command of [
    { action: 'delete' },
    { action: 'transform', dx: 0.1 },
    { action: 'flipX' },
    { action: 'ungroup' },
    { action: 'front' },
    { action: 'opacity', opacity: 0.1 },
  ] satisfies BatchCommand[]) {
    assert.throws(() => s.batch(command), /锁定/)
    assert.equal(s.project, before)
  }
  assert.ok(s.batch({ action: 'hide' }).every((l) => !l.visible))
  assert.ok(s.batch({ action: 'show' }).every((l) => l.visible))
  const copies = s.batch({ action: 'duplicate' })
  assert.equal(copies.length, 2)
  assert.ok(copies.every((l) => !l.locked && !l.generated))
  assert.ok(copies[0].group && copies[0].group === copies[1].group)
  assert.notEqual(copies[0].group, s.layer('a').group)
  assert.deepEqual(s.selectedIds, ids(copies))
  s.undo()
  assert.deepEqual(s.selectedIds, ['a', 'b'])
  assert.ok(s.batch({ action: 'unlock' }).every((l) => !l.locked))
})

test('aligning to the face keeps each group intact and distributing uses visual gaps including rotation', () => {
  const s = create([
    decal('a', 0.1, { group: 'g', rotation: 17 }),
    decal('b', 0.22, { group: 'g' }),
    decal('c', 0.4, { width: 0.06, rotation: -26 }),
    decal('d', 0.84, { width: 0.23 }),
  ])
  s.selectMany(['a', 'b', 'c', 'd'])
  const arranged = s.batch({ action: 'distribute', axis: 'x' })
  const units = selectionUnits(arranged).map((g) => selectionBounds(g))
  near(units[1].left - units[0].right, units[2].left - units[1].right)
  near(s.layer('b').x - s.layer('a').x, 0.12)
  s.batch({ action: 'align', edge: 'bottom' })
  const equal = selectionUnits(s.project.layers).map((g) => selectionBounds(g).bottom)
  near(equal[0], equal[1])
  near(equal[1], equal[2])
  s.select('a')
  s.batch({ action: 'align', edge: 'centerX', to: 'face' })
  near(selectionBounds([s.layer('a'), s.layer('b')]).x, 0.5)
  near(s.layer('b').x - s.layer('a').x, 0.12)
  assert.throws(() => s.batch({ action: 'distribute', axis: 'x' }), /等距/)
})

test('flip reflects centres and handedness, and applying the same flip twice recovers every pose', () => {
  for (const action of ['flipX', 'flipY'] as const) {
    const a = decal('a', 0.26, { rotation: 24, y: 0.27 }),
      b = decal('b', 0.61, { rotation: -46, y: 0.69, flipY: true })
    const s = create([a, b])
    s.selectMany(['a', 'b'])
    const [first] = s.batch({ action })
    assert.equal(first[action], !a[action])
    near(first.rotation, -a.rotation)
    const [restored] = s.batch({ action })
    near(restored.x, a.x)
    near(restored.y, a.y)
    near(restored.rotation, a.rotation)
    assert.equal(restored[action], a[action])
  }
})

test('one-step, absolute and drag reorders preserve the other face’s slots and relative stacking', () => {
  const car = create([
    decal('a', 0.1),
    decal('rear', 0.5, { face: 'rear' }),
    decal('b', 0.3),
    decal('c', 0.6),
    decal('d', 0.9),
  ])
  car.selectMany(['a', 'c'])
  car.batch({ action: 'forward' })
  assert.deepEqual(ids(car.project.layers), ['b', 'rear', 'a', 'd', 'c'])
  car.batch({ action: 'backward' })
  assert.deepEqual(ids(car.project.layers), ['a', 'rear', 'b', 'c', 'd'])
  car.batch({ action: 'front' })
  assert.deepEqual(ids(car.project.layers), ['b', 'rear', 'd', 'a', 'c'])
  car.batch({ action: 'back' })
  assert.deepEqual(ids(car.project.layers), ['a', 'rear', 'c', 'b', 'd'])
  car.batch({ action: 'reorder', target: 'b', where: 'above' })
  assert.deepEqual(ids(car.project.layers), ['b', 'rear', 'a', 'c', 'd'])
  assert.throws(() => car.batch({ action: 'reorder', target: 'rear', where: 'above' }), /同一车面/)
})

test('mirroring a selected group leaves lettering readable, remaps its group and restores the original face on undo', () => {
  const s = create()
  s.selectMany(['a', 'c'], 'a')
  s.batch({ action: 'group' })
  const copies = s.copySide('left', true, false, s.selectedIds)
  assert.equal(copies.length, 2)
  assert.equal(copies[0].flipX, false)
  near(copies[0].x, 0.85)
  assert.equal(copies[0].group, copies[1].group)
  assert.notEqual(copies[0].group, s.layer('a').group)
  assert.equal(s.state.face, 'right')
  assert.equal(s.selected?.id, copies[0].id)
  assert.deepEqual(s.selectedIds, ids(copies))
  s.undo()
  assert.equal(s.state.face, 'left')
  assert.deepEqual(s.selectedIds, ['a', 'c'])
  s.redo()
  assert.equal(s.state.face, 'right')
  assert.deepEqual(s.selectedIds, ids(copies))
})

test('no-op and invalid batch commands do not mutate the project or create phantom undo steps', () => {
  const s = create()
  s.selectMany(['a', 'b'])
  const before = s.project
  s.batch({ action: 'transform', scale: 1, dx: 0 })
  s.batch({ action: 'show' })
  s.batch({ action: 'back' })
  assert.equal(s.project, before)
  assert.throws(() => s.batch({ action: 'opacity', opacity: 4 }), /参数/)
  assert.throws(() => s.batch({ action: 'transform', scale: 2 }, [s.layer('a'), s.layer('d')]), /选区/)
  assert.equal(s.project, before)
  const full = Array.from({ length: 239 }, (_, i) => decal('l' + i, 0.4))
  assert.throws(() => applyBatch(full, ['l1', 'l2'], { action: 'duplicate' }), /240/)
  assert.throws(() => selectionBounds([]), /选择图层/)
  assert.throws(
    () => selectionBounds([decal('a', 0.2), decal('b', 0.1, { face: 'rear' as Face })]),
    /同一车面/,
  )
})

test('gesture origins cannot overwrite unrelated selection edits or revive stale grouping', () => {
  const s = create()
  s.selectMany(['a', 'b'])
  const initial = [s.layer('b'), s.layer('a')]
  s.batch({ action: 'group' })
  const group = s.layer('b').group
  s.batch({ action: 'opacity', opacity: 0.33 })
  s.update('a', { text: 'Later' })
  s.batch({ action: 'transform', dx: 0.07 }, initial)
  near(s.layer('a').x, 0.22)
  assert.equal(s.layer('a').text, 'Later')
  assert.equal(s.layer('a').opacity, 0.33)
  assert.equal(s.layer('a').group, group)
  assert.throws(() => s.selectMany(['b'], ''), /主图层/)
})

test('visible and hidden group members, vertical distribution and front/back clipping respect six panel boundaries', () => {
  for (const face of faces) {
    const s = create([
      decal('a', 0.2, { face, y: 0.22, visible: false, group: 'g' }),
      decal('b', 0.29, { face, y: 0.33, group: 'g' }),
      decal('c', 0.46, { face, y: 0.47, width: 0.025, rotation: 11 }),
      decal('d', 0.81, { face, y: 0.86, width: 0.09 }),
    ])
    s.select('b')
    s.select('c', true)
    s.select('d', true)
    assert.deepEqual(s.selectedIds, ['a', 'b', 'c', 'd'])
    const result = s.batch({ action: 'distribute', axis: 'y' })
    const [ab, c, d] = selectionUnits(result).map(selectionBounds)
    near(d.top - c.bottom, c.top - ab.bottom)
    near(s.layer('b').y - s.layer('a').y, 0.11)
    assert.equal(s.layer('a').visible, false)
    const inFrame = s.batch({ action: 'align', edge: 'right', to: 'face' })
    for (const unit of selectionUnits(inFrame)) near(selectionBounds(unit).right, 1)
    assert.equal(s.state.face, face)
  }
})
