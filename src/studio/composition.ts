import { assetById, carById } from '../data/library'
import { readablePatterns } from '../editions'
import { guideDepth, layerPoint, planningGuide, rangeCoverage, seams, type Guide } from '../engine/guides'
import { trimOpenings } from '../engine/openings'
import { drawLayer } from '../engine/print'
import { rgb } from './colors'
import { inspectLayer, panelWidth } from './inspection'
import { eyeRelief, layerBounds } from './layout'
import { clamp, faces, isSide, printRatios, type Asset, type Decal, type Face, type Project } from './types'

const messages = {
  clipping: '重点图案超出可贴区域',
  head: '人物头部轮廓不完整',
  opening: '重点图案与把手或饰件重叠',
  seam: '人物或文字横跨车门接缝',
  eyes: '眼睛靠近开孔、折面或遮挡物',
  covered: '上层图案遮住了重点内容',
  contrast: '标题或号码与底图对比偏低',
  reversed: '检查文字或号码的阅读方向',
  small: '文字或号码的投影尺寸偏小',
}
type Code = keyof typeof messages
type Role = 'portrait' | 'title' | 'number' | 'image'
type Point = { x: number; y: number }
type Box = ReturnType<typeof layerBounds>
type Panel = { paintable: number; ink: number; limited: boolean }
type Tile = { w: number; h: number; data: Uint8ClampedArray }
type Probe = Point & { weight: number; ink: number; luminance: number }
type Ink = {
  layer: Decal
  asset?: Asset
  tile?: Tile
  box: Box
  cos: number
  sin: number
  role?: Role
  probes: Probe[]
  internal: boolean
  fallback: number
}
type PanelPlan = {
  map: Guide
  stack: Ink[]
  base: number
  mm: number
}
type Measure = {
  item: Ink
  at: Point
  placement: number
  legibility: number
  printable: number
  hidden: number
  eyeRisk: number
  head?: number
  seam: number
  contrast?: number
  otherId?: string
  codes: Code[]
  points: Partial<Record<Code, Point>>
}
type Repair = { anchor: Ink; parts: Ink[] }
type Side = { plan: PanelPlan; panel: Panel; measurements: Measure[] }
type CompositionIssue = {
  layerId: string
  face: Face
  code: Code
  at: [number, number]
  automatic: boolean
  otherId?: string
  message: string
}
const pct = (x: number) => Math.round(100 * clamp(x))
const coordinate = (at: Point): [number, number] => [+clamp(at.x).toFixed(4), +clamp(at.y).toFixed(4)]
const intersects = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
const linear = Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4,
)
const light = (a: ArrayLike<number>, i = 0) =>
  linear[a[i]] * 0.2126 + linear[a[i + 1]] * 0.7152 + linear[a[i + 2]] * 0.0722
const luminance = (color: string) => light(rgb(color))
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

// Sample in the decal's own coordinates. The raster does not grow with the
// imported file, print resolution, vehicle zoom or off-panel bleed. Copies on
// opposite doors share these bytes. Keep only the last 64 stock assets across
// edits (at most 9 MiB). User images, masks, custom vectors and text stay local.
const recent = new Map<string, Tile>()
function sampler(p: Project) {
  const cache = new Map<string, Tile>()
  let context: CanvasRenderingContext2D | null | undefined
  return (l: Decal) => {
    if (typeof document === 'undefined' || !document.createElement) return
    const stock = !l.vector && !l.effects && l.kind !== 'text' && assetById(l.assetId)
    const local = l.vector?.nodes || l.vector?.erasers || l.effects
    const key = local
      ? ''
      : JSON.stringify([
          l.assetId,
          l.kind,
          l.ratio,
          l.text,
          l.subtitle,
          l.font,
          l.fontId,
          l.spacing,
          l.curve,
          l.color,
          l.outline,
          l.stroke,
          l.vector,
          l.kind === 'pattern' ? p.paint : undefined,
        ])
    const pool = stock ? recent : cache
    if (key && pool.has(key)) return pool.get(key)
    if (context === undefined) {
      const c = document.createElement('canvas')
      c.width = c.height = 192
      context = c.getContext('2d', { willReadFrequently: true })
    }
    if (!context) return
    const size = l.kind === 'image' ? 144 : 192
    const w = Math.round(clamp(size * l.ratio, 20, size)),
      h = Math.round(clamp(size / l.ratio, 20, size))
    const ctx = context
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    try {
      ctx.scale(1, (h * l.ratio) / w)
      // Do not mistake a soft shadow for an object covering somebody's eye.
      const effects = l.effects && { ...l.effects, blend: undefined, shadow: undefined }
      const local = {
        ...l,
        effects,
        flipX: false,
        flipY: false,
        opacity: 1,
        rotation: 0,
        x: 0.5,
        y: 0.5,
        width: 1,
      }
      drawLayer(ctx, p, local, { width: w, height: w / l.ratio })
      const tile = { w, h, data: ctx.getImageData(0, 0, w, h).data }
      if (key) {
        if (pool.size >= 64) pool.delete(pool.keys().next().value!)
        pool.set(key, tile)
      }
      return tile
    } catch (error) {
      if (error instanceof Error && error.name === 'SecurityError') {
        context = null
        return
      }
      throw error
    } finally {
      ctx.restore()
    }
  }
}

function role(l: Decal, a: Asset | undefined, p: Project): Role | undefined {
  if (
    l.kind === 'image' &&
    (l.slot === 'main' || a?.type === 'hero' || a?.focus || (l.assetId && l.assetId === p.hero))
  )
    return 'portrait'
  if (l.kind === 'text' && l.text?.trim()) return /^#?\d{1,4}$/.test(l.text.trim()) ? 'number' : 'title'
  if (
    (readablePatterns.has(l.assetId) && !l.slot?.startsWith('main-') && l.slot !== 'title-paper') ||
    l.slot?.endsWith('-number')
  )
    return 'number'
  // Treat an intentional, full-bleed backdrop as part of the composition.
  // It still contributes to coverage and to the ink above or below a subject.
  if (l.kind === 'image' && l.width < 0.65 && l.slot !== 'background') return 'image'
}

function pixel(item: Ink, u: number, v: number) {
  const t = item.tile!
  return (Math.floor(v * t.h) * t.w + Math.floor(u * t.w)) * 4
}
function alpha(item: Ink, u: number, v: number) {
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0
  if (item.tile) return item.tile.data[pixel(item, u, v) + 3] / 255
  // Geometry-only hosts can check rectangular and elliptical solids.
  // Do not turn a missing transparent motif into an opaque full-car decal.
  const d = item.layer
  if (d.vector?.shape === 'ellipse') return (u - 0.5) ** 2 + (v - 0.5) ** 2 <= 0.25 ? 1 : 0
  if (d.kind === 'pattern' && d.vector?.shape !== 'rect' && !item.role) return 0
  return 1
}
function value(item: Ink, u: number, v: number) {
  return item.tile ? light(item.tile.data, pixel(item, u, v)) : item.fallback
}
function sample(item: Ink, x: number, y: number, background?: number) {
  const b = item.box
  if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return background ?? 0
  const l = item.layer
  const dx = (x - l.x) / l.width,
    dy = (y - l.y) / (l.width * printRatios[l.face])
  const u = 0.5 + (dx * item.cos + dy * item.sin) * (l.flipX ? -1 : 1)
  const v = 0.5 + (dy * item.cos - dx * item.sin) * l.ratio * (l.flipY ? -1 : 1)
  const a = alpha(item, u, v) * l.opacity
  if (background === undefined) return a
  return a ? background + (value(item, u, v) - background) * a : background
}
function ink(l: Decal, p: Project, tile?: Tile): Ink {
  const a = assetById(l.assetId, p)
  const rad = (l.rotation * Math.PI) / 180
  const item: Ink = {
    layer: l,
    asset: a,
    role: role(l, a, p),
    tile,
    cos: Math.cos(rad),
    sin: Math.sin(rad),
    box: layerBounds(l),
    fallback: luminance(l.color ?? l.vector?.fill ?? p.paint.primary),
    probes: [],
    internal: false,
  }
  if (!item.role) return item
  const portrait = item.role === 'portrait',
    badge = item.role === 'number'
  const [fx, fy, fw] = portrait ? (a?.focus ?? [0.5, 0.5, 0.8]) : [0.5, 0.5, 1]
  const dx = portrait ? fw * 0.63 : 0.5,
    dy = portrait ? fw * 0.68 * l.ratio : 0.5
  const cols = portrait ? 21 : 27,
    rows = portrait ? 19 : 11
  const tones: number[] = []
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = (2 * (i + 0.5)) / cols - 1,
        y = (2 * (j + 0.5)) / rows - 1
      if (portrait && x * x + y * y > 1) continue
      const u = fx + x * dx,
        v = fy + y * dy
      let weight = alpha(item, u, v)
      if (weight < 0.06) continue
      const ink = weight
      // Preserve a wider head silhouette independently of the narrow eye
      // band. A face can fit between two vents and still lose the chin.
      if (portrait && 2.25 * x * x + 4 * y * y > 1) weight = 0
      // A vent across the centre can delete a race number, while leaving the
      // surrounding plaque almost completely intact.
      if (badge && Math.abs(x) < 0.34 && Math.abs(y) < 0.72) weight *= 3
      const color = value(item, u, v)
      if (badge) tones.push(color)
      const px = (u - 0.5) * (l.flipX ? -1 : 1),
        py = ((v - 0.5) * (l.flipY ? -1 : 1)) / l.ratio
      item.probes.push({
        x: px * item.cos - py * item.sin,
        y: (py * item.cos + px * item.sin) * printRatios[l.face],
        weight,
        ink,
        luminance: color,
      })
    }
  // Some number plates contain their own contrasting field and lettering.
  if (tones.length > 8) {
    tones.sort((a, b) => a - b)
    item.internal =
      contrast(tones[Math.floor(tones.length * 0.1)], tones[Math.floor(tones.length * 0.9)]) >= 3
  }
  return item
}

function pivot(item: Ink) {
  const l = item.layer
  const [u, v] = (item.role === 'portrait' && item.asset?.focus) || [0.5, 0.5]
  return layerPoint(l, l.flipX ? 1 - u : u, l.flipY ? 1 - v : v)
}
function keyBox(item: Ink) {
  const l = item.layer
  if (item.role !== 'portrait') return item.box
  return layerBounds({
    ...l,
    ...pivot(item),
    width: (item.asset?.focus?.[2] ?? 0.8) * l.width * 0.84,
    ratio: 1.24,
  })
}

// A seam through the transparent margin of a title is harmless. Measure
// occupied scanlines along the actual groove, not every line inside its box.
function seamRisk(item: Ink, g: Guide, box: Box, points: Measure['points']) {
  if (!isSide(item.layer.face)) return 0
  const rows = seams(g)
  const y0 = Math.max(0, Math.floor(box.y0 * g.h)),
    y1 = Math.min(g.h, Math.ceil(box.y1 * g.h))
  let hits = 0
  for (let y = y0; y < y1; y++) {
    for (const x of rows[y])
      if (x >= box.x0 && x <= box.x1 && sample(item, x, (y + 0.5) / g.h) > 0.15) {
        points.seam ??= { x, y: (y + 0.5) / g.h }
        hits++
        break
      }
  }
  return hits / Math.max(4, y1 - y0)
}

// Approximate projected cap height. A forced narrow ratio cannot make a
// long string readable, so also cap by the available width per character.
const typeSize = (l: Decal, plan: PanelPlan) =>
  (l.width * plan.mm) / Math.max(l.ratio, 1, (l.text?.length ?? 0) * 0.55)

function measure(plan: PanelPlan, item: Ink, coarse = false): Measure {
  const l = item.layer,
    g = plan.map,
    at = pivot(item),
    bounds = keyBox(item)
  const portrait = item.role === 'portrait',
    label = item.role === 'number' || item.role === 'title'
  const full = portrait
    ? layerBounds({ ...l, ...at, width: (item.asset?.focus?.[2] ?? 0.8) * l.width * 1.26, ratio: 0.93 })
    : bounds
  const under: Ink[] = [],
    over: Ink[] = []
  let later = false
  for (const part of plan.stack) {
    if (part === item) {
      later = true
      continue
    }
    if (!intersects(full, part.box)) continue
    if (later) over.push(part)
    else if (label) under.push(part)
  }
  const obstruction = new Float32Array(over.length)
  function occlusion(x: number, y: number, strength = 1) {
    let free = 1
    for (let i = over.length - 1; i >= 0 && free > 0.01; i--) {
      const part = over[i],
        a = sample(part, x, y)
      obstruction[i] += free * a * strength
      free *= 1 - a
    }
    return 1 - free
  }
  const fg = luminance(l.color ?? '#ffffff'),
    edge = luminance(l.stroke ?? '#000000')
  const keyline = l.kind === 'text' && contrast(fg, edge) >= 3 ? clamp(((l.outline ?? 0) - 1) / 5) : 0
  const points: Measure['points'] = {}
  let sum = 0,
    paint = 0,
    cover = 0,
    readable = 0,
    worst = 0,
    outline = 0,
    kept = 0
  for (let i = 0; i < item.probes.length; i += coarse ? 4 : 1) {
    const pt = item.probes[i],
      w = pt.weight
    const x = l.x + pt.x * l.width,
      y = l.y + pt.y * l.width
    sum += w
    outline += pt.ink
    if (!guideDepth(g, x, y)) {
      if (w) points.clipping ??= { x, y }
      points.head ??= { x, y }
      continue
    }
    paint += w
    const blocked = occlusion(x, y, w || pt.ink * 0.25)
    if (w && blocked > worst) {
      points.covered = { x, y }
      worst = blocked
    }
    cover += w * blocked
    kept += pt.ink * (1 - blocked)
    if (!label) continue
    let bg = plan.base
    for (const base of under) bg = sample(base, x, y, bg)
    const c = l.kind === 'text' && !l.effects?.gradient ? fg : pt.luminance
    const ratio = contrast(bg, bg + (c - bg) * l.opacity)
    readable += w * (ratio >= 3 ? 1 : item.internal && l.opacity > 0.7 ? 1 : keyline * l.opacity)
  }
  const printable = sum ? paint / sum : 0,
    hidden = paint ? cover / paint : 0
  const head = portrait && outline ? kept / outline : undefined
  let eyeRisk = 0,
    eyeCover = 0
  if (portrait && item.asset?.eyes) {
    const r = (item.asset.focus?.[2] ?? 0.3) * l.width * 0.08
    // Use each known pupil. A narrow foreground stripe through only one
    // pupil would be nearly invisible in the mean over the whole head.
    for (const [u, v] of item.asset.eyes) {
      const relief = eyeRelief(g, { ...item.asset, eyes: [[u, v]] }, l)
      const pt = layerPoint(l, l.flipX ? 1 - u : u, l.flipY ? 1 - v : v)
      let misses = 0,
        blocked = 0,
        centre = 1 - alpha(item, u, v)
      for (let i = 0; i < 9; i++) {
        const x = pt.x + ((i % 3) - 1) * r,
          y = pt.y + (Math.floor(i / 3) - 1) * r * printRatios[l.face]
        if (!guideDepth(g, x, y)) misses += i === 4 ? 1 : 1 / 6
        else {
          const a = occlusion(x, y, 3)
          blocked += a / 9
          if (i === 4) centre = Math.max(centre, a * 0.9)
        }
      }
      if (Math.max(relief, misses, blocked, centre) > Math.max(eyeRisk, eyeCover)) points.eyes = pt
      eyeRisk = Math.max(eyeRisk, clamp(misses), relief)
      eyeCover = Math.max(eyeCover, blocked, centre)
    }
  }
  const peak = obstruction.reduce((x, y) => Math.max(x, y), 0)
  const blocker = peak ? over[obstruction.indexOf(peak)] : undefined
  const seam = portrait || label ? seamRisk(item, g, bounds, points) : 0
  const opening =
    (portrait || label) &&
    trimOpenings(g).find(
      (b) => intersects(b, bounds) && sample(item, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) > 0.15,
    )
  if (opening) points.opening = { x: (opening.x0 + opening.x1) / 2, y: (opening.y0 + opening.y1) / 2 }
  const pass = label && paint ? readable / paint : undefined
  const size = typeSize(l, plan)
  const reversed = label && (l.flipX !== l.flipY || item.cos * (l.flipX ? -1 : 1) < -0.2)
  const codes: Code[] = []
  if (printable < (item.role === 'image' ? 0.65 : 0.89)) codes.push('clipping')
  if (head !== undefined && head < 0.76) codes.push('head')
  if (opening) codes.push('opening')
  if (seam > 0.14) codes.push('seam')
  if (eyeRisk >= 0.75 || eyeCover > 0.18) codes.push('eyes')
  if (hidden > (item.role === 'image' ? 0.4 : 0.13)) codes.push('covered')
  if (pass !== undefined && pass < 0.78) codes.push('contrast')
  if (reversed) codes.push('reversed')
  if (label && size < 20) codes.push('small')
  // Multiplicative factors avoid granting a good mark to an invisible
  // subject just because its outline happens to miss every door seam.
  const placement =
    printable *
    (head === undefined ? 1 : 0.55 + 0.45 * head) *
    (1 - 0.33 * clamp(seam / 0.52)) *
    (opening ? 0.72 : 1) *
    (1 - 0.57 * eyeRisk)
  const legibility =
    (paint ? 1 - hidden : 0) *
    (1 - 0.8 * eyeCover) *
    (pass ?? 1) *
    (label ? clamp(size / 20) * (reversed ? 0.28 : 1) : clamp(l.opacity / 0.75))
  return {
    item,
    at,
    placement,
    legibility,
    printable,
    hidden,
    head,
    eyeRisk: Math.max(eyeRisk, eyeCover),
    seam,
    contrast: pass,
    otherId: blocker?.layer.id,
    codes,
    points,
  }
}

// A panel covered in glass may have a few paintable edge pixels but cannot
// hold a normal badge. Keep that panel's readings available without requiring
// ink there for a good score.
function panel(plan: PanelPlan): Panel {
  const g = plan.map,
    area = rangeCoverage(g, 0, 0, 1, 1)
  const w = Math.round(g.w / 8),
    h = Math.round(g.h / 8)
  let printed = 0,
    available = 0,
    room = false
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / w,
        y = (j + 0.5) / h
      if (!guideDepth(g, x, y)) continue
      available++
      if (!room && area > 0.09) room = rangeCoverage(g, x - 0.05, y - 0.06, 0.1, 0.12) > 0.96
      let clear = 1
      for (const l of plan.stack) {
        const b = l.box
        if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue
        clear *= 1 - sample(l, x, y)
        if (clear < 0.005) break
      }
      printed += 1 - clear
    }
  return { paintable: pct(area), ink: available ? pct(printed / available) : 0, limited: !room }
}

function prepare(p: Project) {
  const tile = sampler(p)
  const active = p.layers.filter((l) => l.visible && l.opacity > 0)
  const length = carById(p).length * 1000
  const result: Partial<Record<Face, Side>> = {}
  for (const f of faces) {
    const map = planningGuide(p.carId, f, p.zones)
    if (!map) continue
    const stack = active.filter((l) => l.face === f).map((l) => ink(l, p, tile(l)))
    const plan: PanelPlan = { map, stack, base: luminance(p.paint.base), mm: length * panelWidth[f] }
    const readings = stack.filter((l) => l.role).map((l) => measure(plan, l))
    result[f] = { plan, panel: panel(plan), measurements: readings }
  }
  return result
}

// All companions of an anchor move as a unit. A user edit in any part is a
// hard stop, including edits to parts currently hidden from the canvas.
function editable(layer: Decal & { edited?: boolean }) {
  return (
    layer.generated && !layer.edited && !layer.locked && !layer.group && layer.visible && layer.opacity > 0
  )
}
function repair(group: Ink, plan: PanelPlan, p: Project): Repair | undefined {
  const d = group.layer
  if (!editable(d)) return
  const prefix = d.slot?.match(/^(main|title|signature)(?:-|$)/)?.[1]
  const anchor = prefix && d.slot !== prefix ? plan.stack.find((l) => l.layer.slot === prefix) : group
  if (!anchor || !editable(anchor.layer)) return
  if (
    !anchor.role &&
    (prefix || !d.slot || d.slot === 'background' || d.width >= 0.96 || d.kind !== 'pattern')
  )
    return
  const linked = (l: Decal) =>
    l.id === anchor.layer.id || !!(prefix && l.face === d.face && l.slot?.startsWith(prefix + '-'))
  if (p.layers.some((l) => linked(l) && !editable(l))) return
  const parts = plan.stack.filter((l) => linked(l.layer))
  return { anchor, parts }
}

const weight = (m: Measure) =>
  m.item.role === 'portrait'
    ? 4
    : m.item.layer.slot === 'title'
      ? 2.4
      : m.item.role === 'image'
        ? 0.4
        : 1.25
function report(p: Project, sides: ReturnType<typeof prepare>) {
  const issues: CompositionIssue[] = []
  const layers = []
  const panels = {} as Record<Face, Panel>
  let placement = 0,
    legibility = 0,
    total = 0,
    coverage = 0,
    area = 0,
    hasArt = false,
    raster = true
  let weakestPosition = 1,
    weakestRead = 1,
    critical = false
  for (const face of faces) {
    const side = sides[face]
    if (!side) {
      panels[face] = { paintable: 0, ink: 0, limited: true }
      continue
    }
    const { panel, plan, measurements } = side
    panels[face] = panel
    if (!plan.stack.length) continue
    hasArt = true
    raster &&= plan.stack.every((i) => !!i.tile)
    if (!panel.limited) {
      // Weight by projected paint area, never by number of decorations.
      const size = (panelWidth[face] ** 2 / printRatios[face]) * panel.paintable
      area += size
      coverage += (size * panel.ink) / 100
    }
    for (const m of measurements) {
      const layer = m.item.layer,
        layerId = layer.id,
        at = coordinate(m.at)
      const w = weight(m) * (panel.limited ? 0.25 : 1)
      total += w
      placement += m.placement * w
      legibility += m.legibility * w
      if (
        !panel.limited &&
        (m.item.role === 'portrait' || layer.slot === 'title' || m.item.role === 'number')
      ) {
        critical = true
        weakestPosition = Math.min(weakestPosition, m.placement, m.head ?? 1)
        weakestRead = Math.min(weakestRead, m.legibility)
      }
      const automatic = m.codes.length > 0 && !!repair(m.item, plan, p)
      for (const code of m.codes) {
        issues.push({
          layerId,
          face,
          at: coordinate(m.points[code] ?? m.at),
          code,
          message: messages[code],
          automatic:
            automatic &&
            (code !== 'small' || !!expanded(layer, plan)) &&
            code !== 'reversed' &&
            (code === 'contrast'
              ? p.skin?.carId !== p.carId &&
                (layer.kind === 'text' ? !layer.effects?.gradient : !panel.limited)
              : !panel.limited),
          otherId: code === 'covered' || code === 'eyes' || code === 'head' ? m.otherId : undefined,
        })
      }
      layers.push({
        layerId,
        face,
        role: m.item.role,
        at,
        printable: pct(m.printable),
        hidden: pct(m.hidden),
        placement: pct(m.placement),
        legibility: pct(m.legibility),
        head: m.head === undefined ? undefined : pct(m.head),
        eyeRisk: m.item.asset?.eyes ? pct(m.eyeRisk) : undefined,
        seam: pct(m.seam),
        contrast: m.contrast === undefined ? undefined : pct(m.contrast),
      })
    }
  }
  const measured = faces.every((f) => !!sides[f])
  const sampling = !measured || !hasArt ? 'none' : raster ? 'pixels' : 'bounds'
  const warnings = Array.from(new Set(issues.map((i) => i.message)))
  if (p.skin?.carId === p.carId) warnings.push('对比度估算未计入整车 UV 贴图')
  if (!measured) warnings.push('未加载车面数据，无法评估构图')
  else if (!hasArt) warnings.push('没有可评估的可见图层')
  else if (!raster) warnings.push('仅按几何范围估算，未核对透明轮廓')
  // Keep a single unreadable focal point visible in a dense wrap. It
  // contributes a third of its category, the weighted mean the remainder.
  const rating = (sum: number, weakest: number) =>
    !total ? 0 : critical ? ((2 * sum) / total + weakest) / 3 : sum / total
  const details = {
    placement: pct(rating(placement, weakestPosition)),
    legibility: pct(rating(legibility, weakestRead)),
    coverage: area ? pct(coverage / area) : 0,
  }
  // Coverage is intentionally a small part of the result. Negative space
  // is useful. Without a focal point or a label only report measured ink.
  const score = !measured
    ? 0
    : !total
      ? details.coverage
      : Math.round(0.48 * details.placement + 0.42 * details.legibility + 0.1 * details.coverage)
  return { score, details, warnings, measured, sampling, faces: panels, layers, issues }
}

/**
 * Call after loadGuide and loadPrintAssets. All percentages refer to the
 * unlit projection, not physical dimensions or a night-time simulation.
 * `contrast` is the fraction of legible glyph samples, not a contrast ratio.
 */
export function evaluateComposition(p: Project) {
  return report(p, prepare(p))
}

type Shift = { dx: number; dy: number; scale: number }
function shifts(face: Face, narrow: boolean) {
  const side = isSide(face)
  const options: Shift[] = []
  for (const scale of narrow ? [1, 0.9, 0.8, 0.72, 0.64] : [1, 0.9, 0.8]) {
    if (scale < 1) options.push({ dx: 0, dy: 0, scale })
    for (const d of side ? [0.011, 0.024, 0.044, 0.068, 0.09] : [0.025, 0.055, 0.1, 0.15]) {
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1]) {
          if (!i && !j) continue
          const dx = d * i,
            dy = Math.min(0.18, d * printRatios[face]) * j
          options.push({ dx, dy, scale })
        }
    }
  }
  return options
}

function quality(m: Measure) {
  return weight(m) * (0.53 * m.placement + 0.47 * m.legibility)
}
const totalQuality = (rows: Measure[]) => rows.reduce((n, m) => n + quality(m), 0)
function noNewConflicts(before: Measure[], after: Measure[]) {
  return before.every((old, i) => {
    const next = after[i]
    return (
      next.codes.every((code) => old.codes.includes(code)) &&
      next.eyeRisk <= old.eyeRisk + 0.04 &&
      (next.head ?? 1) >= (old.head ?? 1) - 0.04 &&
      next.printable >= old.printable - 0.025 &&
      next.hidden <= old.hidden + 0.03 &&
      quality(next) >= quality(old) - 0.035
    )
  })
}
function readPanel(side: Side, coarse = false) {
  return side.measurements.map((m) => measure(side.plan, m.item, coarse))
}

// Search near the current pivot. Keep anchor offsets, rotation, reading
// direction and matching opposite-side pairs. Candidate measurements reuse
// the same small rasters; no canvas allocations or image loads in the loop.
function nudge(p: Project, pair: { side: Side; group: Repair }[]) {
  const saved = pair.map(({ group }) => ({
    at: pivot(group.anchor),
    parts: group.parts.map((item) => ({ item, layer: item.layer })),
  }))
  // Preserve a clean result in the existing, more conservative export
  // preflight too. A seam may run through transparent spacing between glyphs.
  const clean = saved
    .flatMap(({ parts }) => parts)
    .filter(({ layer }) => layer.kind !== 'pattern' && !inspectLayer(p, layer).issues.length)
  function move(shift?: Shift) {
    let valid = true
    for (const [i, { at, parts }] of saved.entries()) {
      for (const { item, layer } of parts) {
        const next = shift
          ? {
              ...layer,
              x: at.x + (layer.x - at.x) * shift.scale + shift.dx * (i ? -1 : 1),
              y: at.y + (layer.y - at.y) * shift.scale + shift.dy,
              width: layer.width * shift.scale,
            }
          : layer
        if (next.width < 0.005 || next.x < -1 || next.x > 2 || next.y < -2 || next.y > 3) valid = false
        item.layer = next
        item.box = layerBounds(next)
      }
    }
    return valid
  }
  const face = pair[0].group.anchor.layer.face
  const cost = (s: Shift) =>
    pair.length * (0.75 * Math.hypot(s.dx, s.dy / printRatios[face]) + 0.21 * (1 - s.scale))
  const foreground = !pair[0].group.anchor.role
  const wide = foreground && pair[0].group.anchor.layer.width > 0.48
  const shortlist: { shift: Shift; score: number }[] = []
  const baseline = pair.reduce((n, { side }) => n + totalQuality(side.measurements), 0)
  const options =
    wide && !isSide(face)
      ? [-0.21, -0.17, -0.12, -0.08, -0.04, 0.04, 0.08, 0.12, 0.17, 0.21].map((dy) => ({
          dx: 0,
          dy,
          scale: 1,
        }))
      : shifts(
          face,
          pair.some(({ side, group }) =>
            side.measurements.some((m) => m.item === group.anchor && (m.head ?? 1) < 0.76),
          ),
        )
  for (const shift of options) {
    if (foreground && shift.scale < 1) continue
    if (!move(shift)) continue
    const score = pair.reduce((n, { side }) => n + totalQuality(readPanel(side, true)), 0) - cost(shift)
    shortlist.push({ shift, score })
  }
  let best: Shift | undefined,
    threshold = baseline + 0.022
  for (const { shift } of shortlist.sort((a, b) => b.score - a.score).slice(0, 8)) {
    move(shift)
    if (clean.some(({ item }) => inspectLayer(p, item.layer).issues.length)) continue
    const rows = pair.map(({ side }) => readPanel(side))
    if (!rows.every((list, i) => noNewConflicts(pair[i].side.measurements, list))) continue
    const score = rows.reduce((n, list) => n + totalQuality(list), 0) - cost(shift)
    if (score > threshold) {
      threshold = score
      best = shift
    }
  }
  move(best)
  if (best) for (const { side } of pair) side.measurements = readPanel(side)
  return !!best
}

// Keep the label centred on its original plate. Never force a large change
// to a tiny signature or enlarge the main caption beyond its backing.
function expanded(l: Decal, plan: PanelPlan) {
  if (
    l.kind !== 'text' ||
    (l.slot === 'title' && plan.stack.some((i) => i.layer.slot?.startsWith('title-')))
  )
    return
  const scale = 20.05 / typeSize(l, plan)
  if (scale <= 1 || scale > 1.2 || l.width * scale > 3) return
  return { ...l, width: l.width * scale }
}
function enlarge(p: Project, side: Side, item: Ink) {
  const layer = expanded(item.layer, side.plan)
  if (!layer || inspectLayer(p, layer).issues.length) return
  const before = { ...item }
  item.layer = layer
  item.box = layerBounds(layer)
  const rows = readPanel(side)
  if (noNewConflicts(side.measurements, rows) && totalQuality(rows) >= totalQuality(side.measurements))
    side.measurements = rows
  else Object.assign(item, before)
}

// Try two high-contrast inks and a keyline on the original text. Preserve
// wording, typeface, the original centre and custom gradient styling.
function clarify(p: Project, side: Side, target: Ink, tile: ReturnType<typeof sampler>) {
  const original = target.layer
  if (original.kind !== 'text' || original.effects?.gradient) return
  const before = { ...target }
  let best = before,
    threshold = totalQuality(side.measurements) + 0.035
  for (const [color, stroke, outline] of [
    ['#131321', '#ffffff', 2],
    ['#ffffff', '#131321', 2],
    [original.color ?? '#ffffff', luminance(original.color ?? '#ffffff') > 0.2 ? '#131321' : '#ffffff', 5],
  ] as const) {
    const layer = { ...original, color, stroke, outline: Math.max(outline, original.outline ?? 0) }
    const next = ink(layer, p, tile(layer))
    Object.assign(target, next)
    const rows = readPanel(side)
    const score = totalQuality(rows)
    if (score > threshold && noNewConflicts(side.measurements, rows)) {
      best = next
      threshold = score
    }
  }
  Object.assign(target, best)
  if (best !== before) side.measurements = readPanel(side)
}

/** A local, synchronous repair. Never add, remove, reorder or ungroup artwork.
 * Returns the input itself when there is no measured benefit. */
export function improveComposition(p: Project): Project {
  if (!p.layers.some(editable)) return p
  const sides = prepare(p)
  const before = report(p, sides)
  if (!before.measured || !before.issues.length) return p
  const tile = sampler(p)
  const handled = new Set<string>()
  // Bound work on pathological, dense stacks. A stack of 240 layers still
  // receives a full diagnosis, even if only its clearest risks can be moved.
  let budget = 540
  for (const f of faces) {
    const side = sides[f]!
    const headers = side.measurements
    for (const row of headers) {
      const cost = Math.ceil(side.plan.stack.length * headers.length * 0.08)
      const colour = row.codes.includes('contrast') && p.skin?.carId !== p.carId
      const size = row.codes.includes('small') && !side.panel.limited
      if (cost > budget || !(colour || size) || !repair(row.item, side.plan, p)) continue
      budget -= cost
      if (colour) clarify(p, side, row.item, tile)
      if (size) enlarge(p, side, row.item)
    }
    if (side.panel.limited) continue
    for (const risk of side.measurements) {
      const mark = risk.item.layer.kind === 'pattern' && p.skin?.carId !== p.carId
      if (
        !risk.codes.some((code) => code !== 'small' && code !== 'reversed' && (code !== 'contrast' || mark))
      )
        continue
      const obstacle = side.plan.stack.find((l) => l.layer.id === risk.otherId)
      const targets = !obstacle
        ? [risk.item]
        : obstacle.role
          ? [obstacle, risk.item]
          : [risk.item, obstacle]
      for (const item of targets) {
        const remaining = side.measurements.find((m) => m.item === risk.item)
        if (!remaining?.codes.length) break
        if (
          item === obstacle &&
          (remaining.otherId !== item.layer.id ||
            !remaining.codes.some((c) => c === 'covered' || c === 'eyes' || c === 'head'))
        )
          continue
        const group = repair(item, side.plan, p)
        if (!group || handled.has(group.anchor.layer.id)) continue
        const original = group.anchor.layer
        handled.add(original.id)
        const pair = [{ side, group }]
        if (p.settings.mirror && isSide(f) && original.slot) {
          const other = sides[f === 'left' ? 'right' : 'left']!
          const mirror = other.plan.stack.find((i) => {
            const l = i.layer
            return (
              l.slot === original.slot &&
              l.assetId === original.assetId &&
              Math.abs(l.x + original.x - 1) < 0.0001 &&
              Math.abs(l.y - original.y) < 0.0001 &&
              Math.abs(l.width - original.width) < 0.0001
            )
          })
          const sibling = mirror && repair(mirror, other.plan, p)
          if (sibling) {
            pair.push({ side: other, group: sibling })
            handled.add(sibling.anchor.layer.id)
          }
        }
        const cost = pair.reduce((n, { side: s }) => n + s.measurements.length * s.plan.stack.length, 0)
        if (cost > budget) continue
        budget -= cost
        const moved = nudge(p, pair)
        // When an opaque ornament completely covers the only paintable
        // strip, first clear it, then retry the unchanged portrait once.
        if (!moved && !isSide(f) && targets.length === 2 && item === risk.item && targets[1] === obstacle) {
          handled.delete(original.id)
          targets.push(item)
        }
      }
    }
  }
  const layers = new Map<string, Decal>()
  for (const side of Object.values(sides)) {
    for (const { layer } of side.plan.stack) layers.set(layer.id, layer)
    side.panel = panel(side.plan)
  }
  const next = { ...p, layers: p.layers.map((l) => layers.get(l.id) ?? l) }
  const after = report(next, sides)
  return after.score > before.score ||
    (after.score === before.score && after.issues.length < before.issues.length)
    ? next
    : p
}
