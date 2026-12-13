import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferGeometry, Float32BufferAttribute, Mesh, Uint8BufferAttribute } from 'three'
import { cars, layoutsFor, supportsSkin, usesStudioUV } from '../src/data/library'
import { sourceUVProfile, vehicleUVMode } from '../src/data/sourceUV'
import { applyBodyUV, chartPoint } from '../src/engine/bodyUV'
import { applySourceUV, sourceAtlas } from '../src/engine/sourceUV'
import { preparePatches, rasterizeUnderlay } from '../src/engine/uvBake'
import { cropUV, uvMargin } from '../src/engine/uvPadding'
import { templateCharts, uvMask } from '../src/engine/uvRaster'
import { Studio } from '../src/studio/store'
import { parseProject } from '../src/studio/files'
import { nativeUVSide, skinLayoutOn, type Asset, type UVLayout } from '../src/studio/types'
import { checkSourceUV, sourceUVInfo } from '../src/studio/uvTools'

const car = cars.find((c) => c.id === 'model3')!
const get = (id: string) => cars.find((c) => c.id === id)!

// Both physical door panels use the exact same UV rectangle in a displaced
// tile. The triangles have opposite winding; neither source nor AO may change.
function body() {
  const g = new BufferGeometry(),
    x = car.length * 0.175,
    y = 0.25 * car.height,
    t = 0.62 * car.height,
    z = car.width * 0.43
  const quad = (d: number) => [-x, y, d, x, y, d, x, t, d, -x, t, d]
  const uv = [3.22, -0.18, 3.78, -0.18, 3.78, -0.82, 3.22, -0.82]
  g.setAttribute('position', new Float32BufferAttribute([...quad(z), ...quad(-z)], 3))
  g.setAttribute('uv', new Float32BufferAttribute([...uv, ...uv], 2))
  g.setAttribute('color', new Uint8BufferAttribute([42, 33, 114, 192, 103, 255, 21, 75], 1, true))
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6])
  return { nodes: [new Mesh(g)], car, studioUV: false, sourceUV: false }
}
const corners = (chart: { uv: Float32Array; index: ArrayLike<number> }) =>
  Array.from(chart.index, (i) => [chart.uv[2 * i], chart.uv[2 * i + 1]])

test('source UV repacking preserves the original chart shape, separates mirrored doors and leaves glyphs upright', () => {
  const b = body()
  const g = b.nodes[0].geometry
  const [map] = sourceAtlas(b)
  assert.deepEqual(
    Array.from(map.index, (i) => map.source[i]),
    Array.from(g.index!.array),
  )
  const uv = corners(map)
  assert.ok(uv[0][0] < uv[1][0] && uv[6][0] > uv[8][0])
  assert.ok(uv[0][1] > uv[2][1] && uv[6][1] > uv[7][1])
  assert.ok(Math.max(...uv.slice(0, 6).map((p) => p[1])) < Math.min(...uv.slice(6).map((p) => p[1])))
  assert.ok(uv.flat().every((t) => t > 0 && t < 1))
  const aspect = Math.abs((uv[1][0] - uv[0][0]) / (uv[1][1] - uv[2][1]))
  assert.ok(Math.abs(aspect - 0.56 / 0.64) < 1e-5)
  applySourceUV(b)
  const attrs = b.nodes[0].geometry.attributes
  for (let i = 0; i < map.source.length; i++) {
    const j = map.source[i]
    assert.equal(attrs._nativeuv.getX(i), g.attributes.uv.getX(j))
    assert.equal(attrs._nativeuv.getY(i), g.attributes.uv.getY(j))
    assert.equal(attrs.color.getX(i), Math.fround(g.attributes.color.getX(j)))
  }
})

test('the same raw, reoriented and studio sheet is emitted with any currently loaded pair', async () => {
  const b = body()
  const charts = async (vehicle: ReturnType<typeof body>) =>
    Promise.all(
      (['native', 'source', 'studio'] as const).map(async (layout) =>
        corners((await templateCharts(vehicle, layout))[0]),
      ),
    )
  const original = await charts(b)
  applySourceUV(b)
  b.sourceUV = true
  assert.deepEqual(await charts(b), original)
  applyBodyUV(b)
  b.studioUV = true
  assert.deepEqual(await charts(b), original)
  const projected = body()
  applyBodyUV(projected)
  projected.studioUV = true
  assert.deepEqual(await charts(projected), original)
})

test('missing coordinates never turn into proxy panels on a source sheet', async () => {
  const b = body()
  const missing = b.nodes[0].geometry.clone()
  missing.deleteAttribute('uv')
  b.nodes.push(new Mesh(missing))
  const atlas = sourceAtlas(b)
  assert.ok(atlas[1].uv.every((v) => v === 0))
  assert.ok(atlas[0].uv.every((v) => v > 0))
  b.nodes.shift()
  assert.throws(() => sourceAtlas(b))
  assert.throws(() =>
    sourceAtlas({ ...body(), car: { ...car, source: 'data:application/octet-stream;base64,AAAA' } }),
  )
  await assert.rejects(uvMask([{ uv: new Float32Array(6), index: [0, 1, 2] }], 2048))
})

function asset(id: string, uvLayout: UVLayout, uvCarId = car.id): Asset {
  return {
    type: 'skin',
    id,
    name: id,
    game: '原车 UV',
    width: 256,
    height: 256,
    image: 'data:image/png;base64,AA==',
    thumb: 'data:image/png;base64,AA==',
    uvLayout,
    uvCarId,
  }
}

test('source layout is vehicle-bound, undoable, and shares shader/CPU channel selection with the stored modes', () => {
  const s = new Studio()
  s.vehicle(car.id)
  assert.ok(layoutsFor(car).includes('source'))
  assert.ok(layoutsFor(get('a45')).includes('source'))
  assert.equal(supportsSkin(get('a45')), false)
  assert.equal(layoutsFor(get('r8')).includes('source'), false)
  assert.deepEqual(sourceUVInfo(get('r8')), {})
  assert.deepEqual(sourceUVInfo(car), { sourceUV: { ...sourceUVProfile(car), layout: 'source' } })
  assert.throws(() => checkSourceUV(get('r8'), 'source'))
  assert.equal(vehicleUVMode(s.project), 'native')
  s.upload([asset('doors', 'source')], undefined, true)
  const original = s.project
  assert.equal(vehicleUVMode(original), 'source')
  assert.equal(usesStudioUV(original), false)
  s.upload([asset('exact', 'native')], undefined, true, 'right')
  assert.equal(vehicleUVMode(s.project), 'source')
  assert.equal(nativeUVSide(s.project.skin), -1)
  assert.equal(skinLayoutOn(s.project.skin!, 'left'), 'source')
  assert.deepEqual(parseProject(s.project).skin, s.project.skin)
  s.upload([asset('independent', 'studio')], undefined, true, 'right')
  assert.equal(vehicleUVMode(s.project), 'combined')
  assert.equal(nativeUVSide(s.project.skin), 1)
  assert.equal(usesStudioUV(s.project), true)
  const restored = parseProject(JSON.parse(JSON.stringify(s.project)))
  assert.equal(vehicleUVMode(restored), 'combined')
  assert.equal(vehicleUVMode({ ...restored, carId: 'r8' }), 'native')
  s.undo()
  s.undo()
  assert.deepEqual(s.project, original)
  s.vehicle('r8')
  assert.equal(vehicleUVMode(s.project), 'native')
  assert.throws(() => s.upload([asset('fake', 'source', 'r8')], undefined, true))
  assert.throws(() =>
    parseProject({
      ...original,
      carId: 'r8',
      uploads: [asset('doors', 'source', 'r8')],
      skin: { ...original.skin, carId: 'r8' },
    }),
  )
  s.vehicle(car.id)
  assert.equal(vehicleUVMode(s.project), 'source')
})

test('baking a mixed source/native assignment samples each original UV pair, including each side’s opacity', () => {
  const b = body(),
    size = 256
  applySourceUV(b)
  b.sourceUV = true
  const layer = (original: boolean) => ({
    native: true,
    original,
    strength: original ? 0.4 : 0.8,
    sample: (u: number, v: number, rgba: Uint8ClampedArray, i: number, strength: number) => {
      rgba.set([255 * u, 255 * v, 0, 255 * strength], i)
    },
  })
  const read = rasterizeUnderlay(preparePatches(b, size), size, layer(false), layer(true))
  const raster = read(0, 0, size, size, 0)
  const value = (face: 'left' | 'right', x: number) => {
    const [u, v] = chartPoint(face, x, 0.43, 0)
    const at = 4 * (Math.floor(u * size) + size * Math.floor(v * size))
    return Array.from(raster.subarray(at, at + 4))
  }
  assert.equal(value('left', 0.5)[3], 204)
  assert.equal(value('right', 0.5)[3], 102)
  assert.ok(Math.abs(value('right', 0.5)[0] - 128) < 4)
  assert.ok(value('left', 0.5)[1] < value('right', 0.5)[1])
})

test('8K mask gutter stays continuous across both PNG tile axes and leaves wire coordinates exact', async () => {
  const size = 8192
  const x = 4096,
    y = 512
  const uv = new Float32Array([x - 1, y - 3, x + 17, y + 7, x - 9, y + 17].map((v) => v / size))
  const read = await uvMask([{ uv, index: [0, 1, 2] }], size)
  const full = read(x - 32, y - 32, 64, 64)
  const exact = read(x - 32, y - 32, 64, 64, 0)
  assert.deepEqual([384, 2048, 4096, 8192].map(uvMargin), [1, 2, 4, 8])
  assert.equal(exact[(31 + 32 * 64) * 4 + 3], 255)
  assert.equal(exact[(31 + 24 * 64) * 4 + 3], 0)
  assert.equal(full[(31 + 24 * 64) * 4 + 3], 255)
  assert.equal(full[(31 + 14 * 64) * 4 + 3], 0)
  for (const left of [0, 32])
    for (const top of [0, 32]) {
      const tile = read(x - 32 + left, y - 32 + top, 32, 32)
      for (let j = 0; j < 32; j++) {
        const start = 4 * ((top + j) * 64 + left)
        assert.deepEqual(tile.subarray(128 * j, 128 * (j + 1)), full.subarray(start, start + 128))
      }
    }
  const aborted = AbortSignal.abort()
  await assert.rejects(uvMask([{ uv, index: [0, 1, 2] }], size, aborted), { name: 'AbortError' })
})

test('nearest edge padding covers corners without painting transparent or inactive surfaces', () => {
  const n = 17,
    pad = 4,
    w = n - 2 * pad
  const pixels = new Uint32Array(n * n),
    depth = new Float32Array(n * n).fill(-Infinity)
  const at = (x: number, y: number) => (y + pad) * n + x + pad
  depth[at(1, 1)] = 1
  pixels[at(1, 1)] = 0xffffffff
  depth[at(5, 1)] = 1 // intentionally clear pixels are still covered
  depth[at(5, 2)] = 1
  const out = cropUV(pixels, w, w, pad, depth)
  const alpha = (x: number, y: number) => out[(y * w + x) * 4 + 3]
  assert.equal(alpha(2, 5), 255)
  assert.equal(alpha(1, 1), 255)
  assert.equal(alpha(5, 1), 0)
  assert.equal(alpha(4, 1), 0)
  assert.equal(alpha(8, 8), 0)
})
