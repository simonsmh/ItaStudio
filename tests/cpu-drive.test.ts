import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import * as T from 'three'
import { Arena, SceneBuffer, type RasterApi } from '../src/engine/roads/cpu/mesh'
import type { ThreadApi } from '../src/engine/roads/cpu/passes'
import { frameFloats } from '../src/engine/roads/cpu/quality'
import { studioFloor } from '../src/engine/roads/studioRig'
import type { District } from '../src/engine/roads/world'
import type { Vehicle } from '../src/engine/surfaces'

const width = 96,
  height = 64,
  size = width * height
const wasm = (name: string) =>
  new WebAssembly.Module(readFileSync(new URL('../public/roads/cpu/v2/' + name + '.wasm', import.meta.url)))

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
  const params = arena.allocate(frameFloats * 4)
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
  const glass = new T.MeshBasicMaterial({ color: 0x101829, transparent: true, opacity: 0.78 })
  const f = new Float32Array(frameFloats)
  f.set([0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 1, 1, 1])
  f[19] = 1
  f[22] = 1
  f.set([4.6, 1.9, 1.44, 0, 0, 1], 26)
  f.set([0, 1, 0, 1, 1, 1, 1, 1, 1, 0.7, 0.7, 0.7], 33)
  f[62] = f[65] = 0.33
  function prepare(withShadow = false, sharp = true, withMirror = false) {
    const floor = studioFloor(undefined, !!f[17])
    f.set([floor.reflect, floor.roughness, ...floor.cove, ...floor.base], 1056)
    root.updateMatrixWorld(true)
    group.updateMatrixWorld(true)
    const vehicle = { group, paint, glass } as unknown as Vehicle
    const scene = new SceneBuffer(arena, { root } as District, vehicle, lanes.length)
    scene.sync()
    const samples = arena.allocate(56 * size)
    const mask = arena.allocate(2 * size)
    const retained = arena.allocate(40 * size)
    const animated = arena.allocate(4 * size)
    const dirty = arena.allocate(16)
    const bounds = new Int32Array(arena.buffer, dirty, 4)
    const mirror = arena.allocate(16 * 16 * 16)
    const wetMask = new Uint16Array(arena.buffer, mask, size)
    if (withMirror) {
      const radiance = new Float32Array(arena.buffer, mirror, 16 * 16 * 4)
      for (let i = 0; i < 256; i++) radiance.set([0.42, 0.08, 0.72], i * 4)
    }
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
        mirror,
        withMirror ? 16 : 0,
        withMirror ? 16 : 0,
        +sharp,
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
    const capture = (rain = false) => {
      api.camera(width, height, 0, height, depth, 0)
      api.capture(samples, size, rain ? mask : 0, 0, height)
      api.draw()
      api.resolve(pixels)
    }
    const animate = (time: number) => {
      api.animateRain(pixels, animated, mask, time)
      return new Uint32Array(arena.buffer, animated, size).slice()
    }
    return {
      lanes,
      data,
      image,
      draw,
      film,
      sunlight,
      depth,
      pixels,
      capture,
      animate,
      retained,
      wetMask,
      dirty,
      bounds,
      animated,
    }
  }
  return { api, root, group, paint, glass, f, prepare, texture, arena }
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

test('Parked ink retains bare panel UV, metallic reflections and clipping under changed alpha', () => {
  const scene = fixture()
  scene.f.set([0, 0.67, 4], 0)
  scene.paint.metalness = 0.63
  scene.paint.clearcoat = 0.76
  const body = new T.Mesh(new T.PlaneGeometry(3.5, 1.12), scene.paint)
  body.position.set(0, 0.67, 0.85)
  scene.group.add(body)
  const window = panel(0x253043, 1)
  window.position.y = 0.67
  scene.root.add(window)
  const { image, pixels, capture, draw, dirty, bounds } = scene.prepare()
  capture()
  const unpainted = image.slice()
  scene.api.settle(pixels)
  scene.texture(0, 0xb73cde09)
  assert.equal(scene.api.reprint(pixels, 1, 0, dirty, width), 1)
  const cached = image.slice()
  const [left, top, w, h] = bounds
  assert.ok(w > 0 && w < width && h > 0 && h < height)
  for (let i = 0; i < size; i++) {
    if (cached[i] === unpainted[i]) continue
    const x = i % width,
      y = Math.floor(i / width)
    assert.ok(x >= left && x < left + w && y >= top && y < top + h)
  }
  assert.equal(scene.api.reprint(pixels, 1, 0, dirty, width), 1)
  assert.equal(bounds[2] * bounds[3], 0)
  assert.equal(cached[size / 2 + width / 2], unpainted[size / 2 + width / 2])
  assert.notDeepEqual(cached, unpainted)
  draw(scene.api, 0, height)
  for (let i = 0; i < size; i++)
    for (const shift of [0, 8, 16])
      assert.ok(Math.abs(((cached[i] >> shift) & 255) - ((image[i] >> shift) & 255)) < 2)
  capture()
  scene.api.settle(pixels)
  scene.api.texture(0, 0, 0, 0)
  assert.equal(scene.api.reprint(pixels, 1, 0, dirty, width), 1)
  for (let i = 0; i < size; i++) assert.ok(Math.abs((image[i] & 255) - (unpainted[i] & 255)) < 2)
})

test('Removing a decal restores the clean plate and allows rain to resume without trails', () => {
  const scene = fixture()
  scene.f.set([0, 0.67, 4], 0)
  scene.f.set([0.86, 1, 1, 0, 0], 15)
  const body = new T.Mesh(new T.PlaneGeometry(3.5, 1.12), scene.paint)
  body.position.set(0, 0.67, 0.85)
  scene.group.add(body)
  const { capture, animate, pixels, animated, image, dirty } = scene.prepare()
  capture(true)
  scene.api.settle(pixels)
  const dry = image.slice()
  const rain = animate(0.45)
  scene.texture(0, 0xff25c0ce)
  assert.equal(scene.api.reprint(pixels, 1, animated, dirty, width), 1)
  assert.notDeepEqual(image, dry)
  assert.notDeepEqual(animate(0.45), rain)
  scene.api.texture(0, 0, 0, 0)
  assert.equal(scene.api.reprint(pixels, 1, animated, dirty, width), 1)
  assert.deepEqual(image, dry)
  assert.deepEqual(animate(0.45), rain)
  assert.notDeepEqual(animate(0.55), rain)
})

test('Rigid car visibility can be reused while lights, world and weather remain live', () => {
  const scene = fixture()
  const body = panel(0x591139, -1.3)
  scene.group.add(body)
  const wall = panel(0x0cd9c2, -2)
  wall.scale.setScalar(8)
  scene.root.add(wall)
  const { depth, retained, pixels, image } = scene.prepare(false, false)
  function render(reuse: boolean) {
    scene.api.camera(width, height, 0, height, depth, 0)
    scene.api.retain(retained, +reuse)
    const before = scene.api.triangles()
    scene.api.draw()
    scene.api.resolve(pixels)
    return { tris: scene.api.triangles() - before, result: image.slice() }
  }
  const first = render(false)
  const next = render(true)
  assert.deepEqual(next.result, first.result)
  assert.ok(next.tris > 0 && next.tris < first.tris)
})

test('Moving high and ultra views restore original rim and body indices independently', async () => {
  await MeshoptSimplifier.ready
  const alloy = new T.TorusGeometry(0.18, 0.04, 18, 48)
  const body = new T.SphereGeometry(0.25, 48, 28)
  function count(flags: number, sharp = false) {
    const scene = fixture()
    const pivot = new T.Group()
    pivot.name = 'wheel-0'
    pivot.add(new T.Mesh(alloy, new T.MeshStandardMaterial()))
    pivot.position.set(-0.29, 1, -1)
    const panel = new T.Mesh(body, scene.paint)
    panel.position.set(0.29, 1, -1)
    scene.group.add(pivot, panel)
    scene.f[67] = flags
    const { draw } = scene.prepare(false, sharp)
    draw(scene.api, 0, height)
    return scene.api.triangles()
  }
  const adaptive = count(0),
    high = count(1),
    ultra = count(2)
  assert.ok(adaptive < high && high < ultra)
  assert.equal(ultra, count(0, true))
  assert.equal(adaptive, count(4), 'clarity changes sampling without changing mesh detail')
})

test('Rain layers remain deterministic, depth-tested and free of isolated white sparks', () => {
  const make = (rain: boolean, studio: boolean, occluded: boolean) => {
    const scene = fixture()
    scene.f[15] = 0.86
    scene.f[16] = +rain
    scene.f[17] = 1
    scene.f[19] = +studio
    if (occluded) {
      const glass = panel(0x111315, -0.45)
      glass.scale.setScalar(8)
      scene.root.add(glass)
    }
    const { image, capture, animate } = scene.prepare()
    capture(true)
    const base = image.slice()
    const a = animate(0.19)
    const b = animate(0.27)
    assert.deepEqual(animate(0.19), a)
    assert.deepEqual(image, base)
    return { base, a, b }
  }
  const { base, a, b } = make(true, false, false)
  assert.notDeepEqual(a, b)
  let count = 0
  for (let i = 0; i < size; i++) {
    if (base[i] === a[i]) continue
    count++
    for (const shift of [0, 8, 16])
      assert.ok(Math.abs(((base[i] >> shift) & 255) - ((a[i] >> shift) & 255)) < 35)
  }
  assert.ok(count > 15)
  for (const [rain, studio, occluded] of [
    [false, false, false],
    [true, true, false],
    [true, false, true],
  ]) {
    const still = make(rain, studio, occluded)
    assert.deepEqual(still.a, still.base)
  }
})

test('Animated ripples distort the wet ground only, including behind foreground occluders', () => {
  const scene = fixture()
  scene.f.set([1, 1, 1, 0, 0], 15)
  scene.f[12] = 0.73
  scene.f[13] = 0.51
  const post = panel(0x404758, -1.4)
  post.position.set(0.3, 0.72, -1.4)
  scene.root.add(post)
  const { wetMask, capture, animate } = scene.prepare(false, true, true)
  capture(true)
  const all = wetMask.slice()
  const hit = animate(0.125)
  for (let i = 0; i < size; i++) wetMask[i] &= 0x7fff
  const rain = animate(0.125)
  let disturbed = 0
  for (let i = 0; i < size; i++) {
    if (hit[i] === rain[i]) continue
    disturbed++
    assert.ok(all[i] & 0x8000)
    assert.ok(i >= size / 2)
  }
  assert.ok(disturbed > 4)
  wetMask.set(all)
  assert.deepEqual(animate(0.125), hit)
})

test('Neutral cyclorama has a broad falloff, no coloured ring, and a darker night floor', () => {
  const floor = (night: boolean) => {
    const scene = fixture()
    scene.f.set([0, 4, 0, 1, 0, 0, 0, 0, -1, 0, -1, 0], 0)
    scene.f[12] = 3
    scene.f[13] = 2
    scene.f[17] = +night
    const { image, draw } = scene.prepare()
    draw(scene.api, 0, height)
    return image.slice(size / 2 + width / 2, size / 2 + width)
  }
  const day = floor(false),
    night = floor(true)
  for (let i = 10; i < 42; i++) {
    const r = day[i] & 255,
      g = (day[i] >> 8) & 255,
      b = (day[i] >> 16) & 255
    assert.ok(r < g && g < b && b - r < 15)
    assert.ok((night[i] & 255) < r - 18)
    assert.ok(Math.abs((day[i + 1] & 255) - r) < 4)
  }
  assert.ok((day[12] & 255) > (day[42] & 255))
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

test('Distant lights retain continuous focus behind thin panes and through vehicle windows', () => {
  const sample = (aperture: number, kind: 'street' | 'car' | 'clear') => {
    const scene = fixture()
    scene.f[71] = aperture
    const back = panel(0xffffff, -16)
    back.scale.set(58, 50, 1)
    const dark = panel(0x000000, -15)
    dark.position.x = 4
    dark.position.y = 2.5
    dark.scale.set(15, 6, 1)
    scene.root.add(back, dark)
    const pane = panel(0x17172a, -1)
    if (kind === 'car') {
      pane.material = scene.glass
      scene.group.add(pane)
    } else if (kind === 'street') {
      pane.material.transparent = true
      pane.material.opacity = 0.08
      scene.root.add(pane)
    }
    const { image, draw, film } = scene.prepare()
    draw(scene.api, 0, height)
    film(scene.api, 0)
    const p = 29 * width + 48
    return Math.abs((image[p - 1] & 255) - (image[p + 1] & 255))
  }
  const unobstructed = sample(4.5, 'clear')
  for (const kind of ['street', 'car'] as const) {
    const focused = sample(0, kind)
    const softened = sample(4.5, kind)
    assert.ok(focused > 65)
    assert.ok(softened < 0.55 * focused, 'a nearby transparent surface should not sharpen the skyline')
    assert.ok(softened <= unobstructed + 2)
  }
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

test('UV-bounded updates match full sampling and restore pixels behind moving stickers exactly', () => {
  const scene = fixture()
  scene.f.set([0, 0.67, 4], 0)
  const body = new T.Mesh(new T.PlaneGeometry(3.5, 1.12), scene.paint)
  body.position.set(0, 0.67, 0.85)
  scene.group.add(body)
  const { image, pixels, capture, dirty } = scene.prepare()
  capture()
  scene.api.settle(pixels)
  const initial = image.slice()
  const ptr = scene.arena.allocate(12 * 4)
  const window = new Float32Array(scene.arena.buffer, ptr, 12)
  scene.texture(0, 0xbb224499)
  assert.equal(scene.api.reprint(pixels, 1, 0, dirty, width), 1)
  const all = image.slice()
  assert.notDeepEqual(all, initial)
  image.set(initial)
  const update = (l: number, r: number, at: number, end: number) => {
    // Original layer outside the face, two positions on the door.
    window.set([l, 0, r, 1, 1.2, 0, 1.3, 1, at, 0, end, 1])
    assert.equal(scene.api.reprintRegion(pixels, 1, 0, dirty, width, ptr), 1)
  }
  update(0, 0.5, 0, 0.5)
  const a = image.slice()
  assert.notDeepEqual(a, initial)
  assert.notDeepEqual(a, all)
  update(0, 1, 0.5, 1)
  const b = image.slice()
  for (let i = 0; i < image.length; i++) {
    if (a[i] !== initial[i]) {
      assert.equal(a[i], all[i])
      assert.equal(b[i], initial[i])
    } else assert.equal(b[i], all[i])
  }
  update(0.5, 1, 1.2, 1.3)
  assert.deepEqual(image, initial)
})
