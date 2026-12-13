// Extract rolling geometry from the exact shipped (quantized, reordered) GLBs.
// The sidecar is a byte per triangle, typically compressing to under 1 KiB.
// Keep the static editor meshes merged and their UVs, normals and AO intact.
import { NodeIO, Logger } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Vector3, Matrix4 } from 'three'
import { deflateSync } from 'fflate'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .setLogger(new Logger(Logger.Verbosity.ERROR))
await MeshoptDecoder.ready
const folder = 'public/vehicles/axles/'
const out = 'src/data/axles.json'
const cars = JSON.parse(readFileSync('src/data/cars.json', 'utf8'))
const axles = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {}
mkdirSync(folder, { recursive: true })

async function readGeometry(id) {
  const doc = await io.read('public/vehicles/' + id + '.glb')
  const parts = []
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue
    const matrix = new Matrix4().fromArray(node.getWorldMatrix()),
      v = new Vector3(),
      src = []
    for (const p of node.getMesh().listPrimitives()) {
      const points = p.getAttribute('POSITION'),
        indices = p.getIndices()?.getArray()
      if (!indices) continue
      const xyz = new Float32Array(points.getCount() * 3)
      for (let i = 0; i < points.getCount(); ++i)
        v.fromArray(points.getElement(i, src))
          .applyMatrix4(matrix)
          .toArray(xyz, i * 3)
      const name = p.getMaterial().getName()
      parts.push({ name, xyz, indices })
    }
  }
  return parts
}

// Recover connectivity across UV seams and split normals. This also keeps
// the nearby fender, suspension and undershield completely stationary.
function components({ xyz, indices }) {
  const count = xyz.length / 3
  const labels = Int32Array.from({ length: count }, (_, i) => i)
  function root(i) {
    while (i !== labels[i]) i = labels[i] = labels[labels[i]]
    return i
  }
  const locations = new Map()
  for (let i = 0; i < count; ++i) {
    const key =
      Math.round(xyz[3 * i] * 10000) * 2 ** 32 +
      Math.round(xyz[3 * i + 1] * 10000) * 2 ** 16 +
      Math.round(xyz[3 * i + 2] * 10000)
    const prev = locations.get(key)
    if (prev === undefined) locations.set(key, i)
    else labels[i] = prev
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i])
    labels[root(indices[i + 1])] = labels[root(indices[i + 2])] = a
  }
  const boxes = new Map()
  for (let i = 0; i < count; ++i) {
    const key = (labels[i] = root(i))
    let box = boxes.get(key)
    if (!box) {
      box = {
        x0: Infinity,
        x1: -Infinity,
        y0: Infinity,
        y1: -Infinity,
        z0: Infinity,
        z1: -Infinity,
        n: 0,
        vertices: [],
      }
      boxes.set(key, box)
    }
    const x = xyz[i * 3],
      y = xyz[i * 3 + 1],
      z = xyz[i * 3 + 2]
    box.x0 = Math.min(x, box.x0)
    box.x1 = Math.max(x, box.x1)
    box.y0 = Math.min(y, box.y0)
    box.y1 = Math.max(y, box.y1)
    box.z0 = Math.min(z, box.z0)
    box.z1 = Math.max(z, box.z1)
    ++box.n
    box.vertices.push(i * 3)
  }
  return { labels, boxes }
}
// Minimise the projected width of the tyre. Some source cars are posed
// with a steering angle and many sport cars have significant camber.
function fit(parts, sx, sz) {
  const candidates = []
  for (const part of parts) {
    if (!part.boxes) continue
    for (const b of part.boxes.values()) {
      const { x0, x1, y0, y1, z0, z1 } = b
      const w = x1 - x0,
        h = y1 - y0
      if (
        y0 > 0.065 ||
        w < 0.42 ||
        Math.abs(w - h) > 0.08 ||
        h > 1.12 ||
        sz * (z0 + z1) < 0.7 ||
        sx * (x0 + x1) < 1.1
      )
        continue
      candidates.push({ ...b, part })
    }
  }
  if (!candidates.length) throw Error('Cannot find wheel components')
  candidates.sort(({ y0: a }, { y0: b }) => a - b)
  const first = candidates[0]
  let row = candidates.filter((b) => b.y0 < first.y0 + 0.007)
  // A narrow strip of tread can sit slightly below the sidewall. Recover
  // the full width of that tyre before testing its rim and brake assembly.
  if (row.every((b) => b.z1 - b.z0 < 0.14))
    row = candidates.filter(
      (b) => b.y0 < first.y0 + 0.025 && Math.abs(b.x0 + b.x1 - first.x0 - first.x1) < 0.04,
    )
  function extent(dx, dy, dz) {
    let lo = Infinity,
      hi = -Infinity
    for (const b of row) {
      const xyz = b.part.xyz
      for (const i of b.vertices) {
        const d = xyz[i] * dx + xyz[i + 1] * dy + xyz[i + 2] * dz
        lo = Math.min(d, lo)
        hi = Math.max(d, hi)
      }
    }
    return { mid: (lo + hi) * 0.5, width: hi - lo }
  }
  let yaw = 0,
    camber = 0,
    best = Infinity
  function test(a, b) {
    const depth = extent(Math.sin(a) * Math.cos(b), -Math.sin(b), Math.cos(a) * Math.cos(b)).width
    if (depth < best) {
      yaw = a
      camber = b
      best = depth
    }
  }
  for (let i = -25; i <= 25; ++i) test(i * 0.03, 0)
  for (let k = 0; k < 4; ++k) {
    const step = 0.03 * Math.pow(0.2, k),
      a = yaw,
      b = camber
    for (let j = -6; j <= 6; ++j) test(a, b + j * step)
    for (let j = -6; j <= 6; ++j) test(a + j * step, camber)
  }
  if (Math.abs(yaw) < 0.004) yaw = 0
  if (Math.abs(camber) < 0.004) camber = 0
  const xs = Math.sin(yaw),
    xc = Math.cos(yaw),
    ys = Math.sin(camber),
    yc = Math.cos(camber)
  const u = extent(xc, 0, -xs),
    v = extent(xs * ys, yc, xc * ys),
    w = extent(xs * yc, -ys, xc * yc)
  const x = u.mid * xc + v.mid * xs * ys + w.mid * xs * yc
  const y = v.mid * yc - w.mid * ys
  const z = -u.mid * xs + v.mid * xc * ys + w.mid * xc * yc
  const r = (u.width + v.width) * 0.25
  return [x, y, z, r, yaw, camber, w.width].map((d) => +d.toFixed(5))
}

function membership(part, centres) {
  const { xyz, name, indices, boxes, labels } = part
  const bins = new Uint8Array(xyz.length / 3)
  const result = new Uint8Array(indices.length / 3)
  let haveWheel = false
  const caliper = /^brake__|call?iper|frein|brembo/i.test(name)
  const known = /^(rim|rubber)__|wheel|rim|t[iy]re|pneu|rotor|jante|brake.?di[sc][ck]/i.test(name)
  for (const [id, b] of boxes) {
    const n = (b.x0 + b.x1 > 0 ? 2 : 0) + (b.z0 + b.z1 < 0 ? 1 : 0)
    const [x, y, z, r, yaw, camber, width] = centres[n]
    const xs = Math.sin(yaw),
      xc = Math.cos(yaw),
      ys = Math.sin(camber),
      yc = Math.cos(camber)
    let rho = 0,
      off = 0
    for (const i of b.vertices) {
      const a = xyz[i] - x,
        t = xyz[i + 1] - y,
        c = xyz[i + 2] - z
      const u = xc * a - xs * c,
        v = xs * ys * a + yc * t + xc * ys * c,
        w = xs * yc * a - ys * t + xc * yc * c
      rho = Math.max(rho, u * u + v * v)
      off = Math.max(off, Math.abs(w))
    }
    const margin = known ? 0.054 : 0.022
    if (rho > (r + margin * 0.5) ** 2 || off > width * 0.5 + margin) continue
    bins[id] = n + (caliper ? 5 : 1)
    haveWheel = true
  }
  if (!haveWheel) return
  const totals = new Uint32Array(9)
  for (let i = 0; i < result.length; ++i) {
    const wheel = bins[labels[indices[3 * i]]]
    result[i] = wheel
    ++totals[wheel]
  }
  if (process.env.REPORT) console.log('  ', name, Array.from(totals).join(' '))
  return result
}

// Three's GLTFLoader replaces material names when it installs the custom
// finishes. Match a primitive by vertex count and exact decoded index order.
function fingerprint(xyz, indices) {
  let hash = 0
  for (const i of indices) hash = Math.imul(hash ^ i, 16777619)
  return [xyz.length / 3, indices.length, hash].join('/')
}

for (const car of cars) {
  const id = car.id
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
  const parts = await readGeometry(id)
  for (const p of parts) {
    if (/^(paint|glass|red|light|rear|lens)__/.test(p.name)) continue
    Object.assign(p, components(p))
    // Each sidewall of the S213 is split into many tread arcs. Group all
    // vertices of that tyre by quadrant when fitting the rolling radius.
    // Keep the original islands and exact indices for the drive sidecar.
    if (id === 'e63-wagon' && p.name.startsWith('rubber__27__')) {
      const groups = new Map()
      for (let i = 0; i < p.xyz.length; i += 3) {
        const x = p.xyz[i],
          y = p.xyz[i + 1],
          z = p.xyz[i + 2]
        const key = (x < 0 ? 0 : 2) + (z < 0 ? 1 : 0)
        let box = groups.get(key)
        if (!box) {
          box = { x0: x, x1: x, y0: y, y1: y, z0: z, z1: z, vertices: [] }
          groups.set(key, box)
        }
        box.x0 = Math.min(x, box.x0)
        box.x1 = Math.max(x, box.x1)
        box.y0 = Math.min(y, box.y0)
        box.y1 = Math.max(y, box.y1)
        box.z0 = Math.min(z, box.z0)
        box.z1 = Math.max(z, box.z1)
        box.vertices.push(i)
        p.labels[i / 3] = key
      }
      p.boxes = groups
    }
  }
  try {
    const centres = [fit(parts, -1, 1), fit(parts, -1, -1), fit(parts, 1, 1), fit(parts, 1, -1)]
    const metadata = [],
      masks = []
    const totals = new Uint32Array(9)
    const counts = new Map()
    for (const p of parts) {
      p.key = fingerprint(p.xyz, p.indices)
      counts.set(p.key, (counts.get(p.key) ?? 0) + 1)
    }
    for (const p of parts) {
      if (!p.boxes) continue
      const mask = membership(p, centres)
      if (!mask) continue
      // Instances can share exact topology at different positions. Supply a
      // local vertex as a tie breaker for those meshes only.
      const anchor = counts.get(p.key) > 1 ? [Array.from(p.xyz.subarray(0, 3), (n) => +n.toFixed(5))] : []
      metadata.push([p.key, mask.length, ...anchor])
      masks.push(mask)
      for (const k of mask) totals[k]++
    }
    if (totals.slice(1, 5).some((n) => n < 180)) throw Error('Fewer than four wheels')
    const bytes = Buffer.concat([Buffer.from(JSON.stringify([centres, metadata]) + '\n'), ...masks])
    const encoded = deflateSync(bytes, { level: 9 })
    writeFileSync(folder + id + '.deflate', encoded)
    axles[id] = { front: centres[0].slice(0, 4), rear: centres[2].slice(0, 4) }
    console.log(
      id,
      ...centres.filter((_, j) => j % 2 === 0).map((row) => row.join(' ')),
      Array.from(totals.slice(1)).join('/'),
      encoded.length,
    )
  } catch (e) {
    console.error(id, e.message)
    process.exitCode = 1
  }
}
writeFileSync(out, JSON.stringify(axles, null, 2) + '\n')
