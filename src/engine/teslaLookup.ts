import { chartPoint, type Surface } from './uvCharts'
import { atlasWidth, registerPanels, type Sample } from './teslaProjection'

// All dimensions in the panel registration are fractions of car length.
// Undo the six editing projections in projection.ts before addressing the
// five charts. A Tesla PNG stays unchanged in the saved project.
export function projectedUV(car: Surface, p: Sample) {
  const h = car.length / car.height,
    w = car.length / car.width
  switch (p.face) {
    case 'left':
    case 'right':
      return chartPoint(p.face, p.face === 'left' ? p.x : 1 - p.x, (1 - p.y) * 0.25 * h, 0)
    case 'front':
    case 'rear':
      return chartPoint(
        p.face,
        0,
        (1 - p.y) * 0.213 * h,
        (p.x - 0.5) * 0.426 * w * (p.face === 'front' ? 1 : -1),
      )
    case 'hood':
      return chartPoint('top', (1 - p.y) * 0.306, 0, (p.x - 0.5) * 0.408 * w)
    case 'roof':
      return chartPoint('top', 0.355 + (1 - p.y) * 0.495, 0, (p.x - 0.5) * 0.33 * w)
    default:
      return null
  }
}

// The masks are separate files for every trim. Different islands can be
// rotated, but all of the passenger templates put vehicle left on page left.
// The Cybertruck atlas is landscape with the nose facing left.
export function atlasSide(id: string, x: number, y: number) {
  return (id === 'cybertruck' ? y >= 384 : x < atlasWidth / 2) ? 'left' : 'right'
}
// Panel coordinates are approximate. A centreline sample can land in the
// adjacent half after rounding to whole texels, especially on the trunk.
// Clamp it to its own half before both the forward and inverse projections.
export function projectedTexel(
  car: Surface,
  p: Sample,
  side: 'left' | 'right',
  width: number,
  height: number,
) {
  const uv = projectedUV(car, p)
  if (!uv || !Number.isFinite(uv[0] + uv[1])) return -1
  let x = Math.floor(uv[0] * width),
    y = Math.floor(uv[1] * height)
  if ((p.face === 'front' || p.face === 'rear') && width > 1) {
    const front = p.face === 'front'
    const edge = Math.max(1, Math.min(width - 1, Math.round((front ? 0.251 : 0.749) * width)))
    x = (side === 'left') === front ? Math.max(x, edge) : Math.min(x, edge - 1)
  } else if ((p.face === 'roof' || p.face === 'hood') && height > 1) {
    const edge = Math.max(1, Math.min(height - 1, Math.round(0.611 * height)))
    y = side === 'left' ? Math.max(y, edge) : Math.min(y, edge - 1)
  }
  return y * width + x
}

export const lookupSize = 2048
export type UVCar = Surface & { id: string }

// Fill narrow cracks between registered pieces using a chamfer transform.
// Propagation stops at each chart and the car centerline. The value points
// back to a texel in the source image (including transparent texels), never
// to a previously resampled color. A zero indicates an unrepresented chart.
function spread(
  index: Uint32Array,
  distance: Uint16Array,
  left: number,
  top: number,
  right: number,
  bottom: number,
) {
  const stride = lookupSize
  const sample = (i: number, j: number, cost: number) => {
    const d = distance[j] + cost
    if (d < distance[i]) {
      distance[i] = d
      index[i] = index[j]
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const dir = pass ? -1 : 1,
      dy = dir * stride
    const y0 = pass ? bottom - 1 : top,
      y1 = pass ? top - 1 : bottom
    const x0 = pass ? right - 1 : left,
      x1 = pass ? left - 1 : right
    for (let y = y0; y !== y1; y += dir) {
      let i = y * stride + x0
      for (let x = x0; x !== x1; x += dir, i += dir) {
        if (!distance[i]) continue
        if (x !== x0) sample(i, i - dir, 3)
        if (y !== y0) {
          sample(i, i - dy, 3)
          if (x !== x0) sample(i, i - dy - dir, 4)
          if (x + dir !== x1) sample(i, i - dy + dir, 4)
        }
      }
    }
  }
}

export function buildTeslaLookup(car: UVCar, mask: Uint8Array) {
  const n = lookupSize
  const index = new Uint32Array(n * n),
    distance = new Uint16Array(n * n).fill(65535)
  const project = registerPanels(car.id, mask)
  const p: Sample = { x: 0, y: 0, face: null }
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const x = i % atlasWidth,
      y = (i / atlasWidth) | 0
    project[mask[i]](x + 0.5, y + 0.5, p)
    const dst = projectedTexel(car, p, atlasSide(car.id, x, y), n, n)
    if (dst < 0) continue
    index[dst] = i + 1
    distance[dst] = 0
  }
  fillChartGaps(index, distance)
  return index
}

// The same chart borders apply when transferring a native mesh to Paint Shop.
// distance, rather than the color value, distinguishes a hole from clear paint.
export function fillChartGaps(index: Uint32Array, distance: Uint16Array) {
  const n = lookupSize,
    half = n / 2
  const l = Math.round(0.2355 * n),
    r = Math.round(0.4695 * n),
    mid = Math.round(0.611 * n),
    top = Math.round(0.7525 * n)
  spread(index, distance, 0, 0, n, l)
  spread(index, distance, 0, l, n, r)
  spread(index, distance, 0, r, n, mid)
  spread(index, distance, 0, mid, n, top)
  const ends = [0, Math.round(0.251 * n), half, Math.round(0.749 * n), n]
  for (let k = 0; k < 4; k++) spread(index, distance, ends[k], top, ends[k + 1], n)
}
