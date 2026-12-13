import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import cars from '../src/data/cars.json'
import { newScene } from '../src/data/scenes'
import { parkedOptions } from '../src/studio/drive'
import { noiseField } from '../src/engine/roads/atmosphere'
import { Pavement } from '../src/engine/roads/pavement'
import { contactPoints } from '../src/engine/roads/roadWater'
import { Showers, tyreGeometry } from '../src/engine/roads/showers'
import { centre, circuit, Dynamics, naturalRoads } from '../src/engine/roads/simulation'

const car = cars.find((c) => c.id === 'model3')!
function effect(showers: Showers, name: string) {
  return showers.root.getObjectByName(name) as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
}

test('spray samples the asphalt under each wheel through bends, lane changes and lap seams', () => {
  const front = new T.Vector4()
  const rear = new T.Vector4()
  const out = new T.Vector4()
  const rotation = new T.Vector2()
  for (const vehicle of [car, { ...car, id: 'upload', width: 1.67, length: 3.8 }]) {
    tyreGeometry(vehicle, front, rear)
    for (const route of ['neon', ...naturalRoads]) {
      const d = new Dynamics(route)
      d.lateral = 2.3
      for (d.s of [-127 * circuit - 0.25, -0.25, 0, 85, circuit - 0.25, 30 * circuit]) {
        for (d.yaw of [-0.36, 0, 0.19]) {
          rotation.set(Math.cos(d.heading), Math.sin(d.heading))
          for (const axle of [front, rear]) {
            const patch = contactPoints(d, axle, rotation, out)
            for (const side of [1, -1]) {
              // Reapply the pavement centreline, district offset and yaw.
              const x = side > 0 ? patch.x : patch.z
              const lane = side > 0 ? patch.y : patch.w
              const local = new T.Vector3(x + (d.s % circuit), 0, lane + centre(route, -x) - d.offset)
              local.applyAxisAngle(new T.Vector3(0, 1, 0), -d.heading)
              assert.ok(Math.abs(local.x - axle.x) < 1e-9)
              assert.ok(Math.abs(local.z - side * axle.z) < 1e-9)
            }
          }
        }
      }
    }
  }
})

test('rain and tyre mist can run separately, reuse their batches and never run in the studio', () => {
  const showers = new Showers()
  const rain = effect(showers, 'rainfall')
  const mist = effect(showers, 'wheel-spray')
  const d = new Dynamics('neon')
  const env = { ...parkedOptions(newScene('neon')), weather: 'rain' as const, wetness: 0.9 }
  const positions = rain.geometry.getAttribute('position')
  const indices = mist.geometry.index
  const visible = () => [showers.root.visible, rain.visible, mist.visible]
  d.speed = 0
  showers.step(d, env, car, false)
  assert.deepEqual(visible(), [true, true, false])
  const full = [rain.geometry.drawRange.count, mist.geometry.drawRange.count]
  d.speed = -4
  showers.step(d, { ...env, weather: 'cloud' }, car)
  assert.deepEqual(visible(), [true, false, true])
  assert.equal(mist.material.uniforms.speed.value, -4)
  d.speed = 33
  showers.step(d, env, car, true)
  assert.deepEqual(visible(), [true, true, true])
  for (const [i, mesh] of [rain, mist].entries()) {
    const { count } = mesh.geometry.drawRange
    assert.ok(count > 0 && count < full[i])
    assert.equal(count % 6, 0)
    assert.equal(mesh.material.depthWrite, false)
  }
  assert.equal(rain.geometry.getAttribute('position'), positions)
  assert.equal(mist.geometry.index, indices)
  showers.step(d, { ...env, weather: 'sun', wetness: 0 }, car)
  assert.deepEqual(visible(), [false, false, false])
  showers.step(d, { ...env, route: 'studio' }, car)
  assert.deepEqual(visible(), [false, false, false])
  showers.dispose()
})

test('road, rainfall and wheel spray agree on water, time and vehicle pose without owning shared noise', async (t) => {
  t.mock.method(T.TextureLoader.prototype, 'loadAsync', async () => new T.Texture())
  const field = noiseField()
  let disposed = 0
  field.addEventListener('dispose', () => disposed++)
  const showers = new Showers(field)
  const road = new Pavement(field, 4)
  await road.ready
  const shader = { ...T.ShaderLib.standard, uniforms: {} } as Parameters<
    typeof road.material.onBeforeCompile
  >[0]
  road.material.onBeforeCompile(shader, {} as T.WebGLRenderer)
  const u = shader.uniforms
  const d = new Dynamics('alps')
  d.s = circuit + 18.42
  d.time = 4.6
  d.steer = 0.17
  const env = { ...parkedOptions(newScene('alps')), weather: 'rain' as const, wetness: 0.85 }
  road.car(car)
  road.configure(env)
  road.step(d)
  showers.step(d, env, car)
  assert.equal(road.reflective, true)
  assert.equal(u.rain.value, 1)
  assert.equal(u.turn.value, Math.tan(d.steer) / d.wheelbase)
  assert.equal(u.clock.value, d.time)
  assert.equal(u.field.value, field)
  const mist = effect(showers, 'wheel-spray').material.uniforms
  const rain = effect(showers, 'rainfall').material.uniforms
  for (const k of ['clock', 'speed', 'water', 'field']) assert.equal(u[k].value, mist[k].value)
  assert.equal(rain.clock.value, u.clock.value)
  assert.equal(rain.centre.value.x, -u.travel.value)
  assert.deepEqual(rain.rotation.value, u.rotation.value)
  assert.deepEqual(mist.frontTyre.value, u.frontTyre.value)
  assert.deepEqual(mist.rearTyre.value, u.rearTyre.value)
  assert.ok(Math.abs(mist.roadFlow.value.y) < 1e-10)
  road.configure({ ...env, weather: 'sun', wetness: 0 })
  assert.equal(road.reflective, false)
  assert.equal(u.water.value, 0)
  assert.equal(u.rain.value, 0)
  road.dispose()
  showers.dispose()
  assert.equal(disposed, 0)
  field.dispose()
  assert.equal(disposed, 1)
})
