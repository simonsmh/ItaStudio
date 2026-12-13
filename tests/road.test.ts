import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blocks,
  centre,
  circuit,
  coastKeys,
  Dynamics,
  naturalRoads,
  segment,
  slope,
  speeds,
  tileOrigin,
} from '../src/engine/roads/simulation'
import { DriveSession, drive, roadFromURL } from '../src/studio/drive'
import { scenes } from '../src/data/scenes'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'
import { projectTemplate } from '../src/studio/layout'
import { cars, heroes, stickers, patterns } from '../src/data/library'
import { motifKits } from '../src/data/motifs'
import { matchVehicle } from '../src/data/brands'

test('road curve, slope, shoulder and tile origins agree across seams in both directions', () => {
  for (const id of naturalRoads) {
    for (const s of [-12000.1, -384, -193, -192, -1, 0, 94, 191.99, 192, 4586]) {
      assert.ok(Math.abs(centre(id, s) - centre(id, s + circuit)) < 1e-11)
      assert.ok(Math.abs(slope(id, s) - (centre(id, s + 0.0001) - centre(id, s - 0.0001)) / 0.0002) < 1e-7)
      const list = Array.from({ length: blocks }, (_, i) => tileOrigin(i, s)).sort((a, b) => a - b)
      for (let i = 1; i < list.length; i++) assert.ok(Math.abs(list[i] - list[i - 1] - segment) < 1e-8)
      assert.ok(list[0] >= -circuit / 2 && list.at(-1)! < circuit / 2)
    }
  }
})
test('cruise maintains lane through repeat joins even on a long drive at speed', () => {
  for (const route of ['neon', ...naturalRoads])
    for (const rate of [30, 60, 110, 150]) {
      const d = new Dynamics(route)
      const input = coastKeys()
      for (let i = 0; i < 2900; i++) {
        d.step(1 / 30, input, 'cruise', rate)
        assert.ok(
          Number.isFinite(d.s) && Math.abs(d.lateral - d.targetLane) < 0.23,
          route + ' ' + rate + ' lane ' + d.lateral,
        )
      }
      assert.ok(Math.abs(d.speed - rate / 3.6) < 0.01)
      assert.ok(d.s > circuit && d.travelled >= d.s - 0.0001)
      assert.equal(d.edge, false)
    }
})
test('manual steering, braking to a standstill, reverse and curb constraints work on uneven frame intervals', () => {
  const d = new Dynamics('alps')
  const input = coastKeys()
  const step = (n: number) => {
    for (let i = 0; i < n; i++) d.step(i % 2 ? 0.015 : 0.029, input, 'manual', 50)
  }
  input.steer = 1
  step(41)
  assert.ok(d.lateral > -1.2 && d.steer > 0)
  input.throttle = 1
  step(400)
  assert.ok(d.lateral <= d.limit && d.speed <= speeds.forward)
  input.steer = 0
  input.throttle = 0
  input.brake = 1
  step(260)
  assert.equal(d.speed, 0)
  const start = d.s,
    total = d.travelled
  input.brake = 0
  input.reverse = 1
  step(101)
  assert.ok(d.speed < 0 && d.speed >= speeds.reverse)
  assert.ok(d.s < start && d.travelled > total)
  const pos = d.s
  d.step(600, input, 'manual', 50)
  assert.ok(Math.abs(d.s - pos) < 3)
})
test('only built-in routes are accepted, scene defaults are local to a drive and studio is stationary', () => {
  const p = projectTemplate()
  const before = JSON.stringify(p)
  const session = new DriveSession()
  assert.throws(() => session.start(p, { route: 'unknown' }))
  session.start(p)
  for (const scene of scenes) {
    session.change({ route: scene.id })
    if (scene.id === 'studio') assert.ok(session.state.paused)
    else assert.equal(session.state.weather, scene.weather)
  }
  session.change({ weather: 'rain', time: 'night' })
  assert.ok(session.state.lights && session.state.wetness >= 0.8)
  session.stop()
  assert.equal(JSON.stringify(p), before)
})
test('WebMCP pages actual assets, searches Chinese brands, selects kits and drives without modifying the project', async () => {
  const studio = new Studio(),
    before = JSON.stringify(studio.project)
  const tools = toolsFor(studio, () => undefined)
  const call = async (name: string, args: object) => {
    const result = (await tools.find((t) => t.name === 'itasha_' + name)!.execute(args)) as {
      ok: boolean
      data: Record<string, any>
      error?: string
    }
    assert.ok(result.ok, result.error)
    return result.data
  }
  const all = await call('list_library', { kind: 'assets', limit: 20 })
  assert.equal(all.totalAssets, heroes.length + stickers.length + patterns.length)
  assert.equal(all.nextOffset, 20)
  const second = await call('list_library', { kind: 'assets', limit: 15, offset: all.nextOffset })
  assert.equal(second.assets[0].id, heroes[20].id)
  assert.equal((await call('list_library', { kind: 'kits' })).kits.length, motifKits.length)
  assert.equal((await call('list_library', { kind: 'cars', query: '特斯拉 model 3' })).cars[0].id, 'model3')
  assert.ok(matchVehicle(cars[0], 'Tesla Model 3'))
  const settings = await call('drive', { action: 'start', route: 'alps', camera: 'chase', speed: 80 })
  assert.equal(settings.camera, 'chase')
  assert.equal(settings.speed, 80)
  await call('drive', { action: 'set', input: { steer: 0.65, throttle: 0.48, durationMs: 75 } })
  assert.equal(drive.keys.steer, 0.65)
  assert.equal((await call('get_design', {})).drive.mode, 'manual')
  await call('drive', { action: 'stop' })
  assert.equal(drive.state.active, false)
  assert.equal(JSON.stringify(studio.project), before)
})

test('direct links allow built-in cameras, weather and routes without importing data or changing the design', () => {
  assert.equal(roadFromURL('?drive=unknown'), undefined)
  assert.equal(roadFromURL('?speed=10'), undefined)
  assert.equal(roadFromURL('?drive=https%3A%2F%2Ffoo.example%2F'), undefined)
  assert.deepEqual(roadFromURL('?drive=coast&camera=hood&speed=400&time=day&weather=rain&action=park'), {
    route: 'coast',
    camera: 'hood',
    speed: 150,
    time: 'day',
    weather: 'rain',
  })
  assert.deepEqual(roadFromURL('?drive=neon&speed=NaN&camera=oops&weather=storm&time=3'), { route: 'neon' })
})
test('parking a moving design is explicit, wraps the distance, and is reversible', () => {
  const session = new DriveSession(),
    s = new Studio(),
    before = s.project
  assert.equal(before.scene.setting, 'model')
  assert.throws(() => session.parking())
  session.start(before, {
    route: 'bund',
    weather: 'rain',
    time: 'dawn',
    intensity: 1.1,
    backgroundBlur: 0.57,
  })
  assert.throws(() => session.parking())
  session.ready()
  session.telemetry.position = -1.25
  session.telemetry.lane = -2.9
  s.environment(session.parking())
  session.stop()
  assert.equal(s.project.scene.roadPosition, circuit - 1.25)
  assert.equal(s.project.scene.roadLane, -2.9)
  assert.equal(s.project.scene.intensity, 1.1)
  assert.equal(s.project.scene.backgroundBlur, 0.57)
  assert.equal(s.project.scene.time, 'dawn')
  assert.equal(s.project.scene.scene, 'bund')
  assert.deepEqual(s.project.layers, before.layers)
  assert.ok(s.undo())
  assert.deepEqual(s.project, before)
})
