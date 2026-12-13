/**
 * Orthographic visibility samples in the exact coordinate system of the wrap shader.
 * Each byte stores surface depth / vehicle length, or 0 for glass, trim, wheels, etc.
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { deflateSync } from 'fflate'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Matrix4, Matrix3, Vector3 } from 'three'
import sharp from 'sharp'
import { cars } from '../src/data/library'
import { shape } from '../src/engine/guides'
import { faces } from '../src/studio/types'
import { raster, type Part } from '../src/engine/sampler'
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
await MeshoptDecoder.ready
const dir = 'public/vehicles/guides'
mkdirSync(dir, { recursive: true })
mkdirSync('public/vehicles/masks', { recursive: true })
mkdirSync('scratch/guides', { recursive: true })
for (const c of cars) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(c.id)) continue
  const doc = await io.read('public/vehicles/' + c.id + '.glb')
  const parts: Part[] = []
  for (const n of doc.getRoot().listNodes()) {
    const m = new Matrix4().fromArray(n.getWorldMatrix())
    const normal = new Matrix3().getNormalMatrix(m)
    for (const primitive of n.getMesh()?.listPrimitives() || []) {
      const position = primitive.getAttribute('POSITION')!,
        normals = primitive.getAttribute('NORMAL')!,
        region = primitive.getAttribute('_REGION')
      const v = new Float32Array(position.getCount() * 7)
      const vec = new Vector3()
      for (let i = 0; i < position.getCount(); i++) {
        vec
          .fromArray(position.getElement(i, []))
          .applyMatrix4(m)
          .divideScalar(c.length)
          .toArray(v, 7 * i)
        vec
          .fromArray(normals.getElement(i, []))
          .applyNormalMatrix(normal)
          .toArray(v, 7 * i + 3)
        v[7 * i + 6] = region?.getScalar(i) ?? 0
      }
      parts.push({
        role: primitive.getMaterial()!.getName().split('__')[0],
        index: new Uint32Array(primitive.getIndices()!.getArray()!),
        v,
      })
    }
  }
  const maps = []
  for (const f of faces) {
    const [width, height] = shape[f],
      data = raster(parts, f, c.id, width, height)
    maps.push(data)
    const w = width * 4,
      h = height * 4
    const hires = raster(parts, f, c.id, w, h)
    const out = Buffer.alloc(w * h * 2, 255)
    for (let i = 0; i < hires.length; i++) if (!hires[i]) out[2 * i + 1] = 0
    await sharp(out, { raw: { width: w, height: h, channels: 2 } })
      .png({ palette: true, colours: 2, compressionLevel: 9 })
      .toFile('public/vehicles/masks/' + c.id + '-' + f + '.png')
    await sharp(data, { raw: { width, height, channels: 1 } })
      .threshold(1)
      .png()
      .toFile('scratch/guides/' + c.id + '-' + f + '.png')
  }
  const bytes = deflateSync(Buffer.concat(maps))
  writeFileSync(dir + '/' + c.id + '.deflate', bytes)
  console.log(
    c.id,
    bytes.length,
    maps.map((g) => Math.round((g.reduce((a, b) => a + Number(!!b), 0) * 100) / g.length)),
  )
}
