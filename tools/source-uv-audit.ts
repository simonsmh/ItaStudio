// Offline acceptance check against the decoded paint geometry.
// UV_SIZE=4096 npx tsx tools/source-uv-audit.ts [model3 ...]
import assert from 'node:assert/strict'
import { NodeIO, Logger } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three'
import fleet from '../src/data/cars.json'
import { sourceUVProfile } from '../src/data/sourceUV'
import { applyBodyUV } from '../src/engine/bodyUV'
import { sourceAtlas } from '../src/engine/sourceUV'
import type { Car } from '../src/studio/types'

const size = Number(process.env.UV_SIZE || 1024)
assert.ok(Number.isInteger(size) && size >= 256 && size <= 8192)
type Paint = { pos: Float32Array; idx: Uint32Array; uv: Float32Array }

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .setLogger(new Logger(Logger.Verbosity.ERROR))
await MeshoptDecoder.ready

async function readPaint(car: Car): Promise<Paint[]> {
  const doc = await io.read('public/vehicles/' + car.id + '.glb')
  const nodes: Mesh[] = []
  for (const node of doc.getRoot().listNodes()) {
    for (const p of node.getMesh()?.listPrimitives() || []) {
      if (!p.getMaterial()?.getName().startsWith('paint__')) continue
      const g = new BufferGeometry()
      for (const [source, key] of [
        ['POSITION', 'position'],
        ['TEXCOORD_0', 'uv'],
        ['_REGION', '_region'],
      ]) {
        const a = p.getAttribute(source)
        const array = a?.getArray()
        if (a && array) {
          assert.ok(
            array instanceof Float32Array ||
              array instanceof Uint16Array ||
              array instanceof Int16Array ||
              array instanceof Uint8Array ||
              array instanceof Int8Array,
          )
          g.setAttribute(key, new BufferAttribute(array, a.getElementSize(), a.getNormalized()))
        }
      }
      const indices = p.getIndices()?.getArray()
      if (indices) {
        assert.ok(
          indices instanceof Uint32Array || indices instanceof Uint16Array || indices instanceof Uint8Array,
        )
        g.setIndex(new BufferAttribute(indices, 1))
      }
      const m = new Mesh(g)
      m.matrixWorld.fromArray(node.getWorldMatrix())
      nodes.push(m)
    }
  }
  const body = { car, nodes }
  const maps = sourceAtlas(body)
  const point = new Vector3()
  const panels = maps.map(({ source, uv, index }, i) => {
    const { geometry, matrixWorld } = nodes[i]
    const pos = new Float32Array(source.length * 3)
    for (let j = 0; j < source.length; j++)
      point
        .fromBufferAttribute(geometry.attributes.position, source[j])
        .applyMatrix4(matrixWorld)
        .toArray(pos, j * 3)
    assert.ok(
      uv.every((t) => Number.isFinite(t) && t >= 0 && t <= 1),
      car.id + ' out of bounds',
    )
    return { pos, uv, idx: index }
  })
  // A user can request a sheet before or after applying a studio texture.
  // Triangle order is preserved, vertex counts and indices need not match.
  applyBodyUV(body)
  const after = sourceAtlas({ ...body, studioUV: true })
  for (let i = 0; i < maps.length; i++) {
    const m = maps[i],
      a = after[i]
    assert.equal(m.index.length, a.index.length)
    for (let j = 0; j < m.index.length; j++) {
      const l = 2 * m.index[j],
        r = 2 * a.index[j]
      if (m.uv[l] !== a.uv[r] || m.uv[l + 1] !== a.uv[r + 1])
        throw Error(car.id + ' changed template at corner ' + j)
    }
  }
  return panels
}

// Classify by triangle centroid, counting both duplicate samples on the same
// half and samples shared across left/right. Include only pixel centres;
// padding is an export concern and must not be treated as an island.
function overlap(panels: Paint[]) {
  const mask = new Uint8Array(size * size)
  for (const { pos, idx, uv } of panels) {
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2],
        bit = pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2] >= 0 ? 1 : 2
      let ax = uv[2 * a] * size,
        ay = uv[2 * a + 1] * size,
        bx = uv[2 * b] * size,
        by = uv[2 * b + 1] * size,
        cx = uv[2 * c] * size,
        cy = uv[2 * c + 1] * size
      if (ay > by) {
        ;[ax, bx] = [bx, ax]
        ;[ay, by] = [by, ay]
      }
      if (by > cy) {
        ;[bx, cx] = [cx, bx]
        ;[by, cy] = [cy, by]
      }
      if (ay > by) {
        ;[ax, bx] = [bx, ax]
        ;[ay, by] = [by, ay]
      }
      if (ay === cy) continue
      for (let y = Math.ceil(ay - 0.5); y < Math.ceil(cy - 0.5); y++) {
        const t = y + 0.5
        const x1 = ax + ((t - ay) * (cx - ax)) / (cy - ay)
        const x2 =
          t < by ? ax + ((t - ay) * (bx - ax)) / (by - ay) : bx + ((t - by) * (cx - bx)) / (cy - by)
        for (let x = Math.ceil(Math.min(x1, x2) - 0.5); x < Math.ceil(Math.max(x1, x2) - 0.5); x++) {
          const j = y * size + x
          if (mask[j] & bit) mask[j] |= 4
          mask[j] |= bit
        }
      }
    }
  }
  let used = 0,
    shared = 0,
    repeat = 0
  for (const sample of mask) {
    if (sample) used++
    if ((sample & 3) === 3) shared++
    if (sample & 4) repeat++
  }
  return { fill: used / mask.length, shared, repeat: repeat / used }
}

// Orthographic visibility test on the exposed door belt. Resolve the nearest
// triangle on each side rather than counting inward-facing sill or trim area.
// Require both positive reading direction and correct handedness.

function auditDoors(panels: Paint[], car: Car, wide = 0.185) {
  const w = 288,
    h = 72,
    n = w * h
  const signal = new Uint8Array(n * 2)
  const zbuf = new Float32Array(2 * n).fill(-Infinity)
  const where = new Uint32Array(n * 2)
  const x0 = car.length * wide,
    xspan = 2 * x0
  const y0 = car.height * 0.26,
    yspan = car.height * 0.31
  for (const { pos, idx, uv } of panels) {
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2]
      const ax = ((pos[3 * a] + x0) * w) / xspan,
        ay = ((pos[3 * a + 1] - y0) * h) / yspan
      const bx = ((pos[3 * b] + x0) * w) / xspan,
        by = ((pos[3 * b + 1] - y0) * h) / yspan
      const cx = ((pos[3 * c] + x0) * w) / xspan,
        cy = ((pos[3 * c + 1] - y0) * h) / yspan
      const z = pos[3 * a + 2],
        dzb = pos[3 * b + 2] - z,
        dzc = pos[3 * c + 2] - z
      const side = z >= 0 ? 0 : 1,
        sz = side === 0 ? 1 : -1
      if (Math.max(Math.abs(z), Math.abs(z + dzb), Math.abs(z + dzc)) < car.width * 0.295) continue
      const minx = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
        maxx = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
      const miny = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
        maxy = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
      if (maxx < minx || maxy < miny) continue
      const x1 = bx - ax,
        x2 = cx - ax,
        y1 = by - ay,
        y2 = cy - ay
      const det = x1 * y2 - y1 * x2
      if (Math.abs(det) < 1e-10) continue
      const ua = uv[2 * a],
        va = uv[2 * a + 1],
        ub = uv[2 * b] - ua,
        vb = uv[2 * b + 1] - va,
        uc = uv[2 * c] - ua,
        vc = uv[2 * c + 1] - va
      const handed = ((ub * vc - uc * vb) * sz) / det
      const horizontal = ((ub * y2 - uc * y1) * sz) / det
      const vertical = (x1 * vc - x2 * vb) / det
      const flag =
        Math.abs(ub * vc - uc * vb) < 1e-15 ? 1 : handed > 0 ? 2 : horizontal <= 0 || vertical >= 0 ? 3 : 4
      for (let y = miny; y <= maxy; y++)
        for (let x = minx; x <= maxx; x++) {
          const dx = x + 0.5 - ax,
            dy = y + 0.5 - ay
          const q = (dx * y2 - x2 * dy) / det,
            r = (x1 * dy - y1 * dx) / det
          if (q < 0 || r < 0 || q + r > 1) continue
          const j = side * n + y * w + x,
            s = sz * (z + q * dzb + r * dzc)
          if (s < zbuf[j] || s < car.width * 0.295) continue
          zbuf[j] = s
          signal[j] = flag
          where[j] =
            Math.floor((ua + q * ub + r * uc) * 512) + Math.floor((va + q * vb + r * vc) * 512) * 512
        }
    }
  }
  const numbers = [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ]
  const used = [new Set<number>(), new Set<number>()]
  for (let j = 0; j < signal.length; j++) {
    const k = j >= n ? 1 : 0
    numbers[k][signal[j]]++
    if (signal[j] >= 2) used[k].add(where[j])
  }
  let conflict = 0
  for (const i of used[0]) if (used[1].has(i)) conflict++
  return {
    side: numbers.map((counts) => ({
      visible: 1 - counts[0] / n,
      valid: 1 - counts[1] / (n - counts[0]),
      mirror: counts[2] / (n - counts[0]),
      rotate: counts[3] / (n - counts[0]),
      upright: counts[4] / (n - counts[0]),
    })),
    conflict: conflict / Math.min(used[0].size, used[1].size),
  }
}

const wanted = process.argv.slice(2)
const cars = (fleet as Car[]).filter((c) => sourceUVProfile(c) && (!wanted.length || wanted.includes(c.id)))
assert.ok(
  cars.length > 0 && wanted.every((id) => cars.some((c) => c.id === id)),
  'Unknown or unsupported source sheet',
)
console.log('mesh, occupancy, cross-side pixels, same-side reuse, exposed door orientation L/R')
const pct = (value: number) => (100 * value).toFixed(3) + '%'
for (const car of cars) {
  const panels = await readPaint(car)
  const sheet = overlap(panels)
  const door = auditDoors(panels, car)
  console.log(
    car.id,
    pct(sheet.fill),
    sheet.shared,
    pct(sheet.repeat),
    ...door.side.map((s) => pct(s.upright)),
  )
  assert.ok(
    sheet.fill > 0.14 && sheet.repeat < 0.01 && sheet.shared / size / size < 0.00001,
    car.id + ' island overlap',
  )
  assert.ok(
    door.conflict === 0 && door.side.every((s) => s.visible > 0.2 && s.upright > 0.98),
    car.id + ' door coverage or orientation',
  )
}
console.log(
  'Verified ' + cars.length + ' source layouts at ' + size + ' px with stable pre/post-studio UVs',
)
