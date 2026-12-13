import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test, type TestContext } from 'node:test'
import { inflateSync } from 'fflate'
import * as T from 'three'
import { coastKeys, circuit, Dynamics } from '../src/engine/roads/simulation'
import { Traffic, supportsTraffic } from '../src/engine/roads/traffic'
import { TrafficDriver, TrafficRoute, type TrafficCar } from '../src/engine/roads/trafficMotion'
import type { RoadOptions } from '../src/studio/drive'

const packed = readFileSync(new URL('../public/roads/traffic/fleet.deflate', import.meta.url))
const decoded = inflateSync(packed)
const cars: TrafficCar[] = JSON.parse(
  new TextDecoder().decode(decoded.subarray(0, decoded.indexOf(10))),
).cars
const rain: RoadOptions = {
  route: 'neon',
  camera: 'chase',
  mode: 'cruise',
  speed: 50,
  paused: false,
  time: 'night',
  weather: 'rain',
  wetness: 1,
  exposure: 0,
  lights: true,
  intensity: 1,
  quality: 'high',
  traffic: true,
  backgroundBlur: 0,
  finish: 'project',
}
function fixture(t: TestContext) {
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.match(url, /roads\/traffic\/fleet\.deflate$/)
    requests++
    return new Response(new Uint8Array(packed).buffer)
  })
  const eye = new T.PerspectiveCamera()
  eye.position.set(4.8, 1.34, -0.29)
  const d = new Dynamics(rain.route)
  d.s = 37
  return { d, eye, requests: () => requests }
}

test('Traffic is opt-in per supported road and never loads in a static bay', async (t) => {
  const { d, eye, requests } = fixture(t)
  const scene = new T.Scene(),
    fleet = new Traffic(scene)
  for (const route of ['studio', 'shop', 'garage', 'showroom', 'pits', 'unknown']) {
    assert.equal(supportsTraffic(route), false)
    d.route = route
    await fleet.preload({ ...rain, route })
    fleet.step(d, { ...rain, route }, eye, true)
  }
  for (const route of ['city', 'neon', 'alps', 'beach', 'pass']) {
    assert.equal(supportsTraffic(route), true)
    d.route = route
    fleet.step(d, { ...rain, route }, eye, false)
  }
  assert.equal(requests(), 0)
  assert.equal(scene.getObjectByName('Oncoming traffic')!.visible, false)
  fleet.dispose()
  assert.equal(scene.children.length, 0)
})

test('All four clocks use continuous arc length and maintain separation across route seams', () => {
  assert.equal(cars.length, 4)
  for (const id of ['neon', 'hills', 'alps', 'pass']) {
    const route = new TrafficRoute(id)
    const length = route.arc[circuit]
    const d = new Dynamics(id)
    const carsOnRoad = cars.map((c, i) => new TrafficDriver(c, i))
    let lit = 0
    for (let n = 0; n < 720; n++) {
      const time = n / 10
      d.time = time
      const a = route.station(time * 12)
      assert.ok(Math.abs(a - route.station(time * 12 - 8 * length)) < 1e-8)
      for (const car of carsOnRoad) {
        const x = car.x,
          lane = car.lane
        car.update(d, route, true)
        if (n > 0) {
          const ds = car.x - x
          assert.ok((ds < 0 ? ds + circuit : ds) < 2.1, 'an actor jumped or went backwards')
          assert.ok(Math.abs(car.lane - lane) < 0.3)
        }
        assert.ok(car.speed > 8 && Math.abs(car.steer) <= 0.19)
        assert.ok(car.lane > 1.45 && car.lane < 4.77)
        if (car.signal) lit++
      }
      for (const [i, car] of carsOnRoad.entries()) {
        const dist = Math.abs(car.x - carsOnRoad[(i + 1) % cars.length].x)
        assert.ok(Math.min(dist, circuit - dist) > 50)
      }
    }
    assert.ok(lit > 10)
  }
})

test('Opposing traffic brakes and steers around a car in its lane without changing driver input', () => {
  const d = new Dynamics('neon'),
    route = new TrafficRoute(d.route)
  const car = new TrafficDriver(cars[0], 0)
  d.speed = 30 / 3.6
  d.s = -35
  d.lateral = d.targetLane = 1.59
  let brake = 0,
    steer = 0,
    passed = false,
    signal = false
  for (let n = 0; n < 310; n++) {
    d.step(1 / 60, coastKeys(), 'cruise', 30)
    car.update(d, route, true)
    brake = Math.max(brake, car.brake)
    steer = Math.max(steer, Math.abs(car.steer))
    signal ||= car.signal > 0
    if (Math.abs(car.x) < 3) {
      passed = true
      assert.ok(car.lane > 4.32)
      assert.ok(car.clearance > 0.94)
    }
  }
  assert.ok(passed && signal && brake > 0.66 && steer > 0.024)
  assert.equal(d.targetLane, 1.59)
  assert.equal(d.lateral, 1.59)
  assert.equal(d.brake, false)
})

test('An abrupt cut-in cannot intersect the displayed car, even during a rapid reversal', () => {
  const route = new TrafficRoute('neon')
  const d = new Dynamics(route.id)
  const driver = new TrafficDriver(cars[0], 0)
  d.s = 42
  driver.update(d, route, false)
  assert.equal(driver.clearance, 1)
  d.lateral = driver.lane
  d.yaw = 0.31
  d.time = 1 / 60
  driver.update(d, route, false)
  assert.equal(driver.clearance, 0)
  const keys = coastKeys()
  keys.reverse = 1
  for (let i = 0; i < 360; i++) {
    keys.steer = Math.sin(i / 50)
    d.step(1 / 60, keys, 'manual', 0)
    driver.update(d, route, false)
    assert.ok(Number.isFinite(driver.yaw))
    assert.ok(driver.clearance >= 0 && driver.clearance <= 1)
  }
  assert.ok(d.speed < 0)
})

test('WebGL and software agree on position and passing light through pause, export, disable and resume', async (t) => {
  const { eye, d, requests } = fixture(t)
  const scene = new T.Scene(),
    root = new T.Group()
  const web = new Traffic(scene),
    cpu = new Traffic()
  await Promise.all([web.preload(rain), cpu.preload(rain)])
  assert.ok(cpu.mount(root, rain))
  assert.ok(!cpu.mount(root, rain))
  assert.equal(requests(), 2)
  function frame(running: boolean, photo = false) {
    const env = { ...rain, paused: photo, traffic: running }
    cpu.step(d, env, eye, running, photo)
    web.step(d, env, eye, running, photo)
    root.rotation.y = -d.heading
    root.updateMatrixWorld(true)
    scene.updateMatrixWorld(true)
    const gpuLight = scene.getObjectByName('Passing lamps') as T.PointLight
    const cpuLight = root.getObjectByName('Passing lamps') as T.PointLight
    const gpuCar = scene.getObjectByName(cars[0].id)!
    assert.deepEqual(gpuCar.matrixWorld.elements, root.getObjectByName(cars[0].id)!.matrixWorld.elements)
    assert.equal(gpuLight.intensity, cpuLight.intensity)
    if (running) assert.ok(cpuLight.getWorldPosition(new T.Vector3()).distanceTo(gpuLight.position) < 1e-10)
    return {
      matrix: gpuCar.matrixWorld.elements.slice(),
      power: gpuLight.intensity,
      color: gpuLight.color.clone(),
      visible: gpuCar.visible,
    }
  }
  d.yaw = 0.062
  const a = frame(true)
  assert.ok(a.visible && a.power > 8 && a.color.b > a.color.r)
  assert.deepEqual(frame(true, true), a)
  assert.deepEqual(frame(true, true), a)
  assert.equal(frame(false).power, 0)
  assert.equal(root.getObjectByName('Oncoming traffic')!.visible, false)
  assert.deepEqual(frame(true), a)
  d.step(1 / 60, coastKeys(), 'cruise', 50)
  assert.notDeepEqual(frame(true).matrix, a.matrix)
  d.s = 47
  const rear = frame(true)
  assert.ok(rear.power > 0 && rear.power < a.power && rear.color.r > rear.color.b)
  assert.equal(requests(), 2)
  web.dispose()
  cpu.dispose()
  assert.equal(scene.children.length + root.children.length, 0)
})

test('Traffic lamps, wheel articulation and wet wakes share two WebGL draws with no extra shadow map', async (t) => {
  const { eye, d } = fixture(t)
  const scene = new T.Scene()
  const fleet = new Traffic(scene)
  fleet.step(d, rain, eye, true)
  await fleet.ready
  fleet.step(d, rain, eye, true)
  const mesh = scene.getObjectByName(cars[0].id) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  const fx = mesh.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  assert.equal(mesh.children.length, 1)
  assert.equal(mesh.geometry.getIndex()!.count, cars[0].indexCount)
  assert.equal(fx.geometry.drawRange.count, 54)
  assert.equal(fx.material.uniforms.lamps.value.w, 1)
  assert.ok(fx.material.uniforms.motion.value.w > 0.8)
  const shader = { ...T.ShaderLib.standard, uniforms: {} as Record<string, T.IUniform> }
  mesh.material.onBeforeCompile(
    shader as Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0],
    {} as T.WebGLRenderer,
  )
  const before = shader.uniforms.pivots.value[1].clone()
  assert.match(shader.vertexShader, /frontAxle/)
  assert.match(shader.fragmentShader, /trafficLamps\.z/)
  d.step(1 / 60, coastKeys(), 'cruise', 50)
  fleet.step(d, { ...rain, weather: 'sun', time: 'day', wetness: 0 }, eye, true)
  assert.equal(fx.geometry.drawRange.count, 30)
  assert.ok(fx.material.uniforms.lamps.value.x < 0.22)
  assert.notDeepEqual(before, shader.uniforms.pivots.value[1])
  const lights = scene.children.filter((x) => x instanceof T.PointLight)
  assert.equal(lights.length, 1)
  assert.equal(lights[0].castShadow, false)
  fleet.dispose()
})

test('Disposed traffic discards a late optional fetch instead of remounting geometry', async (t) => {
  const scene = new T.Scene()
  let finish!: (response: Response) => void
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((r) => {
        finish = r
      }),
  )
  let callbacks = 0
  const fleet = new Traffic(scene, () => {
    callbacks++
  })
  const loaded = fleet.preload(rain)
  fleet.dispose()
  finish(new Response(new Uint8Array(packed).buffer))
  await loaded
  assert.equal(scene.children.length, 0)
  assert.equal(callbacks, 0)
})
