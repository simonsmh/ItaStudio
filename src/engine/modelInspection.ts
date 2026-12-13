import { Box3, Mesh, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three'
import { modelKey } from './surfaces'
import {
  finishProjections,
  materialMask,
  projectionBuffer,
  projectTriangle,
  type Angle,
  type ProjectionSet,
  type Triple,
} from './modelPreview'

export type PartRole =
  | 'paint'
  | 'shell'
  | 'glass'
  | 'plate'
  | 'wheel'
  | 'lamp'
  | 'trim'
  | 'interior'
  | 'ground'
  | 'other'
  | 'mixed'
export type UVStatus = 'ok' | 'absent' | 'invalid' | 'flat' | 'partial' | 'outside' | 'overlap'
export interface MaterialFact {
  id: number
  name: string
  meshes: number
  nodes: string[]
  triangles: number
  degenerate: number
  role: PartRole
  blocked: boolean
  recommend: boolean
  uv: boolean
  uvStatus: UVStatus
  uvChecks: UVStatus[]
  colour: string
  duplicate: boolean
  visiblePixels: number
}
export interface InspectionFacts {
  size: Triple
  triangles: number
  vertices: number
  meshes: number
  degenerate: number
  materials: MaterialFact[]
  projections: ProjectionSet
  partial: boolean
  heading: { angle: Angle; method: 'parts' | 'profile' | 'axis' }
  estimate: { length?: number; unit: 'm' | 'cm' | 'mm' | 'unknown' }
}

// GLB uses metres, but exporters frequently leave authoring units untouched.
// Do not silently substitute a particular car's wheelbase or overall length.
export function suggestedLength(span: number): InspectionFacts['estimate'] {
  for (const [factor, unit] of [
    [1, 'm'],
    [0.01, 'cm'],
    [0.001, 'mm'],
  ] as const) {
    const n = span * factor
    if (n >= 1.6 && n <= 20) return { length: Math.round(n * 1000) / 1000, unit }
  }
  return { unit: 'unknown' }
}

export function dimensions(size: Triple, rotation: number, length: number) {
  const [x, y, z] = size
  const alongZ = Math.abs(rotation) === 90
  const scale = length / (alongZ ? z : x)
  return { width: (alongZ ? x : z) * scale, height: y * scale }
}

function words(name: string) {
  return name
    .normalize('NFKC')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[\d_./:-]+/g, ' ')
    .toLowerCase()
    .trim()
}
function classify(text: string): PartRole {
  // Check protected materials before paint. A name like Body_Glass refers to
  // a window, while "Light Grey Leather" says nothing about a headlamp.
  if (
    /license ?plate|licence ?plate|number ?plate|numplate|\bplate\b|牌照|车牌|車牌|ナンバー|번호판|plaque/.test(
      text,
    )
  )
    return 'plate'
  if (
    /head ?(light|lamp)|tail ?(light|lamp)|rear ?(light|lamp)|fog ?(light|lamp)|brake ?light|lamp|\blights?\b(?! (?:gr[ae]y|tan|blue|red|brown|green|color|metal))|\blens|blinker|indicator|phare|feux|turn signal|灯|燈|ライト|램프/.test(
      text,
    )
  )
    return 'lamp'
  if (
    /wind ?(shield|screen)|sun ?roof|window|mirror|(?<!fiber)glass|glazing|windscr|pare brise|vitre|verre|fenster|玻璃|车窗|車窗|挡风|擋風|后视镜|後視鏡|ガラス|ミラー|유리|창문/.test(
      text,
    )
  )
    return 'glass'
  if (
    /\bt[yi]res?\b|car ?t[yi]re|rubber|wheel|\brims?\b|alloyrim|brake|caliper|pneu|frein|jante|轮胎|輪胎|轮毂|輪圈|车轮|車輪|卡钳|タイヤ|ホイール|타이어|바퀴/.test(
      text,
    )
  )
    return 'wheel'
  if (
    /\b(ground|floor|studio|terrain|environment|skybox|road|shadow|showroom|platform|backdrop)\b|地面|地板|展台|展臺|影棚|路面/.test(
      text,
    )
  )
    return 'ground'
  if (
    /interior|interieur|seat|dashboard|cabin|leather|steering|carpet|upholstery|内饰|內飾|座椅|内装|시트/.test(
      text,
    )
  )
    return 'interior'
  if (
    /^trim |^dark |^chrome |\b(chrome|trim|badge|logo|grille|wiper|handle|exhaust|underside|plastic|engine)\b|饰条|飾條|雨刷|车标|車標/.test(
      text,
    )
  )
    return 'trim'
  if (
    /paint|car ?colou?r|car ?body|bodywork|\b(body|bonnet|hood|bumper|fender|door|doors|exterior|bodykit|shell|trunk|boot|roof|karosserie)\b|车身|車身|车漆|車漆|钣金|鈑金|引擎盖|引擎蓋|车门|車門|ボディ|塗装|차체|도장/.test(
      text,
    )
  )
    return 'paint'
  return 'other'
}
function protectedRole(role: PartRole) {
  return role === 'glass' || role === 'wheel' || role === 'lamp' || role === 'plate' || role === 'mixed'
}

type Bounds = { min: Triple; max: Triple }
function bounds(): Bounds {
  return { min: [1, 1, 1], max: [0, 0, 0] }
}
function extend(box: Bounds, x: number, y: number, z: number) {
  const { min, max } = box
  if (x < min[0]) min[0] = x
  if (y < min[1]) min[1] = y
  if (z < min[2]) min[2] = z
  if (x > max[0]) max[0] = x
  if (y > max[1]) max[1] = y
  if (z > max[2]) max[2] = z
}
const span = (box: Bounds, k: number) => box.max[k] - box.min[k]
const middle = (box: Bounds, k: number) => (box.max[k] + box.min[k]) * 0.5

function partRole(
  material: MeshPhysicalMaterial,
  part: string,
  box: Bounds,
  size: Triple,
  axis: number,
): PartRole {
  const base = classify(words(material.name))
  const node = classify(words(part))
  if (protectedRole(base)) return base
  if (protectedRole(node)) return node
  if (
    (material.transmission ?? 0) > 0.18 ||
    (material.transparent && material.opacity < 0.82 && !material.alphaTest)
  )
    return 'glass'
  if (base !== 'other') return base
  if (node !== 'other') return node
  // Treat only a dark, short, near-circular part at the outer edge and
  // touching the ground as a wheel. Broad tyres with ambiguous shape stay
  // unselected but available for review, just like unlabelled trim.
  const across = axis === 0 ? 2 : 0
  const length = span(box, axis) * size[axis],
    height = span(box, 1) * size[1]
  if (
    box.min[1] < 0.045 &&
    middle(box, 1) < 0.34 &&
    Math.abs(middle(box, across) - 0.5) > 0.24 &&
    span(box, axis) > 0.06 &&
    span(box, axis) < 0.28 &&
    span(box, across) < 0.34 &&
    height > 0.76 * length &&
    height < 1.24 * length &&
    material.color &&
    material.color.r + material.color.g + material.color.b < 0.43
  )
    return 'wheel'
  if (span(box, axis) > 0.92 && span(box, across) > 0.92 && span(box, 1) < 0.005 && box.max[1] < 0.05)
    return 'ground'
  return 'other'
}

function headingVote(name: string, part: Bounds, axis: number) {
  const offset = middle(part, axis) - 0.5
  if (Math.abs(offset) < 0.14) return 0
  const s = words(name)
  const front =
    /\b(front|bonnet|hood|grille|nose|phare)\b|head ?(light|lamp)|前灯|前燈|前大灯|车头|車頭|前杠|引擎盖|ヘッドライト/.test(
      s,
    )
  const rear =
    /\b(rear|tail|trunk|boot|exhaust|stop|muffler|spoiler)\b|tail ?(light|lamp)|feux rouge|brake ?light|尾灯|尾燈|车尾|車尾|后杠|後杠|排气|テール/.test(
      s,
    )
  return front === rear ? 0 : Math.sign(offset) * (front ? 1 : -1)
}

function heading(
  axis: number,
  profile: Float32Array,
  votes: number,
  signals: number,
  size: Triple,
): InspectionFacts['heading'] {
  const angle = (sign: number): Angle => (axis === 0 ? (sign < 0 ? 0 : 180) : sign < 0 ? 90 : -90)
  if (signals > 0 && Math.abs(votes) / signals >= 0.6) return { angle: angle(votes), method: 'parts' }
  const end = (i: number) => (profile[i] + profile[i + 1] + profile[i + 2]) / 3
  const start = end(2),
    last = end(profile.length - 5)
  // Use the lower end of the silhouette only when the profile is asymmetric
  // and the long axis is clear. A symmetric profile does not reveal direction.
  if (
    !signals &&
    start > 0.2 &&
    last > 0.2 &&
    Math.abs(start - last) > 0.11 &&
    size[axis] > 1.3 * size[axis === 0 ? 2 : 0]
  )
    return { angle: angle(start - last), method: 'profile' }
  return { angle: axis === 0 ? 0 : -90, method: 'axis' }
}

type UV = {
  missing: boolean
  invalid: boolean
  outside: boolean
  flat: boolean
  degenerate: number
  cover?: Uint8Array
  occupied: number
  shared: number
}
function uvStats(): UV {
  return {
    missing: false,
    invalid: false,
    outside: false,
    flat: false,
    degenerate: 0,
    occupied: 0,
    shared: 0,
  }
}
// A coarse interior-coverage test flags possible mirrored/stacked islands.
// Exclude shared edges and do not claim that an unsampled overlap is absent.
function markUV(stats: UV, uv: Float32Array, a: number, b: number, c: number, budget: { pixels: number }) {
  const x = uv[2 * a] * 64,
    y = uv[2 * a + 1] * 64
  const u = uv[2 * b] * 64,
    v = uv[2 * b + 1] * 64,
    r = uv[2 * c] * 64,
    s = uv[2 * c + 1] * 64
  const du = u - x,
    dv = v - y,
    dr = r - x,
    ds = s - y
  const det = du * ds - dv * dr
  if (Math.abs(det) < 1e-10) {
    stats.degenerate++
    return false
  }
  if (!stats.cover || budget.pixels < 0) return true
  const x0 = Math.max(0, Math.ceil(Math.min(x, u, r) - 0.5)),
    x1 = Math.min(63, Math.floor(Math.max(x, u, r) - 0.5))
  const y0 = Math.max(0, Math.ceil(Math.min(y, v, s) - 0.5)),
    y1 = Math.min(63, Math.floor(Math.max(y, v, s) - 0.5))
  if (x0 > x1 || y0 > y1) return true
  budget.pixels -= (x1 - x0 + 1) * (y1 - y0 + 1)
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const ax = i + 0.5 - x,
        ay = j + 0.5 - y
      const l = (ax * ds - ay * dr) / det,
        m = (ay * du - ax * dv) / det
      if (l <= 1e-7 || m <= 1e-7 || l + m >= 0.9999999) continue
      const index = j * 64 + i
      if (stats.cover[index] === 0) stats.occupied++
      else if (stats.cover[index] === 1) stats.shared++
      if (stats.cover[index] < 2) stats.cover[index]++
    }
  return true
}
function uvChecks(stats: UV): UVStatus[] {
  const checks: UVStatus[] = []
  if (stats.missing) checks.push('absent')
  if (stats.invalid) checks.push('invalid')
  if (stats.flat && !stats.invalid) checks.push('flat')
  else if (stats.degenerate) checks.push('partial')
  if (stats.outside) checks.push('outside')
  if (stats.shared > 10 && stats.shared > 0.08 * stats.occupied) checks.push('overlap')
  return checks.length ? checks : ['ok']
}

type Group = {
  id: number
  name: string
  material: MeshPhysicalMaterial
  stats: UV
  bounds: Bounds
  nodes: Set<string>
  roles: Set<PartRole>
  triangles: number
  degenerate: number
  meshes: number
  duplicate: boolean
}
function finalize(g: Group, axis: number, visiblePixels: number, all: number): MaterialFact {
  const { name, id, meshes, triangles, degenerate, roles, bounds: box, stats, material, duplicate } = g
  const protectedPart = [...roles].find(protectedRole)
  let role: PartRole = protectedPart
    ? roles.size === 1
      ? protectedPart
      : 'mixed'
    : roles.has('ground')
      ? 'ground'
      : roles.has('paint')
        ? 'paint'
        : roles.has('interior')
          ? 'interior'
          : roles.has('trim')
            ? 'trim'
            : 'other'
  if (role === 'other' && visiblePixels > 0.14 * all && span(box, axis) > 0.6 && span(box, 1) > 0.12)
    role = 'shell'
  const blocked = protectedRole(role) || triangles === degenerate || name.length > 240
  const checks = uvChecks(stats),
    state = checks[0]
  return {
    id,
    name,
    meshes,
    nodes: [...g.nodes].slice(0, 3),
    triangles,
    degenerate,
    role,
    blocked,
    recommend: !blocked && role === 'paint',
    uv: !['absent', 'invalid', 'flat'].includes(state),
    uvStatus: state,
    uvChecks: checks,
    colour: '#' + (material.color?.getHexString() ?? '999999'),
    duplicate,
    visiblePixels,
  }
}

function normalizedSize(scene: Object3D) {
  scene.updateMatrixWorld(true)
  const box = new Box3().setFromObject(scene, true)
  const size = box.getSize(new Vector3()).toArray() as Triple
  if (!size.every((n) => Number.isFinite(n) && n > 0)) throw Error('找不到三维车身网格')
  return { size, min: box.min }
}

export async function inspectGeometry(scene: Object3D): Promise<InspectionFacts> {
  const meshes: Mesh[] = []
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    if (Array.isArray(o.material) || ('isInstancedMesh' in o && o.isInstancedMesh))
      throw Error('请先将实例和多材质网格拆成独立的静态网格')
    if (!o.geometry.attributes.position || o.geometry.attributes.position.itemSize < 3)
      throw Error('模型缺少有效的顶点坐标')
    meshes.push(o)
  })
  if (!meshes.length) throw Error('找不到三维车身网格')
  const { size, min } = normalizedSize(scene)
  const axis = size[0] >= size[2] ? 0 : 2
  const buffers = projectionBuffer(size)
  const groups = new Map<string, Group>()
  const profile = new Float32Array(24)
  const uvBudget = { pixels: 16_000_000 }
  const vector = new Vector3()
  let triangles = 0,
    degenerate = 0,
    vertices = 0,
    votes = 0,
    signals = 0,
    lastYield = performance.now()
  // Yield between chunks of high-poly models so the modal and other tabs can
  // remain responsive. Samples and previews never leave this browser.
  async function checkpoint() {
    if (performance.now() - lastYield > 24) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      lastYield = performance.now()
    }
  }
  for (const mesh of meshes) {
    const { index, attributes } = mesh.geometry
    const position = attributes.position
    const material = mesh.material as MeshPhysicalMaterial
    const name = modelKey(material),
      count = position.count
    if (!Number.isInteger(count) || count <= 0 || (index?.count ?? count) % 3 !== 0)
      throw Error('模型三角网格或索引无效')
    const n = (index?.count ?? count) / 3
    if (!n) continue
    let group = groups.get(name)
    if (!group) {
      group = {
        name,
        id: groups.size + 1,
        material,
        bounds: bounds(),
        stats: uvStats(),
        roles: new Set(),
        meshes: 0,
        triangles: 0,
        degenerate: 0,
        nodes: new Set(),
        duplicate: false,
      }
      if (groups.size < 512) group.stats.cover = new Uint8Array(4096)
      groups.set(name, group)
    }
    group.duplicate ||= material !== group.material
    group.meshes++
    group.triangles += n
    group.nodes.add(mesh.name)
    vertices += count
    triangles += n
    const normalized = new Float32Array(count * 3)
    const box = bounds(),
      stats = group.stats
    const raw = attributes.uv
    const uv = raw && raw.itemSize >= 2 && raw.count >= count ? new Float32Array(count * 2) : undefined
    if (!uv) stats.missing = true
    for (let i = 0; i < count; i++) {
      if ((i & 32767) === 0) await checkpoint()
      mesh.getVertexPosition(i, vector).applyMatrix4(mesh.matrixWorld)
      const x = (vector.x - min.x) / size[0],
        y = (vector.y - min.y) / size[1],
        z = (vector.z - min.z) / size[2]
      if (!Number.isFinite(x + y + z)) throw Error('模型缺少有效的顶点坐标')
      normalized[i * 3] = x
      normalized[i * 3 + 1] = y
      normalized[i * 3 + 2] = z
      extend(box, x, y, z)
      if (uv) {
        const u = raw.getX(i),
          v = raw.getY(i)
        if (!Number.isFinite(u) || !Number.isFinite(v)) stats.invalid = true
        if (u < -0.0001 || v < -0.0001 || u > 1.0001 || v > 1.0001) stats.outside = true
        uv[2 * i] = u
        uv[2 * i + 1] = v
      }
    }
    extend(group.bounds, ...box.min)
    extend(group.bounds, ...box.max)
    const role = partRole(material, mesh.name, box, size, axis)
    group.roles.add(role)
    const vote = headingVote(name + ' ' + mesh.name, box, axis)
    if (vote) {
      signals++
      votes += vote
    }
    if (role !== 'ground')
      for (let i = 0; i < count; i++) {
        const col = Math.max(0, Math.min(23, Math.floor(normalized[i * 3 + axis] * 24)))
        profile[col] = Math.max(profile[col], normalized[i * 3 + 1])
      }

    let effectiveUV = false
    for (let i = 0; i < n * 3; i += 3) {
      if ((i & 16383) === 0) await checkpoint()
      const a = index ? index.getX(i) : i,
        b = index ? index.getX(i + 1) : i + 1,
        c = index ? index.getX(i + 2) : i + 2
      if (Math.max(a, b, c) >= count || Math.min(a, b, c) < 0 || !Number.isInteger(a + b + c))
        throw Error('模型三角网格或索引无效')
      const p = a * 3,
        q = b * 3,
        r = c * 3
      const ax = (normalized[q] - normalized[p]) * size[0],
        ay = (normalized[q + 1] - normalized[p + 1]) * size[1],
        az = (normalized[q + 2] - normalized[p + 2]) * size[2]
      const bx = (normalized[r] - normalized[p]) * size[0],
        by = (normalized[r + 1] - normalized[p + 1]) * size[1],
        bz = (normalized[r + 2] - normalized[p + 2]) * size[2]
      const nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz)
      if (!(length > 0 && Number.isFinite(length))) {
        group.degenerate++
        degenerate++
        continue
      }
      if (uv && !stats.invalid && markUV(stats, uv, a, b, c, uvBudget)) effectiveUV = true
      projectTriangle(buffers, group.id, normalized, p, q, r, nx / length, ny / length, nz / length)
    }
    if (uv && !effectiveUV) stats.flat = true
  }
  if (!triangles || triangles === degenerate) throw Error('找不到三维车身网格')
  const projections = finishProjections(buffers)
  const partial = Object.values(buffers).some((p) => p.partial)
  const visible = new Uint32Array(groups.size + 1)
  let all = 0
  for (const view of Object.values(projections))
    for (const pixel of view.pixels) {
      if (pixel) {
        visible[pixel & materialMask]++
        all++
      }
    }
  const materials = [...groups.values()]
    .map((g) => finalize(g, axis, visible[g.id], all))
    .sort(
      (a, b) =>
        Number(b.recommend) - Number(a.recommend) ||
        Number(a.blocked) - Number(b.blocked) ||
        b.visiblePixels - a.visiblePixels ||
        b.triangles - a.triangles,
    )
  if (!partial && materials.length > 1 && !materials.some((m) => m.recommend)) {
    const guess = materials.find((m) => m.role === 'shell' && !m.blocked)
    if (guess) guess.recommend = true
  }
  return {
    size,
    triangles,
    vertices,
    meshes: meshes.length,
    degenerate,
    materials,
    projections,
    partial,
    heading: heading(axis, profile, votes, signals, size),
    estimate: suggestedLength(size[axis]),
  }
}
