import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'fflate'
import * as T from 'three'
import axles from '../src/data/axles.json'
import cars from '../src/data/cars.json'
import { fitRim } from '../src/engine/rims/fit'
import { createRim } from '../src/engine/rims/geometry'
import type { Prints } from '../src/engine/print'
import { Vehicle } from '../src/engine/surfaces'
import { rigWheels } from '../src/engine/wheels'
import { projectTemplate } from '../src/studio/layout'
import { wheelStyles, type WheelSpec } from '../src/studio/types'

test('every built-in rim has a bead seat inside the measured tyre diameter', () => {
  for (const car of cars) {
    const axle = axles[car.id as keyof typeof axles]
    for (const rear of [false, true]) {
      const radius = (rear ? axle.rear : axle.front)[3]
      const fit = fitRim(car.id, rear, 0.25)
      assert.ok(fit.radius > radius * 0.5 && fit.radius * 1.034 < radius * 0.94, car.id)
      assert.ok(fit.depth > 0 && fit.depth < 0.19, car.id)
    }
  }
  assert.ok(fitRim('aventador', true, 0.33).radius > fitRim('aventador', false, 0.33).radius)
})

test('the five designs have distinct open spoke patterns, machined backs and coloured brake assemblies', () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1))
  const expected = { five: 5, split: 10, mesh: 20, aero: 10, rally: 16 }
  for (const style of wheelStyles) {
    if (style === 'stock') continue
    const kit = createRim(style)
    assert.equal(kit.face.hasAttribute('color'), false)
    assert.equal(kit.caliper.getAttribute('color').itemSize, 3)
    assert.equal(kit.trim.getAttribute('color').itemSize, 3)
    for (const g of Object.values(kit)) {
      assert.ok(g.index && g.index.count >= 200)
      assert.ok(g.getAttribute('position').array.every(Number.isFinite))
      const n = g.getAttribute('normal')
      for (let i = 0; i < n.count; i++)
        assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.99, style + ' ' + g.name + ' normal ' + i)
      g.computeBoundingBox()
    }
    assert.ok(kit.face.boundingBox!.max.z - kit.face.boundingBox!.min.z > 0.24)
    assert.ok(kit.trim.boundingBox!.min.z < -0.7)
    const face = new T.Mesh(kit.face, new T.MeshBasicMaterial())
    const samples = Array.from({ length: 240 }, (_, i) => {
      const angle = ((i + 0.3) * Math.PI) / 120
      ray.ray.origin.set(0.78 * Math.cos(angle), 0.78 * Math.sin(angle), 1)
      return ray.intersectObject(face).length > 0
    })
    const count = samples.filter(
      (hit, i) => hit && !samples[(i + samples.length - 1) % samples.length],
    ).length
    assert.equal(count, expected[style], style + ' spokes')
    face.material.dispose()
    for (const g of Object.values(kit)) g.dispose()
  }
})

// Small synthetic version of a GLB that welds tyres and faces into one
// primitive. Keep this test offline even when R2 media is absent in CI.
function fixture(t: TestContext, imported = false) {
  const project = projectTemplate(true)
  project.carId = 'supra'
  const root = new T.Group()
  const body = new T.Mesh(
    new T.BoxGeometry(3, 1, 1),
    new T.MeshStandardMaterial({ name: 'paint__1__body' }),
  )
  root.add(body)
  const hubs = [
    [-1, 0.3, 0.8],
    [-1, 0.3, -0.8],
    [1, 0.3, 0.8],
    [1, 0.3, -0.8],
  ].map((h) => [...h, 0.3, 0, 0, 0.3])
  const xyz: number[] = [],
    mask: number[] = []
  for (const [i, [x, y, z]] of hubs.entries()) {
    const side = z + Math.sign(z) * 0.15
    xyz.push(x + 0.24, y, side, x + 0.3, y, side, x + 0.25, y + 0.06, side)
    xyz.push(x + 0.04, y, side, x + 0.18, y, side, x + 0.08, y + 0.06, side)
    mask.push(i + 1, i + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const index = Array.from({ length: xyz.length / 3 }, (_, i) => i)
  g.setIndex(index)
  g.computeVertexNormals()
  const original = new T.Mesh(g, new T.MeshStandardMaterial({ name: 'rim__23__combined' }))
  root.add(original)
  const info = cars.find((c) => c.id === project.carId)!
  const car = new Vehicle(
    root,
    imported ? { ...info, source: 'blob:local', body: ['paint__1__body'] } : info,
    {} as Prints,
  )
  const hash = index.reduce((n, i) => Math.imul(n ^ i, 16777619), 0)
  const key = [index.length, index.length, hash].join('/')
  const header = new TextEncoder().encode(JSON.stringify([hubs, [[key, mask.length]]]) + '\n')
  const bytes = deflateSync(Uint8Array.from([...header, ...mask]))
  const get = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, './vehicles/axles/supra.deflate')
    return new Response(new Uint8Array(bytes))
  })
  return { car, project, body, original, get }
}

test('editing preserves the tyres and paint mesh, shares topology across colours and restores OEM exactly', async (t) => {
  const { car, project, body, original, get } = fixture(t)
  const tint: WheelSpec = { style: 'stock', finish: 'matte', color: '#882244' }
  const input = original.geometry
  const originalPicks = [...car.meshes]
  await car.prepareWheels()
  await car.prepareWheels({ style: 'stock', finish: 'satin' })
  assert.equal(get.mock.callCount(), 0)
  await Promise.all([car.prepareWheels(tint), car.prepareWheels(tint)])
  assert.equal(get.mock.callCount(), 1)
  assert.equal(original.visible, true)
  car.update({ ...project, wheels: tint })
  for (let i = 0; i < 4; i++) {
    const pivot = car.group.getObjectByName('wheel-' + i)!
    const meshes = pivot.children.filter((m) => m.visible) as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >[]
    assert.equal(meshes.length, 2)
    assert.ok(meshes.some((m) => m.material === original.material))
    assert.ok(meshes.some((m) => m.material.color.getHexString() === '882244'))
    assert.ok(
      meshes.every(
        (m) =>
          m.geometry.getAttribute('position') === input.getAttribute('position') &&
          m.geometry.index!.count === 3,
      ),
    )
  }
  car.update({ ...project, wheels: { style: 'mesh', finish: 'satin' } })
  const revision = car.wheelRevision,
    finish = car.wheelFinishRevision
  const first = car.group.getObjectByName('rim-mesh') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  assert.ok(car.meshes.includes(first))
  let releases = 0
  first.geometry.addEventListener('dispose', () => releases++)
  const roughness = first.material.roughness
  car.update({ ...project, wheels: { style: 'mesh', finish: 'polished', color: '#cc7700' } })
  assert.equal(car.wheelRevision, revision)
  assert.equal(car.wheelFinishRevision, finish + 1)
  assert.equal(first, car.group.getObjectByName('rim-mesh'))
  assert.equal(first.material.color.getHexString(), 'cc7700')
  assert.ok(first.material.roughness < roughness)
  assert.deepEqual(car.nodes, [body])
  car.update(project)
  assert.equal(releases, 1)
  assert.equal(original.visible, true)
  assert.equal(original.geometry, input)
  assert.equal(car.group.getObjectByName('wheel-rig'), undefined)
  assert.deepEqual(car.meshes, originalPicks)
  await car.prepareWheels(tint)
  assert.equal(get.mock.callCount(), 1)
  car.dispose()
  assert.equal(releases, 1)
})

test('brakes steer with the front wheels while the rim and tyre roll in both directions', async (t) => {
  const { car, project, original } = fixture(t)
  const rig = await rigWheels(car)
  car.update({ ...project, wheels: { style: 'rally', finish: 'satin' } })
  for (const distance of [1.25, -0.68]) {
    rig.update(distance, 0.32)
    for (let i = 0; i < 4; i++) {
      const front = i < 2
      const wheel = car.group.getObjectByName('wheel-' + i)!
      const brake = car.group.getObjectByName('caliper-' + i)!
      assert.equal(wheel.rotation.y, front ? 0.32 : 0)
      assert.equal(brake.rotation.y, wheel.rotation.y)
      assert.equal(brake.rotation.z, 0)
      assert.equal(wheel.rotation.z, distance / 0.3)
      assert.ok(wheel.getObjectByName('rim-rally'))
      assert.ok(brake.getObjectByName('rim-caliper'))
    }
  }
  car.update(project)
  assert.ok(car.group.getObjectByName('wheel-rig'))
  rig.dispose()
  assert.equal(original.visible, true)
  assert.equal(car.group.getObjectByName('wheel-rig'), undefined)
  car.dispose()
})

test('user GLBs never use a built-in tyre mask', async (t) => {
  const { car, get } = fixture(t, true)
  await car.prepareWheels({ style: 'five', finish: 'polished' })
  const rig = await rigWheels(car)
  assert.equal(get.mock.callCount(), 0)
  rig.dispose()
  car.dispose()
})

test('disposing a vehicle cancels a pending custom wheel import', async (t) => {
  const { car, get } = fixture(t)
  const pending = car.prepareWheels({ style: 'aero', finish: 'satin' })
  car.dispose()
  await pending
  assert.equal(get.mock.callCount(), 0)
  assert.equal(car.wheelRig, undefined)
})
