import type { UVLayout } from '../studio/types'
import type { Vehicle } from './surfaces'
import { unwrapPaint } from './bodyUV'
import { cropUV, uvMargin } from './uvPadding'

type Body = Pick<Vehicle, 'car' | 'nodes' | 'studioUV'> & Partial<Pick<Vehicle, 'sourceUV'>>
type Chart = { uv: Float32Array; index: ArrayLike<number> }

// Texture coordinates for a guide must be identical whether the project
// has already loaded the image, uses a different pair, or has no underlay.
export async function templateCharts(vehicle: Body, layout: Exclude<UVLayout, 'tesla'>): Promise<Chart[]> {
  if (layout === 'source' && !vehicle.sourceUV) {
    const { sourceAtlas } = await import('./sourceUV')
    return sourceAtlas(vehicle)
  }
  const result: Chart[] = []
  for (const mesh of vehicle.nodes) {
    const g = mesh.geometry
    if (layout === 'studio' && !vehicle.studioUV) {
      result.push(unwrapPaint(g, mesh.matrixWorld, vehicle.car))
      continue
    }
    const key =
      layout === 'native' && vehicle.sourceUV && vehicle.studioUV
        ? '_originaluv'
        : (layout === 'native' && (vehicle.sourceUV || vehicle.studioUV)) ||
            (layout === 'source' && vehicle.studioUV)
          ? '_nativeuv'
          : 'uv'
    const a = g.attributes[key]
    if (!a) continue
    const uv = new Float32Array(a.count * 2)
    for (let i = 0; i < a.count; i++) {
      uv[2 * i] = a.getX(i)
      uv[2 * i + 1] = a.getY(i)
    }
    result.push({ uv, index: g.index?.array ?? Uint32Array.from({ length: a.count }, (_, i) => i) })
  }
  return result
}

// Rasterize filled triangles into a single-channel union first. Antialiasing
// each triangle separately would leave cracks along every shared edge.
function fill(
  data: Uint32Array,
  width: number,
  height: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
) {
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
  if (ay === cy) return
  const last = Math.min(height, Math.ceil(cy - 0.5)),
    step = (cx - ax) / (cy - ay)
  for (let y = Math.max(0, Math.ceil(ay - 0.5)); y < last; y++) {
    const t = y + 0.5
    const a = ax + (t - ay) * step
    const b = t < by ? ax + ((t - ay) * (bx - ax)) / (by - ay) : bx + ((t - by) * (cx - bx)) / (cy - by)
    const lo = Math.max(0, Math.ceil(Math.min(a, b) - 0.5)),
      hi = Math.min(width, Math.ceil(Math.max(a, b) - 0.5))
    if (hi > lo) data.fill(0xffffffff, y * width + lo, y * width + hi)
  }
}

type Triangle = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => void

// Store short batches of unwrapped faces. Batches are reused across strips
// of a large PNG, avoiding repeated UV decoding and whole-size canvases.
export async function traceUV(
  charts: Chart[],
  size: number,
  triangle: Triangle,
  flush: () => void,
  signal?: AbortSignal,
) {
  let drawn = false,
    last = performance.now()
  for (const { index, uv } of charts) {
    signal?.throwIfAborted()
    for (let i = 0; i < index.length; i += 3) {
      if (i % 12288 === 0) {
        flush()
        if (performance.now() - last > 16) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0))
          signal?.throwIfAborted()
          last = performance.now()
        }
      }
      const a = index[i] * 2,
        b = index[i + 1] * 2,
        c = index[i + 2] * 2
      const ax = uv[a],
        ay = uv[a + 1],
        bx = uv[b],
        by = uv[b + 1],
        cx = uv[c],
        cy = uv[c + 1]
      if (
        !Number.isFinite(ax + ay + bx + by + cx + cy) ||
        Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) < 1e-12
      )
        continue
      // Account for native atlases using negative or neighbouring UV tiles.
      const x0 = Math.floor(Math.min(ax, bx, cx)),
        x1 = Math.ceil(Math.max(ax, bx, cx))
      const y0 = Math.floor(Math.min(ay, by, cy)),
        y1 = Math.ceil(Math.max(ay, by, cy))
      if (x1 - x0 > 3 || y1 - y0 > 3) continue
      for (let x = x0; x < x1; x++)
        for (let y = y0; y < y1; y++) {
          const xA = (ax - x) * size,
            yA = (ay - y) * size,
            xB = (bx - x) * size,
            yB = (by - y) * size,
            xC = (cx - x) * size,
            yC = (cy - y) * size
          triangle(xA, yA, xB, yB, xC, yC)
          drawn = true
        }
    }
  }
  flush()
  if (!drawn) throw Error('此模型没有可用的原始 UV')
}

export async function uvMask(charts: Chart[], size: number, signal?: AbortSignal) {
  const batches: Float32Array[] = []
  let batch = new Float32Array(6 * 4096),
    n = 0
  function flush() {
    if (!n) return
    batches.push(batch.slice(0, n))
    n = 0
  }
  await traceUV(
    charts,
    size,
    (ax, ay, bx, by, cx, cy) => {
      if (n === batch.length) flush()
      batch[n++] = ax
      batch[n++] = ay
      batch[n++] = bx
      batch[n++] = by
      batch[n++] = cx
      batch[n++] = cy
    },
    flush,
    signal,
  )
  return (x: number, y: number, w: number, h: number, pad = uvMargin(size)) => {
    const width = w + 2 * pad,
      height = h + 2 * pad
    const data = new Uint32Array(width * height)
    const x0 = x - pad,
      x1 = x + w + pad,
      y0 = y - pad,
      y1 = y + h + pad
    for (const p of batches) {
      signal?.throwIfAborted()
      for (let i = 0; i < p.length; i += 6) {
        const ay = p[i + 1],
          by = p[i + 3],
          cy = p[i + 5]
        if (Math.max(ay, by, cy) < y0 || Math.min(ay, by, cy) > y1) continue
        const ax = p[i],
          bx = p[i + 2],
          cx = p[i + 4]
        if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1) continue
        fill(data, width, height, ax - x0, ay - y0, bx - x0, by - y0, cx - x0, cy - y0)
      }
    }
    return cropUV(data, w, h, pad)
  }
}
