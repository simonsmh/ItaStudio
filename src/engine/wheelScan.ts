// Geometry-only detection. All work happens in a temporary 4.7 m frame so
// cm/mm exports and metre exports use identical tolerances. The caller retains
// only a small profile, never a second model or a GLTFLoader scene.
import * as T from 'three'
import type { WheelHub, WheelReason } from '../studio/wheelCalibration'

export const reference = 4.7
type Name = {
  label: string
  metal: boolean
  tyre: boolean
  alloy: boolean
  brake: boolean
  caliper: boolean
}
type Component = {
  name: Name
  points: Float32Array
  vertices: number[]
  root: number
  roles: Uint8Array
  xmin: number
  xmax: number
  ymin: number
  ymax: number
  zmin: number
  zmax: number
}
type Part = {
  mesh: T.Mesh
  roles: Uint8Array
  roots: Uint32Array
}
export type WheelBinding = { mesh: T.Mesh; mask: Uint8Array }
export type Measured = WheelHub & {
  confidence: number
  tyreNames: string[]
  rimNames: string[]
  inner: number
  reversible: boolean
  color: boolean
  /** Bounded true profile samples in local wheel coordinates. */
  trace: Float32Array
}
export type WheelSource = {
  rotation: number
  width: number
  height: number
  hubs: Measured[]
  issue?: WheelReason
}

function describe(mesh: T.Mesh, original?: string): Name {
  const mat = mesh.material as T.MeshStandardMaterial
  const label = original ?? (mat.name || '未命名材质')
  const word = (label + ' ' + mesh.name).replace(/([a-z])([A-Z])/g, '$1 $2')
  return {
    label,
    metal: mat.metalness >= 0.42,
    tyre: /rubber|tyres?|tires?|pneu|reife[n]?|резин|タイヤ|타이어|轮胎|輪胎|橡胶/i.test(word),
    alloy:
      /(?:^|[^a-z])(?:rim|wheel.?face|alloy|spoke|jante|felge|llanta|mag.?wheel)|轮[圈辋毂幅辐]|輪[圈輞轂幅輻]|ホイール|휠|диск/i.test(
        word,
      ),
    brake: /brake|rotor|brembo|frein|\bdi[sc][ck]|刹车|制动|ブレーキ|브레이크/i.test(word),
    caliper: /^brake__|call?iper|brembo|卡钳|卡鉗|キャリパー|캘리퍼/i.test(word),
  }
}

function pointsOf(mesh: T.Mesh, transform: T.Matrix4, source: WheelSource) {
  const p = mesh.geometry.getAttribute('position')
  const points = new Float32Array(p.count * 3)
  const v = new T.Vector3()
  let near = false
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(transform)
    if (!Number.isFinite(v.x + v.y + v.z)) throw Error('nonfinite vertex')
    v.toArray(points, i * 3)
    if (v.y < 1.48 && Math.abs(v.x) > 0.33 && Math.abs(v.z) > source.width * 0.14) near = true
  }
  return near ? points : undefined
}

// Union triangle edges and weld only coincident copies of seam vertices.
// Components may share a draw primitive with bodywork or with all four tyres.
function components(mesh: T.Mesh, points: Float32Array, list: Component[], name: Name, bind: boolean) {
  const index = mesh.geometry.index
  const n = points.length / 3,
    length = index?.count ?? n
  if (length % 3) throw Error('not triangles')
  const roots = new Uint32Array(n)
  const roles = new Uint8Array(n)
  const seen = new Map<number, number>()
  function find(i: number) {
    while (roots[i] !== i) i = roots[i] = roots[roots[i]]
    return i
  }
  // 17-bit grid per axis, 0.1 mm world resolution. Scale and bounds were
  // checked above. Integer keys fit exactly in a JS number.
  function vertex(i: number) {
    // A primitive may index a very small subset of a shared position buffer.
    // Do not manufacture thousands of singleton components for unused vertices.
    if (!roles[i]) {
      const k =
        Math.round(points[3 * i] * 10000) * 2 ** 34 +
        Math.round(points[3 * i + 1] * 10000) * 2 ** 17 +
        Math.round(points[3 * i + 2] * 10000)
      const prev = seen.get(k)
      if (prev === undefined) seen.set(k, i)
      roots[i] = prev ?? i
      roles[i] = 1
    }
    return find(i)
  }
  for (let i = 0; i < length; i += 3) {
    const a = index ? index.getX(i) : i,
      b = index ? index.getX(i + 1) : i + 1,
      c = index ? index.getX(i + 2) : i + 2
    if (
      a < 0 ||
      b < 0 ||
      c < 0 ||
      a >= n ||
      b >= n ||
      c >= n ||
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      !Number.isInteger(c)
    )
      throw Error('index outside geometry')
    const parent = vertex(a)
    roots[vertex(b)] = parent
    roots[vertex(c)] = parent
  }
  seen.clear()
  for (let i = 0; i < n; i++) {
    if (!roles[i]) continue
    roles[i] = 0
    const root = (roots[i] = find(i))
    const j = i * 3,
      x = points[j],
      y = points[j + 1],
      z = points[j + 2]
    const known = seen.get(root)
    if (known === undefined) {
      if (list.length >= 42000) throw Error('component limit')
      seen.set(root, list.length)
      list.push({
        name,
        points,
        vertices: [j],
        root,
        roles,
        xmin: x,
        xmax: x,
        ymin: y,
        ymax: y,
        zmin: z,
        zmax: z,
      })
    } else {
      const c = list[known]
      c.vertices.push(j)
      c.xmin = Math.min(c.xmin, x)
      c.xmax = Math.max(c.xmax, x)
      c.ymin = Math.min(c.ymin, y)
      c.ymax = Math.max(c.ymax, y)
      c.zmin = Math.min(c.zmin, z)
      c.zmax = Math.max(c.zmax, z)
    }
  }
  return bind ? { mesh, roots, roles } : undefined
}

function quarter(c: Component) {
  return (c.xmin + c.xmax < 0 ? 0 : 2) + (c.zmin + c.zmax < 0 ? 1 : 0)
}
const middleX = (c: Component) => (c.xmax + c.xmin) * 0.5
const middleY = (c: Component) => (c.ymax + c.ymin) * 0.5
const middleZ = (c: Component) => (c.zmax + c.zmin) * 0.5

// Infer the original steering pose and camber by minimising tyre depth.
// Search on a bounded subset, then remeasure the full contour for the pivot.
function fit(candidates: Component[], quadrant: number, width: number) {
  const near = candidates.filter((c) => {
    const w = c.xmax - c.xmin,
      h = c.ymax - c.ymin
    return (
      quarter(c) === quadrant &&
      c.vertices.length >= 12 &&
      c.ymin < 0.085 &&
      w > 0.36 &&
      w < 1.63 &&
      Math.abs(w - h) < 0.19 * h &&
      Math.abs(middleZ(c)) > width * 0.225 &&
      Math.abs(middleX(c)) > 0.65
    )
  })
  if (!near.length) return
  near.sort((a, b) => a.ymin - b.ymin || b.zmax - b.zmin - (a.zmax - a.zmin))
  const seed = near[0]
  // Cambered tyres sometimes have three separate rings: tread and two
  // sidewalls. Include both shoulders but exclude thin raised side lettering.
  const row = near.filter(
    (c) =>
      (c.ymin < seed.ymin + 0.008 || (c.ymin < seed.ymin + 0.037 && c.zmax - c.zmin > 0.032)) &&
      Math.abs(middleX(c) - middleX(seed)) < 0.083 &&
      Math.abs(middleY(c) - middleY(seed)) < 0.035 &&
      Math.abs(middleZ(c) - middleZ(seed)) < 0.3,
  )
  const budget = Math.max(36, Math.floor(2304 / row.length))
  function extent(x: number, y: number, z: number, quick = false) {
    let lo = Infinity,
      hi = -Infinity
    for (const { points: p, vertices: v } of row) {
      const step = quick ? Math.max(1, v.length / budget) : 1
      for (let j = 0; j < v.length; j += step) {
        const i = v[Math.floor(j)]
        const t = p[i] * x + p[i + 1] * y + p[i + 2] * z
        lo = Math.min(lo, t)
        hi = Math.max(hi, t)
      }
    }
    return { center: (lo + hi) * 0.5, size: hi - lo }
  }
  let yaw = 0,
    camber = 0,
    best = Infinity
  function probe(a: number, b: number) {
    const cost =
      extent(Math.sin(a) * Math.cos(b), -Math.sin(b), Math.cos(a) * Math.cos(b), true).size +
      0.001 * (Math.abs(a) + Math.abs(b))
    if (cost < best) {
      best = cost
      yaw = a
      camber = b
    }
  }
  for (let i = -15; i <= 15; i++) probe(i * 0.04, 0)
  for (const step of [0.04, 0.008, 0.0016, 0.00032]) {
    const a = yaw,
      b = camber
    for (let i = -5; i <= 5; i++) probe(a, b + i * step)
    for (let i = -5; i <= 5; i++) probe(a + i * step, camber)
  }
  if (Math.abs(yaw) < 0.005) yaw = 0
  if (Math.abs(camber) < 0.005) camber = 0
  if (Math.abs(yaw) > 0.62 || Math.abs(camber) > 0.22) return
  const sx = Math.sin(yaw),
    cx = Math.cos(yaw),
    sy = Math.sin(camber),
    cy = Math.cos(camber)
  const a = extent(cx, 0, -sx),
    b = extent(sx * sy, cy, cx * sy),
    d = extent(sx * cy, -sy, cx * cy)
  const radius = (a.size + b.size) * 0.25
  if (Math.abs(a.size - b.size) > 0.12 * radius || d.size < 0.24 * radius || d.size > 1.28 * radius) return
  const x = a.center * cx + b.center * sx * sy + d.center * sx * cy
  const y = b.center * cy - d.center * sy
  const z = -a.center * sx + b.center * cx * sy + d.center * cx * cy
  const hub = { x, y, z, radius, yaw, camber, width: d.size, bead: 0, depth: 0 }
  // A round wheel must have an outer band in almost every azimuth sector.
  // This discards wheel-shaped AABBs, fenders, spare tyres and display stands.
  const edge = new Float64Array(24)
  let peak = 0
  for (const c of row) {
    visit(c, hub, (r, _, u, v) => {
      const sector = Math.round((Math.atan2(v, u) * 12) / Math.PI + 12) % 24
      edge[sector] = Math.max(edge[sector], r)
      peak = Math.max(peak, r)
    })
  }
  const count = edge.filter((r) => r >= radius * 0.928 && r <= radius * 1.06).length
  if (peak > radius * 1.072 || count < 16 || Math.abs(radius - y) > 0.24 * radius) return
  const score =
    0.8 +
    (0.16 * count) / 24 -
    (Math.abs(radius - y) / radius) * 0.35 -
    (Math.abs(a.size - b.size) / radius) * 0.35
  return { hub, confidence: score }
}

function visit(c: Component, h: WheelHub, fn: (r: number, d: number, u: number, v: number) => void) {
  const sx = Math.sin(h.yaw),
    cx = Math.cos(h.yaw),
    sy = Math.sin(h.camber),
    cy = Math.cos(h.camber)
  const p = c.points
  for (const i of c.vertices) {
    const a = p[i] - h.x,
      b = p[i + 1] - h.y,
      k = p[i + 2] - h.z
    const u = cx * a - sx * k,
      v = sx * sy * a + cy * b + cx * sy * k,
      d = sx * cy * a - sy * b + cx * cy * k
    fn(Math.sqrt(u * u + v * v), d * (h.z > 0 ? 1 : -1), u, v)
  }
}

type Estimate = {
  component: Component
  inner: number
  outer: number
  depth: number
  ring: boolean
  seat: number
}
function inspect(c: Component, h: WheelHub): Estimate | undefined {
  const R = h.radius,
    W = h.width
  if (
    Math.abs(middleX(c) - h.x) > R * 1.4 ||
    Math.abs(middleY(c) - h.y) > R * 1.4 ||
    Math.abs(middleZ(c) - h.z) > W * 0.8 + 0.7 * R ||
    c.vertices.length < 3
  )
    return
  let inner = Infinity,
    outer = 0,
    depth = -Infinity,
    recess = Infinity
  let contour = 0
  visit(c, h, (r, d, u, v) => {
    inner = Math.min(inner, r)
    outer = Math.max(outer, r)
    depth = Math.max(depth, d)
    recess = Math.min(recess, d)
    if (r > R * 0.38) contour |= 1 << (Math.floor((Math.atan2(v, u) * 8) / Math.PI + 8) % 16)
  })
  if (outer > R * 1.065 || recess < -W * 0.5 - 0.16 * R || depth > W * 0.5 + 0.17 * R) return
  let occupied = 0
  for (let bits = contour; bits; bits &= bits - 1) occupied++
  // Outboard lip samples are more reliable than the hub cap or rotor plane.
  let seat = -Infinity
  if (occupied >= 12 && outer < R * 0.94)
    visit(c, h, (r, d) => {
      if (r > outer * 0.94) seat = Math.max(seat, d)
    })
  return { component: c, inner, outer, depth, ring: occupied >= 12, seat }
}

// The rolling assembly, non-spinning caliper, rubber and alloy get disjoint
// tags. Only complete components are moved, including across UV/normal seams.
function identify(
  components: Component[],
  h: WheelHub,
  index: number,
  confidence: number,
): Measured | undefined {
  const R = h.radius,
    W = h.width
  const pieces: Estimate[] = []
  for (const c of components) {
    if (quarter(c) !== index) continue
    const p = inspect(c, h)
    if (p) pieces.push(p)
  }
  const tyres = new Set<string>(),
    rims = new Set<string>()
  let inner = Infinity,
    hasBand = false,
    hasInterior = false,
    merged = false
  let bead = 0,
    depth = 0,
    painted = 0
  const tyreParts = new Set<Estimate>()
  for (const p of pieces) {
    const { component: c, ring } = p
    if (ring && p.outer > 0.93 * R) {
      tyres.add(c.name.label)
      hasBand = true
      if (p.inner < R * 0.42) merged = true
      else inner = Math.min(inner, p.inner)
    }
    if (p.inner < 0.47 * R && p.outer > 0.35 * R) hasInterior = true
    if (p.inner > 0.42 * R && (p.outer > 0.89 * R || (c.name.tyre && p.outer > 0.65 * R))) tyreParts.add(p)
  }
  if (!hasBand || !hasInterior) return
  for (const p of pieces) {
    const { component: c } = p
    const name = c.name
    let group = 0
    if (name.caliper) group = 4
    else if (tyreParts.has(p) || (tyres.has(name.label) && p.inner > 0.65 * R && p.outer > 0.82 * R))
      group = 8
    else if (
      !name.brake &&
      !name.tyre &&
      !tyres.has(name.label) &&
      p.outer < 0.93 * R &&
      p.depth > W * 0.14 &&
      (name.alloy || (name.metal && p.ring && p.outer > 0.51 * R && p.depth > W * 0.28))
    ) {
      // Never classify a flat rear brake disc as an alloy face.
      group = 12
      rims.add(name.label)
      painted += c.vertices.length
      if (p.ring && p.outer > bead && p.outer > 0.49 * R && p.seat > W * 0.16) {
        bead = p.outer
        depth = p.seat
      }
    }
    c.roles[c.root] = group + index + 1
  }
  // Survey the outer face of the tyre, not its recessed back wall. On
  // concave wheels the largest alloy ring can be the inner barrel rather
  // than the visible lip. Measure the aperture in independent sectors.
  const opening = new Float64Array(16).fill(Infinity)
  let faceDepth = -Infinity
  const total = pieces.reduce((sum, p) => sum + p.component.vertices.length, 0)
  const step = Math.max(1, total / 4608)
  const dots: number[] = []
  let at = 0,
    goal = 0
  for (const { component: c } of pieces) {
    const tag = c.roles[c.root] - index - 1
    visit(c, h, (r, d, u, v) => {
      if (tag === 8 && d > W * 0.24 && r > R * 0.4) {
        const sector = Math.floor((Math.atan2(v, u) * 8) / Math.PI + 8) % 16
        opening[sector] = Math.min(opening[sector], r)
      } else if (tag === 12 && r > bead * 0.85) faceDepth = Math.max(faceDepth, d)
      if (at++ < goal) return
      goal += step
      dots.push(u / R, v / R, d / R, tag)
    })
  }
  const color = !merged && painted >= 24 && !!rims.size
  const measured = opening.filter(Number.isFinite).sort()
  if (measured.length >= 12) inner = measured[Math.floor(measured.length * 0.65)]
  const reversible =
    color &&
    !!bead &&
    measured.length >= 12 &&
    bead > 0.48 * R &&
    bead < 0.895 * R &&
    inner > R * 0.43 &&
    inner <= bead * 1.032 &&
    inner > bead * 0.75 &&
    depth > W * 0.18 &&
    depth < W * 0.5 + R * 0.14
  if (reversible) {
    // Leave a small overlap with the sidewall. The kit has a 3.4% dark
    // sealing ring. Avoid burying a new face behind a deep barrel.
    bead = Math.min(bead, inner * 1.05)
    depth = Math.max(depth, Math.min(faceDepth, W * 0.5), W * 0.5 - R * 0.035)
  }
  return {
    ...h,
    bead,
    depth,
    inner: inner === Infinity ? 0 : inner,
    tyreNames: [...tyres],
    rimNames: [...rims],
    confidence,
    color,
    reversible,
    trace: Float32Array.from(dots),
  }
}

function maskFor({ mesh, roots, roles }: Part): WheelBinding | undefined {
  if (!roles.some(Boolean)) return
  const index = mesh.geometry.index
  const mask = new Uint8Array((index?.count ?? roots.length) / 3)
  for (let i = 0; i < mask.length; i++) mask[i] = roles[roots[index ? index.getX(i * 3) : i * 3]]
  return mask.some(Boolean) ? { mesh, mask } : undefined
}

export function measureWheels(
  meshes: T.Mesh[],
  transform: T.Matrix4,
  rotation: number,
  width: number,
  height: number,
  bindings?: WheelBinding[],
  names?: WeakMap<T.Mesh, string>,
): WheelSource {
  const source: WheelSource = { rotation, width, height, hubs: [] }
  function lock(issue: WheelReason): WheelSource {
    return { ...source, hubs: [], issue }
  }
  if (
    !Number.isFinite(width + height) ||
    width < 0.65 ||
    width > reference * 0.93 ||
    height > reference * 1.15
  )
    return lock('dimensions')
  if (meshes.length > 3500) return lock('limit')
  let count = 0,
    indices = 0
  const list: Component[] = [],
    parts: Part[] = []
  for (const mesh of meshes) {
    const p = mesh.geometry.getAttribute('position')
    if (
      !p ||
      mesh instanceof T.SkinnedMesh ||
      mesh instanceof T.InstancedMesh ||
      Array.isArray(mesh.material) ||
      mesh.morphTargetInfluences?.length ||
      mesh.geometry.drawRange.start !== 0 ||
      mesh.geometry.drawRange.count < (mesh.geometry.index?.count ?? p.count)
    )
      return lock('unsupported')
    count += p.count
    indices += mesh.geometry.index?.count ?? p.count
    if (count > 1800000 || indices > 7200000 || p.count > 900000) return lock('limit')
    const points = pointsOf(mesh, new T.Matrix4().multiplyMatrices(transform, mesh.matrixWorld), source)
    if (!points) continue
    const part = components(mesh, points, list, describe(mesh, names?.get(mesh)), !!bindings)
    if (part) parts.push(part)
  }
  for (let i = 0; i < 4; i++) {
    const result = fit(list, i, width)
    if (!result) return lock('incomplete')
    const measured = identify(list, result.hub, i, result.confidence)
    if (!measured) return lock('incomplete')
    source.hubs.push(measured)
  }
  // A third axle or twin rear tyres must not leave half the wheels behind.
  for (const c of list) {
    if (!c.name.tyre || c.ymin > 0.05 || c.vertices.length < 24) continue
    const diameter = c.ymax - c.ymin
    if (diameter < 0.4 || diameter > 1.5 || Math.abs(c.xmax - c.xmin - diameter) > 0.2 * diameter) continue
    if (Math.abs(middleZ(c)) < width * 0.18) continue
    const nearest = source.hubs[quarter(c)]
    if (
      Math.abs(middleX(c) - nearest.x) > diameter * 0.55 ||
      Math.abs(middleZ(c) - nearest.z) > nearest.width * 0.85 + diameter * 0.23
    )
      return lock('geometry')
  }
  if (bindings)
    for (const part of parts) {
      const mask = maskFor(part)
      if (mask) bindings.push(mask)
    }
  return source
}

function scan(scene: T.Object3D): WheelSource {
  const meshes: T.Mesh[] = []
  scene.updateWorldMatrix(true, true)
  scene.traverseVisible((o) => {
    if (o instanceof T.Mesh) meshes.push(o)
  })
  if (!meshes.length) return { rotation: 0, width: 0, height: 0, hubs: [], issue: 'incomplete' }
  const bounds = new T.Box3().setFromObject(scene, true)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  const across = size.z > size.x
  const rotation = across ? -90 : 0
  const scale = reference / Math.max(size.x, size.z)
  const width = scale * Math.min(size.x, size.z),
    height = scale * size.y
  const transform = new T.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new T.Matrix4().makeRotationY(T.MathUtils.degToRad(rotation)))
    .multiply(new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z))
  return measureWheels(meshes, transform, rotation, width, height)
}

export function scanWheels(scene: T.Object3D): WheelSource {
  try {
    return scan(scene)
  } catch {
    // Wheel detection is optional. A valid body import should still work.
    return { rotation: 0, width: 0, height: 0, hubs: [], issue: 'limit' }
  }
}
