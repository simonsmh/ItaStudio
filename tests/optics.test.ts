import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { Atmosphere, noiseField } from '../src/engine/roads/atmosphere'
import { aperturePixels, focusDistance } from '../src/engine/roads/optics'
import type { RasterApi } from '../src/engine/roads/cpu/mesh'
import type { RoadOptions } from '../src/studio/drive'

const up = new T.Vector3(0, 1, 0)
const options = { route: 'coast', weather: 'cloud', time: 'day', intensity: 1 } as RoadOptions

test('the dome, shadow caster and rim light share the road frame, with no accumulated yaw', () => {
  const field = noiseField(),
    sky = new Atmosphere(new T.Scene(), field, false)
  sky.set(options)
  const sun = sky.sun.position.clone(),
    rim = sky.rim.position.clone()
  for (const heading of [0.37, -0.42, 0.62, -0.19, 0]) {
    sky.turn(heading, 16.3)
    assert.equal(sky.dome.rotation.y, -heading)
    assert.ok(sky.sun.position.clone().applyAxisAngle(up, heading).distanceTo(sun) < 1e-10)
    assert.ok(sky.rim.position.clone().applyAxisAngle(up, heading).distanceTo(rim) < 1e-10)
    assert.ok(sky.sunDirection.clone().normalize().distanceTo(sky.sun.position.clone().normalize()) < 1e-10)
    assert.ok(sky.u.sunPos.value.distanceTo(sun.clone().normalize()) < 1e-10)
  }
  sky.dispose()
  field.dispose()
})

test('software sky keeps clouds stationary for a fixed world view on left and right bends', () => {
  const module = new WebAssembly.Module(readFileSync('public/roads/cpu/v2/drive.wasm'))
  const api = new WebAssembly.Instance(module).exports as unknown as RasterApi
  const w = 156,
    h = 76
  const ptr = +api.__heap_base.value,
    depth = ptr + 8192,
    pixels = depth + 40 * w * h
  api.memory.grow(Math.ceil((8192 + 44 * w * h) / 65536))
  const params = new Float32Array(api.memory.buffer, ptr, 1035)
  params.set([0, 1.4, 0])
  params.set([0.55, 0.27, 1], 12)
  params.set([4.7, 2, 1.45], 26)
  params.set([0.67, 0.78, 0.98, 0.06, 0.22, 0.4], 45)
  params[57] = 0.57
  // Isolate the cloud field by setting the solar radiance to zero.
  function image(yaw: number, compensate: boolean) {
    const angle = compensate ? -yaw : 0
    const forward = new T.Vector3(0, 0.72, -1).normalize().applyAxisAngle(up, angle)
    const right = new T.Vector3().crossVectors(forward, up).normalize()
    right.toArray(params, 3)
    new T.Vector3().crossVectors(right, forward).toArray(params, 6)
    forward.toArray(params, 9)
    params[22] = Math.cos(yaw)
    params[23] = Math.sin(yaw)
    api.state(ptr, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0)
    api.camera(w, h, 0, h, depth, 0)
    api.draw()
    api.resolve(pixels)
    return new Uint8Array(api.memory.buffer, pixels, w * h * 4).slice()
  }
  const reference = image(0, true)
  function error(frame: Uint8Array) {
    return frame.reduce((sum, v, i) => sum + Math.abs(reference[i] - v), 0) / frame.length
  }
  for (const yaw of [-0.47, 0.38]) {
    assert.ok(error(image(yaw, true)) < 0.025, 'fixed world direction')
    assert.ok(error(image(yaw, false)) > 1, 'a turning chase camera must see different clouds')
  }
})

test('optics depend on the view axis and photo dimensions, with an explicit zero-cost bypass', () => {
  const car = { length: 4.8, width: 2, height: 1.4 }
  const cam = new T.PerspectiveCamera(35, 1, 0.1, 500)
  function aim(x: number, z: number) {
    cam.position.set(x, 0.7, z)
    cam.lookAt(0, 0.7, 0)
    cam.updateMatrixWorld()
    return focusDistance(cam, car)
  }
  assert.ok(aim(7, 0) > aim(0, 7))
  assert.equal(aim(0, -7), aim(0, 7))
  cam.position.set(-1, 1.16, 0)
  cam.lookAt(-15, 0.4, 0)
  cam.updateMatrixWorld()
  assert.equal(focusDistance(cam, car), 16)
  assert.equal(aperturePixels(2048, 1024, 0), 0)
  assert.equal(aperturePixels(2048, 1024, 0.5), aperturePixels(1024, 2048, 0.5))
  assert.equal(aperturePixels(4096, 2048, 0.5), 2 * aperturePixels(2048, 1024, 0.5))
  assert.ok(aperturePixels(8192, 4096, 1) < 64)
})
