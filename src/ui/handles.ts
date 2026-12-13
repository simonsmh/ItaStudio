import { clamp } from '../studio/types'

export type Point = { x: number; y: number }
export type HandleBounds = { left: number; top: number; right: number; bottom: number }
const margin = 24
const pairDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Reorder the outline from screen top-left clockwise, even for a flipped
// projection or an upside-down decal. Lock this order while spinning it.
export function screenOrder(corners: Point[]) {
  let best = -Infinity
  let order = [0, 1, 2, 3]
  for (let i = 0; i < 4; i++)
    for (const step of [1, -1]) {
      const trial = [i, (i + step + 4) % 4, (i + 2) % 4, (i - step + 4) % 4]
      const [a, b, c, d] = trial.map((j) => corners[j])
      const score = b.x + c.x - d.x - a.x + c.y + d.y - a.y - b.y
      if (score > best) {
        best = score
        order = trial
      }
    }
  return order
}

// Keep actual projection corners for a normal sticker. Foreshortening, large
// zooms and very small stickers can put two controls in the same hit area.
export function arrangeHandles(corners: Point[], center: Point, safe: HandleBounds) {
  const xs = corners.map((p) => p.x)
  const ys = corners.map((p) => p.y)
  const left = safe.left + margin,
    right = safe.right - margin
  const top = safe.top + margin,
    bottom = safe.bottom - margin
  if (
    right - left < 46 ||
    bottom - top < 46 ||
    Math.max(...xs) < safe.left ||
    Math.min(...xs) > safe.right ||
    Math.max(...ys) < safe.top ||
    Math.min(...ys) > safe.bottom ||
    ![...xs, ...ys, center.x, center.y].every(Number.isFinite)
  )
    return null
  const gap = Math.min(64, right - left, bottom - top)
  const handles = corners.map((p) => ({ x: clamp(p.x, left, right), y: clamp(p.y, top, bottom) }))
  if (
    handles.every(
      (p, i) =>
        pairDistance(p, center) >= 32 && !handles.some((q, j) => i !== j && pairDistance(p, q) < gap),
    )
  )
    return handles
  const expand = (coords: number[], min: number, max: number) => {
    const lo = clamp(Math.min(...coords), min, max)
    const hi = clamp(Math.max(...coords), min, max)
    const start = clamp((lo + hi - gap) / 2, min, max - gap)
    return hi - lo >= gap ? [lo, hi] : [start, start + gap]
  }
  const [x0, x1] = expand(xs, left, right),
    [y0, y1] = expand(ys, top, bottom)
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
}
