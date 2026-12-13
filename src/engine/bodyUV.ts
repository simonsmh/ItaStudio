import * as T from 'three'
import type { Vehicle } from './surfaces'

import { chartPoint, charts, type Surface } from './uvCharts'
export { chartPoint, charts } from './uvCharts'

export type UVMap = {
  uv: Float32Array
  index: Uint32Array
  source: Uint32Array
}

// Chart selection is per triangle, not per fragment. Split only the vertices
// shared by different charts. Blend the normal with an anatomical prior to
// keep panel creases and handles attached to the correct side of the car.
function chartAt(p: Float32Array, a: number, b: number, c: number, region: number): number {
  const x = (p[a] + p[b] + p[c]) / 3,
    y = (p[a + 1] + p[b + 1] + p[c + 1]) / 3,
    z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3
  const side = z > 0 ? 0 : 1
  if (region === 1) return 2
  if (region === 2) return side
  const az = Math.abs(z),
    end = Math.min(x, 1 - x)
  const ux = p[b] - p[a],
    uy = p[b + 1] - p[a + 1],
    uz = p[b + 2] - p[a + 2]
  const vx = p[c] - p[a],
    vy = p[c + 1] - p[a + 1],
    vz = p[c + 2] - p[a + 2]
  const nx = Math.abs(uy * vz - uz * vy),
    ny = Math.abs(uz * vx - ux * vz),
    nz = Math.abs(ux * vy - uy * vx)
  // Coordinates in p are normalized by the dimensions of the vehicle.
  // Use wide, continuous charts across the bonnet, deck and roof rails.
  if (y > 0.25 && az < 0.39 && (ny > Math.max(nx * 0.68, nz * 0.68) || (y > 0.79 && az < 0.34))) return 2
  if (end < 0.147 && (az < 0.245 || (az < 0.408 && nx > nz * 0.95))) return x < 0.5 ? 3 : 4
  if (az < 0.21 && y > 0.38) return 2
  return side
}

export function unwrapPaint(geometry: T.BufferGeometry, matrix: T.Matrix4, car: Surface): UVMap {
  const { position, _region: region } = geometry.attributes
  const count = position.count,
    corners = geometry.index?.count ?? count
  const p = new Float32Array(3 * count)
  const v = new T.Vector3()
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(matrix)
    p[i * 3] = v.x / car.length + 0.5
    p[i * 3 + 1] = v.y / car.height
    p[i * 3 + 2] = v.z / car.width
  }
  const index = new Uint32Array(corners)
  const byChart = new Uint32Array(count * charts.length)
  const uv = new Float32Array(corners * 2),
    source = new Uint32Array(corners)
  let n = 0
  const ix = geometry.index?.array
  for (let i = 0; i < corners; i += 3) {
    const a = ix ? ix[i] : i,
      b = ix ? ix[i + 1] : i + 1,
      c = ix ? ix[i + 2] : i + 2
    const face = chartAt(p, 3 * a, 3 * b, 3 * c, region?.getX(a) ?? 0)
    for (let k = 0; k < 3; k++) {
      const j = k === 0 ? a : k === 1 ? b : c
      const key = face * count + j
      if (!byChart[key]) {
        const [u, v] = chartPoint(charts[face], p[3 * j], p[3 * j + 1], p[3 * j + 2])
        uv[2 * n] = u
        uv[2 * n + 1] = v
        source[n] = j
        byChart[key] = ++n
      }
      index[i + k] = byChart[key] - 1
    }
  }
  return { index, uv: uv.slice(0, n * 2), source: source.slice(0, n) }
}

// Rebuild attributes before constructing the picking BVH. Preserve the
// exact triangle order, winding, original atlas, normal and baked AO.
function remap(a: T.BufferAttribute | T.InterleavedBufferAttribute, source: Uint32Array) {
  const out = new Float32Array(a.itemSize * source.length)
  for (let i = 0; i < source.length; i++)
    for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(source[i], k)
  return new T.BufferAttribute(out, a.itemSize)
}

export function replacePaintUV(g: T.BufferGeometry, atlas: UVMap) {
  const mapped = new T.BufferGeometry()
  for (const [key, attribute] of Object.entries(g.attributes)) {
    const name = key === 'uv' ? '_nativeuv' : key === '_nativeuv' ? '_originaluv' : key
    mapped.setAttribute(name, remap(attribute, atlas.source))
  }
  mapped.setIndex(new T.BufferAttribute(atlas.index, 1))
  mapped.setAttribute('uv', new T.BufferAttribute(atlas.uv, 2))
  mapped.name = g.name
  return mapped
}

export function applyBodyUV(vehicle: Pick<Vehicle, 'nodes' | 'car'>) {
  for (const mesh of vehicle.nodes) {
    const g = mesh.geometry
    mesh.geometry = replacePaintUV(g, unwrapPaint(g, mesh.matrixWorld, vehicle.car))
  }
}
