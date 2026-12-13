import { clamp, printRatios, type Decal, type Face } from './types'
import {
  closedShape,
  cubic,
  maxErasePoints,
  maxVectorNodes,
  vectorDecal,
  vectorInk,
  vectorNodes,
  type VectorNode,
  type VectorPoint,
  type VectorSpec,
} from './vector'

export type VectorLayer = Decal & { vector: VectorSpec }
export const distance = (a: VectorPoint, b: VectorPoint) => Math.hypot(a.x - b.x, a.y - b.y)
const lerp = (a: VectorPoint, b: VectorPoint, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
})
const transform = (n: VectorNode, fn: (p: VectorPoint) => VectorPoint): VectorNode => ({
  ...n,
  ...fn(n),
  ...(n.in ? { in: fn(n.in) } : {}),
  ...(n.out ? { out: fn(n.out) } : {}),
})

// Board coordinates use fractions of face WIDTH on both axes. Every distance,
// including snapping, pen thickness and round erasers, stays isotropic.
type Pose = Pick<Decal, 'face' | 'x' | 'y' | 'width' | 'ratio' | 'rotation' | 'flipX' | 'flipY'>
export function boardPoint(l: Pose, p: VectorPoint): VectorPoint {
  const r = (l.rotation * Math.PI) / 180
  const x = (p.x - 0.5) * l.width * (l.flipX ? -1 : 1)
  const y = (((p.y - 0.5) * l.width) / l.ratio) * (l.flipY ? -1 : 1)
  return {
    x: l.x + x * Math.cos(r) - y * Math.sin(r),
    y: l.y / printRatios[l.face] + x * Math.sin(r) + y * Math.cos(r),
  }
}
export function localPoint(l: Decal, p: VectorPoint): VectorPoint {
  const r = (l.rotation * Math.PI) / 180
  const x = (p.x - l.x) / l.width,
    y = (p.y - l.y / printRatios[l.face]) / l.width
  return {
    x: 0.5 + (x * Math.cos(r) + y * Math.sin(r)) * (l.flipX ? -1 : 1),
    y: 0.5 + (-x * Math.sin(r) + y * Math.cos(r)) * l.ratio * (l.flipY ? -1 : 1),
  }
}
export function boardNodes(l: VectorLayer) {
  return vectorNodes(l.vector, l.ratio).map((n) => transform(n, (p) => boardPoint(l, p)))
}

function extrema(a: number, b: number, c: number, d: number) {
  const A = -a + 3 * b - 3 * c + d,
    B = 2 * (a - 2 * b + c),
    C = b - a
  if (Math.abs(A) < 1e-9) return Math.abs(B) < 1e-9 ? [] : [-C / B]
  const delta = B * B - 4 * A * C
  if (delta < 0) return []
  const s = Math.sqrt(delta)
  return [(-B + s) / (2 * A), (-B - s) / (2 * A)]
}
function bounds(ns: VectorNode[], closed: boolean) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  function include(p: VectorPoint) {
    left = Math.min(left, p.x)
    right = Math.max(right, p.x)
    top = Math.min(top, p.y)
    bottom = Math.max(bottom, p.y)
  }
  ns.forEach((a, i) => {
    include(a)
    if (i === ns.length - 1 && !closed) return
    const b = ns[(i + 1) % ns.length]
    if (!a.out && !b.in) return
    for (const axis of ['x', 'y'] as const) {
      for (const t of extrema(a[axis], (a.out ?? a)[axis], (b.in ?? b)[axis], b[axis])) {
        if (t > 0 && t < 1) include(cubic(a, b, t))
      }
    }
  })
  return { left, top, right, bottom }
}

// Refit on gesture completion, not while dragging. Translate every control
// point and every cut along with the pivot, preserving flipped and rotated art.
export function refit(l: Pose, s: VectorSpec) {
  const points = s.nodes!
  const { left, top, right, bottom } = bounds(points, closedShape(s))
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 }
  const pivot = boardPoint(l, center)
  const pad = vectorInk(s).width * l.width
  const width = clamp((right - left) * l.width + pad, 0.005, 3)
  const height = Math.max(0.002, ((bottom - top) * l.width) / l.ratio + pad)
  const sx = l.width / width,
    sy = l.width / l.ratio / height
  const convert = (p: VectorPoint) => ({ x: (p.x - center.x) * sx + 0.5, y: (p.y - center.y) * sy + 0.5 })
  const knot = (p: VectorPoint) => {
    const t = convert(p)
    return { x: clamp(t.x, -8, 9), y: clamp(t.y, -8, 9) }
  }
  const cuts = s.erasers?.map((e) => ({
    width: Math.min(256, e.width * sx),
    points: e.points.map((p) => {
      const t = convert(p)
      return { x: clamp(t.x, -512, 513), y: clamp(t.y, -512, 513) }
    }),
  }))
  const vector: VectorSpec = {
    ...s,
    nodes: points.map((n) => transform(n, knot)),
    strokeWidth: pad > 0 ? clamp(pad / width, 0.00001, 2) : undefined,
    erasers: cuts,
  }
  return { x: pivot.x, y: pivot.y * printRatios[l.face], width, ratio: width / height, vector }
}

export function drawnPath(face: Face, spec: VectorSpec, ns: VectorNode[]) {
  // An identity board has its origin at the top left of the printable face.
  const board = {
    face,
    width: 1,
    ratio: 1,
    x: 0.5,
    y: printRatios[face] / 2,
    rotation: 0,
    flipX: false,
    flipY: false,
  }
  const s = { ...spec, nodes: ns, strokeWidth: spec.strokeWidth ?? 0.0025 }
  const { vector, ...box } = refit(board, s)
  return vectorDecal(face, vector, box)
}

export function placeShape(
  face: Face,
  spec: VectorSpec,
  a: VectorPoint,
  b: VectorPoint,
  regular = false,
  tap = false,
) {
  let dx = b.x - a.x,
    dy = b.y - a.y
  if (regular) {
    const size = Math.max(Math.abs(dx), Math.abs(dy))
    dx = (Math.sign(dx) || 1) * size
    dy = (Math.sign(dy) || 1) * size
  }
  const aspect = spec.shape === 'wing' || spec.shape === 'ribbon' ? 3.6 : spec.shape === 'bolt' ? 0.74 : 1
  const width = tap ? Math.min(0.3, (0.49 * aspect) / printRatios[face]) : Math.max(0.005, Math.abs(dx))
  const height = tap ? width / aspect : Math.max(0.003, Math.abs(dy))
  const vector = { ...spec, strokeWidth: clamp((spec.strokeWidth ?? 0.0025) / width, 0.00001, 2) }
  return {
    vector,
    x: a.x + (tap ? 0 : dx / 2),
    y: (a.y + (tap ? 0 : dy / 2)) * printRatios[face],
    width,
    ratio: width / height,
  }
}

export function snapDirection(start: VectorPoint, end: VectorPoint) {
  const a = Math.atan2(end.y - start.y, end.x - start.x),
    step = Math.PI / 12
  const theta = Math.round(a / step) * step,
    d = distance(start, end)
  return { x: start.x + d * Math.cos(theta), y: start.y + d * Math.sin(theta) }
}

export function bendNode(
  n: VectorNode,
  which: 'in' | 'out',
  at: VectorPoint,
  independent = false,
): VectorNode {
  const other = which === 'in' ? 'out' : 'in'
  const next = { ...n, [which]: at }
  if (!independent) {
    const scale = n[other] ? distance(n, n[other]) / Math.max(1e-10, distance(n, at)) : 1
    next[other] = lerp(n, at, -scale)
  }
  return next
}

export function moveNode(n: VectorNode, at: VectorPoint) {
  const x = at.x - n.x,
    y = at.y - n.y
  return transform(n, (p) => ({ x: p.x + x, y: p.y + y }))
}

export function smoothNode(ns: VectorNode[], i: number, closed: boolean): VectorNode {
  const a = ns[i - 1] ?? (closed ? ns[ns.length - 1] : ns[i])
  const c = ns[i + 1] ?? (closed ? ns[0] : ns[i])
  const n = ns[i],
    len = Math.max(1e-10, distance(a, c))
  const dx = (c.x - a.x) / len,
    dy = (c.y - a.y) / len
  const handle = (p: VectorNode, s: number) => ({
    x: n.x + (dx * s * distance(p, n)) / 3,
    y: n.y + (dy * s * distance(p, n)) / 3,
  })
  return { ...n, in: a === n ? undefined : handle(a, -1), out: c === n ? undefined : handle(c, 1) }
}

// Exact de Casteljau split. Inserting a node cannot pull the painted edge
// away from a decal or wheel arch it was already aligned with.
export function splitCurve(ns: VectorNode[], index: number, t: number) {
  const j = (index + 1) % ns.length
  const a = ns[index],
    b = ns[j],
    points = ns.slice()
  let inserted: VectorNode
  if (!a.out && !b.in) inserted = lerp(a, b, t)
  else {
    const u = lerp(a, a.out ?? a, t),
      v = lerp(a.out ?? a, b.in ?? b, t),
      w = lerp(b.in ?? b, b, t)
    const p = lerp(u, v, t),
      q = lerp(v, w, t)
    points[index] = { ...a, out: u }
    points[j] = { ...b, in: w }
    inserted = { ...lerp(p, q, t), in: p, out: q }
  }
  if (a.p !== undefined || b.p !== undefined) inserted.p = (a.p ?? 1) * (1 - t) + (b.p ?? 1) * t
  points.splice(index + 1, 0, inserted)
  return points
}

export function nearestSegment(ns: VectorNode[], closed: boolean, point: VectorPoint) {
  let best = { i: -1, t: 0, d: Infinity }
  for (let i = 0; i < ns.length - (closed ? 0 : 1); i++) {
    const a = ns[i],
      b = ns[(i + 1) % ns.length]
    const samples = a.out || b.in ? 24 : 1
    let u = a as VectorPoint
    for (let j = 1; j <= samples; j++) {
      const v = cubic(a, b, j / samples)
      const t = projection(u, v, point)
      const d = distance(point, lerp(u, v, t))
      if (d < best.d) best = { i, t: (j - 1 + t) / samples, d }
      u = v
    }
  }
  if (best.i >= 0) {
    const a = ns[best.i],
      b = ns[(best.i + 1) % ns.length]
    if (a.out || b.in) {
      const metric = (t: number) => distance(cubic(a, b, t), point)
      let lo = clamp(best.t - 1 / 24),
        hi = clamp(best.t + 1 / 24)
      for (let n = 0; n < 15; n++) {
        const u = (2 * lo + hi) / 3,
          v = (2 * hi + lo) / 3
        if (metric(u) < metric(v)) hi = v
        else lo = u
      }
      best.t = (lo + hi) * 0.5
      best.d = metric(best.t)
    }
  }
  return best
}
function projection(a: VectorPoint, b: VectorPoint, p: VectorPoint) {
  const x = b.x - a.x,
    y = b.y - a.y
  return clamp(((p.x - a.x) * x + (p.y - a.y) * y) / Math.max(1e-16, x * x + y * y))
}

// Ramer–Douglas–Peucker with an extra pressure coordinate. A stationary
// stylus changing width should survive even on a perfectly straight stroke.
function simplify(ns: VectorNode[], epsilon: number, pressure: number, max: number) {
  if (ns.length <= 2) return ns
  const keep = new Uint8Array(ns.length)
  keep[0] = keep[ns.length - 1] = 1
  const stack = [0, ns.length - 1]
  while (stack.length) {
    const end = stack.pop()!,
      start = stack.pop()!
    const a = ns[start],
      b = ns[end]
    let split = -1,
      worst = epsilon
    for (let j = start + 1; j < end; j++) {
      const p = ns[j],
        t = projection(a, b, p)
      const delta = (p.p ?? 1) - (a.p ?? 1) * (1 - t) - (b.p ?? 1) * t
      const error = distance(p, lerp(a, b, t)) + Math.abs(delta) * pressure
      if (error > worst) {
        worst = error
        split = j
      }
    }
    if (split >= 0) {
      keep[split] = 1
      stack.push(start, split, split, end)
    }
  }
  const points = ns.filter((_, i) => keep[i])
  if (points.length <= max) return points
  return Array.from({ length: max }, (_, i) => points[Math.round((i * (points.length - 1)) / (max - 1))])
}

export function brushNodes(samples: VectorNode[], smoothing: number, width: number, px: number) {
  if (samples.length < 2) return samples.slice()
  const range = Math.ceil(smoothing * 5)
  const filtered = samples.map((n, i) => {
    if (!i || i === samples.length - 1 || !range) return n
    let x = 0,
      y = 0,
      p = 0,
      count = 0
    for (let j = Math.max(0, i - range); j <= Math.min(samples.length - 1, i + range); j++) {
      const q = samples[j],
        weight = range + 1 - Math.abs(j - i)
      x += q.x * weight
      y += q.y * weight
      p += (q.p ?? 1) * weight
      count += weight
    }
    return {
      ...lerp(n, { x: x / count, y: y / count }, smoothing),
      p: (n.p ?? 1) * (1 - smoothing) + (smoothing * p) / count,
    }
  })
  const ns = simplify(
    filtered,
    Math.min(0.0016, (0.37 + 1.28 * smoothing) / px),
    width * 0.31,
    maxVectorNodes,
  )
  if (!range) return ns
  return ns.map((_, i) => smoothNode(ns, i, false))
}

export function eraserStroke(l: Decal, samples: VectorPoint[], width: number) {
  const points = simplify(samples, width * 0.057, 0, maxErasePoints).map((p) => {
    const q = localPoint(l, p)
    return { x: clamp(q.x, -512, 513), y: clamp(q.y, -512, 513) }
  })
  return { width: Math.min(256, width / l.width), points }
}

// Keep editing in board space until the gesture commits. A preset becomes
// a Bézier path on the first real edit, while a brush retains its pressure.
export function editedNodes(l: VectorLayer, ns: VectorNode[], closed = closedShape(l.vector)) {
  const s = l.vector
  const vector: VectorSpec = {
    ...s,
    shape: s.shape === 'brush' ? 'brush' : 'path',
    closed,
    nodes: ns.map((n) => transform(n, (p) => localPoint(l, p))),
  }
  return refit(l, vector)
}

// Coalesced pen events are not guaranteed. Test the segment between samples
// against the brush-expanded box so a fast swipe over a thin stripe still cuts.
export function crossesLayer(l: Decal, a: VectorPoint, b: VectorPoint, width: number) {
  const from = localPoint(l, a),
    to = localPoint(l, b)
  let first = 0,
    last = 1
  for (const axis of ['x', 'y'] as const) {
    const margin = ((width * 0.5) / l.width) * (axis === 'y' ? l.ratio : 1)
    const d = to[axis] - from[axis]
    if (Math.abs(d) < 1e-10) {
      if (from[axis] < -margin || from[axis] > 1 + margin) return false
      continue
    }
    const u = (-margin - from[axis]) / d,
      v = (1 + margin - from[axis]) / d
    first = Math.max(first, Math.min(u, v))
    last = Math.min(last, Math.max(u, v))
    if (first > last) return false
  }
  return true
}
