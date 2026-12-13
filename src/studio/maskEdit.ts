import {
  maskBox,
  maxMaskPoints,
  maxPolygonPoints,
  polygonDefault,
  type LayerMask,
  type MaskPoint,
  type MaskStroke,
} from './layerEffects'

export type MaskTool = 'move' | 'erase' | 'restore'

const norm = (n: number) => Math.max(0, Math.min(1, Math.round(n * 100000) / 100000))
export const localPoint = (x: number, y: number): MaskPoint => ({
  x: norm(x),
  y: norm(y),
})

function distance(a: MaskPoint, b: MaskPoint, w: number, h: number) {
  return Math.hypot((a.x - b.x) * w, (a.y - b.y) * h)
}

// Pick the nearest edge in display pixels, so inserting a point on an
// unusually wide layer cannot unexpectedly splice the opposite edge.
export function polygonPick(mask: LayerMask, pt: MaskPoint, w: number, h: number, reach: number) {
  const points = mask.points ?? polygonDefault
  let edge = 0,
    bestEdge = Infinity,
    vertex = 0,
    bestVertex = Infinity
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length]
    const d = distance(pt, a, w, h)
    if (d < bestVertex) {
      bestVertex = d
      vertex = i
    }
    const vx = (b.x - a.x) * w,
      vy = (b.y - a.y) * h
    const t = Math.min(
      1,
      Math.max(0, ((pt.x - a.x) * w * vx + (pt.y - a.y) * h * vy) / (vx * vx + vy * vy || 1)),
    )
    const near = distance(pt, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, w, h)
    if (near < bestEdge) {
      bestEdge = near
      edge = i
    }
  }
  if (bestVertex <= reach || points.length >= maxPolygonPoints) return { mask, index: vertex }
  const next = points.slice()
  next.splice(edge + 1, 0, pt)
  return { mask: { ...mask, points: next }, index: edge + 1 }
}

export function moveMask(mask: LayerMask, pt: MaskPoint, index: number) {
  if (mask.shape === 'polygon') {
    const points = (mask.points ?? polygonDefault).map((v, i) => (i === index ? pt : v))
    return { ...mask, points }
  }
  return { ...mask, ...pt }
}

export function maskCenter(mask: LayerMask, index: number) {
  if (mask.shape === 'polygon') return (mask.points ?? polygonDefault)[index]
  const { x, y } = maskBox(mask)
  return { x, y }
}

export function addStroke(
  mask: LayerMask,
  tool: 'erase' | 'restore',
  radius: number,
  pt: MaskPoint,
): LayerMask {
  // Brush terms are visual. Inversion happens after the stencil is drawn.
  const mode = mask.invert ? (tool === 'erase' ? 'restore' : 'erase') : tool
  const stroke: MaskStroke = { mode, radius, points: [pt] }
  return { ...mask, strokes: [...(mask.strokes ?? []), stroke] }
}

export function extendStroke(mask: LayerMask, pt: MaskPoint, w: number, h: number): LayerMask {
  const strokes = mask.strokes?.slice()
  if (!strokes?.length) return mask
  const last = strokes.length - 1
  const stroke = strokes[last]
  const p = stroke.points
  if (distance(p[p.length - 1], pt, w, h) < 0.6) return mask
  // Long gestures keep both endpoints. Decimate the oldest half first, so
  // the user can always finish a detailed stroke and undo it in one step.
  const points =
    p.length === maxMaskPoints ? p.filter((_, i) => i >= maxMaskPoints / 2 || i % 2 === 0) : p.slice()
  points.push(pt)
  strokes[last] = { ...stroke, points }
  return { ...mask, strokes }
}
