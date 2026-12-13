import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { Arena, SceneBuffer, type RasterApi } from '../src/engine/roads/cpu/mesh'
import type { ThreadApi } from '../src/engine/roads/cpu/passes'
import type { District } from '../src/engine/roads/world'
import type { Vehicle } from '../src/engine/surfaces'

const width = 96,
  height = 64,
  size = width * height
const wasm = (name: string) =>
  new WebAssembly.Module(readFileSync(new URL('../public/roads/cpu/' + name + '.wasm', import.meta.url)))

function fixture(parallel = false) {
  const binary = wasm(parallel ? 'parallel' : 'drive')
  const shared = parallel
    ? new WebAssembly.Memory({ initial: 64, maximum: 16384, shared: true })
    : undefined
  const instantiate = () =>
    new WebAssembly.Instance(binary, shared ? { env: { memory: shared } } : {})
      .exports as unknown as ThreadApi
  const api = instantiate()
  const arena = new Arena(api)
  const worker = () => {
    const lane = instantiate()
    const tls = arena.allocate(lane.__tls_size.value)
    lane.__stack_pointer.value = arena.allocate(131072) + 131072
    lane.__wasm_init_tls(tls)
    return lane
  }
  const lanes: RasterApi[] = parallel ? [worker(), worker()] : [api]
  const params = arena.allocate(1034 * 4)
  const depth = arena.allocate(2 * size * 20)
  const pixels = arena.allocate(size * 4)
  const shadow = arena.allocate(height * height * 4)
  const scratch = arena.allocate(size * 4)
  const texture = (slot: number, rgba: number) => {
    const ptr = arena.allocate(16 * 16 * 4)
    new Uint32Array(arena.buffer, ptr, 256).fill(rgba)
    api.texture(slot, ptr, 16, 16)
  }
  texture(7, 0xff616161)
  const root = new T.Group(),
    group = new T.Group()
  const paint = new T.MeshPhysicalMaterial({ color: 0xe30909 })
  const f = new Float32Array(1034)
  f.set([0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 1, 1, 1])
  f[19] = 1
  f[22] = 1
  f.set([4.6, 1.9, 1.44, 0, 0, 1], 26)
  f.set([0, 1, 0, 1, 1, 1, 1, 1, 1, 0.7, 0.7, 0.7], 33)
  f[62] = f[65] = 0.33
  function prepare(withShadow = false) {
    root.updateMatrixWorld(true)
    group.updateMatrixWorld(true)
    const scene = new SceneBuffer(arena, { root } as District, { group, paint } as Vehicle, lanes.length)
    scene.sync()
    new Float32Array(arena.buffer, params, f.length).set(f)
    const data = new Float32Array(arena.buffer, depth, 2 * size * 5)
    const image = new Uint32Array(arena.buffer, pixels, size)
    lanes.forEach((lane, index) => {
      lane.state(
        params,
        scene.address,
        scene.count,
        scene.scratch[index],
        0,
        0,
        0,
        0,
        0,
        1,
        shadow,
        withShadow ? height : 0,
      )
    })
    const draw = (lane: RasterApi, first: number, rows: number, pass = 0) => {
      lane.camera(width, height, first, rows, depth + 2 * 20 * width * first, pass)
      lane.draw()
      if (pass === 0) lane.resolve(pixels + 4 * width * first)
    }
    const film = (lane: RasterApi, first: number) => {
      const ptr = pixels + 4 * width * first
      lane.film(ptr, scratch)
      lane.antialias(ptr, scratch)
    }
    const sunlight = () => {
      root.updateMatrixWorld(true)
      scene.sync()
      api.camera(height, height, 0, height, depth, 7)
      api.draw()
      api.resolve(0)
      return new Float32Array(arena.buffer, shadow, height * height)
    }
    return { lanes, data, image, draw, film, sunlight, depth, pixels }
  }
  return { api, root, group, paint, f, prepare, texture }
}

function panel(color: number, z: number) {
  const mesh = new T.Mesh(new T.PlaneGeometry(0.52, 0.52), new T.MeshBasicMaterial({ color }))
  mesh.position.set(0, 1, z)
  return mesh
}

test('CPU road renderer projects asymmetric camera offsets and resolves depth, independent of draw order', () => {
  const scene = fixture()
  scene.root.add(panel(0xff0000, -2), panel(0x0000ff, -4))
  scene.f[69] = 0.375
  scene.f[70] = -0.25
  const { image, data, draw } = scene.prepare()
  draw(scene.api, 0, height)
  const index = 24 * width + 30
  assert.ok((image[index] & 255) > 190)
  assert.ok(((image[index] >>> 16) & 255) < 50)
  assert.ok(Math.abs(data[index * 5] - 0.5) < 1e-6)
  assert.equal(data[(32 * width + 48) * 5 + 4], 0)
})

test('Wet-road camera mirrors true world geometry across y=0 and keeps the off-axis lens', () => {
  const scene = fixture()
  scene.root.add(panel(0xffffff, -4))
  scene.f[69] = 0.375
  scene.f[70] = -0.25
  const { data, draw } = scene.prepare()
  draw(scene.api, 0, height, 1)
  assert.ok(Math.abs(data[(40 * width + 30) * 5] - 0.25) < 1e-6)
  assert.equal(data[(24 * width + 30) * 5], 0)
})

test('Triangles crossing the camera near plane retain finite original-mesh barycentrics', () => {
  const scene = fixture()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.85, 1.75, -2, 0.85, 1.75, -2, 0, 0.75, 0.25], 3),
  )
  scene.root.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })))
  const { data, draw } = scene.prepare()
  draw(scene.api, 0, height)
  let covered = 0
  for (let i = 0; i < size; i++) {
    const z = data[i * 5]
    if (!z || !data[i * 5 + 4]) continue
    const b = data[i * 5 + 1] / z,
      c = data[i * 5 + 2] / z
    assert.ok(Number.isFinite(z) && z <= 1 / 0.047 + 0.001 && z >= 0.499)
    assert.ok(b >= -0.002 && c >= -0.002 && b + c <= 1.002)
    covered++
  }
  assert.ok(covered > size * 0.18)
})

test('Panel ink updates the current car and does not persist after the layer clears', () => {
  const scene = fixture()
  scene.f.set([0, 0.67, 4], 0)
  const panel = new T.Mesh(new T.PlaneGeometry(3, 0.94), scene.paint)
  panel.position.set(0, 0.67, 0.85)
  scene.group.add(panel)
  scene.texture(0, 0xff00ff00)
  const { draw, image } = scene.prepare()
  const index = 32 * width + 48
  draw(scene.api, 0, height)
  assert.ok(((image[index] >>> 8) & 255) > 120)
  assert.ok((image[index] & 255) < 70)
  scene.api.texture(0, 0, 0, 0)
  draw(scene.api, 0, height)
  assert.ok((image[index] & 255) > 110)
  assert.ok(((image[index] >>> 8) & 255) < 80)
})

test('Shared-memory worker stripes match serial output, with independent camera and depth state', () => {
  const make = (parallel: boolean) => {
    const scene = fixture(parallel)
    const mesh = panel(0x32ad99, -1)
    mesh.scale.set(2, 2, 1)
    scene.root.add(mesh)
    return scene.prepare()
  }
  const serial = make(false)
  serial.draw(serial.lanes[0], 0, height)
  const split = make(true)
  // The actual parallel path draws all views before resolving, retaining
  // distinct camera, projection and depth state on each worker.
  for (let i = 0; i < 2; i++) {
    split.lanes[i].camera(width, height, (i * height) / 2, height / 2, split.depth + i * size * 20, 0)
    split.lanes[i].draw()
  }
  for (let i = 0; i < 2; i++) split.lanes[i].resolve(split.pixels + i * size * 2)
  assert.deepEqual(split.image, serial.image)
})

test('Depth of field softens only distant storefronts and does not introduce horizontal strip seams', () => {
  const build = (aperture: number) => {
    const scene = fixture()
    scene.f[71] = aperture
    const back = panel(0xeeeeee, -16)
    back.scale.set(58, 50, 1)
    const dark = panel(0x020407, -15)
    dark.position.x = 4
    dark.position.y = 2.5
    dark.scale.set(15, 6, 1)
    scene.root.add(back, dark)
    const car = panel(0x991535, -1)
    car.position.x = -0.2
    scene.group.add(car)
    const { image, draw, film } = scene.prepare()
    const render = (first: number, rows: number) => {
      draw(scene.api, first, rows)
      film(scene.api, first)
      return image.slice()
    }
    return render
  }
  const plain = build(0)(0, height)
  const output = build(4.5)
  const softened = output(0, height)
  assert.equal(softened[29 * width + 41], plain[29 * width + 41])
  assert.ok(Math.abs((softened[25 * width + 54] & 255) - (plain[25 * width + 54] & 255)) > 20)
  const combined = new Uint32Array(size)
  const pad = 6
  for (let i = 0; i < 4; i++) {
    const top = (i * height) / 4,
      end = top + height / 4
    const y = Math.max(0, top - pad)
    const tile = output(y, Math.min(height, end + pad) - y)
    combined.set(tile.subarray(top * width, end * width), top * width)
  }
  let error = 0
  for (let i = 0; i < size; i++)
    error = Math.max(error, Math.abs((softened[i] & 255) - (combined[i] & 255)))
  assert.ok(error <= 1, 'Tiled depth of field should match the full frame')
})

test('Headlight sprites brighten a visible bezel and remain hidden behind opaque geometry', () => {
  const sample = (enabled: boolean, blocked: boolean) => {
    const scene = fixture()
    scene.f[0] = -1
    scene.f[2] = 2.4
    scene.f[30] = +enabled
    scene.f[521] = 1
    scene.f.set([-0.2, 1, 0.1, 0.52, 0.67, 0.82, 1, 0.78], 522)
    if (blocked) {
      const obstacle = panel(0x000000, 1.25)
      obstacle.position.x = -0.6
      scene.root.add(obstacle)
    }
    const { draw, film, image } = scene.prepare()
    draw(scene.api, 0, height)
    film(scene.api, 0)
    return (image[31 * width + 64] >>> 16) & 255
  }
  assert.ok(sample(true, false) > sample(false, false) + 95)
  assert.equal(sample(true, true), sample(false, true))
})

test('Directional shadow receiver follows the current world transforms', () => {
  const scene = fixture()
  const canopy = new T.Mesh(new T.BoxGeometry(4, 1, 4), new T.MeshStandardMaterial())
  canopy.position.set(0, 2, 0)
  scene.root.add(canopy)
  const { sunlight } = scene.prepare(true)
  const centre = 32 * height + 32
  const first = sunlight()
  assert.ok(Math.abs(first[centre] - 2.5) < 0.01)
  assert.ok(first[centre + 10] < 0)
  canopy.position.x = 6
  const second = sunlight()
  assert.ok(second[centre] < 0)
  assert.ok(Math.abs(second[centre + 10] - 2.5) < 0.01)
})

test('Negative world scales preserve the visible face of the mirrored skyline', () => {
  const scene = fixture()
  const building = panel(0x88aadd, -2)
  building.scale.y = -1
  scene.root.add(building)
  const { draw, data } = scene.prepare()
  draw(scene.api, 0, height)
  assert.ok(Math.abs(data[(32 * width + 48) * 5] - 0.5) < 1e-6)
})
