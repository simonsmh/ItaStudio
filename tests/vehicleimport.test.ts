import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { BoxGeometry, BufferAttribute, Group, Mesh, MeshPhysicalMaterial } from 'three'
import { inspectGeometry, dimensions, suggestedLength } from '../src/engine/modelInspection'
import {
  directions,
  hubMarker,
  orientedProjection,
  paintProjection,
  pickMaterial,
  type ProjectionSet,
  type Triple,
} from '../src/engine/modelPreview'
import { carFromModel, inspectCar } from '../src/studio/files'

function part(
  group: Group,
  name: string,
  position: Triple = [0, 0.8, 0],
  size: Triple = [4.5, 1.6, 2],
  node = '',
) {
  const material = new MeshPhysicalMaterial({ name })
  const mesh = new Mesh(new BoxGeometry(...size), material)
  mesh.position.set(...position)
  mesh.name = node
  group.add(mesh)
  return mesh
}
function sedan() {
  const g = new Group()
  part(g, 'BodyPaint')
  part(g, 'Glass_Windshield', [0, 1.6, 0], [1, 0.5, 1.8])
  part(g, '前大灯', [-2.2, 0.66, 0.5], [0.25, 0.24, 0.5])
  part(g, 'RearPlate', [2.26, 0.78, 0], [0.1, 0.2, 0.5], 'Rear License Plate')
  part(g, 'Rubber_Tyre', [-1.5, 0.3, 1], [0.6, 0.6, 0.18])
  part(g, 'Light Grey Leather', [0.5, 0.6, 0], [0.4, 0.4, 0.5])
  part(g, 'Mirror', [0.2, 1.3, 1], [0.25, 0.16, 0.2])
  return g
}
const close = (value: number, expected: number) =>
  assert.ok(Math.abs(value - expected) < 0.00001, value + ' vs ' + expected)

test('geometry and direction use full world transforms and distinguish paint from protected and trim parts', async () => {
  const g = sedan()
  g.position.set(8, 2, -9)
  g.scale.setScalar(100)
  g.rotation.y = Math.PI / 2
  const info = await inspectGeometry(g)
  assert.equal(info.meshes, 7)
  assert.equal(info.vertices, 7 * 24)
  assert.equal(info.triangles, 7 * 12)
  assert.deepEqual(info.heading, { angle: -90, method: 'parts' })
  assert.deepEqual(info.estimate, { length: 4.635, unit: 'cm' })
  const face = dimensions(info.size, info.heading.angle, 4.635)
  close(face.width, 2.1)
  close(face.height, 1.85)
  assert.deepEqual(
    info.materials.filter((m) => m.recommend).map((m) => m.name),
    ['BodyPaint'],
  )
  const material = (name: string) => info.materials.find((m) => m.name === name)!
  for (const name of ['Glass_Windshield', '前大灯', 'RearPlate', 'Rubber_Tyre', 'Mirror'])
    assert.ok(material(name).blocked, name)
  assert.equal(material('Light Grey Leather').role, 'interior')
  assert.ok(!material('Light Grey Leather').blocked)
  assert.equal(info.partial, false)
  const side = orientedProjection(info.projections, -90, 'left')
  assert.equal(pickMaterial(side, 0.5, 0.55), material('BodyPaint').id)
  assert.equal(pickMaterial(side, 0.5, 0.06), material('Glass_Windshield').id)
  assert.equal(pickMaterial(side, -0.01, 0.5), 0)
  const pixels = new Uint8ClampedArray(side.width * side.height * 4)
  const roles = [] as ('paint' | 'focus')[]
  roles[material('BodyPaint').id] = 'paint'
  paintProjection(side, roles, pixels)
  const i = 4 * (Math.floor(side.height * 0.55) * side.width + Math.floor(side.width * 0.5))
  assert.ok(pixels[i + 2] > pixels[i + 1])
  roles[material('BodyPaint').id] = 'focus'
  paintProjection(side, roles, pixels)
  assert.ok(pixels[i] > pixels[i + 2])
})

test('shared material keys never let a paint recommendation cover a window or wheel', async () => {
  const g = new Group()
  part(g, 'Paint')
  part(g, 'Paint', [0, 1.8, 0], [1, 0.4, 1.8], 'SideWindow')
  part(g, 'Panel', [1, 0.4, 0.6], [0.3, 0.3, 0.3]).material.transmission = 0.95
  const { materials } = await inspectGeometry(g)
  const selection = materials.find((m) => m.name === 'Paint')!
  assert.equal(selection.meshes, 2)
  assert.ok(selection.duplicate)
  assert.equal(selection.role, 'mixed')
  assert.ok(materials.every((m) => m.blocked && !m.recommend))
})

test('a geometry-only shell remains a labelled suggestion, never a confident direction guess', async () => {
  const g = new Group()
  part(g, 'M.004')
  part(g, 'Windows', [0, 1.6, 0], [1, 0.5, 1.8])
  const info = await inspectGeometry(g)
  assert.equal(info.heading.method, 'axis')
  assert.equal(info.materials[0].role, 'shell')
  assert.equal(info.materials[0].recommend, true)
  assert.deepEqual(suggestedLength(4607), { unit: 'mm', length: 4.607 })
  assert.deepEqual(suggestedLength(4.5), { unit: 'm', length: 4.5 })
  assert.deepEqual(suggestedLength(1), { unit: 'unknown' })
  assert.deepEqual(suggestedLength(50), { unit: 'unknown' })
})

test('UV presence alone does not establish usable mappings', async () => {
  const g = new Group()
  const add = (name: string) => part(g, name)
  add('Absent').geometry.deleteAttribute('uv')
  add('NaN').geometry.getAttribute('uv').setXY(0, NaN, 0)
  add('Flat').geometry.setAttribute('uv', new BufferAttribute(new Float32Array(48), 2))
  const collapsed = add('Partial').geometry.getAttribute('uv')
  for (let i = 0; i < 4; i++) collapsed.setXY(i, 0, 0)
  add('Outside').geometry.getAttribute('uv').setXY(0, 1.6, 1.2)
  add('Shared')
  const { materials } = await inspectGeometry(g)
  const m = (n: string) => materials.find((m) => m.name === n)!
  for (const n of ['Absent', 'NaN', 'Flat']) assert.equal(m(n).uv, false)
  assert.equal(m('Absent').uvStatus, 'absent')
  assert.equal(m('NaN').uvStatus, 'invalid')
  assert.equal(m('Flat').uvStatus, 'flat')
  assert.equal(m('Partial').uvStatus, 'partial')
  assert.equal(m('Outside').uvStatus, 'outside')
  assert.equal(m('Shared').uvStatus, 'overlap')
  assert.equal(m('Shared').uv, true)
})

test('missing geometry, bad indices and malformed GLB headers fail before a project can be changed', async () => {
  await assert.rejects(inspectGeometry(new Group()), /三维车身/)
  const group = new Group()
  const mesh = part(group, 'Body')
  mesh.geometry.index!.setX(1, 500)
  await assert.rejects(inspectGeometry(group), /索引/)
  mesh.geometry.deleteAttribute('position')
  await assert.rejects(inspectGeometry(group), /顶点/)
  await assert.rejects(inspectCar(new File(['bad'], 'bad.glb')), /GLB 2.0/)
  const header = new Uint32Array([0x46546c67, 2, 10000, 500, 0x4e4f534a])
  await assert.rejects(inspectCar(new File([header], 'Truncated.glb')), /不完整/)
})

test('five projection buffers support four yaw choices with exactly matching material picking', () => {
  const planes = {} as ProjectionSet
  directions.forEach((direction, i) => {
    planes[direction] = {
      width: 3,
      height: 2,
      pixels: Uint32Array.from([1, 2, 3, 4, 5, 6].map((n) => n + i * 10)),
    }
  })
  for (const [angle, expected] of [
    [0, [1, 13, 21, 33, 41]],
    [180, [13, 1, 33, 21, 46]],
    [-90, [33, 21, 1, 13, 44]],
    [90, [21, 33, 13, 1, 43]],
  ] as const) {
    directions.forEach((dir, j) => {
      const image = orientedProjection(planes, angle, dir)
      assert.equal(pickMaterial(image, 0, 0), expected[j], dir + ' ' + angle)
      assert.equal(image.width, dir === 'roof' && Math.abs(angle) === 90 ? 2 : 3)
    })
  }
})

test('calibrated hubs stay registered to car metres and never paint the far pair over the near wheels', () => {
  const hub = { x: -1.5, y: 0.32, z: 0.84, radius: 0.32, width: 0.23 }
  const left = hubMarker(hub, 'left', 4.8, 2, 1.6)!
  close(left.x, 0.1875)
  close(left.y, 0.8)
  close(left.ry, 0.2)
  assert.equal(left.round, true)
  assert.equal(hubMarker(hub, 'right', 4.8, 2, 1.6), undefined)
  assert.equal(hubMarker(hub, 'rear', 4.8, 2, 1.6), undefined)
  const front = hubMarker(hub, 'front', 4.8, 2, 1.6)!
  close(front.x, 0.92)
  assert.equal(front.round, false)
  const top = hubMarker(hub, 'roof', 4.8, 2, 1.6)!
  close(top.y, 0.92)
  close(top.x, left.x)
})

test('GLB inspection preserves the source bytes without serializing the temporary preview', async (t) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'FileReader')
  class Reader {
    result?: string
    onload?: () => void
    async readAsDataURL(blob: Blob) {
      this.result =
        'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64')
      this.onload?.()
    }
  }
  Object.defineProperty(globalThis, 'FileReader', { value: Reader, configurable: true })
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'FileReader', before)
    else Reflect.deleteProperty(globalThis, 'FileReader')
  })
  // Keep plain CI independent of the optional R2 library. With local media,
  // also exercise a real Meshopt car through the same public import API.
  const doc = new Document()
  const scene = doc.createScene(),
    data = doc.createBuffer()
  for (const [name, x] of [
    ['paint', 0],
    ['Glass', 1],
  ] as const) {
    const geometry = new BoxGeometry(4.2 - x * 3, 1.5, 1.8).toNonIndexed()
    const pos = doc
      .createAccessor()
      .setType('VEC3')
      .setBuffer(data)
      .setArray(new Float32Array(geometry.getAttribute('position').array))
    const primitive = doc
      .createPrimitive()
      .setAttribute('POSITION', pos)
      .setMaterial(doc.createMaterial(name))
    scene.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)))
  }
  const files = [
    { name: 'Fixture', length: 4.2, original: Buffer.from(await new NodeIO().writeBinary(doc)) },
  ]
  const path = 'public/vehicles/ae86.glb'
  if (existsSync(path)) files.push({ name: 'AE86', length: 4.205, original: readFileSync(path) })
  for (const { name, length, original } of files) {
    const info = await inspectCar(new File([new Uint8Array(original)], name + '.glb'))
    assert.equal(info.name, name)
    assert.equal(info.heading.angle, 0)
    assert.equal(info.estimate.length, length)
    const paint = info.materials.filter((m) => m.recommend).map((m) => m.name)
    assert.ok(paint.length > 0)
    const car = carFromModel(info, name, 4.2, 0, paint, 'Toyota')
    assert.equal(car.make, 'Toyota')
    assert.equal(car.triangles, info.triangles)
    assert.deepEqual(Buffer.from(car.source!.split(',')[1], 'base64'), original)
    assert.ok(!('projections' in car) && !('wheelSource' in car))
    const blocked = info.materials.find((m) => m.blocked)!
    assert.throws(() => carFromModel(info, name, 4.2, 0, [blocked.name]), /车身钣金/)
    assert.throws(() => carFromModel(info, name, 4.2, 45, paint), /车头朝向/)
    assert.throws(() => carFromModel(info, name, 0, 0, paint), /车长范围/)
  }
})
