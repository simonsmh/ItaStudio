/**
 * Derive preview checks from the same assets as the renderer. Run after
 * npm run media:pull with npx tsx tools/model-readiness.ts [--check].
 * Use --addition DIR to include an unmerged vehicle pack during QA.
 */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'
import { Box3, Matrix4, Vector3 } from 'three'
import { shape } from '../src/engine/guides'
import { faces, type Car } from '../src/studio/types'
import type { ModelEvidence } from '../src/studio/modelReadiness'
import cars from '../src/data/cars.json'
import axles from '../src/data/axles.json'

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
await MeshoptDecoder.ready

type Axle = { front: number[]; rear: number[] }
const fleet: { car: Car; axle: Axle; dir: string }[] = cars.map((car) => ({
  car,
  axle: axles[car.id as keyof typeof axles],
  dir: 'public/vehicles',
}))
const argv = process.argv.slice(2)
if (argv.includes('--addition')) {
  const base = argv[argv.indexOf('--addition') + 1]
  const more: Car[] = JSON.parse(readFileSync(join(base, 'cars.additions.json'), 'utf8'))
  const hubs: Record<string, Axle> = JSON.parse(readFileSync(join(base, 'axles.additions.json'), 'utf8'))
  for (const car of more) fleet.push({ car, axle: hubs[car.id], dir: join(base, 'public/vehicles') })
}

function wheels(file: string, axle: Axle) {
  const bytes = inflateRawSync(readFileSync(file))
  const split = bytes.indexOf(10)
  const [hubs, parts]: [number[][], [string, number][]] = JSON.parse(
    bytes.subarray(0, split).toString('utf8'),
  )
  assert.equal(hubs.length, 4, file)
  assert.deepEqual(hubs[0].slice(0, 4), axle.front, file)
  assert.deepEqual(hubs[2].slice(0, 4), axle.rear, file)
  for (const [i, [x, y, z, r, , , width]] of hubs.entries()) {
    assert((i < 2 ? x < 0 : x > 0) && (i % 2 ? z < 0 : z > 0) && r > 0 && y > 0 && width > 0, file)
  }
  const labels = bytes.subarray(split + 1)
  assert.equal(
    labels.length,
    parts.reduce((n, [, size]) => n + size, 0),
    file,
  )
  for (let i = 1; i <= 4; i++) assert(labels.includes(i), file)
  const wheelbaseMm = Math.round(500 * (hubs[2][0] + hubs[3][0] - hubs[0][0] - hubs[1][0]))
  const contactErrorMm = Math.round(100_000 * Math.max(...hubs.map(([, y, , r]) => Math.abs(y - r)))) / 100
  return { wheelbaseMm, contactErrorMm }
}

// A guide is a depth raster. For each view compare its occupied pixels to
// the exported alpha mask at matching resolution; count glass roofs as-is.
async function projections(dir: string, id: string) {
  const guide = inflateRawSync(readFileSync(join(dir, 'guides', id + '.deflate')))
  const coverage: number[] = []
  let offset = 0,
    maxMismatch = 0
  for (const face of faces) {
    const [w, h] = shape[face]
    const mask = sharp(join(dir, 'masks', id + '-' + face + '.png'))
    const meta = await mask.metadata()
    assert(meta.hasAlpha && meta.width === w * 4 && meta.height === h * 4, id + ' ' + face)
    const alpha = await mask.resize(w, h, { kernel: 'nearest' }).extractChannel('alpha').raw().toBuffer()
    let visible = 0,
      disagree = 0
    for (let k = 0; k < w * h; k++) {
      const hit = !!guide[offset++]
      if (hit) ++visible
      if (hit !== !!alpha[k]) ++disagree
    }
    coverage.push(+(visible / (w * h)).toFixed(5))
    maxMismatch = Math.max(maxMismatch, disagree / (w * h))
  }
  assert.equal(offset, guide.length, id)
  return { coverage, maxMismatch: +maxMismatch.toFixed(5) }
}

async function measure({ car, axle, dir }: (typeof fleet)[number]): Promise<ModelEvidence> {
  const id = car.id
  const root = (await io.read(join(dir, id + '.glb'))).getRoot()
  const bbox = new Box3()
  const ab = new Vector3(),
    ac = new Vector3()
  let triangles = 0,
    paintTriangles = 0,
    glassTriangles = 0,
    paintArea = 0,
    uvArea = 0
  for (const node of root.listNodes()) {
    const matrix = new Matrix4().fromArray(node.getWorldMatrix())
    for (const p of node.getMesh()?.listPrimitives() || []) {
      const indices = p.getIndices()?.getArray()
      const positions = p.getAttribute('POSITION')
      assert(positions && indices && indices.length % 3 === 0, id)
      const role = p.getMaterial()?.getName().split('__')[0]
      const count = indices.length / 3
      triangles += count
      if (role === 'glass') glassTriangles += count
      // Read normalized attributes and the actual mesh transform instead of
      // relying on quantized glTF accessor bounds or catalogue dimensions.
      const point = new Vector3()
      const coords: number[] = []
      const vertices = role === 'paint' ? new Float64Array(positions.getCount() * 3) : null
      for (let i = 0; i < positions.getCount(); i++) {
        positions.getElement(i, coords)
        point.fromArray(coords).applyMatrix4(matrix)
        bbox.expandByPoint(point)
        if (vertices) point.toArray(vertices, i * 3)
      }
      if (!vertices) continue
      paintTriangles += count
      const uv = p.getAttribute('TEXCOORD_0')
      const a: number[] = [],
        b: number[] = [],
        c: number[] = []
      // Only weight non-degenerate UVs by covered 3D area. This is a UV
      // availability check, not evidence of a seam-free, unique unwrap.
      for (let n = 0; n < indices.length; n += 3) {
        const i = indices[n],
          j = indices[n + 1],
          k = indices[n + 2]
        point.fromArray(vertices, i * 3)
        ab.fromArray(vertices, j * 3).sub(point)
        ac.fromArray(vertices, k * 3).sub(point)
        const area = 0.5 * ab.cross(ac).length()
        paintArea += area
        if (!uv) continue
        uv.getElement(i, a)
        uv.getElement(j, b)
        uv.getElement(k, c)
        const determinant = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if (Number.isFinite(determinant) && Math.abs(determinant) > 1e-12) uvArea += area
      }
    }
  }
  assert.equal(triangles, car.triangles, id)
  assert(paintArea > 0 && Number.isFinite(paintArea), id)
  const { x, y, z } = bbox.getSize(new Vector3())
  return {
    triangles,
    paintTriangles,
    paintAreaM2: +paintArea.toFixed(3),
    glassTriangles,
    uvRatio: +(uvArea / paintArea).toFixed(5),
    dimensionsMm: [x, z, y].map((m) => Math.round(m * 1000)),
    ...wheels(join(dir, 'axles', id + '.deflate'), axle),
    ...(await projections(dir, id)),
  }
}

const measurements: Record<string, ModelEvidence> = {}
for (const entry of fleet) {
  assert(!Object.hasOwn(measurements, entry.car.id), entry.car.id)
  measurements[entry.car.id] = await measure(entry)
}
const path = 'src/data/model-evidence.json'
if (argv.includes('--check')) {
  const original = JSON.parse(readFileSync(path, 'utf8'))
  for (const [id, data] of Object.entries(measurements)) assert.deepEqual(original[id], data, id)
  assert.equal(Object.keys(original).length, fleet.length)
} else {
  writeFileSync(path, JSON.stringify(measurements, null, 2) + '\n')
}
console.log(
  fleet.length +
    ' vehicle meshes, wheel sets and ' +
    fleet.length * faces.length +
    ' pairs of guides and masks verified.',
)
