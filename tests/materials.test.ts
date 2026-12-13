import assert from 'node:assert/strict'
import { test } from 'node:test'
import { studioPresets } from '../src/engine/roads/studioRig'
import { paintEffects } from '../src/engine/paintEffect'
import { DriveSession } from '../src/studio/drive'
import { parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'
import { newScene } from '../src/data/scenes'

const setup = () => {
  const s = new Studio()
  const tools = toolsFor(s, () => undefined)
  const apply = async (name: string, data: object, ok = true) => {
    const response = (await tools.find((t) => t.name === 'itasha_' + name)!.execute(data)) as {
      ok: boolean
      error?: string
    }
    assert.equal(response.ok, ok, response.error)
  }
  return { s, apply }
}

test('paint effects are independent of clearcoat, survive portable projects and can be undone', async () => {
  const { s, apply } = setup()
  const initial = s.project
  assert.deepEqual(parseProject(initial).paint, initial.paint)
  for (const paintEffect of paintEffects) {
    const before = s.project
    await apply('set_paint', { paintEffect, finish: 'satin', metal: 0.6 })
    assert.equal(s.project.paint.paintEffect, paintEffect)
    assert.equal(s.project.paint.finish, 'satin')
    assert.deepEqual(parseProject(JSON.parse(JSON.stringify(s.project))).paint, s.project.paint)
    assert.equal(s.undo(), true)
    assert.equal(s.project, before)
    assert.equal(s.redo(), true)
  }
  const saved = s.project
  await apply('set_paint', { paintEffect: 'film' }, false)
  assert.equal(s.project, saved)
  assert.throws(() => parseProject({ ...saved, paint: { ...saved.paint, paintEffect: 'invalid' } }))
})
test('studio presets are atomic, partial edits and a round trip to a road preserve the rig', async () => {
  const { s, apply } = setup()
  await apply('set_scene', { scene: 'studio', studio: { preset: 'split', angle: 36 } })
  await apply('set_scene', { studio: { fill: 0 } })
  const expected = { ...studioPresets.split, angle: 36, fill: 0 }
  assert.deepEqual(s.project.scene.studio, expected)
  assert.deepEqual(parseProject(s.project).scene.studio, expected)
  await apply('set_scene', { scene: 'neon' })
  await apply('set_scene', { scene: 'studio' })
  assert.deepEqual(s.project.scene.studio, expected)
  const previous = s.project
  for (const patch of [{ preset: '未知' }, { move: 5 }, { angle: 181 }, { width: -1 }, { floor: 1.5 }]) {
    await apply('set_scene', { studio: patch }, false)
    assert.equal(s.project, previous)
  }
  await apply('set_scene', { studio: { preset: 'noir' } })
  assert.deepEqual(s.project.scene.studio, studioPresets.noir)
  s.environment({ ...newScene('studio'), studio: undefined })
  assert.deepEqual(s.project.scene, newScene('studio'))
})
test('trial studio lighting does not touch the design until parked', () => {
  const { s } = setup()
  s.environment({ scene: 'studio', studio: { preset: 'pearl' } })
  const d = new DriveSession()
  d.start(s.project, { route: 'studio' })
  d.ready()
  d.change({ studio: { angle: 95 } })
  assert.deepEqual(s.project.scene.studio, studioPresets.pearl)
  assert.deepEqual(d.state.studio, { ...studioPresets.pearl, angle: 95 })
  s.environment(d.parking())
  assert.deepEqual(s.project.scene.studio, d.state.studio)
  assert.equal(s.undo(), true)
  assert.deepEqual(s.project.scene.studio, studioPresets.pearl)
})
