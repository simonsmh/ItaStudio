import { restoreParts } from './vehicle-parts.mjs'
import { occlusion } from './occlusion.mjs'
// Offline asset preparation. Pass the directory of the original, licensed GLB files.
// The first six digits of each original Sketchfab asset UID identify it here.
import { NodeIO, Logger } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  flatten,
  join,
  textureCompress,
  meshopt,
  prune,
  weld,
  dedup,
  clearNodeTransform,
} from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'
import { readdirSync, writeFileSync, statSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Box3, Vector3, Matrix4 } from 'three'

// 'paint' is the only material role which accepts prints. Protect everything else by default.
const vehicles = [
  [
    'model3',
    'bcecd9',
    'Tesla',
    'Model 3',
    '2017–2023',
    4.694,
    -90,
    {
      paint: [0],
      trim: [1, 2, 29],
      glass: [40, 41],
      light: [32],
      lens: [35, 33],
      rear: [9, 11],
      red: [7, 10],
      rim: [23],
      rubber: [38],
      brake: [12],
      chrome: [28, 31, 6],
      dark: [3, 24, 8, 30, 36, 39],
    },
  ],
  [
    'taycan',
    '010308',
    'Porsche',
    'Taycan',
    '2019',
    4.963,
    -90,
    {
      paint: [38, 40, 41, 45, 47],
      glass: [8],
      light: [44],
      lens: [5],
      red: [7],
      rear: [6],
      rim: [39],
      rubber: [27],
      brake: [25],
      trim: [1, 12, 20, 26, 35, 42],
      dark: [9, 10, 11, 13, 14, 16, 19, 21, 24, 28, 29, 30, 31, 32, 33, 36, 37, 46],
      chrome: [0, 4],
    },
  ],
  [
    'supra',
    'e66945',
    'Toyota',
    'GR Supra',
    'A90 · 宽体',
    4.38,
    -90,
    {
      paint: [5],
      glass: [0],
      light: [29],
      lens: [4],
      red: [2],
      rear: [28],
      brake: [25],
      rim: [23],
      trim: [1, 19, 22],
      dark: [6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 18, 20, 21],
      omit: [26],
    },
  ],
  [
    'rx7',
    '45cb02',
    'Mazda',
    'RX-7',
    'FD3S',
    4.285,
    -90,
    { paint: [0], glass: [1], dark: [2, 5], chrome: [3] },
  ],
  [
    'evo',
    'ee88ad',
    'Mitsubishi',
    'Lancer Evolution',
    'IX',
    4.49,
    -90,
    {
      paint: [5],
      glass: [7],
      light: [2],
      rim: [16],
      rubber: [15],
      trim: [0],
      dark: [8, 9, 10, 11, 12, 13, 14],
    },
  ],
  [
    'amg',
    '2c21b9',
    'Mercedes-Benz',
    'AMG GT R',
    '2017',
    4.55,
    180,
    { paint: [0], glass: [1], light: [10], rear: [4], rubber: [12], trim: [2], dark: [3, 7] },
  ],
  [
    'nsx',
    '1cc156',
    'Honda',
    'NSX',
    '1990 · NA1',
    4.43,
    -90,
    {
      paint: [1],
      glass: [2],
      light: [9],
      lens: [8],
      rubber: [11],
      rim: [14],
      trim: [4],
      rear: [5],
      chrome: [16],
    },
  ],
  [
    'r8',
    '2dee50',
    'Audi',
    'R8',
    'Type 42',
    4.43,
    -90,
    {
      paint: [16],
      glass: [1],
      lens: [6],
      light: [3],
      red: [12],
      rear: [17],
      rubber: [18],
      rim: [2],
      trim: [9, 11],
      dark: [4, 5, 7, 8, 10, 13, 14, 15],
    },
  ],
  [
    'turbo',
    '8568d9',
    'Porsche',
    '911 Turbo',
    '1975 · 930',
    4.29,
    -90,
    { paint: [9], glass: [7], lens: [12], omit: [0, 10] },
  ],
  [
    'm4',
    'a05107',
    'BMW',
    'M4',
    '2021 · G82',
    4.794,
    -90,
    { paint: [5], glass: [32, 33], red: [31], lens: [30], trim: [8], brake: [3] },
  ],
]
const directory = process.argv[2]
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  .setLogger(new Logger(Logger.Verbosity.ERROR))
await MeshoptEncoder.ready
const out = 'src/data/cars.json'
const data = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : []
for (const [id, key, make, model, series, length, rotation, roles] of vehicles) {
  if (process.argv.length > 3 && !process.argv.slice(3).includes(id)) continue
  const name = readdirSync(directory).find((f) => f.startsWith(key) && f.endsWith('.glb'))
  const file = resolve(directory, name)
  const doc = await io.read(file),
    root = doc.getRoot()
  const credit = root.getAsset().extras
  // Bake the rest pose. Animated parent transforms would move the headlamp covers twice.
  for (const a of root.listAnimations()) a.dispose()
  if (!credit?.license?.includes('CC-BY-4.0')) throw Error('Confirm GLB license first: ' + name)
  root.listMaterials().forEach((m, i) => {
    const role = Object.keys(roles).find((k) => roles[k].includes(i)) || 'standard'
    m.setName(role + '__' + i + '__' + m.getName())
    for (const ext of m.listExtensions()) m.setExtension(ext.extensionName, null)
    if (role !== 'standard' && role !== 'rubber')
      m.setBaseColorTexture(null)
        .setNormalTexture(null)
        .setMetallicRoughnessTexture(null)
        .setEmissiveTexture(null)
        .setOcclusionTexture(null)
  })
  for (const m of root.listMeshes())
    for (const p of m.listPrimitives()) {
      if (p.getMaterial()?.getName().startsWith('omit__')) {
        m.removePrimitive(p)
        p.dispose()
        continue
      }
      const mat = p.getMaterial()
      if (
        !mat.getBaseColorTexture() &&
        !mat.getNormalTexture() &&
        !mat.getMetallicRoughnessTexture() &&
        !mat.getEmissiveTexture() &&
        !mat.getOcclusionTexture() &&
        !mat.getName().startsWith('paint__')
      )
        p.setAttribute('TEXCOORD_0', null)
      if (mat.getName().startsWith('paint__')) p.setAttribute('COLOR_0', null)
    }
  await doc.transform(flatten(), prune({ keepAttributes: true, keepSolidTextures: true }))
  const bounds = new Box3(),
    v = new Vector3(),
    rot = new Matrix4().makeRotationY((rotation * Math.PI) / 180)
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue
    const tr = rot.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix()))
    for (const p of node.getMesh().listPrimitives()) {
      const a = p.getAttribute('POSITION').getArray()
      for (let i = 0; i < a.length; i += 3) bounds.expandByPoint(v.fromArray(a, i).applyMatrix4(tr))
    }
  }
  const scale = length / (bounds.max.x - bounds.min.x),
    center = bounds.getCenter(v)
  const tr = new Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z))
    .multiply(rot)
  let count = 0
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue
    node.setMatrix(tr.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix())).toArray())
    clearNodeTransform(node)
    for (const p of node.getMesh().listPrimitives())
      count += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3
  }
  // Preserve all triangles and keep original UVs, including where the source paint did not use them.
  const keep = { keepAttributes: true, keepSolidTextures: true }
  await doc.transform(
    dedup({ keepUniqueNames: true }),
    join({ keepNamed: false, cleanup: false }),
    prune(keep),
    weld({ overwrite: true }),
    prune(keep),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 91 }),
    async (d) => restoreParts(d, id),
    prune(keep),
    async (d) => occlusion(d, id),
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizationVolume: 'scene',
      quantizePosition: 16,
      quantizeNormal: 16,
      quantizeTexcoord: 16,
      cleanup: false,
    }),
    prune(keep),
  )
  const dest = 'public/vehicles/' + id + '.glb'
  await io.write(dest, doc)
  const entry = {
    id,
    make,
    model,
    series,
    length,
    height: +((bounds.max.y - bounds.min.y) * scale).toFixed(3),
    width: +((bounds.max.z - bounds.min.z) * scale).toFixed(3),
    triangles: count,
    credit,
  }
  console.log(id, entry.width, entry.height, count, Math.round(statSync(dest).size / 1000) + ' kB')
  const idx = data.findIndex((c) => c.id === id)
  if (idx < 0) data.push(entry)
  else data[idx] = entry
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n')
}
