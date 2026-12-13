import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { Arena, SceneBuffer, type RasterApi } from '../src/engine/roads/cpu/mesh'
import {
  batchRowsFor,
  driveSide,
  lightingBudget,
  mapLimit,
  memoryLimit,
  MiB,
  printWidth,
} from '../src/engine/roads/cpu/quality'
import type { District } from '../src/engine/roads/world'
import type { Vehicle } from '../src/engine/surfaces'

test('Road presets preserve adaptive control and add true supersampled detail levels', () => {
  const expected = {
    low: [448, 1280, 1536],
    adaptive: [768, 1680, 2048],
    high: [1280, 2048, 3072],
    ultra: [1920, 2560, 4096],
  }
  for (const quality of ['low', 'adaptive', 'high', 'ultra'] as const) {
    assert.deepEqual(
      [
        driveSide(quality, false, 1920, 1, 768),
        driveSide(quality, true, 1920, 1, 768),
        printWidth(quality),
      ],
      expected[quality],
    )
  }
  assert.equal(driveSide('adaptive', false, 2560, 2, 4096), 1120)
  assert.equal(driveSide('low', false, 360, 1, 768), 360)
  assert.equal(driveSide('high', false, 1050, 1, 768), 1280)
  assert.equal(driveSide('ultra', false, 1050, 1, 768), 1920)
})

test('Detailed shadows and reflections are budgeted separately from print uploads', () => {
  assert.equal(batchRowsFor(1920, 1080, true, 400 * MiB), 1080)
  assert.equal(batchRowsFor(1920, 1080, true, 120 * MiB), 600)
  assert.equal(batchRowsFor(3840, 2160, false, 400 * MiB), 300)
  for (const sharp of [false, true]) {
    const ordinary = lightingBudget('adaptive', sharp, 512 * MiB)
    const high = lightingBudget('high', sharp, 512 * MiB)
    const ultra = lightingBudget('ultra', sharp, 512 * MiB)
    const pressure = lightingBudget('ultra', sharp, 165 * MiB)
    for (const key of ['edge', 'shadow', 'scale'] as const) {
      assert.ok(high[key] > ordinary[key])
      assert.ok(ultra[key] > high[key])
      assert.ok(pressure[key] < high[key])
    }
  }
  const side = { width: 8192, height: 2048 }
  const active = [side, side, null, undefined, { width: 8, height: 8 }]
  assert.equal(mapLimit(active, 120 * MiB, 8192, memoryLimit(8)), 8192)
  assert.equal(mapLimit(active, 120 * MiB, 4096, memoryLimit(8)), 4096)
  assert.equal(mapLimit(active, 120 * MiB, 8192, memoryLimit(2)), 4096)
  const full = Array.from({ length: 7 }, () => ({ width: 8192, height: 8192 }))
  assert.equal(mapLimit(full, 120 * MiB, 8192, memoryLimit(8)), 4096)
  assert.ok(mapLimit(full, 220 * MiB, 8192, memoryLimit(2)) <= 512)
})

test('A mounted rig keeps world geometry resident through rim swaps and material edits', () => {
  const binary = new WebAssembly.Module(
    readFileSync(new URL('../public/roads/cpu/v2/drive.wasm', import.meta.url)),
  )
  const api = new WebAssembly.Instance(binary).exports as unknown as RasterApi
  const arena = new Arena(api)
  const paint = new T.MeshPhysicalMaterial()
  const group = new T.Group()
  group.add(new T.Mesh(new T.BoxGeometry(), paint))
  const root = new T.Group()
  root.add(new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial()))
  const car = { group, paint, wheelRevision: 0, wheelFinishRevision: 0 } as Vehicle
  const original = new SceneBuffer(arena, { root } as District, car, 1)
  const rig = new T.Group(),
    pivot = new T.Group(),
    detail = new T.Group()
  rig.name = 'wheel-rig'
  pivot.name = 'wheel-1'
  rig.add(pivot)
  pivot.add(detail)
  group.add(rig)
  car.wheelRevision++
  assert.equal(original.matches(car), false, 'mounting splits formerly shared vehicle geometry')
  const g = new T.PlaneGeometry()
  g.setAttribute('color', new T.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1], 3))
  const m = new T.MeshStandardMaterial({ vertexColors: true })
  detail.add(new T.Mesh(g, m))
  const scene = new SceneBuffer(arena, { root } as District, car, 1)
  const stride = 44,
    wheel = 2 * stride
  const words = () => new Uint32Array(arena.buffer, scene.address, stride * scene.count)
  const values = () => new Float32Array(arena.buffer, scene.address, stride * scene.count)
  scene.sync()
  assert.equal(scene.count, 3)
  const immutable = [words()[38], words()[stride + 38]]
  const wheelAddress = words()[wheel + 38]
  assert.ok(words()[wheel + 36] & 32768)
  assert.deepEqual(Array.from(new Float32Array(arena.buffer, wheelAddress + 8 * 4, 3)), [1, 0, 0])
  const initialEnd = arena.next
  m.color.setRGB(0.125, 0.5, 0.75)
  m.roughness = 0.25
  m.metalness = 0.875
  car.wheelFinishRevision++
  assert.equal(scene.syncWheels(), false)
  scene.sync()
  assert.equal(arena.next, initialEnd)
  assert.equal(words()[wheel + 38], wheelAddress)
  assert.deepEqual(Array.from(values().slice(wheel + 25, wheel + 30)), [0.125, 0.5, 0.75, 0.875, 0.25])
  arena.allocate(2 * MiB)
  detail.add(new T.Mesh(new T.BoxGeometry(), m))
  car.wheelRevision++
  assert.ok(scene.matches(car))
  assert.ok(scene.syncWheels())
  assert.equal(scene.count, 4)
  assert.ok(arena.next < initialEnd + 1024 * 32, 'discard old scratch and reuse the geometry tail')
  assert.deepEqual([words()[38], words()[stride + 38]], immutable)
  assert.equal(scene.syncWheels(), false)
  rig.removeFromParent()
  car.wheelRevision++
  assert.equal(scene.matches(car), false, 'returning to stock restores the original merged wheel geometry')
})
