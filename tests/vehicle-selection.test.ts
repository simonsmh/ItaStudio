import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { type TestContext } from 'node:test'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

// Hold a single mesh guide, independently of the other models and the UI.
function holdGuide(t: TestContext, id: string) {
  let release!: () => void
  const slow = new Promise<void>((resolve) => (release = resolve))
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/' + id + '.deflate')) await slow
    return new Response(readFileSync('public/' + url))
  })
  return release
}

test('a late vehicle guide cannot override a newer selection or add a phantom undo entry', async (t) => {
  const studio = new Studio()
  const original = studio.project
  const release = holdGuide(t, 'model3-2024-base')
  const slow = studio.selectVehicle('model3-2024-base')
  assert.equal(studio.state.pendingVehicle?.id, 'model3-2024-base')
  assert.equal(await studio.selectVehicle('model3-2024-performance'), true)
  release()
  assert.equal(await slow, false)
  assert.equal(studio.project.carId, 'model3-2024-performance')
  assert.equal(studio.state.pendingVehicle, undefined)
  assert.ok(studio.undo())
  assert.equal(studio.project, original)
  assert.ok(!studio.undo())
})

test('selecting the current car cancels a pending WebMCP switch without changing the design', async (t) => {
  const studio = new Studio()
  const original = studio.project
  const release = holdGuide(t, 'modely-l')
  const tools = toolsFor(studio, () => undefined)
  const get = tools.find((x) => x.name === 'itasha_get_design')!
  const set = tools.find((x) => x.name === 'itasha_set_vehicle')!
  const job = set.execute({ id: 'modely-l' })
  const state = (await get.execute({})) as { data: { pendingCarId: string; carId: string } }
  assert.equal(state.data.carId, original.carId)
  assert.equal(state.data.pendingCarId, 'modely-l')
  assert.ok(await studio.selectVehicle(original.carId))
  release()
  assert.deepEqual(await job, { ok: false, error: '设计正在更改，请重新读取后再试' })
  assert.equal(studio.project, original)
  assert.equal(studio.state.pendingVehicle, undefined)
  assert.ok(!studio.undo())
})

test('undoing an edit during a switch invalidates the request even when the original project returns', async (t) => {
  const studio = new Studio()
  const release = holdGuide(t, 'models-2021')
  const original = studio.project
  const job = studio.selectVehicle('models-2021')
  studio.paint({ base: '#092131' })
  studio.undo()
  assert.equal(studio.project, original)
  release()
  assert.equal(await job, false)
  assert.equal(studio.project, original)
  assert.equal(studio.state.pendingVehicle, undefined)
})

test('abort releases the pending card without cancelling another consumer of its cached guide', async (t) => {
  const studio = new Studio()
  const release = holdGuide(t, 'modelx-2021')
  const abort = new AbortController()
  const cancelled = studio.selectVehicle('modelx-2021', abort.signal)
  abort.abort()
  await assert.rejects(cancelled, { name: 'AbortError' })
  assert.equal(studio.state.pendingVehicle, undefined)
  const next = studio.selectVehicle('modelx-2021')
  release()
  assert.equal(await next, true)
  assert.equal(studio.project.carId, 'modelx-2021')
})

test('failed guide downloads keep the previous car and allow an immediate retry', async (t) => {
  const studio = new Studio()
  const original = studio.project
  t.mock.method(console, 'warn', () => {})
  let online = false
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    online ? new Response(readFileSync('public/' + url)) : new Response(null, { status: 503 }),
  )
  await assert.rejects(studio.selectVehicle('civic'), /无法读取车身分区/)
  assert.equal(studio.project, original)
  assert.equal(studio.state.pendingVehicle, undefined)
  assert.ok(!studio.undo())
  online = true
  assert.ok(await studio.selectVehicle('civic'))
  assert.equal(studio.project.carId, 'civic')
})
