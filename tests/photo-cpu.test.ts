import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { photoCamera, photoOffsets, writePhotoLens } from '../src/engine/photoFrame'
import { Arena, SceneBuffer, type RasterApi } from '../src/engine/roads/cpu/mesh'
import { execute, type Batch } from '../src/engine/roads/cpu/passes'
import { frameFloats } from '../src/engine/roads/cpu/quality'
import type { District } from '../src/engine/roads/world'
import type { Vehicle } from '../src/engine/surfaces'
import type { Tile } from '../src/engine/tiles'

const fullWidth = 256,
  fullHeight = 160,
  bleed = 24
const full: Tile = {
  fullWidth,
  fullHeight,
  x: -bleed,
  y: -bleed,
  width: fullWidth + 2 * bleed,
  height: fullHeight + 2 * bleed,
  bleed,
}

function wetStreet() {
  const binary = new WebAssembly.Module(
    readFileSync(new URL('../public/roads/cpu/v2/drive.wasm', import.meta.url)),
  )
  const api = new WebAssembly.Instance(binary).exports as unknown as RasterApi
  const arena = new Arena(api)
  const capacity = full.width * full.height
  const params = arena.allocate(frameFloats * 4)
  const depth = arena.allocate(capacity * 40)
  const pixels = arena.allocate(capacity * 4)
  const temp = arena.allocate(capacity * 4)
  const mirrorW = 128,
    mirrorH = 80
  const mirror = arena.allocate(mirrorW * mirrorH * 16)
  const grain = arena.allocate(16 * 16 * 4)
  new Uint32Array(arena.buffer, grain, 256).fill(0xff616161)
  api.texture(7, grain, 16, 16)

  const root = new T.Group()
  const sign = new T.Mesh(new T.BoxGeometry(4, 1.2, 1), new T.MeshBasicMaterial({ color: 0xe45628 }))
  sign.position.set(1, 1.55, -6)
  const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial())
  halo.geometry.setAttribute('lightLevel', new T.Float32BufferAttribute([3, 3, 3, 3], 1))
  halo.name = 'Light falloff'
  halo.position.set(0.65, 1.2, -3.5)
  root.add(sign, halo)
  root.updateMatrixWorld(true)
  const scene = new SceneBuffer(arena, { root } as District, { group: new T.Group() } as Vehicle, 1)
  scene.sync()
  const f = new Float32Array(arena.buffer, params, frameFloats)
  // Rain at night, wet surface, visible asymmetric sign and lamp, fixed clock.
  f.set([0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 1, 1, 1, 0.95, 1, 1, 0, 0, 3.4, 16, 1])
  f.set([4.6, 1.9, 1.44, 0, 1, 1], 26)
  f.set(
    [
      0, 1, 0, 0.4, 0.6, 0.8, 0.4, 0.5, 0.8, 0.3, 0.4, 0.7, 0.13, 0.2, 0.37, 0.03, 0.08, 0.24, 0.05, 0.07,
      0.2,
    ],
    33,
  )
  f[62] = f[65] = 0.33
  f[71] = 8
  const settings: Batch['settings'] = [
    params,
    scene.address,
    scene.count,
    scene.scratch[0],
    0,
    0,
    mirror,
    mirrorW,
    mirrorH,
    1,
    0,
    0,
  ]
  const eye = new T.PerspectiveCamera(67, fullWidth / fullHeight, 0.02, 200)
  eye.projectionMatrix.elements[8] = 0.0625
  eye.projectionMatrix.elements[9] = -0.045
  const configure = (camera: T.PerspectiveCamera) => {
    const matrix = camera.projectionMatrix.elements
    f[12] = 1 / matrix[0]
    f[13] = 1 / matrix[5]
    f[69] = matrix[8]
    f[70] = matrix[9]
    writePhotoLens(f, camera)
  }
  const reflect = (camera: T.PerspectiveCamera) => {
    configure(camera)
    execute(api, {
      settings,
      passes: [{ camera: [mirrorW, mirrorH, 0, mirrorH, depth, 1], pixels: 0, temp: 0 }],
    })
    return new Float32Array(arena.buffer, mirror, mirrorW * mirrorH * 4).slice()
  }
  const render = (tile: Tile, offset: readonly [number, number]) => {
    const camera = photoCamera(eye, tile, offset)
    configure(camera)
    execute(api, {
      settings,
      passes: [
        { camera: [tile.width, tile.height, 0, tile.height, depth, 0], pixels, temp, accumulated: true },
      ],
    })
    return new Uint8Array(arena.buffer, pixels, tile.width * tile.height * 4).slice()
  }
  return { eye, f, reflect, render }
}

test('WASM reflections use the complete unjittered lens and reset cleanly on return to the editor', () => {
  const { eye, f, reflect } = wetStreet()
  const stable = reflect(eye)
  assert.ok(stable.some((v) => v > 0.1))
  const crop = photoCamera(eye, { ...full, width: 129, height: 100, x: 77, y: 29 }, [7, -7])
  const current = reflect(crop)
  assert.equal(f[1038], fullWidth)
  assert.equal(f[1040], 77 + 7 / 16)
  assert.deepEqual(current, stable)
  writePhotoLens(f, eye)
  assert.ok(f.subarray(1038, 1046).every((v) => v === 0))
})

test('WASM weather, lighting, vignette and defocus meet across a 2×2 crop of an off-axis wet street', (t) => {
  const { eye, f, reflect, render } = wetStreet()
  reflect(eye)
  const w = fullWidth / 2,
    h = fullHeight / 2
  for (const offset of [photoOffsets(4)[0], photoOffsets(8)[7]]) {
    const complete = render(full, offset)
    let total = 0,
      peak = 0,
      outliers = 0
    for (const x of [0, w]) {
      for (const y of [0, h]) {
        const tile = { ...full, x: x - bleed, y: y - bleed, width: w + 2 * bleed, height: h + 2 * bleed }
        const pixels = render(tile, offset)
        for (let row = 0; row < h; row++) {
          const a = 4 * ((row + bleed) * tile.width + bleed)
          const b = 4 * ((row + bleed + y) * full.width + bleed + x)
          for (let col = 0; col < 4 * w; col++) {
            const error = Math.abs(pixels[a + col] - complete[b + col])
            total += error
            peak = Math.max(peak, error)
            if (error > 2) outliers++
          }
        }
      }
    }
    const mean = total / (fullWidth * fullHeight * 3)
    t.diagnostic('mean ' + mean.toFixed(5) + ', peak ' + peak + ', channels above 2 ' + outliers)
    // Trigonometry and the raster edge equations are float32 on WASM.
    assert.ok(mean < 0.02)
    assert.ok(outliers < 30)
    f[16] = 0
    const dry = render(full, offset)
    assert.ok(dry.reduce((n, v, i) => n + +(v !== complete[i]), 0) > 300)
    f[16] = 1
  }
})
