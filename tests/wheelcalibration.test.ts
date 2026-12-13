import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { assessWheels, scanWheels } from '../src/engine/wheelCalibration'
import { wheelCalibrationSchema, wheelCapabilities, compatibleWheels } from '../src/studio/wheelCalibration'
import { Vehicle } from '../src/engine/surfaces'
import { rigWheels } from '../src/engine/wheels'
import type { Prints } from '../src/engine/print'
import type { Car } from '../src/studio/types'

const body = ['Metallic body']
const length = 4.56
const requested = { style: 'five', finish: 'matte', color: '#ee3311' } as const
function close(a: number, b: number, tolerance = 0.001) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`)
}
function glb({
  mode = 'full',
  pose = false,
  raw = false,
  missing = false,
}: {
  mode?: 'full' | 'paint' | 'merged' | 'boxes'
  pose?: boolean
  raw?: boolean
  missing?: boolean
} = {}) {
  const scene = new T.Group(),
    model = new T.Group()
  scene.add(model)
  const material = (name: string) => new T.MeshStandardMaterial({ name })
  const shell = new T.Mesh(new T.BoxGeometry(length, 0.86, 1.84), material(body[0]))
  shell.position.y = 1
  model.add(shell)
  const rubber: T.BufferGeometry[] = [],
    faces: T.BufferGeometry[] = [],
    brakes: T.BufferGeometry[] = []
  for (let i = 0; i < (missing ? 3 : 4); i++) {
    const left = i % 2 === 0,
      front = i < 2,
      side = left ? 1 : -1
    const x = front ? -1.372 : 1.352,
      r = front ? 0.338 : 0.356,
      z = (front ? 0.787 : 0.795) * side
    const bead = mode === 'paint' ? 0.188 : 0.251
    const profile = [
      [bead, -0.093],
      [r - 0.032, -0.12],
      [r, -0.09],
      [r, 0.09],
      [r - 0.032, 0.12],
      [bead, 0.093],
      [bead, -0.093],
    ]
    const tyre =
      mode === 'boxes'
        ? new T.BoxGeometry(r * 2, 0.24, r * 2, 12, 2, 12)
        : new T.LatheGeometry(
            profile.map(([x, y]) => new T.Vector2(x, y)),
            48,
          )
    const rim = new T.CylinderGeometry(0.255, 0.255, 0.217, 48)
    const brake = new T.BoxGeometry(0.06, 0.1, 0.028).translate(-0.16, 0.01, side * 0.07)
    const rot = new T.Matrix4().makeRotationFromEuler(
      new T.Euler(pose ? side * 0.035 : 0, pose && front ? 0.086 : 0, 0, 'YXZ'),
    )
    for (const g of [tyre, rim])
      g.rotateX(Math.PI / 2)
        .applyMatrix4(rot)
        .translate(x, r, z)
    brake.applyMatrix4(rot).translate(x, r, z)
    rubber.push(tyre)
    faces.push(rim)
    brakes.push(brake)
  }
  function add(parts: T.BufferGeometry[], name: string, metalness: number) {
    const g = mergeGeometries(parts)
    const m = material(name)
    m.metalness = metalness
    const mesh = new T.Mesh(raw ? g.toNonIndexed() : g, m)
    mesh.name = name
    model.add(mesh)
    return mesh
  }
  const tyres = add(rubber, 'Rubber road', 0.05)
  const alloys = add(faces, mode === 'merged' ? 'Rubber road' : 'Alloy spokes', 0.78)
  add(brakes, 'Brake caliper', 0.4)
  if (raw) {
    model.rotation.y = Math.PI / 2
    model.position.set(200, -640, 381)
    model.scale.setScalar(1000)
  }
  const source = scanWheels(scene)
  const rotation = raw ? -90 : 0
  const calibration = assessWheels(source, rotation, length, body)
  const car: Car = {
    id: 'private-glb',
    model: 'Test',
    make: 'Test',
    series: 'Import',
    triangles: 5500,
    source: 'blob:local',
    width: (source.width * length) / 4.7,
    height: (source.height * length) / 4.7,
    body,
    rotation,
    length,
    wheelCalibration: calibration,
    credit: { author: '', title: '', license: '', source: '' },
  }
  return { scene, source, car, shell, model, tyres, alloys, calibration }
}

test('Real four-corner fit in millimetre and metre frames, steering, mirrored camber and staggered radii', () => {
  for (const raw of [false, true]) {
    const { source, car, calibration: c } = glb({ raw, pose: true })
    assert.equal(c.mode, 'styles')
    assert.ok(c.confidence >= 0.85)
    assert.deepEqual(c.tyres, ['Rubber road'])
    assert.deepEqual(c.rims, ['Alloy spokes'])
    assert.ok(wheelCalibrationSchema.safeParse(c).success)
    assert.equal(source.hubs.length, 4)
    for (const [i, h] of c.hubs.entries()) {
      close(h.x, i < 2 ? -1.372 : 1.352)
      // The inner tread edge touches the floor first on a cambered car.
      const lift = 0.338 * (Math.cos(0.035) - 1) + 0.09 * Math.sin(0.035)
      close(h.y, (i < 2 ? 0.338 : 0.356) + lift)
      close(h.radius, i < 2 ? 0.338 : 0.356)
      close(h.width, 0.24)
      close(h.yaw, i < 2 ? 0.086 : 0)
      close(h.camber, i % 2 ? -0.035 : 0.035)
      close(h.bead, 0.255)
      close(h.depth, 0.1085)
      assert.ok(source.hubs[i].trace.length > 300 && source.hubs[i].trace.length < 20000)
    }
    const reverse = assessWheels(source, car.rotation! + 180, length, body)
    close(reverse.hubs[0].x, -1.352)
    close(reverse.hubs[0].z, 0.795)
    close(reverse.hubs[0].camber, 0.035)
    assert.equal(assessWheels(source, car.rotation! + 90, length, body).reason, 'alignment')
    assert.equal(assessWheels(source, car.rotation!, NaN, body).reason, 'dimensions')
    close(assessWheels(source, car.rotation!, length * 1.2, body).hubs[0].radius, 0.338 * 1.2)
  }
})

test('Independent front and rear corrections are symmetric, reversible and survive project round trips', () => {
  const { source, car, calibration: auto } = glb()
  const adjustment = { front: { x: 2, y: 3, z: 5, radius: 4, bead: 2, depth: -2 }, rear: { x: -4 } }
  const edited = assessWheels(source, 0, length, body, adjustment)
  assert.equal(edited.mode, 'styles')
  close(edited.hubs[0].x, -1.37)
  close(edited.hubs[0].z, 0.792)
  close(edited.hubs[1].z, -0.792)
  close(edited.hubs[0].radius, 0.342)
  close(edited.hubs[1].y, 0.341)
  close(edited.hubs[0].bead, 0.257)
  close(edited.hubs[0].depth, 0.1065)
  close(edited.hubs[2].x, 1.348)
  close(edited.hubs[2].radius, 0.356)
  assert.deepEqual(wheelCalibrationSchema.parse(JSON.parse(JSON.stringify(edited))), edited)
  assert.deepEqual(assessWheels(source, 0, length, body), auto)
  assert.equal(assessWheels(source, 0, length, body, { disabled: true }).mode, 'locked')
  assert.ok(!wheelCalibrationSchema.safeParse({ ...edited, hubs: edited.hubs.slice(0, 3) }).success)
  assert.ok(!wheelCalibrationSchema.safeParse({ ...edited, confidence: 0.3 }).success)
  assert.ok(!wheelCalibrationSchema.safeParse({ ...edited, adjustment: { front: { x: 100 } } }).success)
  assert.deepEqual(compatibleWheels(car, requested), requested)
})

test('Merged rubber, uncertain bead, body conflicts and false wheel boxes never force a kit', () => {
  const { car, calibration: c } = glb({ mode: 'merged' })
  assert.equal(c.mode, 'spin')
  assert.equal(compatibleWheels(car, requested), undefined)
  const paint = glb({ mode: 'paint' })
  assert.equal(paint.calibration.mode, 'color')
  assert.deepEqual(compatibleWheels(paint.car, requested), { ...requested, style: 'stock' })
  assert.equal(assessWheels(paint.source, 0, length, [...body, 'Alloy spokes']).reason, 'body')
  for (const fixture of [glb({ missing: true }), glb({ mode: 'boxes' })]) {
    assert.equal(fixture.calibration.mode, 'locked')
    assert.equal(wheelCapabilities(fixture.car).animate, false)
  }
  assert.equal(assessWheels(scanWheels(new T.Group()), 0, length, body).mode, 'locked')
  const legacy = { ...car, wheelCalibration: undefined }
  assert.equal(wheelCapabilities(legacy).styles, false)
  assert.equal(wheelCapabilities({ ...legacy, source: undefined }).styles, true)
  assert.equal(compatibleWheels(legacy, requested), undefined)
})

test('An imported kit reuses rubber, recolours only spokes, and restores original geometry and picking without a fetch', async (t) => {
  const { scene, car, shell, tyres, alloys } = glb({ raw: true })
  const get = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('no sidecar for user GLBs')
  })
  const v = new Vehicle(scene, car, {} as Prints)
  const original = tyres.geometry,
    picks = [...v.meshes]
  await v.prepareWheels(requested)
  assert.ok(v.wheelRig)
  v.wheelRig.apply({ ...requested, style: 'stock' })
  const wheel = scene.getObjectByName('wheel-0')!
  const coloured = wheel.children.find(
    (m) => (m as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material.name === 'rim-alloy',
  ) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  assert.equal(coloured.material.color.getHexString(), 'ee3311')
  assert.equal(coloured.geometry.getAttribute('position'), alloys.geometry.getAttribute('position'))
  v.wheelRig.apply(requested)
  assert.equal(coloured.visible, false)
  const rolling = wheel.children.find((m) => (m as T.Mesh).material === tyres.material) as T.Mesh
  assert.ok(rolling?.visible)
  assert.equal(rolling.geometry.getAttribute('position'), original.getAttribute('position'))
  assert.equal(rolling.geometry.index!.count, original.getAttribute('position').count / 4)
  const kit = scene.getObjectByName('rim-five') as T.Mesh
  assert.ok(v.meshes.includes(kit))
  close(kit.scale.x, 0.255)
  assert.deepEqual(v.nodes, [shell])
  assert.equal(shell.visible, true)
  v.wheelRig.apply()
  assert.ok(tyres.visible && alloys.visible)
  assert.equal(tyres.geometry, original)
  assert.deepEqual(v.meshes, picks)
  assert.equal(scene.getObjectByName('wheel-rig'), undefined)
  assert.equal(get.mock.callCount(), 0)
  v.dispose()
})

test('Only the front axle steers, brakes do not spin, a rolling-only model rejects kit overrides', async () => {
  const { scene, car } = glb({ mode: 'merged' })
  const v = new Vehicle(scene, car, {} as Prints)
  const rig = await rigWheels(v)
  rig.apply(requested)
  rig.update(-1.35, 0.24)
  for (let i = 0; i < 4; i++) {
    const roller = scene.getObjectByName('wheel-' + i)!,
      brake = scene.getObjectByName('caliper-' + i)!
    assert.ok(roller.children.length >= 2 && brake.children.length === 1)
    close(roller.rotation.y, i < 2 ? 0.24 : 0)
    close(brake.rotation.y, roller.rotation.y)
    close(brake.rotation.z, 0)
    close(roller.rotation.z, -1.35 / (i < 2 ? 0.338 : 0.356))
  }
  assert.equal(scene.getObjectByName('rim-five'), undefined)
  v.dispose()
})

test('A stale or forged project cannot move meshes with a substituted calibration', async () => {
  const { scene, car, tyres } = glb()
  car.wheelCalibration!.hubs[0].x += 0.2
  const v = new Vehicle(scene, car, {} as Prints)
  const rig = await rigWheels(v)
  rig.apply(requested)
  rig.update(10, 0.3)
  assert.equal(scene.getObjectByName('wheel-rig'), undefined)
  assert.ok(tyres.visible)
  v.dispose()
})

test('Third axles, instanced meshes and excess vertices fall back without modifying the source', () => {
  const { scene, model } = glb()
  const extra = new T.Mesh(
    new T.CylinderGeometry(0.32, 0.32, 0.2, 32).rotateX(Math.PI / 2),
    new T.MeshStandardMaterial({ name: 'Tyre rear' }),
  )
  extra.position.set(0.1, 0.32, 0.782)
  model.add(extra)
  assert.equal(assessWheels(scanWheels(scene), 0, length, body).reason, 'geometry')
  extra.removeFromParent()
  const instanced = new T.InstancedMesh(extra.geometry, extra.material, 1)
  model.add(instanced)
  assert.equal(assessWheels(scanWheels(scene), 0, length, body).reason, 'unsupported')
  assert.equal(model.children.at(-1), instanced)
  instanced.removeFromParent()
  // Duplicate coordinates in an unreferenced shared vertex range are ignored.
  const mesh = model.children[1] as T.Mesh
  const attr = mesh.geometry.getAttribute('position')
  const large = new Float32Array(attr.count * 3 + 45000 * 3)
  large.set(attr.array)
  for (let i = attr.count; i < attr.count + 45000; i++) large[i * 3] = i / 45000
  mesh.geometry.setAttribute('position', new T.BufferAttribute(large, 3))
  assert.equal(assessWheels(scanWheels(scene), 0, length, body).mode, 'styles')
})

test('A deep inboard barrel cannot pull a replacement wheel behind the outboard sidewall', () => {
  const { scene, model } = glb()
  for (const side of [1, -1])
    for (const front of [true, false]) {
      const barrel = new T.Mesh(
        new T.CylinderGeometry(0.278, 0.278, 0.112, 48).rotateX(Math.PI / 2),
        new T.MeshStandardMaterial({ name: 'Alloy barrel', metalness: 0.75 }),
      )
      barrel.position.set(front ? -1.372 : 1.352, front ? 0.338 : 0.356, side * (front ? 0.787 : 0.795))
      model.add(barrel)
    }
  const fit = assessWheels(scanWheels(scene), 0, length, body)
  assert.equal(fit.mode, 'styles')
  for (const h of fit.hubs) {
    assert.ok(h.depth > 0.105 && h.depth < 0.13, 'the visible alloy lip sets depth')
    assert.ok(h.bead < 0.265 && h.bead > 0.246, 'the sidewall aperture limits widening')
  }
})
