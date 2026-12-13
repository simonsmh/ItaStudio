import { z } from 'zod'
import { clamp, printRatios, uid, type Decal, type Face } from './types'

export const vectorShapes = ['rect', 'ellipse', 'polygon', 'star', 'bolt', 'wing', 'ribbon'] as const
export const vectorNames = {
  path: '钢笔路径',
  brush: '自由笔迹',
  rect: '矩形',
  ellipse: '椭圆',
  polygon: '多边形',
  star: '星芒',
  bolt: '闪电',
  wing: '疾风翼',
  ribbon: '流光带',
}
export const maxVectorNodes = 1536
export const maxErasers = 64
export const maxErasePoints = 384

// Positions and the absolute Bézier handles use the layer's own unit box.
// Pen widths are fractions of its width. The exact same data draws at any DPI.
const coordinate = z.number().min(-8).max(9)
const xy = z.object({ x: coordinate, y: coordinate })
const node = xy.extend({
  in: xy.optional(),
  out: xy.optional(),
  p: z.number().min(0).max(1).optional(),
})
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const width = z.number().min(0.00001).max(2)
const maskCoord = z.number().min(-512).max(513)
const eraser = z.object({
  width: z.number().positive().max(256),
  points: z
    .array(z.object({ x: maskCoord, y: maskCoord }))
    .min(1)
    .max(maxErasePoints),
})
export const vectorSchema = z
  .strictObject({
    shape: z.enum(['path', 'brush', ...vectorShapes]),
    nodes: z.array(node).min(1).max(maxVectorNodes).optional(),
    closed: z.boolean().optional(),
    fill: color.optional(),
    gradient: z
      .object({
        to: color,
        angle: z.number().min(-360).max(360).optional(),
        kind: z.enum(['linear', 'radial']).optional(),
      })
      .optional(),
    stroke: color.optional(),
    strokeWidth: width.optional(),
    dash: z.enum(['solid', 'dashed', 'dots']).optional(),
    radius: z.number().min(0).max(0.5).optional(),
    sides: z.number().int().min(3).max(24).optional(),
    inner: z.number().min(0.08).max(0.94).optional(),
    erasers: z.array(eraser).max(maxErasers).optional(),
  })
  .refine(
    (v) => {
      if (v.erasers && v.erasers.reduce((n, e) => n + e.points.length, 0) > 8192) return false
      if (v.shape === 'brush') return !!v.nodes?.length && !v.closed
      if (v.shape === 'path') return (v.nodes?.length ?? 0) >= (v.closed ? 3 : 2)
      return !v.nodes
    },
    { message: 'Invalid vector path' },
  )

export type VectorSpec = z.infer<typeof vectorSchema>
export type VectorPoint = z.infer<typeof xy>
export type VectorNode = z.infer<typeof node>
export type VectorShape = (typeof vectorShapes)[number]
export type EraserStroke = z.infer<typeof eraser>

type Box = Pick<Decal, 'x' | 'y' | 'width' | 'ratio' | 'name'>
export function vectorDecal(face: Face, spec: VectorSpec, box: Partial<Box> = {}): Decal {
  const vector = vectorSchema.parse(spec)
  const ratio = box.ratio ?? (vector.shape === 'wing' || vector.shape === 'ribbon' ? 3.6 : 1)
  return {
    id: uid(),
    face,
    assetId: 'vector',
    kind: 'pattern',
    vector,
    name: box.name ?? vectorNames[vector.shape],
    x: box.x ?? 0.5,
    y: box.y ?? 0.5,
    width: box.width ?? Math.max(0.005, Math.min(0.36, (0.56 * ratio) / printRatios[face])),
    ratio,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    locked: false,
    visible: true,
    generated: false,
  }
}

export const closedShape = (s: VectorSpec) => s.shape !== 'brush' && (s.shape !== 'path' || !!s.closed)
export function vectorInk(s: VectorSpec) {
  const closed = closedShape(s)
  const fill = closed ? (s.fill ?? (s.stroke ? undefined : '#ffffff')) : undefined
  const stroke = s.stroke ?? (!closed ? (s.fill ?? '#ffffff') : undefined)
  return { fill, stroke, width: stroke ? (s.strokeWidth ?? (s.shape === 'brush' ? 0.05 : 0.018)) : 0 }
}

const point = (x: number, y: number): VectorPoint => ({ x, y })
const k = 0.55228474983
function roundedRect(r: number, ratio: number): VectorNode[] {
  if (!r) return [point(0, 0), point(1, 0), point(1, 1), point(0, 1)]
  const a = r / Math.max(1, ratio),
    b = r * Math.min(1, ratio)
  return [
    { x: a, y: 0, in: point(a * (1 - k), 0) },
    { x: 1 - a, y: 0, out: point(1 - a * (1 - k), 0) },
    { x: 1, y: b, in: point(1, b * (1 - k)) },
    { x: 1, y: 1 - b, out: point(1, 1 - b * (1 - k)) },
    { x: 1 - a, y: 1, in: point(1 - a * (1 - k), 1) },
    { x: a, y: 1, out: point(a * (1 - k), 1) },
    { x: 0, y: 1 - b, in: point(0, 1 - b * (1 - k)) },
    { x: 0, y: b, out: point(0, b * (1 - k)) },
  ]
}

// Procedural forms can be converted directly into editable cubic paths.
// The aerodynamic motifs are hand-plotted and deliberately asymmetric.
export function vectorNodes(s: VectorSpec, ratio: number): VectorNode[] {
  switch (s.shape) {
    case 'path':
    case 'brush':
      return s.nodes ?? []
    case 'rect':
      return roundedRect(s.radius ?? 0, ratio)
    case 'ellipse':
      return [
        { x: 0.5, y: 0, in: point((1 - k) / 2, 0), out: point((1 + k) / 2, 0) },
        { x: 1, y: 0.5, in: point(1, (1 - k) / 2), out: point(1, (1 + k) / 2) },
        { x: 0.5, y: 1, in: point((1 + k) / 2, 1), out: point((1 - k) / 2, 1) },
        { x: 0, y: 0.5, in: point(0, (1 + k) / 2), out: point(0, (1 - k) / 2) },
      ]
    case 'bolt':
      return [
        point(0.49, 0),
        point(1, 0),
        point(0.58, 0.398),
        point(0.887, 0.365),
        point(0.077, 1),
        point(0.33, 0.556),
        point(0, 0.59),
      ]
    case 'wing':
      return [
        { x: 0, y: 0.89, out: point(0.19, 0.93) },
        { x: 1, y: 0.01, in: point(0.5, 0.44), out: point(0.94, 0.15) },
        { x: 0.8, y: 0.286, in: point(0.864, 0.254) },
        { x: 0.621, y: 0.4, out: point(0.683, 0.37) },
        { x: 0.81, y: 0.325, in: point(0.735, 0.34) },
        { x: 0.699, y: 0.467, out: point(0.628, 0.51) },
        { x: 0.414, y: 0.633, in: point(0.506, 0.56) },
        { x: 0.621, y: 0.548, out: point(0.506, 0.717) },
        { x: 0.088, y: 1, in: point(0.243, 0.86) },
      ]
    case 'ribbon':
      return [
        { x: 0, y: 0.83, out: point(0.308, 0.793) },
        { x: 0.894, y: 0.018, in: point(0.581, 0.032) },
        { x: 1, y: 0.034, out: point(0.785, 0.081) },
        { x: 0.424, y: 0.771, in: point(0.561, 0.616) },
        { x: 0.603, y: 0.604, out: point(0.481, 0.777) },
        { x: 0.126, y: 0.973, in: point(0.261, 1.016) },
        point(0.034, 0.949),
        point(0.212, 0.87),
      ]
    case 'polygon':
    case 'star': {
      const star = s.shape === 'star'
      const count = (s.sides ?? (star ? 5 : 6)) * (star ? 2 : 1)
      const nodes = Array.from({ length: count }, (_, i) => {
        const angle = (i * Math.PI * 2) / count
        const r = star && i % 2 ? (s.inner ?? 0.44) : 1
        return point(Math.sin(angle) * r, -Math.cos(angle) * r)
      })
      const x = nodes.map((n) => n.x),
        y = nodes.map((n) => n.y)
      const l = Math.min(...x),
        t = Math.min(...y),
        w = Math.max(...x) - l,
        h = Math.max(...y) - t
      return nodes.map((n) => point((n.x - l) / w, (n.y - t) / h))
    }
  }
}

// Shared by the brush silhouette, hit-test subdivision and the node editor.
export function cubic(a: VectorNode, b: VectorNode, t: number): VectorPoint {
  const u = 1 - t
  const c = a.out ?? a,
    d = b.in ?? b
  if (!a.out && !b.in) return point(a.x * u + b.x * t, a.y * u + b.y * t)
  const A = u * u * u,
    B = 3 * u * u * t,
    C = 3 * u * t * t,
    D = t * t * t
  return point(a.x * A + c.x * B + d.x * C + b.x * D, a.y * A + c.y * B + d.y * C + b.y * D)
}

function trace(c: CanvasRenderingContext2D, ns: VectorNode[], w: number, h: number, closed: boolean) {
  c.beginPath()
  c.moveTo(ns[0].x * w, ns[0].y * h)
  for (let i = 1; i < ns.length + (closed ? 1 : 0); i++) {
    const a = ns[i - 1],
      b = ns[i % ns.length],
      p = a.out ?? a,
      q = b.in ?? b
    if (a.out || b.in) c.bezierCurveTo(p.x * w, p.y * h, q.x * w, q.y * h, b.x * w, b.y * h)
    else c.lineTo(b.x * w, b.y * h)
  }
  if (closed) c.closePath()
}

function disk(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.moveTo(x + r, y)
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.closePath()
}

// Build the tapered stroke as one winding fill. This keeps translucent ink
// uniform where neighbouring stamp circles or crossing segments overlap.
function brush(c: CanvasRenderingContext2D, ns: VectorNode[], w: number, h: number, width: number) {
  const radius = (p = 1) => width * (0.095 + 0.405 * p)
  let x = ns[0].x * w,
    y = ns[0].y * h,
    r = radius(ns[0].p)
  c.beginPath()
  disk(c, x, y, r)
  for (let i = 1; i < ns.length; i++) {
    const a = ns[i - 1],
      b = ns[i],
      p = radius(a.p),
      q = radius(b.p)
    // A bounded number of samples per cubic keeps long pen strokes cheap.
    const steps =
      a.out || b.in
        ? clamp(Math.ceil(2.25 * Math.sqrt(Math.hypot((b.x - a.x) * w, (b.y - a.y) * h) / width)), 3, 18)
        : 1
    for (let j = 1; j <= steps; j++) {
      const t = j / steps,
        at = cubic(a, b, t)
      const x1 = at.x * w,
        y1 = at.y * h,
        r1 = p + (q - p) * t
      const dx = x1 - x,
        dy = y1 - y,
        len = Math.hypot(dx, dy)
      if (len > 1e-8) {
        const nx = dy / len,
          ny = -dx / len
        c.moveTo(x + nx * r, y + ny * r)
        c.lineTo(x1 + nx * r1, y1 + ny * r1)
        c.lineTo(x1 - nx * r1, y1 - ny * r1)
        c.lineTo(x - nx * r, y - ny * r)
        c.closePath()
      }
      disk(c, x1, y1, r1)
      x = x1
      y = y1
      r = r1
    }
  }
  c.fill()
}

function pigment(
  c: CanvasRenderingContext2D,
  base: string,
  g: VectorSpec['gradient'],
  w: number,
  h: number,
) {
  if (!g) return base
  const t = ((g.angle ?? 0) * Math.PI) / 180
  const dx = Math.cos(t),
    dy = Math.sin(t),
    r = (Math.abs(dx) * w + Math.abs(dy) * h) / 2
  const x = w / 2,
    y = h / 2
  const paint =
    g.kind === 'radial'
      ? c.createRadialGradient(x - 0.34 * dx * x, y - 0.34 * dy * y, 0, x, y, 0.54 * Math.hypot(w, h))
      : c.createLinearGradient(x - r * dx, y - r * dy, x + r * dx, y + r * dy)
  paint.addColorStop(0, base)
  paint.addColorStop(1, g.to)
  return paint
}

// Call on an isolated transparent layer whenever erasers are present. Cuts
// affect only this vector. Their original curves and pressure data stay intact.
export function drawVector(ctx: CanvasRenderingContext2D, s: VectorSpec, w: number, h: number) {
  if (!(w > 0 && h > 0)) return
  const ns = vectorNodes(s, w / h)
  if (!ns.length) return
  const { fill, stroke, width } = vectorInk(s)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.setLineDash([])
  if (s.shape === 'brush') {
    ctx.fillStyle = pigment(ctx, stroke!, s.gradient, w, h)
    brush(ctx, ns, w, h, w * width)
  } else {
    trace(ctx, ns, w, h, closedShape(s))
    if (fill) {
      ctx.fillStyle = pigment(ctx, fill, s.gradient, w, h)
      ctx.fill()
    }
    if (stroke) {
      const weight = w * width
      ctx.lineWidth = weight
      ctx.strokeStyle = pigment(ctx, stroke, fill ? undefined : s.gradient, w, h)
      if (s.dash === 'dashed') ctx.setLineDash([weight * 3.1, weight * 2.5])
      if (s.dash === 'dots') ctx.setLineDash([weight * 0.018, weight * 2.17])
      ctx.stroke()
    }
  }
  if (s.erasers?.length) {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = 1
    ctx.setLineDash([])
    ctx.strokeStyle = ctx.fillStyle = '#000000'
    for (const e of s.erasers) {
      const p = e.points[0]
      if (e.points.length === 1) {
        ctx.beginPath()
        disk(ctx, p.x * w, p.y * h, e.width * w * 0.5)
        ctx.fill()
      } else {
        trace(ctx, e.points, w, h, false)
        ctx.lineWidth = w * e.width
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}
