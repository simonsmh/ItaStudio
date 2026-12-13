import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import cars from '../src/data/cars.json'
import type { Car } from '../src/studio/types'
import type { Angle, RoadOptions } from '../src/studio/drive'
import { Dynamics, coastKeys, naturalRoads, centre } from '../src/engine/roads/simulation'
import { Suspension } from '../src/engine/roads/suspension'
import { Chassis } from '../src/engine/roads/chassis'
import { Lens, ceilingLimits } from '../src/engine/roads/lens'
import { laneAt } from '../src/engine/roads/roadShots'

const dt = 1 / 60,
  keys = coastKeys()
const sedan = cars.find((car) => car.id === 'model3')!
function close(a: number, b: number, tolerance = 1e-8) {
  assert.ok(Math.abs(a - b) <= tolerance, `${a} expected ${b} ± ${tolerance}`)
}
function same(a: T.Matrix4, b: T.Matrix4, tolerance?: number) {
  for (let j = 0; j < 16; j++) close(a.elements[j], b.elements[j], tolerance)
}
function settings(camera: Angle, route: string, paused = false, focalLength?: number) {
  return { camera, route, paused, lens: { focalLength } } as RoadOptions
}
test('load transfer has the correct sign and returns to rest after a stop', () => {
  const d = new Dynamics('neon')
  d.speed = 0
  const run = (n: number, input: Partial<typeof keys>) => {
    for (let i = 0; i < n; i++) d.step(dt, { ...keys, ...input }, 'manual', 50)
  }
  run(95, { throttle: 1 })
  assert.ok(d.ride.pitch > 0.005)
  run(35, { steer: 1 })
  assert.ok(d.ride.bank > 0.01 && d.steer > 0.06)
  const before = d.steer
  run(1, { steer: -1 })
  assert.ok(d.steer > 0 && Math.abs(d.steer - before) < 0.04)
  run(34, { steer: -1 })
  assert.ok(d.ride.bank < -0.01)
  run(21, { brake: 1 })
  assert.ok(d.ride.pitch < -0.015 && d.brake)
  run(190, { brake: 1 })
  assert.equal(d.speed, 0)
  for (const v of [d.ride.pitch, d.ride.bank, d.ride.heave, d.steer]) close(v, 0, 0.00001)
  run(100, { reverse: 1 })
  assert.ok(d.speed < 0)
  const saved = [d.s, d.roll, d.travelled]
  d.route = 'studio'
  run(20, { throttle: 1 })
  assert.deepEqual([d.s, d.roll, d.travelled], saved)
  assert.deepEqual([d.ride.pitch, d.ride.bank, d.ride.heave, d.steer, d.lateralG], [0, 0, 0, 0, 0])
})

test('suspension rebounds, attenuates high frequencies and shares bump travel across axes', () => {
  const ride = new Suspension()
  for (let i = 0; i < 120; i++) ride.update(1 / 120, 0, 20, 0, 1, 2.8, 0.95, 0)
  assert.ok(ride.bank > 0.03)
  let minimum = 1
  for (let i = 0; i < 240; i++) {
    ride.update(1 / 120, 0, 20, 0, 0, 2.8, 0.95, 0)
    minimum = Math.min(minimum, ride.bank)
  }
  assert.ok(minimum < -0.002)
  close(ride.bank, 0, 0.00001)
  const amplitude = (speed: number) => {
    ride.clear()
    let sum = 0
    for (let i = 0; i < 1200; i++) {
      ride.update(1 / 120, (i * speed) / 120, speed, 0, 0, 2.8, 0.95, 1)
      sum += ride.heave ** 2
    }
    return Math.sqrt(sum / 1200)
  }
  assert.ok(amplitude(40) < amplitude(10) * 0.42)
  for (let i = 0; i < 300; i++) {
    ride.update(1 / 120, i * 0.14, 20, -11, i > 150 ? 1 : -1, 2.8, 0.95, 1)
    assert.ok(
      Math.abs(ride.pitch) * 1.4 + Math.abs(ride.bank) * 0.95 * 0.83 + Math.abs(ride.heave) <= 0.043001,
    )
  }
})

test('the pass is continuous, cruise lane changes stay on their half of the road at speed', () => {
  assert.ok(naturalRoads.has('pass'))
  for (const route of Object.keys(ceilingLimits)) close(centre(route, 90), 0)
  for (const route of ['neon', 'pass'])
    for (const rate of [30, 80, 110, 150])
      for (const s of [0, 126, 347]) {
        const d = new Dynamics(route)
        d.s = s
        d.speed = rate / 3.6
        d.lateral = -4.58
        for (const target of [-1.59, -4.58]) {
          d.targetLane = target
          for (let j = 0; j < 245; j++) {
            d.step(dt, keys, 'cruise', rate)
            assert.ok(d.lateral >= -4.69 && d.lateral <= -1.48 && !d.edge)
          }
          close(d.lateral, target, 0.06)
        }
      }
  const advance = (fps: number) => {
    const d = new Dynamics('pass')
    d.targetLane = -4.58
    for (let i = 0; i < fps * 4; i++) d.step(1 / fps, keys, 'cruise', 110)
    return [d.s, d.roll, d.lateral, d.steer, d.ride.pitch, d.ride.bank, d.ride.heave]
  }
  assert.deepEqual(advance(30), advance(120))
})

test('shell pivots about the measured axles without moving tyres, calipers or panel coordinates', () => {
  const chassis = new Chassis(),
    body = new T.Group(),
    rig = new T.Group(),
    inverse = new T.Matrix4()
  body.position.set(0.17, 0.11, -0.23)
  body.scale.setScalar(0.91)
  body.rotation.y = 0.056
  rig.name = 'wheel-rig'
  body.add(rig)
  for (let i = 0; i < 8; i++) {
    const node = new T.Group()
    node.name = (i < 4 ? 'wheel-' : 'caliper-') + (i % 4)
    node.position.set(i % 4 < 2 ? -1.34 : 1.47, 0.315, i % 2 ? -0.84 : 0.84)
    node.rotation.set(0.03, i % 4 < 2 ? 0.18 : 0, i < 4 ? 1.3 : 0, 'YXZ')
    rig.add(node)
  }
  body.updateMatrixWorld(true)
  const rest = body.matrixWorld.clone(),
    contact = rig.children.map((h) => h.matrixWorld.clone())
  for (const sign of [1, -1, 0]) {
    chassis.update(body, inverse, { pitch: 0.017 * sign, bank: 0.025 * sign, heave: -0.004 * sign })
    body.updateMatrixWorld()
    rig.children.forEach((hub, i) => same(hub.matrixWorld, contact[i]))
    same(new T.Matrix4().multiplyMatrices(inverse, body.matrixWorld), rest)
    const nose = new T.Vector3(-2, 0.7, 0)
    const rise = nose.clone().applyMatrix4(body.matrixWorld).y - nose.applyMatrix4(rest).y
    if (sign) assert.ok(rise * sign > 0.018)
    else same(body.matrixWorld, rest)
  }
  rig.removeFromParent()
  chassis.update(body, inverse, { pitch: 1, bank: 1, heave: 1 })
  body.updateMatrixWorld()
  same(body.matrixWorld, rest)
  same(inverse, new T.Matrix4())
  const unverified = new T.Group()
  chassis.update(unverified, inverse, { pitch: 0.02, bank: 0.02, heave: 0.01 })
  assert.ok(unverified.matrixAutoUpdate)
  same(unverified.matrix, new T.Matrix4())
})

const projected = new T.Vector3()
function visible(eye: T.PerspectiveCamera, car: Car, d: Dynamics) {
  const p = eye.position
  if (d.route !== 'studio') assert.ok(Math.abs(laneAt(d, p.x, p.z)) <= 6.2)
  assert.ok(p.y >= 0.18 && p.y <= (ceilingLimits[d.route] ?? Infinity) - 0.18)
  for (let i = 0; i < 8; i++) {
    projected
      .set((i & 1 ? 0.5 : -0.5) * car.length, i & 2 ? car.height : 0, (i & 4 ? 0.5 : -0.5) * car.width)
      .project(eye)
    assert.ok(
      Math.max(Math.abs(projected.x), Math.abs(projected.y)) < 0.98 && projected.z < 1,
      car.id + ' ' + d.route,
    )
  }
}

const views: Angle[] = ['quarter', 'chase', 'side', 'high', 'orbit', 'wheel', 'trackside']
test('exterior presets frame all body shapes and stay inside the lane and ceilings', () => {
  const lens = new Lens()
  for (const [index, car] of cars.entries())
    for (const route of ['pass', 'garage', 'pits', 'showroom']) {
      const d = new Dynamics(route)
      d.s = index * 3.5
      d.lateral = index % 2 ? -4.58 : 4.58
      for (const camera of views)
        for (const aspect of [0.43, 2.48]) {
          lens.reset()
          lens.update(d, settings(camera, route), car, 0, aspect)
          visible(lens.eye, car, d)
          if (camera === 'wheel') assert.ok(lens.eye.position.y < 0.53)
        }
    }
})

test('trackside holds one physical position through a bend and cuts ahead after a pass', () => {
  for (const speed of [28, -4.2]) {
    const lens = new Lens(),
      d = new Dynamics('pass')
    const env = settings('trackside', d.route)
    d.s = 379
    d.speed = speed
    function position() {
      lens.update(d, env, sedan, dt, 16 / 9)
      visible(lens.eye, sedan, d)
      const p = lens.eye.position,
        c = Math.cos(d.heading),
        s = Math.sin(d.heading)
      return new T.Vector3(d.s - p.x * c - p.z * s, p.y, d.offset - p.x * s + p.z * c)
    }
    const tripod = position()
    const span = tripod.x - d.s
    assert.ok(span * speed > 0)
    for (let i = 0; i < 18; i++) {
      d.s += span * 0.1
      close(position().distanceTo(tripod), 0)
    }
    d.s += span * 0.15
    const next = position()
    assert.ok((next.x - d.s) * speed > 0 && Math.abs(next.y - tripod.y) > 0.43)
  }
})

test('paused presets hold the exact frame, manual orbit takes over the active camera', () => {
  for (const camera of views) {
    const lens = new Lens(),
      d = new Dynamics('pass')
    const env = settings(camera, d.route)
    d.targetLane = -4.58
    for (let i = 0; i < 80; i++) {
      d.step(dt, keys, 'cruise', 110)
      lens.update(d, env, sedan, dt, 0.47)
    }
    const eye = lens.eye,
      matrix = eye.matrixWorld.clone(),
      field = eye.fov
    env.paused = true
    lens.update(d, env, sedan, dt, 0.47)
    same(eye.matrixWorld, matrix)
    close(eye.fov, field)
    lens.drag(0.00001, 0.00001)
    lens.update(d, env, sedan, 0, 0.47)
    assert.ok(lens.free && !lens.transitioning)
    same(eye.matrixWorld, matrix, 0.00001)
    close(eye.fov, field, 0.0001)
    lens.zoom(0.81)
    lens.drag(21, 19)
    lens.update(d, env, sedan, dt, 0.47)
    assert.notDeepEqual(eye.matrixWorld.elements, matrix.elements)
    d.route = 'garage'
    lens.update(d, settings('high', d.route, true), sedan, 0, 1.7)
    visible(eye, sedan, d)
    assert.ok(!lens.free && eye.position.y <= ceilingLimits.garage - 0.19)
  }
})

test('36 mm sensor and constrained dolly work at rest, in portrait, and at a fixed tripod', () => {
  const lens = new Lens(),
    d = new Dynamics('neon')
  const pose = (camera: Angle, mm?: number, aspect = 16 / 9) => {
    lens.update(d, settings(camera, d.route, true, mm), sedan, 0, aspect)
    visible(lens.eye, sedan, d)
    return lens.eye.position.clone()
  }
  const automatic = pose('chase')
  const wide = pose('chase', 18)
  close(lens.eye.getFocalLength(), 18)
  const tele = pose('chase', 135)
  close(lens.eye.getFocalLength(), 135)
  assert.ok(tele.x > wide.x * 2)
  close(pose('chase').distanceTo(automatic), 0)
  const fixed = pose('trackside', 18)
  close(pose('trackside', 135).distanceTo(fixed), 0)
  d.route = 'garage'
  for (const camera of views)
    for (const aspect of [0.43, 1.78, 2.5]) for (const mm of [18, 50, 135]) pose(camera, mm, aspect)
})

test('long-lens orbit retracts along a tight shoulder instead of popping across the road', () => {
  const truck = cars.find((c) => c.id === 'cybertruck')!
  const d = new Dynamics('pass'),
    lens = new Lens(),
    env = settings('orbit', 'pass', false, 135)
  d.lateral = d.targetLane = -4.58
  d.speed = 150 / 3.6
  const previous = new T.Vector3()
  for (let i = 0; i < 1100; i++) {
    if (i === 490) d.targetLane = -1.59
    d.step(dt, keys, 'cruise', 150)
    lens.update(d, env, truck, dt, 0.43)
    visible(lens.eye, truck, d)
    if (i) assert.ok(previous.distanceTo(lens.eye.position) < 1.1)
    previous.copy(lens.eye.position)
  }
})

test('dragging a stopped long-lens and wheel view in a low garage preserves the body until explicit zoom', () => {
  const d = new Dynamics('garage'),
    lens = new Lens()
  d.lateral = 4.58
  const truck = cars.find((c) => c.id === 'cybertruck')!
  for (const camera of views)
    for (const focalLength of [undefined, 35, 135]) {
      lens.reset()
      const env = settings(camera, d.route, true, focalLength)
      lens.update(d, env, truck, 0, 0.43)
      for (let i = 0; i < 38; i++) {
        lens.drag((i < 19 ? -1 : 1) * 38, Math.sin(i * 0.45) * 33)
        lens.update(d, env, truck, dt, 0.43)
        visible(lens.eye, truck, d)
      }
      lens.zoom(0.48)
      lens.update(d, env, truck, dt, 0.43)
      const p = lens.eye.position
      assert.ok(Math.abs(laneAt(d, p.x, p.z)) < 6.2 && p.y < ceilingLimits.garage)
    }
})

test('reset clears manual orbit and tripod history on the very first frame', () => {
  const d = new Dynamics('pass')
  for (const camera of views) {
    const lens = new Lens(),
      fresh = new Lens(),
      env = settings(camera, d.route, true, 85)
    lens.update(d, settings('wheel', d.route), sedan, dt, 0.45)
    lens.drag(121, -14)
    lens.zoom(0.8)
    lens.update(d, settings('wheel', d.route), sedan, dt, 0.45)
    lens.reset()
    lens.update(d, env, sedan, 0, 1.8)
    fresh.update(d, env, sedan, 0, 1.8)
    same(lens.eye.matrixWorld, fresh.eye.matrixWorld)
    close(lens.eye.fov, fresh.eye.fov)
    assert.ok(!lens.free && !lens.transitioning)
  }
})
