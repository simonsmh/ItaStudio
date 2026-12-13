// ItaStudio Source UV v1. Repack a decoded GLB texture channel, without
// projecting any replacement polygons. Only rigid rotation, reflection,
// translation and a uniform scale are applied to each original UV island.
// The weld, ordering, spacing and fit rules form a saved-file format.
import { Vector3, type Mesh } from 'three'
import { sourceUVProfile } from '../data/sourceUV'
import { replacePaintUV, type UVMap } from './bodyUV'
import type { Vehicle } from './surfaces'

type Body = Pick<Vehicle, 'car' | 'nodes'> & Partial<Pick<Vehicle, 'studioUV' | 'sourceUV'>>
const step = 5 // world X,Y,Z and decoded U,V
const grid = 4096
const pad = 10

class Patch {
  // area, average normal, first and second moments of position and UV
  area = 0
  mass = 0
  uvArea = 0
  nx = 0
  ny = 0
  nz = 0
  x = 0
  y = 0
  z = 0
  u = 0
  v = 0
  xu = 0
  xv = 0
  yu = 0
  yv = 0
  zu = 0
  zv = 0
  // Orthonormal orientation and physical scale.
  a = 1
  b = 0
  c = 0
  d = 1
  scale = 1
  u0 = Infinity
  v0 = Infinity
  u1 = -Infinity
  v1 = -Infinity
  row = 2
  along = 0
  w = 0
  h = 0
  left = 0
  top = 0
}

function moment(p: Patch, coords: Float32Array, k: number, weight: number) {
  const x = coords[k] * weight,
    y = coords[k + 1] * weight,
    z = coords[k + 2] * weight
  const u = coords[k + 3],
    v = coords[k + 4]
  p.x += x
  p.y += y
  p.z += z
  p.u += u * weight
  p.v += v * weight
  p.xu += x * u
  p.xv += x * v
  p.yu += y * u
  p.yv += y * v
  p.zu += z * u
  p.zv += z * v
}

// Orthogonal Procrustes fit. World data solely chooses how to turn the
// existing chart so horizontally drawn letters read correctly on both sides.
// A reflected atlas can share vertices along its centre seam. Those corners
// were split by winding before computing either half's transform.
function orient(p: Patch, width: number) {
  if (!p.area) return
  p.x /= p.mass
  p.y /= p.mass
  p.z /= p.mass
  p.u /= p.mass
  p.v /= p.mass
  p.xu -= p.x * p.u * p.mass
  p.xv -= p.x * p.v * p.mass
  p.yu -= p.y * p.u * p.mass
  p.yv -= p.y * p.v * p.mass
  p.zu -= p.z * p.u * p.mass
  p.zv -= p.z * p.v * p.mass
  let a, b, c, d
  if (p.nz >= Math.max(p.nx, p.ny) || (Math.abs(p.z) > width * 0.365 && p.nz > p.ny * 0.65)) {
    const sign = p.z >= 0 ? 1 : -1
    a = p.xu * sign
    b = p.xv * sign
    c = -p.yu
    d = -p.yv
    // Reserve the first two strips for the main skins, excluding door
    // jambs and sills. Do not insert a recessed panel between adjacent doors.
    if (p.area > 0.23 && (p.mass > 14 * p.area || p.area > 2.2) && Math.abs(p.z) > width * 0.27) {
      p.row = sign > 0 ? 0 : 1
      p.along = p.x * sign
    }
  } else if (p.ny >= p.nx) {
    a = p.xu
    b = p.xv
    c = p.zu
    d = p.zv
  } else {
    const sign = p.x < 0 ? 1 : -1
    a = p.zu * sign
    b = p.zv * sign
    c = -p.yu
    d = -p.yv
  }
  const sign = a * d >= b * c ? 1 : -1
  const ex = a + d * sign,
    ey = b - c * sign
  const len = Math.sqrt(ex * ex + ey * ey)
  if (len > 1e-19) {
    p.a = ex / len
    p.b = ey / len
    p.c = -p.b * sign
    p.d = p.a * sign
  }
  p.scale = Math.sqrt(p.area / p.uvArea)
}

function root(tree: Int32Array, i: number) {
  while (tree[i] !== i) {
    tree[i] = tree[tree[i]]
    i = tree[i]
  }
  return i
}
function union(tree: Int32Array, i: number, j: number) {
  const a = root(tree, i),
    b = root(tree, j)
  if (a !== b) tree[Math.max(a, b)] = Math.min(a, b)
}

// UVs can be split at a hard normal, or by the five studio charts. Weld only
// exact matches in BOTH spaces. Float32 quantization here also reproduces the
// post-unwrap buffer when exporting a guide before the image is imported.
function weld(coords: Float32Array) {
  const n = coords.length / step
  const bits = new Uint32Array(coords.buffer)
  const table = new Int32Array(1 << Math.ceil(Math.log2(Math.max(n * 2, 2))))
  const ids = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    const a = i * step
    let hash = 0x811c9dc5
    for (let j = 0; j < step; j++) hash = Math.imul(hash ^ bits[a + j], 16777619)
    let slot = (hash ^ (hash >>> 16)) & (table.length - 1)
    while (table[slot]) {
      const b = (table[slot] - 1) * step
      let k = 0
      while (k < step && coords[a + k] === coords[b + k]) k++
      if (k === step) break
      slot = (slot + 1) & (table.length - 1)
    }
    if (!table[slot]) table[slot] = i + 1
    ids[i] = table[slot] - 1
  }
  return ids
}

function split(mesh: Mesh, body: Body, parts: Patch[], halve: boolean) {
  const g = mesh.geometry
  const pos = g.attributes.position,
    attr = g.attributes[body.studioUV ? '_nativeuv' : 'uv']
  const n = pos.count,
    ix = g.index?.array,
    count = ix?.length ?? n
  const coords = new Float32Array(n * step)
  const point = new Vector3()
  for (let i = 0; i < n; i++) {
    point
      .set(Math.fround(pos.getX(i)), Math.fround(pos.getY(i)), Math.fround(pos.getZ(i)))
      .applyMatrix4(mesh.matrixWorld)
    const k = i * step
    coords[k] = point.x || 0
    coords[k + 1] = point.y || 0
    coords[k + 2] = point.z || 0
    coords[k + 3] = attr?.getX(i) || 0
    coords[k + 4] = attr?.getY(i) || 0
  }
  const ids = weld(coords)
  const branches = halve ? 4 : 2
  const tree = new Int32Array(branches * n)
  for (let i = 0; i < tree.length; i++) tree[i] = i
  const side = new Uint8Array(count / 3)
  const areas = new Float64Array((count / 3) * 5)
  for (let j = 0; j < count; j += 3) {
    const i = ix ? ix[j] : j,
      k = ix ? ix[j + 1] : j + 1,
      l = ix ? ix[j + 2] : j + 2
    const a = i * step,
      b = k * step,
      c = l * step
    const det =
      (coords[b + 3] - coords[a + 3]) * (coords[c + 4] - coords[a + 4]) -
      (coords[c + 3] - coords[a + 3]) * (coords[b + 4] - coords[a + 4])
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) continue
    const bx = coords[b] - coords[a],
      by = coords[b + 1] - coords[a + 1],
      bz = coords[b + 2] - coords[a + 2]
    const cx = coords[c] - coords[a],
      cy = coords[c + 1] - coords[a + 1],
      cz = coords[c + 2] - coords[a + 2]
    const dx = by * cz - bz * cy,
      dy = bz * cx - bx * cz,
      dz = bx * cy - by * cx
    const area = Math.sqrt(dx * dx + dy * dy + dz * dz) / 2
    if (!(area > 1e-11)) continue
    const r = (j / 3) * 5
    areas[r] = area
    areas[r + 1] = Math.abs(det) / 2
    areas[r + 2] = Math.abs(dx)
    areas[r + 3] = Math.abs(dy)
    areas[r + 4] = Math.abs(dz)
    const flip = (det < 0 ? 1 : 0) + (halve && coords[a + 2] + coords[b + 2] + coords[c + 2] < 0 ? 2 : 0)
    side[j / 3] = 1 + flip
    union(tree, branches * ids[i] + flip, branches * ids[k] + flip)
    union(tree, branches * ids[i] + flip, branches * ids[l] + flip)
  }
  const segments = new Map<number, Patch>()
  const index = new Uint32Array(count)
  const known = new Uint32Array(n * (branches + 1)),
    src = new Uint32Array(Math.min(count, n * (branches + 1)))
  const uv = new Float32Array(src.length * 2)
  const part: (Patch | undefined)[] = []
  for (let j = 0; j < count; j += 3) {
    const winding = side[j / 3]
    let mass = 0
    let p: Patch | undefined
    if (winding) {
      const key = root(tree, branches * ids[ix ? ix[j] : j] + winding - 1)
      p = segments.get(key)
      if (!p) {
        p = new Patch()
        parts.push(p)
        segments.set(key, p)
      }
      const r = (j / 3) * 5
      p.area += areas[r]
      p.uvArea += areas[r + 1]
      const x = coords[(ix ? ix[j] : j) * step],
        y = coords[(ix ? ix[j] : j) * step + 1],
        z = coords[(ix ? ix[j] : j) * step + 2]
      // Fit a wide shell to its exposed door, giving the return lip
      // and underside less influence on the reading direction.
      const weight =
        Math.abs(x) < body.car.length * 0.23 &&
        Math.abs(z) > body.car.width * 0.295 &&
        y > body.car.height * 0.19 &&
        y < body.car.height * 0.65 &&
        areas[r + 4] > areas[r]
          ? 24
          : 1
      mass = weight * areas[r]
      p.mass += mass
      p.nx += areas[r + 2] * weight
      p.ny += areas[r + 3] * weight
      p.nz += areas[r + 4] * weight
    }
    for (let k = j; k < j + 3; k++) {
      const i = ix ? ix[k] : k
      if (p) moment(p, coords, i * step, mass / 3)
      const code = i * (branches + 1) + winding
      if (!known[code]) {
        const id = part.length
        part.push(p)
        src[id] = i
        if (p) {
          uv[2 * id] = coords[i * step + 3]
          uv[2 * id + 1] = coords[i * step + 4]
        }
        known[code] = id + 1
      }
      index[k] = known[code] - 1
    }
  }
  return { index, source: src.slice(0, part.length), uv: uv.slice(0, part.length * 2), part }
}

// Prioritise doors, in reading order. Place the other pieces by descending
// height. All comparisons use an integer grid so that the packing order is
// stable across JS engines, resolutions, imported images and camera changes.
function pack(parts: Patch[]) {
  let box = 0,
    wide = 0
  for (const p of parts) {
    const w = p.u1 - p.u0,
      h = p.v1 - p.v0
    // A long bevel or dust-sized trim must not dominate the sheet.
    p.scale = Math.min(p.scale, Math.max(0.055, Math.sqrt(p.area) * 4.2) / Math.max(w, h))
    p.w = p.scale * w
    p.h = p.scale * h
    wide = Math.max(wide, p.w, p.h)
    box += p.w * p.h
  }
  const span = Math.max(wide, Math.sqrt(box) * 1.07)
  const baseline = [Infinity, Infinity]
  for (const p of parts) {
    const units = (grid - 2 * pad) / span
    p.w = Math.ceil(p.w * units) + 2 * pad
    p.h = Math.ceil(p.h * units) + 2 * pad
    p.scale *= units
    if (p.row < 2) {
      // The centroid of a chart lies at (0, 0) in oriented UV space.
      // Keep the physical waistline level across front and rear panels.
      p.top = Math.round(-p.y * units + p.v0 * p.scale)
      baseline[p.row] = Math.min(baseline[p.row], p.top)
    }
  }
  parts.sort(
    (a, b) =>
      a.row - b.row ||
      (a.row < 2 ? Math.round(a.along * 1e4) - Math.round(b.along * 1e4) : 0) ||
      b.h - a.h ||
      b.w - a.w,
  )
  // Keep the two door strips aligned. Pack trim into the remaining skyline.
  // A sliding maximum over the heights finds a strip's lowest available row
  // in linear time, independent of the rectangle width.
  const columns = grid / 4
  const heights = new Int32Array(columns),
    queue = new Int32Array(columns)
  let floor = 0,
    right = 0,
    top = 0,
    previous = -1
  for (const p of parts) {
    const span = Math.min(columns, Math.ceil(p.w / 4))
    if (p.row < 2) {
      if (previous !== p.row || right + span > columns) {
        top = floor
        right = 0
      }
      previous = p.row
    } else {
      let head = 0,
        tail = 0
      top = Infinity
      for (let j = 0; j < columns; j++) {
        if (head < tail && queue[head] <= j - span) head++
        while (head < tail && heights[queue[tail - 1]] <= heights[j]) tail--
        queue[tail++] = j
        if (j >= span - 1 && heights[queue[head]] < top) {
          top = heights[queue[head]]
          right = j - span + 1
          if (!top) break
        }
      }
    }
    const y = top + (p.row < 2 ? p.top - baseline[p.row] : 0)
    p.top = y + pad
    p.left = 4 * right + pad
    floor = Math.max(floor, y + p.h)
    heights.fill(y + p.h, right, right + span)
    right += span
  }
  const bound = Math.max(grid, floor)
  for (const p of parts) {
    p.top = (p.top + (bound - floor) * 0.5) / bound
    p.left = (p.left + (bound - grid) * 0.5) / bound
    p.scale /= bound
  }
}

export function sourceAtlas(body: Body): UVMap[] {
  const profile = sourceUVProfile(body.car)
  if (!profile || body.sourceUV) throw Error('贴图与车型或 UV 模板不匹配')
  const parts: Patch[] = []
  const maps = body.nodes.map((mesh) => split(mesh, body, parts, profile.splitCenter))
  if (!parts.length || parts.length > 20000) throw Error('此模型没有可用的原始 UV')
  for (const p of parts) orient(p, body.car.width)
  for (const { part, uv } of maps) {
    for (let i = 0; i < part.length; i++) {
      const p = part[i]
      if (!p) continue
      const u = uv[2 * i] - p.u,
        v = uv[2 * i + 1] - p.v
      const x = (uv[2 * i] = Math.fround(p.a * u + p.b * v)),
        y = (uv[2 * i + 1] = Math.fround(p.c * u + p.d * v))
      p.u0 = Math.min(p.u0, x)
      p.v0 = Math.min(p.v0, y)
      p.u1 = Math.max(p.u1, x)
      p.v1 = Math.max(p.v1, y)
    }
  }
  pack(parts)
  return maps.map(({ part, index, source, uv }) => {
    for (let i = 0; i < part.length; i++) {
      const p = part[i]
      if (!p) continue
      uv[2 * i] = p.left + (uv[2 * i] - p.u0) * p.scale
      uv[2 * i + 1] = p.top + (uv[2 * i + 1] - p.v0) * p.scale
    }
    return { index, source, uv }
  })
}

export function applySourceUV(body: Body) {
  const atlases = sourceAtlas(body)
  body.nodes.forEach((mesh, i) => {
    mesh.geometry = replacePaintUV(mesh.geometry, atlases[i])
  })
}
