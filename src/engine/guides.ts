import { inheritOpenings } from './openings'
import { inflateSync } from 'fflate'
import { Matrix3, Vector3 } from 'three'
import type { Vehicle } from './surfaces'
import type { Part } from './sampler'
import { encloses } from '../studio/zones'
import {
  opposite,
  isSide,
  type Zone,
  faces,
  type Face,
  type Car,
  type Decal,
  type SurfacePoint,
  printRatios,
} from '../studio/types'
export const shape: Record<Face, [number, number]> = {
  left: [1152, 288],
  right: [1152, 288],
  hood: [512, 384],
  front: [512, 256],
  rear: [512, 256],
  roof: [256, 384],
}
export const blankDepth: Record<Face, number> = {
  left: 0.188,
  right: 0.188,
  front: 0.492,
  rear: 0.483,
  hood: 0.163,
  roof: 0.28,
}
export type Guide = { w: number; h: number; data: Uint8Array }
export type MeshGuide = Record<Face, Guide>
const registry = new Map<string, Promise<MeshGuide | undefined>>()
const loaded = new Map<string, MeshGuide>()
export function findGuide(id: string) {
  return loaded.get(id)
}
export function loadGuide(c: Car): Promise<MeshGuide | undefined> {
  if (registry.has(c.id) && (!c.source || recentCustom.get(c.id) === c)) return registry.get(c.id)!
  if (c.source) return Promise.resolve(undefined)
  const job = fetch('./vehicles/guides/' + c.id + '.deflate')
    .then(async (r) => {
      if (!r.ok) throw Error('mask ' + r.status)
      const bytes = inflateSync(new Uint8Array(await r.arrayBuffer()))
      const map = {} as MeshGuide
      let at = 0
      for (const face of faces) {
        const [w, h] = shape[face]
        map[face] = { w, h, data: bytes.subarray(at, at + w * h) }
        at += w * h
      }
      if (bytes.length !== at) throw Error('mask size')
      loaded.set(c.id, map)
      return map
    })
    .catch((e) => {
      console.warn('Guide unavailable', e)
      registry.delete(c.id)
      return undefined
    })
  registry.set(c.id, job)
  return job
}
export function guideDepth(g: Guide | undefined, x: number, y: number) {
  if (!g || x < 0 || x >= 1 || y < 0 || y >= 1) return 0
  return g.data[Math.floor(y * g.h) * g.w + Math.floor(x * g.w)] / 500
}
// Integrate all occupied pixels, including fractional edge cells. A uniform
// point grid can miss a thin trim strip entirely. Bound the number of cached
// integral images while stepping through many cars or editing exclusion zones.
const metrics = new Map<Guide, { area: Uint32Array; grooves?: Uint16Array }>()
function geometry(g: Guide) {
  const known = metrics.get(g)
  if (known) return known
  const { w, h, data } = g
  const stride = w + 1
  const area = new Uint32Array(stride * (h + 1))
  for (let row = 0; row < h; row++) {
    let total = 0
    for (let col = 0; col < w; col++) {
      total += +(data[row * w + col] > 0)
      const i = row * stride + col + 1
      area[i + stride] = area[i] + total
    }
  }
  if (metrics.size >= 12) metrics.delete(metrics.keys().next().value!)
  metrics.set(g, { area })
  return metrics.get(g)!
}
export function rangeCoverage(guide: Guide, left: number, top: number, width: number, height: number) {
  if (!(width > 0 && height > 0)) return 0
  const { area } = geometry(guide)
  const { w, h } = guide
  const corner = (x: number, y: number) => {
    const u = Math.max(0, Math.min(w, x * w)),
      v = Math.max(0, Math.min(h, y * h))
    const i = Math.min(w - 1, Math.floor(u)),
      j = Math.min(h - 1, Math.floor(v))
    const a = i + j * (w + 1),
      b = a + w + 1,
      tx = u - i,
      ty = v - j
    return (area[a] * (1 - tx) + area[a + 1] * tx) * (1 - ty) + (area[b] * (1 - tx) + area[b + 1] * tx) * ty
  }
  const x1 = left + width,
    y1 = top + height
  const count = corner(x1, y1) - corner(left, y1) - corner(x1, top) + corner(left, top)
  return Math.min(1, Math.max(0, count / (width * height * w * h)))
}
export function layerPoint(d: Decal, u: number, v: number): SurfacePoint {
  const theta = (d.rotation * Math.PI) / 180,
    cs = Math.cos(theta),
    sn = Math.sin(theta)
  const x = (u - 0.5) * d.width,
    y = ((v - 0.5) * d.width) / d.ratio
  return { face: d.face, x: d.x + x * cs - y * sn, y: d.y + (x * sn + y * cs) * printRatios[d.face] }
}
export function onBody(car: Car, pt: SurfacePoint) {
  const { face, x, y } = pt
  const g = findGuide(car.id)?.[face]
  let d = guideDepth(g, x, y)
  if (!d && g) {
    // Continue the tangent plane of the nearest panel across wheel arches and clipped edges.
    let best = Infinity
    for (let i = 1; i <= 8; i++)
      for (const [x0, y0] of [
        [x, y - 0.035 * i],
        [x, y + 0.035 * i],
        [x - 0.015 * i, y],
        [x + 0.015 * i, y],
      ]) {
        const depth = guideDepth(g, x0, y0)
        const distance = (x0 - x) ** 2 + ((y0 - y) / printRatios[face]) ** 2
        if (depth && distance < best) {
          best = distance
          d = depth
        }
      }
  }
  if (!d) d = blankDepth[face]
  let out: Vector3
  if (face === 'left' || face === 'right') {
    const u = face === 'left' ? x : 1 - x
    out = new Vector3(u - 0.5, (1 - y) / 4, face === 'left' ? d : -d)
  } else if (face === 'hood') out = new Vector3((1 - y) * 0.306 - 0.5, d, (x - 0.5) * 0.408)
  else if (face === 'roof') out = new Vector3((1 - y) * 0.495 - 0.145, d, (x - 0.5) * 0.33)
  else
    out = new Vector3(
      face === 'front' ? -d : d,
      (1 - y) * 0.213,
      (x - 0.5) * 0.426 * (face === 'front' ? 1 : -1),
    )
  return out.multiplyScalar(car.length)
}
export function guideCanvas(g: Guide) {
  const canvas = document.createElement('canvas')
  canvas.width = g.w
  canvas.height = g.h
  const ctx = canvas.getContext('2d')!
  const out = ctx.createImageData(g.w, g.h)
  for (let i = 0; i < g.data.length; i++) {
    out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = 255
    out.data[i * 4 + 3] = g.data[i] ? 255 : 0
  }
  ctx.putImageData(out, 0, 0)
  return canvas
}

// Custom models have no prebuilt mask. Derive one from the chosen paint material
// and the opaque parts in a worker, using the same sampler as the offline pipeline.
const recentCustom = new Map<string, Car>()
export function prepareGuide(vehicle: Vehicle) {
  const car = vehicle.car
  if (!car.source) return loadGuide(car)
  if (registry.has(car.id) && recentCustom.get(car.id) === car) return registry.get(car.id)!
  const job = new Promise<MeshGuide>((resolve, reject) => {
    const parts: Part[] = []
    const transfer: ArrayBuffer[] = []
    const point = new Vector3(),
      n = new Matrix3()
    for (const mesh of vehicle.meshes) {
      const g = mesh.geometry
      const pos = g.attributes.position,
        normals = g.attributes.normal,
        region = g.attributes._region
      if (!pos) continue
      const vert = new Float32Array(pos.count * 7)
      const idx = g.index
      const index = new Uint32Array(idx?.count ?? pos.count)
      for (let i = 0; i < index.length; i++) index[i] = idx?.getX(i) ?? i
      n.getNormalMatrix(mesh.matrixWorld)
      for (let i = 0; i < pos.count; i++) {
        point
          .fromBufferAttribute(pos, i)
          .applyMatrix4(mesh.matrixWorld)
          .divideScalar(car.length)
          .toArray(vert, i * 7)
        if (normals)
          point
            .fromBufferAttribute(normals, i)
            .applyNormalMatrix(n)
            .toArray(vert, i * 7 + 3)
        else vert[i * 7 + 4] = 1
        if (region) vert[i * 7 + 6] = region.getX(i)
      }
      parts.push({ role: mesh.material === vehicle.paint ? 'paint' : 'trim', v: vert, index })
      transfer.push(vert.buffer, index.buffer)
    }
    const worker = new Worker(new URL('./guide.worker.ts', import.meta.url), { type: 'module' })
    const end = () => {
      clearTimeout(timeout)
      worker.terminate()
    }
    const timeout = setTimeout(() => {
      end()
      reject(Error('分面计算超时'))
    }, 45000)
    worker.onmessage = (event: MessageEvent<MeshGuide>) => {
      end()
      resolve(event.data)
    }
    worker.onerror = (e) => {
      end()
      reject(Error(e.message || '无法生成自定义轮廓'))
    }
    worker.postMessage({ parts, shape }, transfer)
  })
    .then((map) => {
      if (recentCustom.get(car.id) === car) loaded.set(car.id, map)
      return map
    })
    .catch((err) => {
      console.warn('Custom guide unavailable', err)
      registry.delete(car.id)
      return undefined
    })
  if (recentCustom.size >= 4) {
    const oldest = [...recentCustom.keys()][0]
    registry.delete(oldest)
    loaded.delete(oldest)
    recentCustom.delete(oldest)
  }
  recentCustom.set(car.id, car)
  registry.set(car.id, job)
  return job
}

export type Mask = HTMLImageElement | HTMLCanvasElement
export async function loadMask(car: Car, face: Face): Promise<Mask | undefined> {
  if (!car.source) {
    const mask = new Image()
    mask.decoding = 'async'
    mask.src = './vehicles/masks/' + car.id + '-' + face + '.png'
    try {
      await mask.decode()
      return mask
    } catch {
      /* A depth guide is also a useful lower-resolution mask. */
    }
  }
  const guide = (await loadGuide(car))?.[face]
  if (guide) return guideCanvas(guide)
}

export function clipToPaint(
  canvas: HTMLCanvasElement,
  mask: Mask,
  frame: { width: number; height: number } = canvas,
) {
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(mask, 0, 0, frame.width, frame.height)
  ctx.restore()
}

// A body gap can be visible much farther away than the small number of pixels
// it covers. Find sustained narrow depth valleys, not isolated texture details.
const grooves = new WeakMap<Guide, number[][]>()
export function seams(g: Guide): number[][] {
  const cached = grooves.get(g)
  if (cached) return cached
  const { data, w, h } = g
  const rows = Array.from({ length: h }, () => [] as number[])
  if (w / h === 4) {
    const dip = (i: number) => Math.min(data[i - 4], data[i + 4]) - data[i] >= 2
    for (let y = 7; y < h - 7; y++)
      for (let x = 8; x < w - 8; x++) {
        const i = y * w + x
        if (!dip(i)) continue
        let score = 0
        for (const k of [-6, -3, -1, 1, 3, 6]) {
          for (let j = i + k * w - 3; j <= i + k * w + 3; j++)
            if (dip(j)) {
              score++
              break
            }
        }
        if (score >= 4) rows[y].push((x + 0.5) / w)
      }
  }
  grooves.set(g, rows)
  return rows
}
export function seamScore(g: Guide | undefined, box: { x0: number; x1: number; y0: number; y1: number }) {
  if (!g || g.w / g.h !== 4) return 0
  const { w, h } = g
  const left = Math.max(0, Math.floor((box.x0 - 0.003) * w - 0.5) + 1)
  const right = Math.min(w, Math.ceil((box.x1 + 0.003) * w - 0.5))
  if (left >= right) return 0
  const metric = geometry(g)
  // For each column and scan line cache the first crease at or beyond it.
  // One comparison now accounts for any number of neighbouring narrow valleys.
  if (!metric.grooves) {
    const next = new Uint16Array(w * h)
    const rows = seams(g)
    for (let y = 0; y < h; y++) {
      const row = rows[y]
      let i = row.length - 1,
        value = w
      for (let x = w - 1; x >= 0; x--) {
        if (i >= 0 && Math.floor(row[i] * w) === x) {
          value = x
          i--
        }
        next[x * h + y] = value
      }
    }
    metric.grooves = next
  }
  const top = Math.max(0, Math.floor(box.y0 * g.h)),
    bottom = Math.min(g.h, Math.ceil(box.y1 * g.h))
  let hits = 0
  for (let y = top; y < bottom; y++) if (metric.grooves[left * h + y] < right) hits++
  return hits / Math.max(3, bottom - top)
}
export function drawSeams(canvas: HTMLCanvasElement, g?: Guide) {
  if (!g) return
  const ctx = canvas.getContext('2d')!
  const dx = canvas.width / g.w,
    dy = canvas.height / g.h
  ctx.save()
  ctx.fillStyle = '#0d0a1cb8'
  for (const [y, cols] of seams(g).entries())
    for (const u of cols) {
      ctx.fillRect((u * g.w - 0.55) * dx, dy * y, Math.max(1, dx * 1.1), dy + 0.55)
    }
  ctx.restore()
}

// Derive a separate planning mask per immutable exclusion list. Do not cut into
// the physical guide used for screen projection or invent seams at mask edges.
const masks = new WeakMap<Zone[], WeakMap<Guide, Map<string, Guide>>>()
const opposing = new WeakMap<Guide, Map<string, Guide>>()
// A fuel door, trim or handle can exist on only one flank. When a pair is
// linked, require paintable geometry on both sides and avoid either seam.
function sideGuide(g: Guide, other: Guide, mode: 'mirror' | 'opposite') {
  let cache = opposing.get(g)
  if (!cache) opposing.set(g, (cache = new Map()))
  const existing = cache.get(mode)
  if (existing) return existing
  const { w, h } = g
  const data = new Uint8Array(w * h)
  const src = seams(g)
  const dst = seams(other)
  const rows: number[][] = []
  for (let y = 0; y < h; y++) {
    const j = y * w
    for (let x = 0; x < w; x++)
      data[j + x] = mode === 'opposite' || g.data[j + x] ? other.data[j + w - 1 - x] : 0
    const oppositeRow = dst[y].map((x) => 1 - x)
    if (mode === 'mirror') oppositeRow.push(...src[y])
    const columns = [...new Set(oppositeRow.map((x) => Math.floor(x * w)))].sort((a, b) => a - b)
    rows.push(columns.map((x) => (x + 0.5) / w))
  }
  const guide = { w, h, data }
  grooves.set(guide, rows)
  inheritOpenings(guide, g, other, mode === 'mirror')
  cache.set(mode, guide)
  return guide
}
export function planningGuide(
  id: string,
  face: Face,
  zones?: Zone[],
  mode: 'normal' | 'mirror' | 'opposite' = 'normal',
) {
  const maps = findGuide(id)
  if (!maps) return
  const g =
    mode !== 'normal' && isSide(face) ? sideGuide(maps[face], maps[opposite(face)], mode) : maps[face]
  if (!zones?.length) return g
  const active: Zone[] = []
  for (const z of zones) {
    if (z.carId !== id) continue
    if (z.face === face && mode !== 'opposite') active.push(z)
    else if (isSide(face) && z.face === opposite(face) && mode !== 'normal')
      active.push({ ...z, x: 1 - z.x })
  }
  if (!active.length) return g
  let cache = masks.get(zones)
  if (!cache) {
    cache = new WeakMap()
    masks.set(zones, cache)
  }
  let variants = cache.get(g)
  if (!variants) {
    variants = new Map()
    cache.set(g, variants)
  }
  const existing = variants.get(mode)
  if (existing) return existing
  const { w, h } = g,
    data = g.data.slice()
  for (const z of active) {
    const left = Math.max(0, Math.floor((z.x - z.width / 2) * w))
    const right = Math.min(w, Math.ceil((z.x + z.width / 2) * w))
    const top = Math.max(0, Math.floor((z.y - z.height / 2) * h))
    const bottom = Math.min(h, Math.ceil((z.y + z.height / 2) * h))
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        if (encloses(z, (x + 0.5) / w, (y + 0.5) / h)) data[y * w + x] = 0
      }
  }
  const copy = { w, h, data }
  grooves.set(copy, seams(g))
  inheritOpenings(copy, g)
  variants.set(mode, copy)
  return copy
}
