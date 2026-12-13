import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { paintEffects, setPaintEffect, type PaintEffect } from '../src/engine/paintEffect'
import type { Prints } from '../src/engine/print'
import { Arena, SceneBuffer } from '../src/engine/roads/cpu/mesh'
import type { ThreadApi } from '../src/engine/roads/cpu/passes'
import { frameFloats } from '../src/engine/roads/cpu/quality'
import type { District } from '../src/engine/roads/world'
import { Vehicle } from '../src/engine/surfaces'
import type { Car, Paint, Project } from '../src/studio/types'

const prints = { textures: {} } as Prints
function panel() {
  const group = new T.Group()
  const door = new T.Mesh(new T.PlaneGeometry(1.5, 0.8), new T.MeshStandardMaterial({ name: 'paint' }))
  door.position.set(0, 0.62, 0.82)
  group.add(door)
  return new Vehicle(group, { id: 'test', length: 4.54 } as Car, prints)
}

function project(paintEffect?: PaintEffect, finish: Paint['finish'] = 'gloss') {
  return {
    carId: 'test',
    paint: { paintEffect, base: '#586789', metal: 0.24, coat: 0.86, finish },
    scene: { weather: 'sun', intensity: 1 },
  } as Project
}

test('Pigment is independent of surface finish, water, shader and texture allocation', () => {
  const vehicle = panel()
  for (const finish of ['gloss', 'satin', 'matte'] as const) {
    vehicle.update(project(undefined, finish))
    const { paint, pigment } = vehicle
    const properties = () => [
      paint.roughness,
      paint.metalness,
      paint.clearcoat,
      paint.clearcoatRoughness,
      paint.color.getHex(),
      paint.version,
      paint.customProgramCacheKey(),
    ]
    const original = properties()
    assert.equal(pigment[0], 0)
    for (const [id, effect] of paintEffects.entries()) {
      vehicle.update(project(effect, finish))
      assert.equal(pigment[0], id)
      assert.deepEqual(properties(), original)
      assert.equal(vehicle.params.panelWater.value, null)
    }
  }
  vehicle.setPaintQuality('low')
  vehicle.update(project('carbon'))
  assert.equal(vehicle.params.pigment.value[3], 0)
  vehicle.setPaintQuality('ultra')
  assert.equal(vehicle.params.pigment.value[3], 2)
  assert.equal(vehicle.params.pigment.value.buffer, vehicle.pigment.buffer)
  vehicle.dispose()
})

test('Interference stops remain chromatic on black and white, stable near neutral and follow saturated bases', () => {
  const pack = (hex: number) => {
    const p = new Float32Array(10)
    setPaintEffect(p, 'chameleon', new T.Color(hex), 2, -1)
    assert.deepEqual([...p.slice(0, 3)], [3, 1, 0])
    assert.ok(p.slice(4).every((v) => v >= 0 && v <= 1))
    return p.slice(4)
  }
  for (const base of [0, 0x888888, 0xffffff]) {
    const [r, g, b, r2, g2, b2] = pack(base)
    assert.ok(b > r && r > g && g2 > b2 && b2 > r2)
  }
  const neutral = pack(0x888888)
  assert.ok(pack(0x888889).every((v, i) => Math.abs(v - neutral[i]) < 0.04))
  assert.notDeepEqual(pack(0xe60529), pack(0x1247ff))
})

// A 4 cm patch of a real paintable panel. The same raster calls are used
// by export and by a parked camera editing a partially transparent sticker.
function rig(parallel = false) {
  const name = parallel ? 'parallel' : 'drive'
  const module = new WebAssembly.Module(
    readFileSync(new URL('../public/roads/cpu/v2/' + name + '.wasm', import.meta.url)),
  )
  const imports = parallel
    ? { env: { memory: new WebAssembly.Memory({ initial: 64, maximum: 16384, shared: true }) } }
    : undefined
  const api = new WebAssembly.Instance(module, imports).exports as unknown as ThreadApi
  const arena = new Arena(api)
  if (parallel) api.__wasm_init_tls(arena.allocate(api.__tls_size.value))
  const car = panel()
  const scene = new SceneBuffer(arena, { root: new T.Group() } as District, car, 1)
  const w = 96,
    h = 64,
    count = w * h
  const params = arena.allocate(frameFloats * 4)
  const depth = arena.allocate(count * 40),
    pixels = arena.allocate(count * 4)
  const map = arena.allocate(16 * 16 * 4),
    cache = arena.allocate(count * 56)
  const f = new Float32Array(arena.buffer, params, frameFloats)
  f.set([0, 0.62, 1.07, 1, 0, 0, 0, 1, 0, 0, 0, -1, 0.081, 0.054, 1])
  f[19] = f[22] = 1
  f.set([4.54, 1.9, 1.44, 0, 0, 1], 26)
  f.set([0, 0.8, 0.6, 0.84, 0.76, 0.68, 2, 2, 2, 1.2, 1.3, 1.4, 0.34, 0.35, 0.42, 0.18, 0.24, 0.46], 33)
  const read = () => new Uint8Array(arena.buffer, pixels, 4 * count).slice()
  function render(effect?: PaintEffect, capture = false) {
    car.update(project(effect))
    f.set(car.pigment, 1046)
    scene.sync()
    api.state(params, scene.address, scene.count, scene.scratch[0], 0, 0, 0, 0, 0, 1, 0, 0)
    api.camera(w, h, 0, h, depth, 0)
    if (capture) api.capture(cache, count, 0, 0, h)
    api.draw()
    api.resolve(pixels)
    if (capture) api.settle(pixels)
    return read()
  }
  function texture(slot: number, rgba: number) {
    new Uint32Array(arena.buffer, map, 256).fill(rgba)
    api.texture(slot, map, 16, 16)
    if (slot === 6) f[32] = 1
  }
  function reprint() {
    assert.equal(api.reprint(pixels, 1, 0, 0, w), 1)
    return read()
  }
  return { car, f, render, texture, reprint }
}

test('Both WASM paths agree, full and low detail resolve to the same distant finish', () => {
  const serial = rig(),
    threaded = rig(true)
  const original = serial.render()
  assert.deepEqual(original, serial.render('none'))
  for (const effect of paintEffects.slice(1)) {
    const shot = serial.render(effect)
    assert.notDeepEqual(shot, original)
    assert.deepEqual(threaded.render(effect), shot)
    assert.deepEqual(serial.render(effect), shot)
  }
  for (const effect of ['metallic', 'orangePeel', 'carbon'] as const) {
    serial.f.set([0.081, 0.054], 12)
    serial.car.setPaintQuality('low')
    const quick = serial.render(effect)
    serial.car.setPaintQuality('ultra')
    assert.notDeepEqual(serial.render(effect), quick)
    serial.f.set([3.36, 2.24], 12)
    const far = serial.render(effect)
    serial.car.setPaintQuality('low')
    assert.deepEqual(serial.render(effect), far)
    if (effect === 'orangePeel') assert.deepEqual(far, serial.render())
  }
})

test('Native UV and opaque ink cover pigment, and cached translucent edits agree with full shading', () => {
  for (const slot of [0, 6]) {
    const scene = rig()
    scene.texture(slot, 0xff5789ab)
    const coated = scene.render()
    for (const effect of ['metallic', 'pearl', 'chameleon', 'carbon'] as const) {
      const next = scene.render(effect)
      assert.ok(
        next.every((v, i) => Math.abs(v - coated[i]) < 2),
        effect,
      )
    }
  }
  for (const effect of paintEffects.slice(1)) {
    const scene = rig()
    const clean = scene.render(effect, true)
    scene.texture(0, 0x9151b342)
    const cached = scene.reprint()
    assert.notDeepEqual(clean, cached)
    scene.texture(0, 0)
    assert.deepEqual(scene.reprint(), clean)
    scene.texture(0, 0x9151b342)
    const full = scene.render(effect)
    assert.ok(
      cached.every((v, i) => Math.abs(v - full[i]) < 2),
      effect,
    )
  }
})
