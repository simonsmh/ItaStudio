/**
 * Offline fleet verification. After the production GLBs have been built or
 * downloaded, run npx tsx tools/vehicle-check.ts [model3 accord ...].
 */
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'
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
assert.equal(new Set(cars.map((c) => c.credit.source)).size, cars.length, 'Duplicate source')
assert.deepEqual(Object.keys(axles).sort(), cars.map((c) => c.id).sort(), 'Axle list out of sync')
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
  let paint = 0,
    count = 0
  for (const node of root.listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() || []) {
      const index = p.getIndices()!.getArray()!
      count += index.length / 3
      if (p.getMaterial()!.getName().startsWith('paint__')) paint += index.length / 3
      if (!needed.has(index.length)) continue
      let hash = 0
      for (const i of index) hash = Math.imul(hash ^ i, 16777619)
      const key = [p.getAttribute('POSITION')!.getCount(), index.length, hash].join('/')
      found.set(key, (found.get(key) ?? 0) + 1)
    }
  }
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
  'triangles and',
  selected.length * faces.length,
  'projection masks.',
)
