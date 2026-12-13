import { remodel, teslaVariants } from './tesla-models.mjs'
import { restoreParts } from './vehicle-parts.mjs'
import { extraVehicles, verifiedAtlases, mirroredAtlases } from './vehicle-roster.mjs'
import { occlusion } from './occlusion.mjs'
// Offline preparation with the licensed source GLBs. Build an individual
// car with node tools/vehicles.mjs <source-directory> <id>, then run
// node tools/vehicle-axles.mjs <id> and npx tsx tools/guides.ts <id>.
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
  transformMesh,
  simplify,
  normals,
} from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { readdirSync, writeFileSync, statSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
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
  ...extraVehicles,
]
for (const [id, [base, model, series]] of Object.entries(teslaVariants)) {
  const [, key, make, , , length, rotation, roles] = vehicles.find(([name]) => name === base)
  vehicles.push([id, key, make, model, series, length, rotation, roles])
}
const directory = process.argv[2]
if (!directory) throw Error('Usage: node tools/vehicles.mjs <source-directory> [vehicle-id ...]')
const requested = new Set(process.argv.slice(3))
for (const id of requested)
  if (!vehicles.some(([vehicle]) => id === vehicle)) throw Error('Unknown vehicle ' + id)
const files = readdirSync(directory)
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  .setLogger(new Logger(Logger.Verbosity.ERROR))
await MeshoptEncoder.ready
await MeshoptSimplifier.ready
const out = 'src/data/cars.json'
const data = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : []
for (const [id, key, make, model, series, length, rotation, roles] of vehicles) {
  if (requested.size && !requested.has(id)) continue
  const variant = teslaVariants[id]
  const name = files.find(
    (f) => (f.startsWith(key) && f.endsWith('.glb')) || (id === 'xpeng-p7' && f === 'myp7mod.glb'),
  )
  if (!name) throw Error('Missing original GLB for ' + id + ', UID prefix ' + key)
  const file = resolve(directory, name)
  const doc = await io.read(file),
    root = doc.getRoot()
  // P7Show's Blender export omits glTF extras. Restore attribution only for
  // the verified file from github.com/Hades-Heyds/P7Show, app/src/main/assets/myp7mod.glb.
  if (id === 'xpeng-p7') {
    const digest = createHash('sha256').update(readFileSync(file)).digest('hex')
    if (digest !== 'f5e569c3983af12c44b673f611d696e7206461aa334e55270961124a996f13ef')
      throw Error('Unverified P7 geometry')
    root.getAsset().extras = {
      author:
        'supercarmodels (https://sketchfab.com/supercarmodels) / Hades-Heyds (https://github.com/Hades-Heyds/P7Show)',
      license: 'CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/)',
      source: 'https://sketchfab.com/3d-models/2022-xpeng-p7-e787dac0c6f84be7b39362fca9dc93da',
      title: '2022 XPeng P7',
    }
  }
  const credit = root.getAsset().extras
  if (
    (variant || extraVehicles.some((v) => v[0] === id)) &&
    id !== 'xpeng-p7' &&
    !credit?.source?.includes(key)
  )
    throw Error('Unexpected vehicle source for ' + id)
  // Bake the rest pose. Animated parent transforms would move the headlamp covers twice.
  for (const a of root.listAnimations()) a.dispose()
  // The 190 E has an unused armature. Otherwise flatten() leaves the
  // joint hierarchy intact and world transforms are applied twice.
  for (const skin of root.listSkins())
    if (!root.listNodes().some((node) => node.getSkin() === skin)) skin.dispose()
  if (!credit?.license?.includes('CC-BY-4.0')) throw Error('Confirm GLB license first: ' + name)
  // CabinWise removed damaged-glass and motion-blur overlays from this copy.
  if (id === 'model3-highland') {
    if (
      createHash('sha256').update(readFileSync(file)).digest('hex') !==
      '365fa1fa623caacd4bc9442387d6e5398fbec7ff24173ee386391688024ee78d'
    )
      throw Error('Unverified Highland geometry')
    credit.author += ' / Solomon Alemu, CabinWise (https://solomonalemu.com/cabinwise/)'
  }
  // Preserve both the original name and the author's current profile.
  if (id === 'celica') credit.author += ' / 3dmodels.cars (https://sketchfab.com/3dcarsmodels)'

  // The SU7 page and embedded author names differ. Retain both as recorded in
  // github.com/caozhangqing85-cyber/su7-3d-configurator/blob/main/ASSET_LICENSES.md.
  if (id === 'su7') credit.author = 'Mona x Supercars (@Car2022) / ' + credit.author
  // The monochrome export of the Wuling groups surfaces by their original
  // meshes. Keep those distinctions through joining and restore the parts
  // by their connected components in vehicle-parts.mjs.
  if (id === 'xingchen') {
    const original = root.listMaterials()[0]
    if (root.listMeshes().length !== 9 || root.listMaterials().length !== 1)
      throw Error('Unexpected Wuling source mesh layout')
    for (const [index, mesh] of root.listMeshes().entries()) {
      const material = index ? original.clone() : original
      for (const p of mesh.listPrimitives()) p.setMaterial(material)
    }
  }
  // Undo source-side batching of unrelated materials before flattening.
  // The table specifies glTF mesh indices, not scene instance indices. This
  // keeps shared left/right geometry and the complete original topology.
  const assignments = {
    'zeekr-x': {
      glass: [58, 60, 61, 66, 80, 99, 102, 115, 134, 149, 172],
      light: [33, 35, 55],
      rear: [158, 163, 164, 165],
    },
    'su7-ultra': {
      // Raised racing graphics and the duplicate rear shell.
      omit: [18, 21, 35, 41, 63],
      rim: [85, 90],
      chrome: [84, 86, 88, 89, 91, 93],
      rear: [82, 83],
      dark: [26, 80, 81, 106],
      trim: [94, 96, 98, 100],
    },
    'haval-dog': { rim: [58, 60, 62, 64], chrome: [16, 61, 63], light: [15] },
    s90: { lens: [108], chrome: [38, 41], dark: [86, 144] },
  }[id]
  if (assignments) {
    for (const [role, indices] of Object.entries(assignments)) {
      const index = root.listMaterials().length
      const material = doc.createMaterial('Recovered_' + role)
      ;(roles[role] ??= []).push(index)
      for (const n of indices) {
        const primitives = root.listMeshes()[n]?.listPrimitives()
        if (!primitives || primitives.length !== 1) throw Error('Unexpected mesh in ' + id)
        primitives[0].setMaterial(material)
      }
    }
  }

  if (id === 'mclaren-p1') {
    // Closed panels and front axles are authored in bind coordinates. The
    // skeleton is only for the exploded-view animation, not static geometry.
    for (const node of root.listNodes()) node.setSkin(null)
    for (const skin of root.listSkins()) skin.dispose()
    for (const mesh of root.listMeshes())
      for (const p of mesh.listPrimitives())
        for (const name of p.listSemantics())
          if (/^(JOINTS|WEIGHTS)_/.test(name)) p.setAttribute(name, null)
  }
  if (id === 'db11') {
    // The right-hand outer door skin is wound inside-out and its normals
    // also point into the cabin. Mirror just the two original exterior CAD
    // groups. Keep right-hand glass, badges, controls and interior intact.
    const nodes = new Map(root.listNodes().map((node) => [root.listMeshes().indexOf(node.getMesh()), node]))
    for (const [src, dst] of [
      [100, 119],
      [101, 120],
    ]) {
      const left = nodes.get(src)
      const right = nodes.get(dst)
      if (!left || !right || right.getParentNode().getName() !== 'Right Door')
        throw Error('Unexpected DB11 doors')
      const tr = new Matrix4()
        .fromArray(right.getParentNode().getWorldMatrix())
        .invert()
        .multiply(new Matrix4().makeScale(-1, 1, 1))
        .multiply(new Matrix4().fromArray(left.getWorldMatrix()))
      right.setMesh(left.getMesh()).setMatrix(tr.toArray())
    }
  }

  root.listMaterials().forEach((m, i) => {
    const role = Object.keys(roles).find((k) => roles[k].includes(i)) || 'standard'
    m.setName(role + '__' + i + '__' + m.getName())
    // The CX-5's tyre map has a baked studio reflection that would stay
    // frozen on the tread while driving. Keep its normal map.
    if (id === 'cx5' && role === 'rubber') m.setBaseColorTexture(null)
    // This concept uses single-surface carbon skirts, including mirrored
    // left/right surfaces. Preserve both sides and the dark satin finish.
    if (id === 'yinyang' && role === 'trim') {
      m.setName('standard__' + i + '__Carbon')
        .setDoubleSided(true)
        .setBaseColorFactor([0.012, 0.014, 0.02, 1])
        .setMetallicFactor(0.31)
        .setRoughnessFactor(0.39)
    }
    for (const ext of m.listExtensions()) m.setExtension(ext.extensionName, null)
    if (role !== 'standard' && role !== 'rubber')
      m.setBaseColorTexture(null)
        .setNormalTexture(null)
        .setMetallicRoughnessTexture(null)
        .setEmissiveTexture(null)
        .setOcclusionTexture(null)
  })
  // Remove detached extension declarations too. The Passat originally
  // requires the legacy specular/glossiness workflow, which GLTFLoader
  // no longer supports, even when all of its materials have been replaced.
  for (const ext of root.listExtensionsUsed())
    if (
      ext.extensionName.startsWith('KHR_materials_') &&
      !root.listMaterials().some((m) => m.getExtension(ext.extensionName))
    )
      ext.dispose()
  for (const m of root.listMeshes())
    for (const p of m.listPrimitives()) {
      if (p.getMode() !== 4 || p.getMaterial()?.getName().startsWith('omit__')) {
        m.removePrimitive(p)
        p.dispose()
        continue
      }
      const mat = p.getMaterial()
      // This export repeats the same UVs in ten channels. All of its
      // textures and our user-provided liveries use channel zero only.
      if (id === 'silvia')
        for (const attribute of p.listSemantics())
          if (/^TEXCOORD_[1-9]/.test(attribute)) p.setAttribute(attribute, null)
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
  // Non-uniform scales in this assembly shear some child transforms.
  // Decomposing them into TRS during flattening displaces the front lamps.
  // Bake the full product into each instance and omit the four unbound
  // cap assemblies floating outside the wheels in this 3DS export.
  if (id === 'golf') {
    const nodes = root.listNodes().map((node) => [node, node.getWorldMatrix()])
    for (const [node, matrix] of nodes) {
      const mesh = node.getMesh()
      if (node.getParentNode()?.getParentNode()?.getName().startsWith('Rim Logo')) {
        node.setMesh(null)
      } else if (mesh) {
        const instance = mesh.clone()
        transformMesh(instance, matrix)
        node.setMesh(instance)
      }
      node.setMatrix(new Matrix4().toArray())
    }
  }
  await doc.transform(flatten(), prune({ keepAttributes: true, keepSolidTextures: true }))
  // This independent BYD concept is a two-car exhibit. The two vehicles
  // share materials, but their meshes lie on opposite sides of z = -1.3 m.
  if (id === 'yinyang') {
    for (const node of root.listNodes()) {
      const primitive = node.getMesh()?.listPrimitives()[0]
      if (!primitive) continue
      const tr = new Matrix4().fromArray(node.getWorldMatrix())
      const first = new Vector3().fromArray(primitive.getAttribute('POSITION').getArray())
      if (first.applyMatrix4(tr).z < -1.3) node.setMesh(null)
    }
    await doc.transform(prune({ keepAttributes: true, keepSolidTextures: true }))
  }
  // Some sources instance a single wheel four times. Baking one transform
  // into a shared mesh would also move all other instances of that wheel.
  for (const node of root.listNodes()) {
    const mesh = node.getMesh()
    if (mesh && mesh.listParents().filter((p) => p.propertyType === 'Node').length > 1)
      node.setMesh(mesh.clone())
  }
  if (root.listMeshes().some((m) => m.listPrimitives().some((p) => !p.getAttribute('NORMAL'))))
    await doc.transform(normals({ overwrite: false }))
  const bounds = new Box3(),
    v = new Vector3(),
    rot = new Matrix4().makeRotationY((rotation * Math.PI) / 180)
  // Level reconstructed contact patches before measuring world bounds.
  if (id === 'celica') rot.premultiply(new Matrix4().makeRotationZ(Math.atan2(0.014, 2.563)))
  if (id === 'models-plaid') {
    rot.premultiply(new Matrix4().makeRotationX(-Math.atan2(0.005, 1.7)))
    rot.premultiply(new Matrix4().makeRotationZ(Math.atan2(0.003, 2.95)))
  }
  // The G70 was exported with its vertical axis mapped to +Z.
  if (id === 'g70') rot.multiply(new Matrix4().makeRotationX(-Math.PI / 2))
  if (id === 'mclaren-720s') rot.premultiply(new Matrix4().makeRotationZ(Math.atan2(0.038, 2.657)))
  if (id === 'huracan') rot.premultiply(new Matrix4().makeRotationZ(Math.atan2(0.012, 2.622)))
  if (id === '180sx') rot.premultiply(new Matrix4().makeRotationZ(-Math.atan2(0.012, 2.463)))
  // Source posed with the rear contact patch 74 mm above the front axle.
  if (id === 'challenger') rot.premultiply(new Matrix4().makeRotationZ(-Math.atan2(0.074, 2.964)))
  if (id === 'civic-ek9') rot.premultiply(new Matrix4().makeRotationZ(-Math.atan2(0.027, 2.631)))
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
  // Keep original UVs, including where the source paint did not use them.
  // Very dense sources are reduced before baking AO, with a bounded error.
  const keep = { keepAttributes: true, keepSolidTextures: true }
  await doc.transform(
    dedup({ keepUniqueNames: true }),
    join({ keepNamed: false, cleanup: false }),
    prune(keep),
    weld({ overwrite: true }),
    prune(keep),
    ...(count > 1100000 || id === 'mclaren-720s'
      ? [
          simplify({
            simplifier: MeshoptSimplifier,
            ratio: (id === 'mclaren-720s' ? 600000 : 900000) / count,
            error: 0.0003,
            lockBorder: true,
          }),
        ]
      : []),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 91 }),
    async (d) => restoreParts(d, variant?.[0] ?? id),
    async (d) => remodel(d, id, length, (bounds.max.y - bounds.min.y) * scale),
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
  count = root
    .listMeshes()
    .reduce(
      (total, mesh) =>
        total +
        mesh
          .listPrimitives()
          .reduce(
            (n, prim) =>
              n + (prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount()) / 3,
            0,
          ),
      0,
    )
  // Some authors renamed their profile after the archived export. Keep
  // the embedded attribution in the GLB and show both in the catalogue.
  const currentName = {
    a7: 'Chrisaelus (https://sketchfab.com/chrisaelus)',
    db11: 'Hari Prasath R (https://sketchfab.com/Haris3D)',
    roush: '_the.render.box_ (https://sketchfab.com/_the.render.box_)',
    'porsche-918':
      'DisneyCars (https://sketchfab.com/3d-models/2015-porsche-918-spyder-e98b813802aa4658a54953ca8fa0d604)',
  }[id]
  const displayCredit = currentName ? { ...credit, author: credit.author + ' / ' + currentName } : credit
  const entry = {
    id,
    make,
    model,
    series,
    length: variant?.[3] ?? length,
    height: variant?.[5] ?? +((bounds.max.y - bounds.min.y) * scale).toFixed(3),
    width: +((bounds.max.z - bounds.min.z) * scale).toFixed(3),
    triangles: count,
    ...(variant
      ? {
          derivedFrom: variant[0],
          nativeUV: verifiedAtlases.has(variant[0]) || mirroredAtlases.has(variant[0]),
        }
      : {}),
    ...(extraVehicles.some((v) => v[0] === id)
      ? { nativeUV: verifiedAtlases.has(id) || mirroredAtlases.has(id) }
      : {}),
    credit: displayCredit,
  }
  console.log(id, entry.width, entry.height, count, Math.round(statSync(dest).size / 1000) + ' kB')
  const idx = data.findIndex((c) => c.id === id)
  if (idx < 0) data.push(entry)
  else data[idx] = entry
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n')
}
