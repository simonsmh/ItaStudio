// node tools/road-traffic.mjs, after tools/vehicle-axles.mjs.
// Produce one compact, independent traffic LOD per car. Never change the
// source car library, meshes used in the editor, or user-imported vehicles.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { NodeIO, Logger } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'
import { Matrix3, Matrix4, Vector3 } from 'three'
import { deflateSync, inflateSync } from 'fflate'

const cars = JSON.parse(readFileSync('src/data/cars.json', 'utf8'))
const out = 'public/roads/traffic'
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .setLogger(new Logger(Logger.Verbosity.ERROR))
await MeshoptDecoder.ready
await MeshoptSimplifier.ready
// Lamp optical centres in the original model frame, Y up, nose facing -X.
const lamps = {
  mazda6: [
    [-2.044, 0.696, 0.637],
    [2.153, 0.868, 0.656],
  ],
  explorer: [
    [-2.255, 0.997, 0.725],
    [2.349, 1.085, 0.721],
  ],
  k5: [
    [-2.175, 0.67, 0.613],
    [2.251, 0.859, 0.648],
  ],
  a45: [
    [-1.942, 0.685, 0.626],
    [1.999, 0.88, 0.663],
  ],
}
// Spend triangles on silhouette, wheel curvature and reflective panels;
// trim inside the cabin and engine bay needs far less detail at road speed.
const budget = {
  paint: 3900,
  glass: 720,
  rim: 1590,
  rubber: 1320,
  dark: 1470,
  trim: 1270,
  standard: 750,
  brake: 130,
  light: 190,
  lens: 320,
  rear: 280,
  red: 120,
  chrome: 790,
}
const roles = Object.keys(budget)

function wheels(id) {
  const raw = inflateSync(readFileSync('public/vehicles/axles/' + id + '.deflate'))
  let offset = raw.indexOf(10) + 1
  const [hubs, parts] = JSON.parse(new TextDecoder().decode(raw.subarray(0, offset)))
  if (hubs.length !== 4 || hubs.some((h) => h[4] || h[5]))
    throw Error('Expected a straight rest pose for ' + id)
  const masks = parts.map(([key, n, anchor]) => {
    const bytes = raw.subarray(offset, offset + n)
    offset += n
    return { key, anchor, bytes }
  })
  return { hubs, masks }
}

function rig(masks, indices, positions) {
  let hash = 0
  for (const i of indices) hash = Math.imul(hash ^ i, 16777619)
  const key = [positions.length / 3, indices.length, hash].join('/')
  const first = new Vector3().fromArray(positions)
  const at = masks.findIndex(
    (m) => m.key === key && (!m.anchor || first.distanceToSquared(new Vector3(...m.anchor)) < 1e-7),
  )
  const axle = new Uint8Array(positions.length / 3)
  if (at >= 0) {
    const { bytes } = masks.splice(at, 1)[0]
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] > 4) continue // static calipers
      for (let k = 0; k < 3; k++) axle[indices[i * 3 + k]] = bytes[i]
    }
  }
  return axle
}

async function build(id) {
  const { credit } = cars.find((c) => c.id === id)
  if (!credit.license.includes('CC-BY-4.0')) throw Error('Review model license for ' + id)
  const { hubs, masks } = wheels(id)
  const doc = await io.read('public/vehicles/' + id + '.glb')
  const pieces = []
  const totals = {}
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue
    const matrix = new Matrix4().fromArray(node.getWorldMatrix())
    for (const p of node.getMesh().listPrimitives()) {
      const role = p.getMaterial()?.getName().split(/__|\./)[0] || 'standard'
      if (!roles.includes(role)) throw Error('Unhandled finish ' + role)
      totals[role] = (totals[role] || 0) + p.getIndices().getCount()
      pieces.push({ p, role, matrix })
    }
  }
  const vertices = [],
    elements = [],
    spinning = [0, 0, 0, 0, 0]
  const bounds = [0, 0, 0]
  const v = new Vector3(),
    u = []
  for (const { p, role, matrix } of pieces) {
    const normalsMatrix = new Matrix3().getNormalMatrix(matrix)
    const pos = p.getAttribute('POSITION'),
      nor = p.getAttribute('NORMAL'),
      ao = p.getAttribute('COLOR_0')
    const indices = new Uint32Array(p.getIndices().getArray())
    const positions = new Float32Array(pos.getCount() * 3),
      normals = new Float32Array(positions.length)
    for (let i = 0; i < pos.getCount(); i++) {
      v.fromArray(pos.getElement(i, u))
        .applyMatrix4(matrix)
        .toArray(positions, i * 3)
      v.fromArray(nor.getElement(i, u))
        .applyNormalMatrix(normalsMatrix)
        .toArray(normals, i * 3)
    }
    const axle = rig(masks, indices, positions)
    const target = Math.max(26, Math.round((budget[role] * indices.length) / totals[role])) * 3
    const reduced =
      target >= indices.length
        ? indices
        : MeshoptSimplifier.simplifyWithAttributes(
            indices,
            positions,
            3,
            normals,
            3,
            [0.014, 0.014, 0.014],
            null,
            target,
            0.04,
            ['Permissive', 'Prune', 'RegularizeLight'],
          )[0]
    const remap = new Int32Array(pos.getCount()).fill(-1)
    for (const i of reduced) {
      if (remap[i] < 0) {
        remap[i] = vertices.length / 12
        // 12-byte interleaved vertex. Positions in 1/8192 m, signed
        // normalized normals, then finish, baked ambient light, hub ID.
        for (let j = 0; j < 3; j++) {
          const x = positions[i * 3 + j]
          bounds[j] = Math.max(bounds[j], Math.abs(x))
          const q = Math.round(x * 8192)
          if (Math.abs(q) > 32767) throw Error('position overflow')
          vertices.push(q & 255, (q >> 8) & 255)
        }
        for (let j = 0; j < 3; j++) vertices.push(Math.round(normals[i * 3 + j] * 127) & 255)
        vertices.push(
          roles.indexOf(role),
          ao ? Math.round(255 * Math.min(1, ao.getElement(i, u)[0])) : 255,
          axle[i],
        )
        spinning[axle[i]]++
      }
      elements.push(remap[i])
    }
  }
  const count = vertices.length / 12
  if (count >= 65536 || masks.length || spinning.some((n) => n < 48))
    throw Error('Invalid reduction ' + id + ' ' + count + ' ' + masks.length + ' ' + spinning)
  console.log(id, count, 'vertices', elements.length / 3, 'triangles', spinning.join('/'))
  const [front, rear] = lamps[id]
  const data = {
    id,
    credit,
    count,
    indexCount: elements.length,
    hubs,
    front,
    rear,
    bounds: bounds.map((x) => Math.ceil(x * 1000) / 1000),
  }
  const body = Buffer.from(vertices)
  const index = Buffer.alloc(elements.length * 2)
  elements.forEach((v, i) => index.writeUInt16LE(v, i * 2))
  return { data, body, index }
}

const header = { version: 1, roles, cars: [] },
  chunks = []
for (const id of Object.keys(lamps)) {
  const { data, body, index } = await build(id)
  header.cars.push(data)
  chunks.push(body, index)
}
const bytes = deflateSync(Buffer.concat([Buffer.from(JSON.stringify(header) + '\n'), ...chunks]), {
  level: 9,
})
console.log('Fleet', bytes.length, 'bytes')
mkdirSync(out, { recursive: true })
writeFileSync(out + '/fleet.deflate', bytes)
writeFileSync(
  out + '/credits.txt',
  [
    'ItaStudio • Oncoming traffic',
    'Vehicle models licensed under Creative Commons Attribution 4.0 International',
    'https://creativecommons.org/licenses/by/4.0/',
    'Adaptations by ItaStudio: rescaled, aligned and rigged for rolling wheels,',
    'reduced detail, merged meshes, quantized attributes and replacement finishes',
    'with new headlamps and tail lamps. See tools/road-traffic.mjs.',
    '',
    ...header.cars.flatMap(({ credit: c }) => [c.title + ' — ' + c.author, c.source, '']),
  ].join('\n'),
)
