// Offline modelling only. Measurements are metres in the editor's chassis
// frame (nose -X, left +Z, ground Y=0). These are wrap previews derived from
// attributed CC BY meshes, not measurements for cutting physical vinyl.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { compactPrimitive } from '@gltf-transform/functions'
import { MeshoptSimplifier } from 'meshoptimizer'
import { MeshBVH } from 'three-mesh-bvh'
import { connectedParts } from './vehicle-parts.mjs'

// GLB source ID, display model, trim, target length, wheelbase, roof height.
// Keep each old identifier separately loadable, with its original mesh.
export const teslaVariants = {
  'model3-2024-base': ['model3', 'Model 3', '2024+ · 焕新版', 4.72, 2.875, 1.442],
  'model3-2024-performance': ['model3', 'Model 3', '2024+ · 高性能版', 4.724, 2.875, 1.431],
  'modely-2025-premium': ['modely', 'Model Y', '2025+ · 焕新版', 4.797, 2.89, 1.624],
  'modely-l': ['modely', 'Model Y L', '2025+ · 长轴六座', 4.976, 3.04, 1.668],
  'modely-2025-performance': ['modely', 'Model Y', '2025+ · 高性能版', 4.796, 2.89, 1.611],
  'modely-2025-base': ['modely', 'Model Y', '2025+ · 标准版', 4.794, 2.89, 1.624],
  // Model S/X Owner's Manual, Dimensions. Medium suspension setting.
  'models-2021': ['models', 'Model S', '2021+ · 焕新版', 5.021, 2.96, 1.43],
  'models-2025-plaid': ['models', 'Model S', '2025+ · Plaid', 5.046, 2.96, 1.43],
  'modelx-2021': ['modelx', 'Model X', '2021+ · 焕新版', 5.057, 2.965, 1.68],
}
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const ease = (x, start, end) => {
  const t = clamp((x - start) / (end - start))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t
const v3 = (x, y, z) => new T.Vector3(x, y, z)
const slot = (p) => Number(p.getMaterial().getName().split('__')[1])
const role = (p) => p.getMaterial().getName().split('__')[0]
const pieces = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())

// Keep each tyre round and its centre at ground height. Only stretch the
// cabin between axles. The Y L wheelbase increment is concentrated at the
// rear doors, with a flatter rear canopy and a raised tailgate.
function reshape(id, sourceLength, sourceHeight) {
  const [basis, , , length, wheelbase, height] = teslaVariants[id]
  const sedan = basis === 'model3',
    long = id === 'modely-l',
    sport = id.endsWith('performance')
  const wheelChange = wheelbase - (sedan ? 2.86476 : 2.88124)
  const overhang = (length - sourceLength - wheelChange) * 0.5
  return function position(x, y, z, out) {
    const a = Math.abs(z)
    const t = long ? ease(x, 0.23, 0.98) : ease(x, -0.81, 0.83)
    let X =
      x +
      wheelChange * (t - 0.5) +
      overhang * (ease(x, 1.91, sourceLength / 2) - ease(-x, 1.92, sourceLength / 2))
    let Y = y + (height - sourceHeight) * ease(y, 0.75, sourceHeight)
    let Z = a
    if (long) {
      Y += ease(x, 0.54, 1.68) * ease(y, 0.765, 1.45) * 0.094
      X += ease(x, 0.6, 1.8) * ease(y, 1.04, 1.31) * 0.062
    }
    if (x < -1.46) {
      // Flatten the leading edge and pull the upper lamp corners forward.
      // Windowed displacement is continuous across lens / fender seams.
      const axle = sedan ? 1.55968 : 1.46521,
        radius = sedan ? 0.33309 : 0.36892
      const clearance = (x + axle) ** 2 + (y - radius) ** 2
      const reach = ease(-x, 1.45, 1.773) * ease(clearance, (radius + 0.031) ** 2, (radius + 0.143) ** 2)
      const offset = sedan ? 0 : 0.105
      const s = clamp((a + 2.25 + x - 0.51) / 0.81)
      const h = y - offset
      const middle = 0.597 + 0.083 * s + 0.09 * s * s
      const w = reach * ease(a, 0.185, 0.495) * ease(h, 0.34, 0.57) * (1 - ease(h, 0.785, 1.04))
      const target = sedan ? 0.595 + 0.075 * s + 0.017 * s * s : 0.624 + 0.018 * s + 0.001 * s * s
      const shift = target - middle - (h - middle) * (sedan ? 0.481 : 0.728)
      Y += w * shift
      X -= w * (s * (sedan ? 0.084 : 0.125) + 0.032)
      Z += w * (0.018 * (s - 0.41))
      // Take the old fog-lamp crease out of the lower corners. The new
      // headlamp cassettes and cooling vents are fitted after deformation.
      const bumper = reach * ease(a, 0.31, 0.64) * (1 - ease(h, 0.38, 0.565)) * ease(y, 0.16, 0.286)
      X -= bumper * (sedan ? 0.054 : 0.064)
      if (!sedan) Y -= 0.03 * reach * ease(-x, 1.8, 2.31) * ease(y, 0.27, 0.59) * (1 - ease(y, 0.72, 0.995))
      if (sport) Z += 0.011 * ease(a, 0.6, 0.91) * ease(y, 0.19, 0.34) * (1 - ease(y, 0.68, 0.89)) * reach
    }
    if (x > 1.62) {
      const w = ease(x, 1.62, 2.04) * ease(y, 0.73, 0.836) * (1 - ease(y, 1.044, 1.33))
      const center = sedan ? 0.857 : 0.973
      Y += w * ((center - y) * (sedan ? 0.21 : 0.36) + (sedan ? 0.012 : 0.008))
      X += w * ease(a, 0.31, 0.69) * (sedan ? 0.028 : 0.04)
      if (sport)
        Z +=
          0.012 *
          ease(a, 0.58, 0.88) *
          ease(y, 0.42, 0.78) *
          (1 - ease(y, 0.78, 1.12)) *
          ease((x - 1.41) ** 2 + (y - 0.37) ** 2, 0.41 ** 2, 0.55 ** 2)
    }
    return out.set(X, Y, z < 0 ? -Z : Z)
  }
}

// Apply the inverse transpose of the local deformation to the original
// smooth normals. Recomputing triangle normals destroys hard body creases.
function warp(doc, position) {
  const seen = new Set()
  const base = v3(),
    dx = v3(),
    dy = v3(),
    dz = v3(),
    normal = v3(),
    cross = v3()
  const step = 1e-5
  for (const p of pieces(doc)) {
    const pos = p.getAttribute('POSITION')
    if (seen.has(pos)) continue
    seen.add(pos)
    const a = pos.getArray(),
      n = p.getAttribute('NORMAL').getArray()
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i],
        y = a[i + 1],
        z = a[i + 2]
      position(x, y, z, base).toArray(a, i)
      position(x + step, y, z, dx).sub(base)
      position(x, y + step, z, dy).sub(base)
      position(x, y, z + step, dz).sub(base)
      normal.crossVectors(dy, dz).multiplyScalar(n[i])
      normal.addScaledVector(cross.crossVectors(dz, dx), n[i + 1])
      normal
        .addScaledVector(cross.crossVectors(dx, dy), n[i + 2])
        .normalize()
        .toArray(n, i)
    }
  }
}

function material(doc, key, i) {
  const m = doc.createMaterial(key + '__' + i + '__ItaStudio')
  if (key === 'optic' || key === 'inlet' || key === 'carbon' || key === 'letter') {
    const color = { optic: 0x172031, inlet: 0x090a0f, carbon: 0x24262d, letter: 0xcacfd9 }[key]
    m.setBaseColorFactor([...new T.Color(color).toArray(), 1])
    m.setRoughnessFactor({ optic: 0.128, inlet: 0.53, carbon: 0.32, letter: 0.22 }[key])
    m.setMetallicFactor({ optic: 0.5, inlet: 0.15, carbon: 0.6, letter: 0.8 }[key])
    m.setDoubleSided(true)
  }
  return m
}

// Batch by material, retaining a separate automotive lighting role so
// the real editor / drive light switch works on new lamps as well.
function hardware(doc) {
  const groups = new Map()
  function add(key, g) {
    if (!g) return
    if (!groups.has(key)) groups.set(key, [])
    if (key !== 'plate') g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    groups.get(key).push(g)
  }
  function flush() {
    const root = doc.getRoot(),
      mesh = doc.createMesh('ItaStudio exterior')
    const buffer = root.listBuffers()[0]
    const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buffer)
    let i = 700
    for (const [key, list] of groups) {
      const g = mergeGeometries(list)
      const p = doc
        .createPrimitive()
        .setMaterial(material(doc, key, i++))
        .setAttribute('POSITION', acc('VEC3', g.attributes.position.array))
        .setAttribute('NORMAL', acc('VEC3', g.attributes.normal.array))
        .setIndices(acc('SCALAR', g.index.array))
      if (g.attributes.uv) p.setAttribute('TEXCOORD_0', acc('VEC2', g.attributes.uv.array))
      mesh.addPrimitive(p)
    }
    if (mesh.listPrimitives().length)
      root.listScenes()[0].addChild(doc.createNode('Exterior').setMesh(mesh))
  }
  function tube(key, points, radius, segments = 7) {
    if (points.length < 2) return
    const path = new T.CatmullRomCurve3(points)
    add(key, new T.TubeGeometry(path, Math.max(10, points.length * 2), radius, segments, false))
  }
  function block(key, center, sizes, r, rot) {
    const g = new RoundedBoxGeometry(...sizes, 3, r)
    if (rot) g.applyMatrix4(rot)
    add(key, g.translate(...center))
  }
  return { add, flush, tube, block }
}

// The source concept uses 720k triangles for the four tyres alone. Retain
// the hard wheel faces, fit the tyre width to the arches and add a liner.
function truck(doc) {
  for (const p of pieces(doc)) {
    const number = slot(p)
    if (number === 20) {
      const index = p.getIndices(),
        a = index.getArray()
      const [reduced] = MeshoptSimplifier.simplify(
        new Uint32Array(a),
        p.getAttribute('POSITION').getArray(),
        3,
        Math.floor((a.length * 0.45) / 3) * 3,
        0.0015,
        ['Permissive'],
      )
      index.setArray(reduced)
      compactPrimitive(p)
    }
    if (number === 20 || number === 18 || number === 19) {
      const a = p.getAttribute('POSITION').getArray()
      for (let i = 2; i < a.length; i += 3) a[i] -= Math.sign(a[i]) * 0.043
    }
  }
  const { add, block, flush } = hardware(doc)
  for (const dir of [-1, 1])
    for (const x of [-2.0552, 1.71564]) {
      block('inlet', [x, 0.651, 0.63 * dir], [0.966, 0.58, 0.135], 0.12)
    }
  flush()
}
export function remodel(doc, id, sourceLength, sourceHeight) {
  if (id === 'cybertruck') return truck(doc)
  if (!teslaVariants[id]) return
  if (id.startsWith('models-') || id.startsWith('modelx-'))
    return flagship(doc, id, sourceLength, sourceHeight)
  const sedan = teslaVariants[id][0] === 'model3'
  warp(doc, reshape(id, sourceLength, sourceHeight))
  // Recess the hidden nose support behind the revised lower bumper.
  if (sedan)
    for (const p of pieces(doc))
      if (slot(p) === 29) {
        const a = p.getAttribute('POSITION').getArray()
        for (let i = 0; i < a.length; i += 3) if (a[i] < -2.1 && a[i + 1] > 0.31) a[i] += 0.042
      }
  const detail = hardware(doc)
  fitOptics(doc, id, sedan, detail)
  detail.flush()
}

// Intersect each lens with stations perpendicular to the fore/aft corner.
// A rail follows the OUTER contour of the real double-surface lens. This
// prevents LED strips from floating off the fender at oblique camera angles.
function lamp(p, tri, sign) {
  const a = p.getAttribute('POSITION').getArray()
  let lo = Infinity,
    hi = -Infinity
  const point = (i) => [a[i * 3 + 2] - sign * a[i * 3], a[i * 3 + 1], a[i * 3 + 2] + sign * a[i * 3]]
  const indices = []
  for (let i = 0; i < tri.length; i += 3) {
    if (a[tri[i] * 3 + 2] < 0) continue
    const q = [point(tri[i]), point(tri[i + 1]), point(tri[i + 2])]
    const start = Math.min(...q.map((t) => t[0]))
    const end = Math.max(...q.map((t) => t[0]))
    lo = Math.min(start, lo)
    hi = Math.max(end, hi)
    indices.push({ start, end, q })
  }
  if (!(hi > lo)) throw Error('Cannot fit lamp to missing cover')
  const cache = new Map()
  function station(u) {
    const v = clamp(u, 0.009, 0.991)
    if (cache.has(v)) return cache.get(v)
    const x = mix(lo, hi, v)
    const pairs = []
    let bottom = Infinity,
      top = -Infinity
    for (const { start, end, q } of indices) {
      if (x < start || x > end) continue
      const pts = []
      for (let i = 0; i < 3; i++) {
        const a = q[i],
          b = q[(i + 1) % 3]
        if (a[0] > x === b[0] > x) continue
        const t = (x - a[0]) / (b[0] - a[0])
        const y = mix(a[1], b[1], t)
        pts.push([y, mix(a[2], b[2], t)])
        bottom = Math.min(bottom, y)
        top = Math.max(top, y)
      }
      if (pts.length === 2) pairs.push(pts)
    }
    if (!pairs.length) {
      if (v < 0.98) return station(v + 0.002)
      throw Error('Gap in lamp contour')
    }
    const at = (height, offset, side) => {
      const y = mix(bottom, top, height)
      let r = -Infinity,
        nearest = Infinity,
        guess = 0
      for (const [a, b] of pairs) {
        if (a[0] >= y !== b[0] >= y) r = Math.max(r, mix(a[1], b[1], (y - a[0]) / (b[0] - a[0])))
        for (const p of [a, b])
          if (Math.abs(p[0] - y) < nearest) {
            nearest = Math.abs(p[0] - y)
            guess = p[1]
          }
      }
      r = (Number.isFinite(r) ? r : guess) + offset * 1.414
      return v3(sign * (r - x) * 0.5, y, side * (r + x) * 0.5)
    }
    cache.set(v, at)
    return at
  }
  return (u, h, offset, side) => station(u)(h, offset, side)
}

const range = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
function lampStrips(cover, dir, sedan, side, { tube, add }) {
  const front = dir < 0
  const line = (key, from, to, h, thickness, offset = 0.006) => {
    const path = range(24, (t) => cover(mix(from, to, t), h(t), offset, side))
    tube(key, path, thickness)
  }
  if (front) {
    // Highland has a slender eyebrow and two recessed projector cells.
    // Juniper moves the main projectors down to the bumper.
    if (sedan) {
      line('light', 0.035, 0.97, (t) => 0.68 + 0.18 * Math.sin(Math.PI * t) - 0.2 * t ** 6, 0.0067)
      line('chrome', 0.13, 0.93, (t) => 0.19 - 0.015 * Math.sin(Math.PI * t), 0.0022)
      for (const u of [0.385, 0.53]) {
        const center = cover(u, 0.46, 0.005, side)
        const axis = cover(u + 0.029, 0.46, 0.005, side)
          .sub(cover(u - 0.029, 0.46, 0.005, side))
          .normalize()
        const up = cover(u, 0.61, 0.005, side)
          .sub(cover(u, 0.31, 0.005, side))
          .normalize()
        const ring = range(24, (t) =>
          center
            .clone()
            .addScaledVector(axis, 0.021 * Math.cos(t * 2 * Math.PI))
            .addScaledVector(up, 0.016 * Math.sin(t * 2 * Math.PI)),
        )
        tube('chrome', ring, 0.0023)
        add('optic', new T.SphereGeometry(0.014, 18, 12).translate(...center.toArray()))
        add(
          'light',
          new T.SphereGeometry(0.005, 12, 8).translate(
            ...center.add(v3(-0.009, 0.005, 0.009 * side)).toArray(),
          ),
        )
      }
      for (let i = 0; i < 7; i++) {
        const u = 0.666 + 0.031 * i
        tube('letter', [cover(u, 0.28, 0.004, side), cover(u + 0.024, 0.636, 0.004, side)], 0.0019)
      }
    } else {
      line('light', 0.027, 0.977, (t) => 0.55 + 0.1 * Math.sin(Math.PI * t), 0.0093)
      line('chrome', 0.077, 0.893, () => 0.275, 0.0016)
    }
    return
  }
  if (sedan) {
    line('rear', 0.03, 0.91, (t) => 0.71 + 0.11 * Math.sin(Math.PI * t), 0.011)
    line('rear', 0.1, 0.64, (t) => 0.34 - 0.16 * Math.sin(Math.PI * t), 0.008)
    tube(
      'rear',
      range(18, (t) => cover(0.64 + 0.068 * Math.sin(t * Math.PI * 0.65), 0.34 + 0.43 * t, 0.008, side)),
      0.009,
    )
    line('letter', 0.17, 0.51, () => 0.47, 0.005)
  } else {
    line('rear', 0.068, 0.944, (t) => 0.35 + 0.07 * t, 0.012)
    line('rear', 0.55, 0.948, (t) => 0.67 + 0.066 * t, 0.007)
    line('letter', 0.085, 0.42, () => 0.609, 0.003)
  }
}
function faceSampler(doc, sign) {
  const geo = []
  for (const p of pieces(doc)) {
    if (!['optic', 'paint', 'trim', 'dark', 'carbon'].includes(role(p))) continue
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(p.getAttribute('POSITION').getArray(), 3))
    g.setIndex(new T.BufferAttribute(p.getIndices().getArray(), 1))
    geo.push(g)
  }
  const geometry = mergeGeometries(geo)
  const bvh = new MeshBVH(geometry)
  const ray = new T.Ray(v3(), v3(-sign, 0, 0))
  return (y, z, offset = 0) => {
    ray.origin.set(3 * sign, y, z)
    const hit = bvh.raycastFirst(ray, T.DoubleSide)
    const x = hit ? hit.point.x * sign : 0
    return sign * ((x > 1.76 ? x : 2.29 - 0.36 * z * z) + offset)
  }
}

// A band follows the bumper itself. Sample in two dimensions, then smooth
// small panel gaps in depth without flattening the real corner curvature.
function strip(hw, face, key, zStart, zEnd, mid, height, depth, rows = 5, cols = 70) {
  const geo = new T.BufferGeometry(),
    positions = [],
    idx = []
  for (let j = 0; j <= rows; j++) {
    const line = range(cols, (t) => {
      const z = mix(zStart, zEnd, t)
      const y = mid(t) + (j / rows - 0.5) * height(t)
      return v3(face(y, z, depth), y, z)
    })
    for (let i = 0; i <= cols; i++) {
      const p = line[i],
        k = positions.length / 3
      const nearby = line
        .slice(Math.max(0, i - 2), i + 3)
        .map((v) => v.x)
        .sort((a, b) => a - b)
      const x = nearby[nearby.length >> 1]
      positions.push(Math.abs(p.x - x) > 0.019 ? x : p.x, p.y, p.z)
      if (j && i) idx.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  // The winding above is positive X. Front fittings face negative X.
  if (positions[0] < 0) {
    const a = geo.index.array
    for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]
    geo.computeVertexNormals()
  }
  hw.add(key, geo)
}

// Stamped wordmark on the liftgate. Letter paths are modelled as metal
// rather than a flat overlay, so they reflect their surroundings in motion.
function wordmark(hw, face, y, light) {
  const glyphs = [
    [
      [-1, 1, 1, 1],
      [0, 0.65, 0, -1],
    ],
    [
      [-1, 1, 1, 1],
      [-1, 0.06, 0.86, 0.06],
      [-1, -1, 1, -1],
    ],
    [[1, 1, -0.88, 1, -0.88, 0.05, 0.96, 0.05, 0.96, -1, -1, -1]],
    [[-0.94, 1, -0.94, -1, 1, -1]],
    [
      [-1, 1, 1, 1],
      [-1, -1, -1, 0.09, 1, 0.09, 1, -1],
    ],
  ]
  for (let i = 0; i < 5; i++)
    for (const line of glyphs[i]) {
      const vertices = []
      for (let j = 0; j < line.length; j += 2) {
        const z = (2 - i) * 0.092 - line[j] * 0.024
        const h = y + line[j + 1] * 0.017
        vertices.push(v3(face(h, z, light ? 0.012 : 0.006), h, z))
      }
      // Follow the straight segments (no smoothing around square corners).
      for (let j = 1; j < vertices.length; j++) {
        const l = vertices[j - 1],
          r = vertices[j],
          p = l.clone().lerp(r, 0.5)
        const g = new T.CylinderGeometry(0.003, 0.003, l.distanceTo(r), 8)
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), r.clone().sub(l).normalize()))
        hw.add(light ? 'letter' : 'trim', g.translate(p.x, p.y, p.z))
      }
    }
}

function fascia(id, sedan, hw, front, back, lamps) {
  const performance = id.endsWith('performance')
  const bars = !sedan && id !== 'modely-2025-base'
  const low = sedan ? 0.327 : 0.414
  if (bars) {
    // Full-width DRL with satin surround and a shallow bow across the nose.
    const end = lamps.front(0.12, 0.58, 0.006, 1)
    const contour = (t) => mix(0.707, end.y, (2 * t - 1) ** 2)
    strip(hw, front, 'optic', -end.z, end.z, contour, (t) => 0.055 - 0.017 * (2 * t - 1) ** 4, 0.01)
    strip(
      hw,
      front,
      'light',
      -end.z,
      end.z,
      (t) => contour(t),
      () => 0.016,
      0.018,
    )
    strip(
      hw,
      front,
      'chrome',
      -end.z,
      end.z,
      (t) => contour(t) - 0.016,
      () => 0.002,
      0.016,
    )
    const rear = lamps.rear(0.094, 0.36, 0.008, 1)
    const tail = (t) => mix(0.929, rear.y, Math.abs(2 * t - 1) ** 3)
    // The indirect rear lamp sits under a continuous black fascia. Bridge
    // the recessed tailgate seam without following the bottom of its groove.
    const surround = (y, z, d) =>
      Math.max(back(0.935, z), back(0.965, z), back(1.006, z)) + 0.004 + d - 0.075 * (y - 0.959)
    strip(
      hw,
      surround,
      'optic',
      -rear.z,
      rear.z,
      (t) => tail(t) + 0.033,
      (t) => 0.109 - 0.021 * (2 * t - 1) ** 6,
      0.001,
    )
    strip(hw, surround, 'rear', -rear.z, rear.z, tail, () => 0.017, 0.006)
    strip(
      hw,
      surround,
      'carbon',
      -rear.z,
      rear.z,
      (t) => tail(t) + 0.078,
      (t) => 0.006 * (1 - 0.95 * (2 * t - 1) ** 4),
      0.006,
    )
    wordmark(hw, surround, 0.979, true)
  }
  for (const side of [-1, 1]) {
    const corner = (key, start, end, y, h, d) =>
      strip(
        hw,
        front,
        key,
        side > 0 ? start : -end,
        side > 0 ? end : -start,
        (t) => y(side > 0 ? t : 1 - t),
        (t) => h(side > 0 ? t : 1 - t),
        d,
        6,
        34,
      )
    if (!sedan) {
      const center = (t) => low + 0.022 * t
      corner('optic', 0.555, 0.837, center, (t) => 0.009 + 0.116 * Math.sin(Math.PI * t) ** 0.48, 0.011)
      corner(
        'carbon',
        0.595,
        0.79,
        (t) => center(t) + 0.018,
        (t) => 0.037 + 0.023 * Math.sin(Math.PI * t),
        0.017,
      )
      for (const z of [0.618, 0.668, 0.718]) {
        corner(
          'light',
          z,
          z + 0.034,
          (t) => low + 0.026,
          () => 0.014,
          0.026,
        )
        corner(
          'letter',
          z,
          z + 0.034,
          (t) => low + 0.003,
          () => 0.004,
          0.024,
        )
      }
      corner(
        'inlet',
        0.755,
        0.837,
        (t) => low - 0.044 + 0.062 * t,
        (t) => 0.021 + 0.071 * Math.sin(Math.PI * t),
        0.022,
      )
    }
    if (performance) {
      const z = sedan ? 0.628 : 0.734,
        width = sedan ? 0.212 : 0.106
      const taper = (t) => Math.min(1, t * 4, (1 - t) * 9)
      corner(
        'inlet',
        z,
        z + width,
        (t) => low - 0.053 + 0.068 * t,
        (t) => 0.005 + 0.143 * taper(t) * (0.42 + 0.58 * t),
        0.015,
      )
      corner(
        'carbon',
        z + 0.012,
        z + width,
        (t) => low - 0.072 + 0.035 * t,
        (t) => 0.004 + 0.022 * taper(t),
        0.023,
      )
      corner(
        'trim',
        z + width * 0.72,
        z + width * 0.83,
        (t) => low - 0.017 + 0.025 * t,
        () => 0.082,
        0.019,
      )
    }
  }
  // Lower grille surround and body-colour / sport apron. Splitter endplates,
  // diffuser vanes and the rear spoiler are separate 3D sections.
  const base = sedan ? 0.166 : 0.198
  if (performance)
    strip(
      hw,
      front,
      'carbon',
      -0.756,
      0.756,
      (t) => base + 0.052 * (2 * t - 1) ** 4,
      (t) => 0.044 - 0.029 * (2 * t - 1) ** 6,
      0.013,
    )
  const lower = sedan ? 0.275 : 0.36
  if (sedan || performance)
    strip(
      hw,
      back,
      'inlet',
      -0.674,
      0.674,
      (t) => lower + 0.043 * (2 * t - 1) ** 4,
      (t) => (performance ? 0.128 : 0.069) * (1 - 0.95 * (2 * t - 1) ** 6),
      0.009,
    )
  if (performance) {
    for (const z of [-0.48, -0.268, -0.109, 0.109, 0.268, 0.48]) {
      const x = back(lower, z, 0.01)
      hw.block(
        'carbon',
        [x - 0.042, lower - 0.045, z],
        [0.126, 0.064, 0.017],
        0.004,
        new T.Matrix4().makeRotationZ(0.14),
      )
    }
    // Locate the actual trailing edge of the boot at each cross section,
    // then lay the carbon lip over it. The side sections sweep forward.
    const lip = range(48, (t) => {
      const z = mix(-0.55, 0.55, t)
      const edge = sedan ? 0.998 : 1.132
      let x = 0,
        y = edge
      for (let i = -40; i <= 15; i++) {
        const station = edge + i * 0.002
        const d = back(station, z)
        if (d > x) {
          x = d
          y = station
        }
      }
      for (let j = 0; j < 15 && back(y + 0.002, z) > x - 0.02; j++) y += 0.002
      return v3(x + 0.003, y + 0.005, z)
    })
    const fitted = lip.map((p, i) => {
      if (!i || i === lip.length - 1) return p
      return p
        .clone()
        .multiplyScalar(0.5)
        .addScaledVector(lip[i - 1], 0.25)
        .addScaledVector(lip[i + 1], 0.25)
    })
    hw.tube('carbon', fitted, 0.015)
    hw.tube(
      'carbon',
      fitted.map((p) => p.clone().add(v3(-0.021, -0.014, 0))),
      0.019,
    )
  }
  if (!bars) wordmark(hw, back, sedan ? 0.898 : 1.012, false)
  // Licence plate recessed into its frame. Leave it outside the paint role.
  const y = sedan ? 0.719 : 0.716,
    x = back(y, 0, 0.003)
  hw.block('trim', [x, y, 0], [0.031, 0.152, 0.483], 0.012, new T.Matrix4().makeRotationZ(0.17))
  hw.add(
    'plate',
    new T.PlaneGeometry(0.46, 0.131)
      .rotateY(Math.PI / 2)
      .translate(0.017, 0, 0)
      .rotateZ(0.17)
      .translate(x, y, 0),
  )
  for (const z of [-0.201, 0.201])
    for (const h of [-0.043, 0.043]) {
      hw.add('letter', new T.SphereGeometry(0.0045, 10, 6).translate(x + 0.018 - 0.17 * h, y + h, z))
    }
}

// Replace lens assemblies, integrated indicators and the old badge without
// modifying the door, window or wheel meshes. Preserve the underlying seams.
function fitOptics(doc, id, sedan, hw) {
  const covers = [[], []],
    lamps = {}
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      const n = slot(p)
      const lens = sedan ? n === 35 || n === 7 : n === 8
      const badge = sedan ? n === 2 : n === 10
      if (role(p) === 'light' || (sedan ? n === 9 : n === 4)) {
        mesh.removePrimitive(p)
        p.dispose()
        continue
      }
      const grille = !sedan && n === 1
      if (!lens && !badge && !grille) continue
      const groups = new Map()
      for (const { min, max, tri } of connectedParts(p).values()) {
        const [x, y, z] = min,
          [X, Y, Z] = max
        let key = ''
        if (grille && X < -2.05 && Y < 0.75) key = 'inlet'
        if (badge && X < -2.08 && Y < 0.53) key = 'trim'
        if (badge && x > 2.1 && z > -0.12 && Z < 0.12 && y > 0.78) continue
        if (badge && !sedan && X < -2.1 && z > -0.12 && Z < 0.12 && y > 0.66) continue
        if (lens && X < -1.4 && y > 0.495) {
          key = 'optic'
          covers[0].push(...tri)
        } else if (lens && x > 1.45 && y > 0.66) {
          key = 'optic'
          for (const k of tri) covers[1].push(k)
        } else if (lens && X < -1.55 && Y < 0.53) {
          key = sedan ? 'paint' : 'optic'
        }
        if (!groups.has(key)) groups.set(key, [])
        for (const k of tri) groups.get(key).push(k)
      }
      for (let i = 0; i < 2; i++) {
        if (!covers[i].length) continue
        const source = lamp(p, covers[i], i === 0 ? -1 : 1)
        lamps[i === 0 ? 'front' : 'rear'] = source
        for (const side of [-1, 1]) lampStrips(source, i === 0 ? -1 : 1, sedan, side, hw)
        covers[i].length = 0
      }
      for (const [key, tri] of groups) {
        const next = p.clone()
        next.setIndices(p.getIndices().clone().setArray(new Uint32Array(tri)))
        if (key) next.setMaterial(material(doc, key, 600 + n))
        compactPrimitive(next)
        mesh.addPrimitive(next)
      }
      mesh.removePrimitive(p)
      p.dispose()
    }
  }
  fascia(id, sedan, hw, faceSampler(doc, -1), faceSampler(doc, 1), lamps)
}

// The S/X use different source geometries and lamps from the 3/Y. Set axle
// positions from the measured hubs and handbook overhangs. Only the cabin
// and extreme ends are warped. The rolling gear moves by rigid translation.
function flagship(doc, id, sourceLength, sourceHeight) {
  const [, , , length, wb, height] = teslaVariants[id]
  const xModel = id === 'modelx-2021',
    plaid = id === 'models-2025-plaid'
  const nose = length / 2
  const frontHub = (xModel ? 0.988 : plaid ? 0.963 : 0.961) - nose
  const first = frontHub + (xModel ? 1.4908 : 1.55481)
  const last = frontHub + wb - (xModel ? 1.42584 : 1.39188)
  const reach = nose - sourceLength / 2
  warp(doc, (x, y, z, out) => {
    const a = Math.abs(z)
    const front = ease(-x, 2.015, 2.475)
    const rear = ease(x, 1.94, 2.45)
    const shift = mix(first, last, ease(x, -0.965, 0.9)) - (first + reach) * front + (reach - last) * rear
    let h = y + (height - sourceHeight) * ease(y, xModel ? 0.879 : 0.823, sourceHeight)
    // A lower belt across the old oval nose, raised shoulders on the X,
    // and a sharper character line on the Plaid's lower apron.
    const brow = front * ease(y, 0.42, 0.61) * (1 - ease(y, 0.74, 0.9))
    h += brow * (xModel ? 0.017 : -0.012) * (1 - ease(a, 0.2, 0.67))
    const skirt = plaid
      ? 0.025 * ease(-x, 1.983, 2.285) * ease(a, 0.45, 0.74) * (1 - ease(y, 0.24, 0.54))
      : 0
    const rearFlare = plaid
      ? ease(x, 1.875, 2.21) * ease(a, 0.68, 0.91) * (1 - ease(y, 0.56, 0.93)) * 0.011
      : 0
    const width = z + Math.sign(z) * rearFlare
    return out.set(x + shift - skirt, h, width)
  })
  const hw = hardware(doc)
  const lamps = {}
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      if (!xModel && role(p) === 'trim') {
        // The black 2012 nose cone (and its registration recess) is removed
        // and replaced by a continuous paintable fascia below.
        mesh.removePrimitive(p)
        p.dispose()
        continue
      }
      if (!xModel && (role(p) === 'light' || role(p) === 'rear')) {
        const dir = role(p) === 'light' ? -1 : 1
        lamps[dir] = lamp(p, p.getIndices().getArray(), dir)
        p.setMaterial(material(doc, 'optic', dir < 0 ? 610 : 611))
      }
      if (!xModel && role(p) === 'paint') {
        const opening = [],
          body = []
        for (const { tri, min, max } of connectedParts(p).values()) {
          const dst = max[0] < -2.02 && max[1] < 0.46 && Math.abs(min[2] + max[2]) > 0.88 ? opening : body
          for (const i of tri) dst.push(i)
        }
        if (opening.length) {
          lamps.fog = lamp(p, opening, -1)
          const inlet = p.clone().setIndices(p.getIndices().clone().setArray(new Uint32Array(opening)))
          inlet.setMaterial(material(doc, 'inlet', 642))
          compactPrimitive(inlet)
          mesh.addPrimitive(inlet)
          p.setIndices(p.getIndices().clone().setArray(new Uint32Array(body)))
          compactPrimitive(p)
        }
      }
      if (!xModel) continue
      if (role(p) === 'light' || role(p) === 'rear' || slot(p) === 10) {
        mesh.removePrimitive(p)
        p.dispose()
        continue
      }
      if (role(p) === 'lens') {
        const front = [],
          back = []
        for (const { tri, min } of connectedParts(p).values()) {
          const dst = min[0] < 0 ? front : back
          for (const i of tri) dst.push(i)
        }
        lamps[-1] = lamp(p, front, -1)
        lamps[1] = lamp(p, back, 1)
        p.setMaterial(material(doc, 'optic', 610))
      }
      if (slot(p) === 7) p.setMaterial(material(doc, 'inlet', 617))
      if (slot(p) === 1) {
        // Remove old centre badge. Retain the original rims and spoiler.
        const keep = []
        for (const { tri, min, max } of connectedParts(p).values()) {
          if (min[0] > 2.43 && min[1] > 1.05 && min[2] > -0.1 && max[2] < 0.1) continue
          for (const i of tri) keep.push(i)
        }
        p.setIndices(p.getIndices().clone().setArray(new Uint32Array(keep)))
        compactPrimitive(p)
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const fitted = lamps[dir]
      if (!fitted) throw Error('Missing S/X lamp assembly: ' + id)
      const band = (key, lo, hi, h, r, offset = 0.007) =>
        hw.tube(
          key,
          range(36, (t) => fitted(mix(lo, hi, t), h(t), offset, side)),
          r,
        )
      if (dir < 0) {
        band('light', 0.025, 0.95, (t) => 0.76 + 0.13 * Math.sin(Math.PI * t) - 0.16 * t ** 5, 0.007)
        band('light', 0.049, 0.202, (t) => 0.785 - 0.57 * Math.sin(t * Math.PI * 0.5), 0.006)
        band('chrome', 0.135, 0.915, (t) => 0.194 + 0.03 * t, 0.003)
        for (let i = 0; i < 3; i++) {
          const t = 0.29 + i * 0.119
          band('letter', t, t + 0.078, () => 0.535, 0.009)
          band('light', t + 0.012, t + 0.067, () => 0.51, 0.005, 0.013)
          band('trim', t - 0.005, t + 0.08, () => 0.383, 0.007)
        }
        for (let i = 0; i < 5; i++) {
          const u = 0.715 + 0.036 * i
          hw.tube('letter', [fitted(u, 0.29, 0.007, side), fitted(u + 0.024, 0.649, 0.007, side)], 0.0022)
        }
      } else {
        band('rear', 0.025, 0.95, (t) => 0.741 + 0.094 * Math.sin(Math.PI * t), 0.012)
        band('rear', 0.055, 0.75, (t) => 0.282 + 0.06 * Math.sin(Math.PI * t), 0.009)
        hw.tube(
          'rear',
          range(16, (t) => fitted(0.75 + 0.046 * Math.sin(Math.PI * t), 0.3 + 0.501 * t, 0.007, side)),
          0.009,
        )
        band('letter', 0.058, 0.476, (t) => 0.514 - 0.038 * t, 0.006)
        for (let i = 0; i < 4; i++) band('rear', 0.5 + i * 0.052, 0.53 + i * 0.052, () => 0.53, 0.005)
      }
    }
  }
  const front = faceSampler(doc, -1),
    rear = faceSampler(doc, 1)
  if (!xModel) {
    const treatment = plaid ? 0.007 : 0
    // Gently rounded section, rolled into the fenders on the outside of
    // the old grille. Pull the top and bottom into the existing shell.
    const cap = (y, z, d = 0) => {
      const a = Math.abs(z)
      const lip = y - 0.44
      const depth = 1.13 * lip * lip + (0.25 + 0.26 * lip) * a * a + 0.34 * a ** 4
      const edge =
        0.093 * ease(a, 0.492, 0.612) + 0.073 * (1 - ease(y, 0.28, 0.355)) + 0.064 * ease(y, 0.64, 0.692)
      return -nose + depth + edge - d
    }
    strip(
      hw,
      cap,
      'paint',
      -0.61,
      0.61,
      () => 0.483,
      () => 0.421,
      0,
      50,
      100,
    )
    const c = (t) => 0.623 + 0.026 * (2 * t - 1) ** 2 - 0.025 * Math.exp(-150 * (t - 0.5) ** 2)
    strip(
      hw,
      cap,
      'inlet',
      -0.454,
      0.454,
      c,
      (t) => (0.04 + 0.046 * Math.exp(-170 * (t - 0.5) ** 2)) * (1 - 0.9 * (2 * t - 1) ** 6),
      0.006,
      7,
    )
    strip(
      hw,
      cap,
      'chrome',
      -0.454,
      0.454,
      (t) => 0.64 + 0.011 * (2 * t - 1) ** 2,
      () => 0.004,
      0.008,
    )
    const mark = (z, y) => v3(cap(y, z, 0.013), y, z)
    hw.tube('letter', [mark(-0.046, 0.631), mark(0, 0.634), mark(0.046, 0.631)], 0.004)
    hw.tube(
      'letter',
      [mark(-0.041, 0.622), mark(-0.013, 0.619), mark(0, 0.612), mark(0.013, 0.619), mark(0.041, 0.622)],
      0.004,
    )
    hw.tube('letter', [mark(0, 0.613), mark(0, 0.563)], 0.004)
    const intake = (y, z, d = 0) => -nose + 0.013 + 0.32 * z * z + 0.34 * z ** 4 + 0.43 * (0.34 - y) - d
    strip(
      hw,
      intake,
      'inlet',
      -0.556,
      0.556,
      (t) => 0.286 + 0.005 * (t - 0.5) ** 2,
      (t) => 0.124 * (1 - 0.99 * (2 * t - 1) ** 8),
      0.016,
      12,
    )
    for (let j = 0; j < 4; j++)
      strip(
        hw,
        intake,
        'carbon',
        -0.496,
        0.496,
        () => 0.246 + j * 0.026,
        () => 0.007,
        0.022,
        1,
      )
    const splitter = (y, z, d = 0) => -nose + 0.03 + 0.325 * z * z + 0.32 * z ** 4 - d
    strip(
      hw,
      splitter,
      'carbon',
      -0.872,
      0.872,
      (t) => 0.209 + 0.038 * (2 * t - 1) ** 4,
      () => 0.021 + treatment,
      0.012,
    )
  } else {
    // Do not raycast into the perforated original grille. The new slats
    // follow an analytic crown swept between the measured bumper corners.
    const intake = (y, z, d = 0) => -nose + 0.025 + 0.222 * z * z + 0.47 * z ** 4 + 0.085 * (0.36 - y) - d
    strip(
      hw,
      intake,
      'inlet',
      -0.666,
      0.666,
      (t) => 0.342 + 0.003 * (2 * t - 1) ** 2,
      (t) => 0.16 * (1 - 0.945 * (2 * t - 1) ** 6),
      0.008,
      10,
    )
    for (let j = 0; j < 4; j++) {
      strip(
        hw,
        intake,
        'carbon',
        -0.538,
        0.538,
        (t) => 0.286 + j * 0.036 + 0.01 * (2 * t - 1) ** 2,
        () => 0.009,
        0.016,
        3,
      )
    }
    strip(
      hw,
      intake,
      'carbon',
      -0.837,
      0.837,
      (t) => 0.252 + 0.029 * (2 * t - 1) ** 4,
      () => 0.027,
      0.019,
      3,
    )
  }
  for (const side of [-1, 1]) {
    const lo = xModel ? 0.652 : 0.548,
      hi = xModel ? 0.841 : plaid ? 0.858 : 0.807
    const base = xModel ? 0.413 : 0.347
    const center = (t) => base + 0.045 * t - 0.018 * Math.sin(Math.PI * t)
    const body = (t) =>
      (xModel ? 0.152 : plaid ? 0.151 : 0.12) * (0.89 + 0.11 * t - 0.79 * (2 * t - 1) ** 4)
    const cheek = (y, z, d = 0) => {
      const a = Math.abs(z)
      const ideal = xModel
        ? -nose + 0.028 + 0.133 * a * a + 0.54 * a ** 4
        : -nose + 0.004 + 0.253 * a * a + 0.298 * a ** 4
      const frontFace = front(y, z)
      return Math.min(ideal, frontFace) - d
    }
    // Keep vertex order stable on both sides of the nose.
    const band = (key, f, h, d) =>
      strip(
        hw,
        cheek,
        key,
        side > 0 ? lo : -hi,
        side > 0 ? hi : -lo,
        (t) => f(side > 0 ? t : 1 - t),
        (t) => h(side > 0 ? t : 1 - t),
        d,
        9,
        50,
      )
    if (lamps.fog) {
      const opening = lamps.fog
      const blade = (role, h, d, r, begin, end) =>
        hw.tube(
          role,
          range(32, (t) => opening(mix(begin, end, t), h, d, side)),
          r,
        )
      blade('letter', 0.645, 0.019, 0.003, 0.098, 0.883)
      blade('light', 0.56, 0.02, 0.005, 0.108, 0.71)
      blade('carbon', 0.27, 0.014, 0.008, 0.08, 0.755)
      if (plaid) blade('carbon', 0.08, 0.027, 0.014, 0.04, 0.93)
    } else {
      band('inlet', center, body, 0.008)
      band(
        'chrome',
        (t) => center(t) + body(t) * 0.31,
        () => 0.006,
        0.012,
      )
      band(
        'light',
        (t) => center(t) + body(t) * 0.21,
        (t) => 0.007 * Math.sin(Math.PI * t),
        0.016,
      )
      band(
        'carbon',
        (t) => center(t) - body(t) * 0.18,
        () => 0.009,
        0.015,
      )
    }
    const z = 0.777 * side
    const y = xModel ? 0.493 : 0.414
    strip(
      hw,
      rear,
      'rear',
      z - 0.105,
      z + 0.105,
      (t) => y + 0.015 * (t - 0.5) * side,
      () => 0.013,
      0.011,
      3,
    )
  }
  const belt = xModel ? 1.076 : 0.956
  const trunk = (y, z, d = 0) => Math.max(rear(y, z), rear(belt, z)) + 0.004 + d
  strip(
    hw,
    trunk,
    'optic',
    -0.483,
    0.483,
    (t) => belt + 0.006 * (2 * t - 1) ** 2,
    (t) => 0.07 - 0.039 * (2 * t - 1) ** 4,
    0.009,
  )
  wordmark(hw, (y, z, d) => trunk(y, z, d + 0.009), belt, true)
  const y = xModel ? 0.937 : 0.775
  const x = rear(y, 0, 0.004)
  const frame = new T.Matrix4().makeRotationZ(xModel ? 0.127 : 0.073)
  hw.block('trim', [x, y, 0], [0.024, 0.16, 0.495], 0.014, frame)
  hw.add(
    'plate',
    new T.PlaneGeometry(0.463, 0.13)
      .rotateY(Math.PI / 2)
      .translate(0.014, 0, 0)
      .applyMatrix4(frame)
      .translate(x, y, 0),
  )
  const low = xModel ? 0.393 : plaid ? 0.265 : 0.242
  const valance = (y, z, d = 0) => (xModel ? rear(y, z, d) : rear(0.401, z) + 0.41 * (y - 0.391) + d)
  strip(
    hw,
    valance,
    'carbon',
    -0.803,
    0.803,
    (t) => low + 0.043 * (2 * t - 1) ** 4,
    (t) => (plaid ? 0.205 : 0.137) * (1 - 0.68 * (2 * t - 1) ** 4),
    0.023,
    8,
  )
  if (plaid) {
    for (const z of [-0.554, -0.386, -0.24, 0.24, 0.386, 0.554]) {
      hw.block(
        'carbon',
        [valance(0.237, z) - 0.036, 0.227, z],
        [0.184, 0.16, 0.016],
        0.006,
        new T.Matrix4().makeRotationZ(0.27),
      )
    }
    const lip = (y, z, d = 0) => rear(1.009, z, d + 0.017)
    strip(
      hw,
      lip,
      'carbon',
      -0.571,
      0.571,
      (t) => 1.035 - 0.012 * (2 * t - 1) ** 2,
      (t) => 0.047 * (1 - 0.76 * (2 * t - 1) ** 6),
      0.014,
    )
    hw.tube(
      'carbon',
      range(56, (t) => {
        const z = t * 1.144 - 0.572,
          y = 1.053 - 0.012 * (2 * t - 1) ** 2
        return v3(lip(y, z, 0.01), y, z)
      }),
      0.009,
    )
  }
  hw.flush()
}
