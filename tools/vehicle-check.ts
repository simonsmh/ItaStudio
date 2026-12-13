/**
 * Offline fleet verification. After the production GLBs have been built or
 * downloaded, run npx tsx tools/vehicle-check.ts [model3 accord ...].
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { NodeIO, type Primitive } from '@gltf-transform/core'
import { BufferAttribute, BufferGeometry, Matrix4 } from 'three'
import { unwrapPaint, charts } from '../src/engine/bodyUV'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'
import { teslaVariants } from './tesla-models.mjs'
import { shape } from '../src/engine/guides'
import { faces } from '../src/studio/types'
import cars from '../src/data/cars.json'
import axles from '../src/data/axles.json'

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
await MeshoptDecoder.ready
const dir = 'public/vehicles/'
const ids = process.argv.slice(2)
const selected = ids.length
  ? ids.map((id) => {
      const car = cars.find((item) => item.id === id)
      assert(car, 'Unknown vehicle ' + id)
      return car
    })
  : cars
assert.equal(new Set(cars.map((c) => c.id)).size, cars.length, 'Duplicate car ID')
// Reusing an author credit is valid only for a declared, physically distinct
// derivative. Never rewrite the credit URL just to make it look unique.
const originals = cars.filter((c) => !('derivedFrom' in c))
assert.equal(new Set(originals.map((c) => c.credit.source)).size, originals.length, 'Duplicate source')
const digests = new Set<string>()
for (const car of cars) {
  const variant = teslaVariants[car.id]
  if (!variant) {
    assert(!('derivedFrom' in car), 'Undeclared derivative ' + car.id)
    continue
  }
  const base = originals.find((c) => c.id === variant[0])
  assert(base && 'derivedFrom' in car && car.derivedFrom === base.id, car.id + ' base')
  assert.deepEqual(car.credit, base.credit, car.id + ' attribution')
  assert.notEqual(car.triangles, base.triangles, car.id + ' unchanged mesh')
  assert.equal(car.length, variant[3])
  const axle = axles[car.id as keyof typeof axles]
  assert.ok(Math.abs(axle.rear[0] - axle.front[0] - variant[4]) < 0.002, car.id + ' wheelbase')
  const source = axles[base.id as keyof typeof axles]
  for (const key of ['front', 'rear'] as const) {
    assert.ok(Math.abs(source[key][3] - axle[key][3]) < 0.001, car.id + ' tyre radius')
    assert.ok(Math.abs(source[key][2] - axle[key][2]) < 0.001, car.id + ' track')
  }
}
assert.deepEqual(Object.keys(axles).sort(), cars.map((c) => c.id).sort(), 'Axle list out of sync')
// Exercise the production GLB, including quantized and normalized accessors.
// Every UV triangle must belong to one chart, with no interpolation across
// the gap between a left and a right view. Keep the vertex ordering intact.
function checkCharts(p: Primitive, m: Matrix4, car: (typeof cars)[number], areas: Float64Array) {
  const g = new BufferGeometry()
  const src = p.getIndices()!.getArray()!
  g.setIndex(new BufferAttribute(src, 1))
  for (const attr of ['POSITION', '_REGION']) {
    const data = p.getAttribute(attr)
    if (!data) continue
    g.setAttribute(
      attr.toLowerCase(),
      new BufferAttribute(data.getArray()!, data.getElementSize(), data.getNormalized()),
    )
  }
  const { index, uv, source } = unwrapPaint(g, m, car)
  assert.equal(index.length, src.length)
  const chart = new Uint8Array(source.length)
  for (let i = 0; i < source.length; i++) {
    const u = uv[i * 2],
      v = uv[i * 2 + 1]
    if (!(u > 0 && u < 1 && v > 0 && v < 1)) throw Error(car.id + ' invalid body UV')
    chart[i] = v < 0.235 ? 0 : v < 0.47 ? 1 : v < 0.75 ? 2 : u < 0.5 ? 3 : 4
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    if (chart[a] !== chart[b] || chart[a] !== chart[c]) throw Error(car.id + ' chart seam')
    if (source[a] !== src[i] || source[b] !== src[i + 1] || source[c] !== src[i + 2])
      throw Error(car.id + ' changed triangle order')
    const ax = uv[2 * a],
      ay = uv[2 * a + 1]
    areas[chart[a]] +=
      Math.abs((uv[2 * b] - ax) * (uv[2 * c + 1] - ay) - (uv[2 * c] - ax) * (uv[2 * b + 1] - ay)) * 0.5
  }
}
let triangles = 0
for (const car of selected) {
  const { id, credit } = car
  assert(
    credit.author &&
      credit.title &&
      credit.license.includes('CC-BY-4.0') &&
      credit.source.startsWith('https://'),
    id + ' credit',
  )
  const file = dir + id + '.glb'
  assert(statSync(file).size < 12 * 1024 ** 2, id + ' download size')
  const digest = createHash('sha256').update(readFileSync(file)).digest('hex')
  assert(!digests.has(digest), 'Duplicate mesh ' + id)
  digests.add(digest)
  const root = (await io.read(file)).getRoot()
  const thumb = await sharp(dir + 'thumbs/' + id + '.webp').metadata()
  assert(thumb.hasAlpha && thumb.width >= 400 && thumb.height >= 200, id + ' thumbnail')
  const bytes = inflateRawSync(readFileSync(dir + 'axles/' + id + '.deflate'))
  const end = bytes.indexOf(10)
  const [centres, parts]: [number[][], [string, number][]] = JSON.parse(
    bytes.subarray(0, end).toString('utf8'),
  )
  const dimensions = axles[id as keyof typeof axles]
  assert.equal(centres.length, 4, id + ' wheels')
  assert.deepEqual(centres[0].slice(0, 4), dimensions.front, id + ' front axle')
  assert.deepEqual(centres[2].slice(0, 4), dimensions.rear, id + ' rear axle')
  for (const [index, hub] of centres.entries()) {
    const [x, y, z, r, , , width] = hub
    assert(
      hub.every(Number.isFinite) && r > 0.2 && r < 0.6 && Math.abs(y - r) < 0.04 && width > 0.12,
      id + ' tyre',
    )
    const front = index < 2
    const left = index % 2 === 0
    assert(x < 0 === front && z > 0 === left, id + ' wheel orientation')
  }
  // A stale sidecar may have four valid hubs but describe a different mesh.
  // Recompute its topology keys on the decoded on-disk triangle order.
  const needed = new Set(parts.map(([key]) => Number(key.split('/')[1])))
  const found = new Map<string, number>()
  const areas = new Float64Array(charts.length)
  let paint = 0,
    count = 0
  for (const node of root.listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() || []) {
      const index = p.getIndices()!.getArray()!
      count += index.length / 3
      if (p.getMaterial()!.getName().startsWith('paint__')) {
        paint += index.length / 3
        checkCharts(p, new Matrix4().fromArray(node.getWorldMatrix()), car, areas)
      }
      if (!needed.has(index.length)) continue
      let hash = 0
      for (const i of index) hash = Math.imul(hash ^ i, 16777619)
      const key = [p.getAttribute('POSITION')!.getCount(), index.length, hash].join('/')
      found.set(key, (found.get(key) ?? 0) + 1)
    }
  }
  for (const [i, area] of areas.entries())
    assert.ok(area > 0.00025, id + ' empty ' + charts[i] + ' chart, area ' + area)
  assert.equal(count, car.triangles, id + ' triangles')
  assert(paint > 0, id + ' paint')
  triangles += count
  let offset = end + 1
  const rolling = new Uint32Array(9)
  for (const [key, n] of parts) {
    const available = found.get(key) ?? 0
    assert(available > 0 && n * 3 === Number(key.split('/')[1]), id + ' wheel topology')
    found.set(key, available - 1)
    for (const tag of bytes.subarray(offset, offset + n)) {
      assert(tag <= 8, id + ' wheel assignment')
      ++rolling[tag]
    }
    offset += n
  }
  assert.equal(offset, bytes.length, id + ' wheel data length')
  assert(
    rolling.slice(1, 5).every((n) => n >= 180),
    id + ' missing tyre',
  )
  const depths = inflateRawSync(readFileSync(dir + 'guides/' + id + '.deflate'))
  let at = 0
  for (const face of faces) {
    const label = id + '-' + face
    const [w, h] = shape[face],
      n = w * h
    const mask = sharp(dir + 'masks/' + label + '.png')
    const meta = await mask.metadata()
    assert(meta.hasAlpha && meta.width === 4 * w && meta.height === 4 * h, label + ' mask resolution')
    const pixels = await mask.resize(w, h, { kernel: 'nearest' }).extractChannel('alpha').raw().toBuffer()
    let mismatch = 0,
      visible = 0
    for (let i = 0; i < n; i++) {
      if (depths[at + i]) ++visible
      if (Boolean(depths[at + i]) !== Boolean(pixels[i])) ++mismatch
    }
    // Thin seams move by a subpixel between the two sample grids. Large
    // discrepancies generally indicate coplanar panels competing for depth.
    assert(
      visible > 0 && visible < n && mismatch / n < 0.02,
      label + ' guide and mask differ by ' + ((100 * mismatch) / n).toFixed(2) + '%',
    )
    at += n
  }
  assert.equal(depths.length, at, id + ' guide length')
}
console.log(
  'Verified',
  selected.length,
  'vehicles,',
  triangles,
  'triangles,',
  selected.length * charts.length,
  'UV charts and',
  selected.length * faces.length,
  'projection masks.',
)
