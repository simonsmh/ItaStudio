import { assetById, carById } from '../data/library'
import hubs from '../data/axles.json'
import { layerPoint, planningGuide, rangeCoverage, seamScore, type Guide } from '../engine/guides'
import { blocksFocus, trimOpenings } from '../engine/openings'
import { eyeRelief, focusBox, layerBounds } from './layout'
import { subjectBounds } from './subject'
import { closedShape, cubic, vectorInk, vectorNodes } from './vector'
import { clamp, isSide, printRatios, type Asset, type Decal, type Face, type Project } from './types'

type Box = ReturnType<typeof layerBounds>
export type Point = [x: number, y: number]

function pad(b: Box, x: number, y: number) {
  return { x0: b.x0 - x, x1: b.x1 + x, y0: b.y0 - y, y1: b.y1 + y }
}
function union(a: Box, b: Box) {
  return {
    x0: Math.min(a.x0, b.x0),
    x1: Math.max(a.x1, b.x1),
    y0: Math.min(a.y0, b.y0),
    y1: Math.max(a.y1, b.y1),
  }
}
function intersects(a: Box, b: Box) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
}
function shifted(a: Box, x: number, y: number) {
  return { x0: a.x0 + x, x1: a.x1 + x, y0: a.y0 + y, y1: a.y1 + y }
}
function contains(g: Guide | undefined, b: Box) {
  return g
    ? rangeCoverage(g, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0)
    : b.x0 < 0 || b.y0 < 0 || b.x1 > 1 || b.y1 > 1
      ? 0
      : 1
}

// Work in eye coordinates, not the centre of an often mostly transparent
// source. Include both pupils even on tilted faces and single-eye crops.
function critical(d: Decal, a?: Asset) {
  if (!a) return layerBounds(d)
  const anchor = focusBox(a, d)
  let box = layerBounds(anchor)
  // The project format has a minimum decal width. For a one-pixel-wide
  // stripe too tall to fit even at this limit, keep its centre printable.
  if (!a.focus || a.contain) return d.width === 0.001 ? box : union(box, layerBounds(d))
  const fw = a.focus[2] * d.width,
    ratio = printRatios[d.face]
  box = union(box, layerBounds({ ...anchor, width: fw * 0.84, ratio: 1.24 }))
  for (const [u, v] of a.eyes ?? []) {
    const { x, y } = layerPoint(d, d.flipX ? 1 - u : u, d.flipY ? 1 - v : v)
    box = union(box, pad({ x0: x, x1: x, y0: y, y1: y }, fw * 0.1, fw * 0.1 * ratio))
  }
  return box
}

// Avoid covering the eyes with type, plates or emblems. The extra room below
// the pupils also keeps a headline clear of the mouth and jaw.
export function headroom(d: Decal, a: Asset): Box {
  const focus = focusBox(a, d)
  const size = focus.width
  const b = pad(critical(d, a), 0.17 * size, 0.15 * size * printRatios[d.face])
  b.y1 += 0.2 * size * printRatios[d.face]
  return b
}

function fixedBounds(d: Decal, p: Project) {
  const a = d.kind === 'image' ? assetById(d.assetId, p) : undefined
  const bounds = a && subjectBounds(a)
  if (!bounds) return layerBounds(d)
  const u = (bounds.left + bounds.right) / 2,
    v = (bounds.top + bounds.bottom) / 2
  const centre = layerPoint(d, d.flipX ? 1 - u : u, d.flipY ? 1 - v : v)
  const width = bounds.right - bounds.left,
    height = bounds.bottom - bounds.top
  return layerBounds({ ...d, ...centre, width: d.width * width, ratio: (d.ratio * width) / height })
}

// A hand-drawn line often spans the entire artboard. Its transparent
// bounding box should not evict the subject from a perfectly usable door.
// Approximate only unfilled ink, using the same cubic paths as the editor.
function penBounds(d: Decal): Box[] | undefined {
  const v = d.vector
  if (!v) return
  const ink = vectorInk(v)
  if (ink.fill || !ink.stroke) return
  const nodes = vectorNodes(v, d.ratio)
  if (!nodes.length) return
  const radius = ink.width * d.width * 0.55 + 0.002
  const point = ({ x, y }: PointLike) => layerPoint(d, d.flipX ? 1 - x : x, d.flipY ? 1 - y : y)
  const ratio = printRatios[d.face]
  const boxes: Box[] = []
  let last: PointLike = point(nodes[0])
  function add(next: PointLike) {
    const edge = {
      x0: Math.min(last.x, next.x),
      x1: Math.max(last.x, next.x),
      y0: Math.min(last.y, next.y),
      y1: Math.max(last.y, next.y),
    }
    boxes.push(pad(edge, radius, radius * ratio))
    last = next
  }
  if (nodes.length === 1) add(last)
  for (let j = 1; j < nodes.length + Number(closedShape(v)); j++) {
    const start = nodes[j - 1],
      end = nodes[j % nodes.length]
    const next = point(end)
    const n = Math.min(
      72,
      Math.max(
        start.out || end.in ? 12 : 1,
        Math.ceil(Math.hypot(next.x - last.x, (next.y - last.y) / ratio) * 42),
      ),
    )
    for (let k = 1; k <= n; k++) add(point(cubic(start, end, k / n)))
  }
  // Bound the work for imported linework or long pressure-sensitive strokes.
  if (boxes.length <= 96) return boxes
  const compact: Box[] = []
  const stride = Math.ceil(boxes.length / 96)
  for (let j = 0; j < boxes.length; j += stride) compact.push(boxes.slice(j, j + stride).reduce(union))
  return compact
}
type PointLike = { x: number; y: number }

type Offset = { x: number; y: number; cost: number }
function offsets(side: boolean) {
  const result: Offset[] = []
  // A metre of horizontal movement has the same cost as a metre vertically.
  // A small vertical bias holds the portrait near the beltline.
  for (let j = -11; j <= 11; j++)
    for (let i = -18; i <= 18; i++) {
      const x = i * (side ? 0.014 : 0.031),
        y = j * (side ? 0.035 : 0.037)
      result.push({ x, y, cost: Math.hypot(x, y * (side ? 0.32 : 0.87)) })
    }
  return result.sort((a, b) => a.cost - b.cost)
}
const doorOffsets = offsets(true),
  panelOffsets = offsets(false)
const scales = [1, 0.91, 0.82, 0.73, 0.64, 0.55, 0.46, 0.37, 0.28]
const axles: Record<string, { front: number[]; rear: number[] }> = hubs

// One measured planning surface per face. Decorations may bleed across a wheel
// arch, but anything that needs to be read must pass these tests at print size.
export class Panel {
  readonly map: Guide | undefined
  readonly avoid: Box[] = []
  readonly side: boolean
  readonly flip: boolean
  readonly front: number
  readonly rear: number
  readonly ratio: number
  readonly arches: { x: number; y: number; r: number }[]
  private readonly holes: Box[]
  private readonly physical: Guide | undefined
  constructor(
    p: Project,
    readonly face: Face,
    fixed: Decal[],
    paired = false,
  ) {
    this.side = isSide(face)
    this.flip = face === 'right'
    this.ratio = printRatios[face]
    this.map = planningGuide(p.carId, face, p.zones, paired ? 'mirror' : 'normal')
    this.physical = paired ? planningGuide(p.carId, face, p.zones) : this.map
    this.holes = this.map ? trimOpenings(this.map) : []
    for (const d of fixed) {
      if (!d.visible || d.opacity < 0.08) continue
      const reflected = paired && this.side && isSide(d.face) && d.face !== face
      if (!reflected && d.face !== face) continue
      const obstacles = this.avoid.length < 384 ? penBounds(d) : undefined
      for (const b of obstacles ?? [fixedBounds(d, p)])
        this.avoid.push(reflected ? { ...b, x0: 1 - b.x1, x1: 1 - b.x0 } : b)
    }
    const axes = Object.hasOwn(axles, p.carId) ? axles[p.carId] : undefined
    const length = carById(p).length
    this.front = axes ? clamp(0.5 + (axes.front[0] + axes.front[3]) / length + 0.012, 0.175, 0.34) : 0.25
    this.arches =
      axes && this.side
        ? [axes.front, axes.rear].map(([x, y, , r]) => ({
            x: this.x(0.5 + x / length),
            y: 1 - (y * 4) / length,
            r: r / length,
          }))
        : []
    this.rear = axes ? clamp(0.5 + (axes.rear[0] - axes.rear[3]) / length - 0.012, 0.625, 0.81) : 0.7
  }
  // Side drawings run nose to tail. Mirror geometry only, never the type.
  x(u: number) {
    return this.flip ? 1 - u : u
  }
  door(t: number) {
    return this.x(this.front + t * (this.rear - this.front))
  }
  coverage(x = 0.5, y = 0.5, w = 1, h = 1) {
    return this.map ? rangeCoverage(this.map, x - w / 2, y - h / 2, w, h) : this.face === 'roof' ? 0 : 1
  }
  reserve(d: Decal, a?: Asset) {
    this.avoid.push(a ? headroom(d, a) : pad(layerBounds(d), 0.005, 0.005 * this.ratio))
  }
  // A normal right-side validation is still needed for an exact reflection.
  // The combined mask stores the opposite depth wherever both sides exist.
  accepts(d: Decal, a?: Asset) {
    const b = critical(d, a)
    const safe = pad(b, 0.003, 0.003 * this.ratio)
    const g = this.physical
    return (
      contains(g, b) >= 0.967 &&
      !this.avoid.some((r) => intersects(r, safe)) &&
      !this.holes.some((r) => intersects(r, safe)) &&
      seamScore(g, b) <= 0.06 &&
      !blocksFocus(g, b, !!a) &&
      (!a || eyeRelief(g, a, d) < 0.55)
    )
  }
  fit(raw: Decal, targets: Point[], minScale: number, a?: Asset) {
    const side = this.side,
      g = this.map
    let best: Decal | undefined,
      cost = Infinity
    const margin = a ? 0.004 : raw.kind === 'text' ? 0.009 : 0.003
    for (const scale of scales) {
      const shrink = (1 - scale) * (side ? 0.21 : 0.38)
      if (shrink >= cost || scale < minScale) break
      const d = { ...raw, x: 0, y: 0, width: raw.width * scale }
      if (d.width < 0.001) break
      const at = a ? focusBox(a, d) : d
      const box = shifted(critical(d, a), -at.x, -at.y)
      const clean = pad(box, margin, margin * this.ratio)
      const silhouette = a?.focus
        ? layerBounds({ ...d, width: a.focus[2] * d.width * 1.26, ratio: 0.93 })
        : undefined
      if (clean.x0 < -0.5 || clean.y0 < -0.5) continue
      for (const [i, [tx, ty]] of targets.entries()) {
        const baseline = shrink + i * (side ? 0.045 : 0.08)
        if (baseline >= cost) break
        for (const delta of side ? doorOffsets : panelOffsets) {
          let score = baseline + delta.cost
          if (score >= cost) break
          const x = tx + (this.flip ? -delta.x : delta.x),
            y = ty + delta.y
          if (side && a && (x < 0.195 || x > 0.805 || y < 0.13 || y > 0.835)) continue
          const area = shifted(box, x, y)
          const covered = contains(g, area)
          if (covered < 0.967) continue
          const safe = shifted(clean, x, y)
          if (this.avoid.some((b) => intersects(b, safe)) || this.holes.some((b) => intersects(b, safe)))
            continue
          if (blocksFocus(g, area, !!a) || seamScore(g, area) > 0.06) continue
          score += (1 - covered) * 1.6 + (1 - contains(g, safe)) * 0.19
          if (score + 1e-7 >= cost) continue
          const candidate = { ...d, x: x - at.x, y: y - at.y }
          if (Math.abs(candidate.x) > 4 || Math.abs(candidate.y) > 4) continue
          if (a) {
            if (silhouette) {
              // Keep the whole head when possible. A tiny bend in the
              // shoulder line is preferable to losing half a jaw in a vent.
              const extent = contains(g, shifted(silhouette, x, y))
              if (!side && extent < 0.825) continue
              score += Math.max(0, 0.938 - extent) * 0.55
              if (score + 1e-7 >= cost) continue
            }
            const risk = Math.max(
              eyeRelief(g, a, candidate),
              g === this.physical ? 0 : eyeRelief(this.physical, a, candidate),
            )
            if (risk >= 0.55) continue
            score += risk * 0.6
            if (score + 1e-7 >= cost) continue
          }
          best = candidate
          cost = score
        }
      }
    }
    return best
  }
}

export function portraitWidth(asset: Asset, face: Face, faceSize: number, height: number) {
  const ratio = asset.width / asset.height
  const b = subjectBounds(asset)
  const fy = b ? clamp(b.bottom - b.top, 0.48, 1) : 1
  const fx = b ? clamp(b.right - b.left, 0.47, 1) : 1
  const full = !asset.focus || asset.contain
  const side = isSide(face)
  // Loose scans often have several hundred pixels of clear border. Size to
  // the actual silhouette while retaining every original pixel on the layer.
  const w = full ? (side ? 0.25 : 0.55) : faceSize / Math.max(asset.focus![2], 0.025)
  return clamp(
    Math.min(
      w,
      (side ? 0.54 : 0.92) / fx,
      ((full ? (side ? 0.535 : 0.56) : height) * ratio) / (printRatios[face] * fy),
    ),
    0.001,
    1.65,
  )
}
