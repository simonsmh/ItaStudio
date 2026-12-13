import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'fflate'
import { shape, type MeshGuide } from '../src/engine/guides'
import { continueAcross, neighbors } from '../src/studio/continuation'
import { faces, printRatios, type Face } from '../src/studio/types'
import { panelWidth } from '../src/studio/inspection'
import { vectorDecal } from '../src/studio/vector'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

function guides(id: string) {
  const bytes = inflateSync(readFileSync('public/vehicles/guides/' + id + '.deflate'))
  let at = 0
  const map = {} as MeshGuide
  for (const f of faces) {
    const [w, h] = shape[f]
    map[f] = { w, h, data: bytes.subarray(at, at + w * h) }
    at += w * h
  }
  assert.equal(bytes.byteLength, at)
  return map
}
const sample = (f: Face) => ({
  ...vectorDecal(f, { shape: 'wing', fill: '#ef239f' }, { x: 0.35, y: 0.57, width: 0.086, ratio: 2.8 }),
  rotation: 29,
  flipX: true,
})
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

test('Measured joins keep physical size, point, orientation and split across every Model 3 seam in both directions', () => {
  const map = guides('model3')
  let total = 0
  for (const from of faces) {
    for (const to of neighbors[from]) {
      for (const share of [0.1, 0.5, 0.75, 0.9]) {
        const l = sample(from)
        const { seam, source, target } = continueAcross(l, to, share, map[from], map[to])
        near(source.width * panelWidth[from], target.width * panelWidth[to])
        const at = (f: Face, point: { x: number; y: number }, decal: { x: number; y: number }) => [
          (point.x - decal.x) * panelWidth[f],
          ((point.y - decal.y) * panelWidth[f]) / printRatios[f],
        ]
        const a = at(from, seam.source, source),
          b = at(to, seam.target, target)
        near(a[0], b[0])
        near(a[1], b[1])
        near(a[seam.vertical ? 0 : 1], 0)
        assert.equal(
          Math.sign((seam.positive ? 1 : -1) * a[seam.vertical ? 1 : 0]) + 0,
          Math.sign(share - 0.5),
        )
        if (seam.vertical)
          near((seam.source.x - 0.5) * panelWidth[from], (seam.target.x - 0.5) * panelWidth[to])
        else
          near(
            ((1 - seam.source.y) * panelWidth[from]) / printRatios[from],
            ((1 - seam.target.y) * panelWidth[to]) / printRatios[to],
          )
        total++
      }
    }
  }
  assert.equal(total, 40)
})
test('Respect voids, protected zones, layer locks, non-adjacent faces and scale limits', () => {
  const map = guides('model3'),
    l = sample('left')
  const hole = { ...map.front, data: new Uint8Array(map.front.data.length) }
  for (const patch of [
    { locked: true },
    { group: 'one' },
    { visible: false },
    { opacity: 0 },
    { width: 2 },
  ])
    assert.throws(() => continueAcross({ ...l, ...patch }, 'front', 0.5, map.left, map.front))
  for (const to of ['roof', 'right', 'hood', 'left'] as const)
    assert.throws(() => continueAcross(l, to, 0.5, map.left, map[to]))
  for (const value of [NaN, Infinity, 0.99, 0])
    assert.throws(() => continueAcross(l, 'front', value, map.left, map.front))
  assert.throws(() => continueAcross(l, 'front', 0.5, map.left, hole))
  assert.throws(() => continueAcross(l, 'front', 0.5, map.left, map.front, map.left, hole))
})
test('WebMCP planning is reversible, does not duplicate media, and rejects stale or malformed edits', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string) => new Response(readFileSync('public/' + url)))
  const s = new Studio()
  const l = sample('left')
  s.insert(l)
  const before = s.project,
    tool = toolsFor(s, () => undefined).find((t) => t.name === 'itasha_continue_layer')!
  const invoke = (args: unknown) => tool.execute(args) as Promise<{ ok: boolean }>
  const params = { id: l.id, to: 'rear', share: 0.62 }
  for (const args of [
    params,
    { ...params, action: 'apply', share: 2 },
    { ...params, action: 'apply', to: 'right' },
  ])
    assert.equal((await invoke(args)).ok, false)
  assert.equal((await invoke({ ...params, action: 'check' })).ok, true)
  assert.equal(s.project, before)
  assert.equal((await invoke({ ...params, action: 'apply' })).ok, true)
  assert.equal(s.selected!.face, 'rear')
  assert.equal(s.selected!.rotation, l.rotation)
  assert.equal(s.selected!.flipX, l.flipX)
  assert.equal(s.project.layers.length, before.layers.length + 1)
  assert.equal(s.selected!.vector, l.vector)
  assert.equal(s.project.uploads, before.uploads)
  const applied = s.project
  s.undo()
  assert.equal(s.project, before)
  s.redo()
  assert.equal(s.project, applied)
  s.undo()
  const pending = invoke({ ...params, action: 'apply' })
  s.update(l.id, { rotation: 12 })
  assert.equal((await pending).ok, false)
  assert.equal(s.project.layers.length, before.layers.length)
  assert.equal(s.layer(l.id).rotation, 12)
  assert.equal(s.redo(), false)
})
