import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { photoCamera } from '../src/engine/photoFrame'
import { Film } from '../src/engine/roads/film'
import { Arena, type RasterApi } from '../src/engine/roads/cpu/mesh'
import { frameFloats } from '../src/engine/roads/cpu/quality'
import { Dynamics } from '../src/engine/roads/simulation'
import {
  freezeExposure,
  wheelDistance,
  writeShutter,
  shutterFloats,
  shutterOffset,
} from '../src/engine/roads/shutter'
import type { RoadOptions } from '../src/studio/drive'
import type { Vehicle } from '../src/engine/surfaces'

test('multi-sample photos keep the moving shutter but preserve sharp auto-paused previews', () => {
  const live = { ...env, paused: false, lens: { aperture: 8 } }
  const freeze = freezeExposure(live)
  assert.ok(freeze.paused)
  assert.deepEqual(freeze.lens, { aperture: 8, shutter: 125 })
  assert.deepEqual(live.lens, { aperture: 8 })
  assert.deepEqual(freezeExposure({ ...live, paused: true }).lens, live.lens)
  assert.equal(freezeExposure({ ...live, lens: { shutter: 30 } }).lens?.shutter, 30)
})

test('wheel exposures integrate symmetric signed travel without wheel drift or per-tile variation', () => {
  const trip = { roll: 124.8, speed: 30 }
  const open = { ...env, paused: true, route: 'city', clarity: false, lens: { shutter: 30 } }
  for (const samples of [1, 4, 8] as const) {
    const exposure = Array.from({ length: samples }, (_, index) =>
      wheelDistance(open, trip, samples, index),
    )
    assert.equal(new Set(exposure).size, samples)
    assert.ok(Math.abs(exposure.reduce((x, y) => x + y, 0) / samples - trip.roll) < 1e-9)
    for (const [i, x] of exposure.entries()) {
      assert.ok(Math.abs(x - trip.roll) < 0.5)
      assert.equal(wheelDistance(open, trip, samples, i), x)
      assert.ok(
        Math.abs(x + wheelDistance(open, { ...trip, speed: -30 }, samples, i) - trip.roll * 2) < 1e-9,
      )
      for (const fixed of [{ clarity: true }, { route: 'studio' }, { lens: {} }])
        assert.equal(wheelDistance({ ...open, ...fixed }, trip, samples, i), trip.roll)
    }
  }
  assert.deepEqual(trip, { roll: 124.8, speed: 30 })
})

const env: RoadOptions = {
  route: 'neon',
  camera: 'side',
  mode: 'cruise',
  speed: 80,
  paused: true,
  time: 'night',
  weather: 'rain',
  wetness: 0.91,
  exposure: 0,
  lights: true,
  intensity: 1,
  quality: 'high',
  traffic: true,
  backgroundBlur: 0,
  finish: 'project',
  lens: { shutter: 60 },
}
function setup() {
  const camera = new T.PerspectiveCamera(42, 2, 0.1, 470)
  camera.position.set(0, 1.1, 8)
  camera.lookAt(0, 1.1, 0)
  camera.updateMatrixWorld(true)
  const d = new Dynamics(env.route)
  d.speed = 22
  const m = new Float32Array(shutterFloats)
  return { d, camera, m }
}

test('Explicit shutter is independent of frame time, pause and tiling; clarity and stationary scenes stay crisp', () => {
  const { camera, d, m } = setup()
  writeShutter(m, 0, env, d, camera, 1920, false)
  assert.ok(Math.abs(m[0] - 22 / 60) < 1e-6)
  const frozen = m.slice()
  d.time = 7123
  writeShutter(m, 0, { ...env, paused: false }, d, camera, 1920, false)
  assert.deepEqual(m, frozen)
  for (const route of ['garage', 'showroom', 'pits'] as const) {
    writeShutter(m, 0, { ...env, route }, d, camera, 1920, false)
    assert.deepEqual(m, frozen)
  }
  for (const patch of [{ clarity: true }, { route: 'studio' }, { lens: undefined }]) {
    assert.equal(writeShutter(m, 0, { ...env, ...patch }, d, camera, 1920, false), 0)
    assert.ok(m.every((x) => x === 0))
  }
  writeShutter(m, 0, { ...env, paused: false, lens: undefined }, d, camera, 1920, false)
  assert.ok(Math.abs(m[0] - 22 / 125) < 1e-6)
  d.speed = 0
  assert.equal(writeShutter(m, 0, env, d, camera, 1920, false), 0)
})

test('Signed travel, tripod pan and angular motion use camera coordinates and are exposure bounded', () => {
  const { camera, d, m } = setup()
  d.speed = -5
  writeShutter(m, 0, env, d, camera, 800, false)
  assert.ok(m[0] < 0)
  writeShutter(m, 0, { ...env, camera: 'trackside' }, d, camera, 800, false)
  assert.equal(Math.hypot(m[0], m[1], m[2]), 0)
  assert.ok(m[5] > 0)
  assert.equal(writeShutter(m, 0, { ...env, quality: 'low' }, d, camera, 800, true, 1), 0)
  for (const value of [1, 15, 60, 2000, 9000]) {
    const radius = writeShutter(m, 0, { ...env, lens: { shutter: value } }, d, camera, 8192, false, 19)
    assert.ok(radius > 0 && 19 + radius <= 24)
    assert.ok(Math.abs(m[0] - d.speed / Math.max(15, Math.min(2000, value))) < 1e-6)
  }
})

test('Projection of the same roadside point agrees with a finite camera displacement in off-axis tiles', () => {
  const { camera, d, m } = setup()
  d.steer = 0.058
  const point = new T.Vector3(-1, 0.32, 0.75)
  const yaw = (d.speed * Math.tan(d.steer)) / (d.wheelbase * 60)
  for (const [x, y, z] of [
    [7, 2, 0.8],
    [0, 1, 7],
    [-4.8, 2.6, 5.2],
  ]) {
    camera.position.set(x, y, z)
    camera.lookAt(0, 0.78, 0)
    camera.rotateZ(0.06)
    camera.updateMatrixWorld(true)
    const cropped = photoCamera(
      camera,
      { x: 215, y: 107, width: 920, height: 641, fullWidth: 1920, fullHeight: 960, bleed: 128 },
      [3, -4],
    )
    for (const lens of [camera, cropped]) {
      writeShutter(m, 0, env, d, lens, 1920, false)
      const q = point.clone().applyMatrix4(lens.matrixWorldInverse)
      const u = q.x / -q.z,
        v = q.y / -q.z
      const vel = new T.Vector3()
        .fromArray(m)
        .multiplyScalar(-1 / q.z)
        .add(new T.Vector3().fromArray(m, 4).cross(new T.Vector3(u, v, -1)))
      const p = lens.projectionMatrix.elements
      const rate = new T.Vector2((vel.x + u * vel.z) * p[0], (vel.y + v * vel.z) * p[5])
      const moved = (time: number) =>
        point
          .clone()
          .addScaledVector(new T.Vector3(1, 0, 0), (d.speed * time) / 60)
          .applyAxisAngle(new T.Vector3(0, 1, 0), -yaw * time)
          .project(lens)
      const expected = moved(0.0001).sub(moved(-0.0001)).multiplyScalar(5000)
      assert.ok(Math.hypot(expected.x - rate.x, expected.y - rate.y) < 1e-6)
    }
  }
})

test('WebGL exposes the background before compositing the wrap and rain exactly once', () => {
  const { d, camera } = setup()
  const film = new Film(true, true)
  const world = new T.Scene(),
    vehicle = new T.Group(),
    rain = new T.Group()
  world.add(vehicle, rain)
  const calls: string[] = []
  const renderer = {
    domElement: { width: 801, height: 405 },
    autoClear: true,
    setRenderTarget() {},
    render(scene: T.Object3D, eye: T.Camera) {
      if (scene === world) {
        const wet = eye.layers.test(rain.layers)
        assert.equal(eye.layers.test(vehicle.layers), wet)
        calls.push(wet ? 'vehicle+rain' : 'street')
      } else if (scene instanceof T.Mesh) {
        const fragment = scene.material.fragmentShader
        calls.push(fragment.includes('sampleStreet') ? 'expose' : 'composite')
      } else calls.push('finish')
    },
  } as unknown as T.WebGLRenderer
  const car = { group: vehicle, car: { width: 1.9, length: 4.6, height: 1.42 } } as Vehicle
  film.render(renderer, world, camera, env, d, car, rain)
  assert.deepEqual(calls, ['street', 'expose', 'composite', 'vehicle+rain', 'finish'])
  assert.equal(camera.layers.mask, 1)
  assert.equal(vehicle.layers.mask, 1)
  assert.equal(rain.layers.mask, 1)
  calls.length = 0
  film.render(renderer, world, camera, { ...env, clarity: true }, d, car, rain)
  assert.deepEqual(calls, ['vehicle+rain', 'finish'])
  film.dispose()
})

// Feed a deterministic visibility buffer to both real rasterizers. Keep the
// fixture independent of the vehicle library, online resources and browsers.
const width = 178,
  height = 92
function fixture(parallel = false, post?: number) {
  const name = parallel ? 'parallel' : 'drive'
  const module = new WebAssembly.Module(
    readFileSync(new URL('../public/roads/cpu/v2/' + name + '.wasm', import.meta.url)),
  )
  const memory = parallel
    ? new WebAssembly.Memory({ initial: 64, maximum: 16384, shared: true })
    : undefined
  const api = new WebAssembly.Instance(module, memory ? { env: { memory } } : {})
    .exports as unknown as RasterApi
  const arena = new Arena(api)
  const ptr = arena.allocate(frameFloats * 4)
  const depth = arena.allocate(width * height * 40)
  const buffer = arena.allocate(width * height * 4)
  const scratch = arena.allocate(width * height * 4)
  const car = arena.allocate(44 * 4)
  const glass = arena.allocate(44 * 4)
  for (const [address, flags] of [
    [car, 1],
    [glass, 5],
  ])
    new Uint32Array(arena.buffer, address, 44)[36] = flags
  const frame = new Float32Array(arena.buffer, ptr, frameFloats)
  frame.set([0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 0.76, 0.38, 1])
  frame[26] = 4.6
  frame[28] = 1.44
  frame[1034] = 4
  const { d, camera } = setup()
  const paint = 0xff0000f8
  const clear = 0xff070707,
    bright = 0xfff4f4f4
  function render(first = 0, rows = height, vertical = false, aperture = 0, left = 0, columns = width) {
    frame[12] = (0.76 * columns) / width
    frame[69] = (columns - width + left * 2) / columns
    frame.set([width, height, left, 0], 1038)
    frame[71] = aperture
    api.state(ptr, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0)
    api.camera(columns, height, first, rows, depth, 0)
    const pixels = new Uint32Array(arena.buffer, buffer, columns * rows)
    const visibility = new Float32Array(arena.buffer, depth, columns * rows * 10)
    const words = new Uint32Array(arena.buffer, depth, columns * rows * 10)
    for (let y = first; y < first + rows; y++) {
      for (let x = left; x < left + columns; x++) {
        const i = (y - first) * columns + x - left
        if (post !== undefined) {
          const barrier = x >= post && x < post + 2
          pixels[i] = barrier ? paint : x < post ? bright : clear
          visibility[5 * i] = barrier ? 0.64 : 0.227
          continue
        }
        const mask = x >= 82 && x < 96
        const lit = ((vertical ? y : x) & 4) === 0
        pixels[i] = mask ? paint : lit ? bright : clear
        visibility[5 * i] = x < 42 ? 1 / 3 : 1 / 9
        if (mask) {
          const j = 5 * (i + (x < 90 ? 0 : columns * rows))
          words[j + 4] = x < 90 ? car : glass
          visibility[j] = 0.51
        }
      }
    }
    api.film(buffer, scratch)
    return pixels.slice()
  }
  return { d, camera, frame, paint, render }
}

test('Software motion follows the travel axis, attenuates with distance and excludes painted and glazed pixels', () => {
  const { d, camera, frame, paint, render } = fixture()
  const sharp = render(),
    lines = render(0, height, true)
  writeShutter(frame, shutterOffset, env, d, camera, 1400, false, 1)
  assert.deepEqual(render(0, height, true), lines)
  const image = render()
  let near = 0,
    far = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const error = Math.abs((image[i] & 255) - (sharp[i] & 255))
      if (x >= 82 && x < 96) assert.equal(image[i], paint)
      else assert.equal(image[i] & 255, (image[i] >> 8) & 255, 'paint leaked into the street')
      if (x >= 8 && x < 32) near += error
      if (x >= 116 && x < 140) far += error
    }
  assert.ok(near > far && far > 0)
  writeShutter(frame, shutterOffset, { ...env, lens: { shutter: 2000 } }, d, camera, 1400, false, 1)
  assert.deepEqual(render(), sharp)
})

test('Software shutter, aperture and vertical travel match between serial rendering and padded worker stripes', () => {
  const output = (parallel: boolean, striped: boolean) => {
    const { camera, d, frame, render } = fixture(parallel)
    camera.rotateZ(0.82)
    camera.updateMatrixWorld(true)
    const aperture = 4,
      margin = 4 + aperture
    const pad =
      margin +
      writeShutter(frame, shutterOffset, { ...env, lens: { shutter: 24 } }, d, camera, 2400, false, margin)
    assert.ok(pad <= 24)
    if (!striped) return render(0, height, true, aperture)
    const joined = new Uint32Array(width * height)
    for (let y = 0; y < height; y += 19) {
      const first = Math.max(0, y - pad),
        end = Math.min(height, y + 19)
      const block = render(first, Math.min(height, end + pad) - first, true, aperture)
      joined.set(block.subarray((y - first) * width, (end - first) * width), y * width)
    }
    return joined
  }
  const expected = output(false, false)
  assert.deepEqual(output(true, true), expected)
})

test('Software off-axis crops use full-frame pixel centres through odd widths and oblique travel', () => {
  const { d, camera, frame, render } = fixture()
  d.steer = -0.052
  camera.position.set(3, 2, 5)
  camera.lookAt(0, 1, 0)
  camera.rotateZ(0.41)
  camera.updateMatrixWorld(true)
  const aperture = 3
  writeShutter(
    frame,
    shutterOffset,
    { ...env, lens: { shutter: 18 } },
    d,
    camera,
    2304,
    false,
    aperture + 4,
  )
  const full = render(0, height, false, aperture)
  for (const [left, columns] of [
    [7, 159],
    [14, 145],
    [31, 129],
  ]) {
    const tile = render(0, height, false, aperture, left, columns)
    for (let y = 0; y < height; y++) {
      for (let x = 24; x < columns - 24; x++) {
        assert.equal(tile[y * columns + x], full[y * width + x + left])
      }
    }
  }
})

test('A two-pixel post occludes bright signage at long exposures across every SIMD alignment', () => {
  for (const post of [72, 73, 74, 75]) {
    const { d, camera, frame, render } = fixture(false, post)
    const sharp = render()
    d.speed = 40
    writeShutter(frame, shutterOffset, { ...env, lens: { shutter: 15 } }, d, camera, 2304, false, 1)
    assert.deepEqual(render(), sharp)
  }
})
