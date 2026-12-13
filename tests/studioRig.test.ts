import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { newScene } from '../src/data/scenes'
import { parkedOptions, type RoadOptions } from '../src/studio/drive'
import { Atmosphere } from '../src/engine/roads/atmosphere'
import { Pavement } from '../src/engine/roads/pavement'
import { Dynamics } from '../src/engine/roads/simulation'
import { createStudio } from '../src/engine/roads/studio'
import { studioPhotometry, studioProbeLayer } from '../src/engine/roads/studioPhotometry'
import {
  resolveStudio,
  studioFloor,
  studioKey,
  studioPresets,
  studioStyles,
} from '../src/engine/roads/studioRig'
import { District } from '../src/engine/roads/world'

const settings = (studio: RoadOptions['studio'] = {}) => parkedOptions({ ...newScene('studio'), studio })
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b)
const origin = new T.Vector3(0, 1, 0)

test('studio controls tolerate damaged project values and use the selected preset as defaults', () => {
  assert.deepEqual(resolveStudio(), studioPresets.neutral)
  assert.deepEqual(resolveStudio(JSON.parse('{"preset":"__proto__","fill":"1"}')), studioPresets.neutral)
  for (const preset of studioStyles) {
    const rig = studioPresets[preset]
    assert.deepEqual(resolveStudio({ preset, fill: NaN, width: Infinity }), rig)
    assert.equal(studioKey({ preset }), studioKey(rig))
    assert.deepEqual(resolveStudio({ preset, fill: -2, width: 3, angle: -560, floor: -1 }), {
      preset,
      fill: 0,
      width: 1,
      angle: -180,
      floor: 0,
    })
    assert.equal(resolveStudio({ angle: 436 }).angle, 180)
    assert.notEqual(studioKey({ preset, floor: 0 }), studioKey(rig))
    assert.notEqual(studioKey({ preset, width: 0 }), studioKey(rig))
    assert.notEqual(studioKey({ preset, fill: 0 }), studioKey(rig))
    assert.notEqual(studioKey({ preset, angle: 0 }), studioKey(rig))
  }
})

test('studio presets use distinct diffuse, edge and mirror responses', () => {
  const pearl = studioPhotometry(settings({ preset: 'pearl' }))
  const noir = studioPhotometry(settings({ preset: 'noir' }))
  const split = studioPhotometry(settings({ preset: 'split' }))
  assert.ok(noir.rimLight > pearl.rimLight)
  assert.ok(pearl.hemisphere > noir.hemisphere)
  assert.ok(pearl.shadowRadius > noir.shadowRadius)
  assert.ok(pearl.panels[0].breadth > noir.panels[0].breadth)
  assert.ok(new T.Color(split.key.color).r > new T.Color(split.key.color).b)
  assert.ok(new T.Color(split.rim.color).b > new T.Color(split.rim.color).r)
  const flag = studioPhotometry(settings({ fill: 0 }))
  const bounce = studioPhotometry(settings({ fill: 1 }))
  assert.equal(flag.panels[1].source.power, 0)
  assert.ok(bounce.panels[1].radiance > 1 && flag.panels[1].radiance < 0.1)
  assert.equal(bounce.sunlight, flag.sunlight)
  assert.equal(studioFloor({ floor: 0 }).reflect, 0)
  assert.ok(studioFloor({ floor: 1 }).roughness < studioFloor({ floor: 0 }).roughness)
})

test('physical diffusers face the vehicle, remain clear of the orbit and share one disposable mesh', () => {
  const model = createStudio(false)
  const { group, lights } = model.tile()
  const retained = [...lights]
  const boxes = group.children.slice(-4) as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]
  assert.equal(new Set(boxes.map((b) => b.geometry)).size, 1)
  const ray = new T.Raycaster()
  ray.layers.enable(studioProbeLayer)
  const p = new T.Vector3()
  for (const width of [0, 1]) {
    for (const angle of [-180, -90, 0, 135]) {
      model.update(1, settings({ width, angle }))
      group.updateMatrixWorld(true)
      for (const [i, box] of boxes.entries()) {
        assert.equal(lights[i], retained[i])
        const { x, y, z } = lights[i]
        near(box.position.distanceTo(new T.Vector3(x, y, z)), 0)
        const aim = box.position.clone().sub(origin).normalize()
        near(box.getWorldDirection(new T.Vector3()).dot(aim), 1)
        ray.set(origin, aim)
        const hit = ray.intersectObject(box)[0]
        assert.ok(hit && hit.face && hit.face.normal.z < -0.99)
        near(hit.point.distanceTo(box.position), 0)
        assert.ok(box.material.color.g > 1)
        const vertices = box.geometry.attributes.position
        for (let k = 0; k < vertices.count; k++) {
          p.fromBufferAttribute(vertices, k).applyMatrix4(box.matrixWorld)
          assert.ok(p.distanceTo(origin) > 9.55)
          assert.ok(p.y < 12.63 && Math.hypot(p.x, p.z) < 14)
        }
      }
    }
  }
  let released = 0
  boxes[0].geometry.addEventListener('dispose', () => released++)
  model.dispose()
  assert.equal(released, 1)
  assert.equal(group.children.length, 0)
})

test('the selected backdrop meets the floor at exactly the same linear radiance', () => {
  const model = createStudio(false)
  const { group } = model.tile()
  const walls = group.children.slice(0, 2) as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]
  for (const preset of studioStyles) {
    for (const time of ['day', 'night'] as const) {
      model.update(2, { ...settings({ preset }), time })
      const active = walls.filter((wall) => wall.material.visible)
      assert.equal(active.length, 1)
      const { geometry, material } = active[0]
      const { color, position } = geometry.attributes
      const { cove } = studioFloor({ preset }, time === 'night')
      let samples = 0
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) > 0) continue
        near(Math.hypot(position.getX(i), position.getZ(i)), 11)
        near(color.getX(i) * material.color.r, cove[0])
        near(color.getY(i) * material.color.g, cove[1])
        near(color.getZ(i) * material.color.b, cove[2])
        samples++
      }
      assert.ok(samples > 100)
    }
  }
  model.dispose()
})

test('portrait and mirror cameras see the seamless sweep behind each studio fixture', () => {
  const studio = createStudio(false)
  const { group } = studio.tile()
  const fixtures = group.children.filter((node) => node.userData.studioLamp)
  assert.equal(fixtures.length, 5)
  assert.ok(fixtures.every((node) => node.layers.mask === 1 << studioProbeLayer))
  const cameraRay = new T.Raycaster()
  const probeRay = new T.Raycaster()
  probeRay.layers.enable(studioProbeLayer)
  for (const preset of studioStyles) {
    studio.update(0, settings({ preset }))
    group.updateMatrixWorld(true)
    const visible = group.children.filter((node) => node instanceof T.Mesh && node.material.visible)
    for (const light of fixtures) {
      const direction = light.position.lengthSq()
        ? light.position.clone().sub(origin).normalize()
        : new T.Vector3(0.04, 1, 0.03).normalize()
      probeRay.set(origin, direction)
      const reflected = probeRay.intersectObjects(visible, false)[0]
      assert.equal(reflected.object, light)
      for (const eye of [origin, new T.Vector3(0, -1, 0)]) {
        cameraRay.set(eye, direction)
        const direct = cameraRay.intersectObjects(visible, false)[0]
        assert.ok(direct && !direct.object.userData.studioLamp)
        assert.ok(direct.distance > reflected.distance && direct.distance < 48)
      }
    }
  }
  studio.dispose()
})

test('moving the key changes actual light directions without reloading the district', async () => {
  const noise = new T.Texture()
  const sky = new Atmosphere(new T.Scene(), noise, false)
  const world = new District(settings(), sky, 4)
  await world.ready
  const d = new Dynamics('studio')
  const sources: T.PointLight[] = []
  world.root.traverse((node) => {
    if (node instanceof T.PointLight) sources.push(node)
  })
  assert.equal(sources.length, 4)
  for (const angle of [-90, 0, 90, 180]) {
    const env = settings({ preset: 'split', angle })
    const photo = studioPhotometry(env)
    sky.set(env)
    world.step(d, env)
    world.root.updateMatrixWorld()
    for (const { source } of photo.panels) {
      const target = new T.Vector3(source.x, source.y, source.z)
      const light = sources.find((node) => node.position.distanceTo(target) < 1e-6)
      assert.ok(light)
      near(light.intensity, source.power * env.intensity)
      assert.equal(light.color.getHex(), source.color)
      const aim = target.sub(origin).normalize()
      if (source === photo.key) near(sky.sunDirection.dot(aim), 1)
      if (source === photo.rim) near(sky.rim.position.dot(aim), 1)
    }
    near(sky.sun.shadow.radius, photo.shadowRadius)
  }
  sky.set(parkedOptions(newScene('coast')))
  near(sky.sun.shadow.radius, 1.55)
  world.dispose()
  sky.dispose()
  noise.dispose()
})

test('the studio uses the full floor, with a true reflection off switch independent of road wetness', async (t) => {
  t.mock.method(T.TextureLoader.prototype, 'loadAsync', async () => new T.Texture())
  const noise = new T.Texture()
  const pavement = new Pavement(noise, 4)
  await pavement.ready
  const floor = settings({ floor: 0 })
  floor.wetness = 1
  pavement.configure(floor)
  assert.equal(pavement.reflective, false)
  const geometry = pavement.surface.geometry
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox!
  assert.ok(bounds.min.z < -14 && bounds.max.z > 14 && bounds.min.x < -14 && bounds.max.x > 14)
  const satin = pavement.surface.material as T.MeshStandardMaterial
  near(satin.roughness, studioFloor({ floor: 0 }).roughness)
  pavement.configure(settings({ floor: 1 }))
  assert.equal(pavement.reflective, true)
  assert.equal(pavement.surface.material, satin)
  near(satin.roughness, studioFloor({ floor: 1 }).roughness)
  pavement.configure({ ...parkedOptions(newScene('coast')), wetness: 0 })
  assert.equal(pavement.reflective, false)
  assert.equal(pavement.surface.material, pavement.material)
  pavement.dispose()
  noise.dispose()
})
