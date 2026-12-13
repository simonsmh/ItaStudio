import { blocksFocus } from '../engine/openings'
import { editionById, readablePatterns, type StudioEdition } from '../editions'
import { planningGuide, seamScore, rangeCoverage, layerPoint, type Guide } from '../engine/guides'
import { assetById, gameLabels } from '../data/library'
import { newScene } from '../data/scenes'
import {
  clamp,
  isSide,
  printRatios,
  uid,
  type Asset,
  type Zone,
  type Decal,
  type Face,
  type Layout,
  type Paint,
  type Project,
  type Settings,
  type SurfacePoint,
} from './types'
import { recommendations } from './colors'
import {
  atelierAccents,
  atelierCandidates,
  atelierPanel,
  numberPlate,
  readableAtelier,
} from '../data/motifs/atelier/catalog'
import { matchMotifs, motifKits } from '../data/motifs'

// Old projects keep the exact Lily preset until their owner chooses a new kit.
export function designKit(asset: Asset, settings: Pick<Settings, 'kit'>) {
  if (settings.kit === 'classic') return
  if (settings.kit && settings.kit !== 'auto') {
    const kit = motifKits.find((entry) => entry.id === settings.kit)
    if (kit) return kit
  }
  if (asset.id === 'lily' && !settings.kit) return
  return matchMotifs(asset)
}

export const initialPaint: Paint = {
  base: '#f8f6ff',
  primary: '#6a21d3',
  accent: '#e540cb',
  line: '#ffcb6d',
  coat: 0.86,
  metal: 0.17,
  finish: 'gloss',
}
export const defaults: Settings = {
  mode: 'sprint',
  scheme: 'analogous',
  mirror: true,
  decoration: true,
  recolor: true,
  avoid: true,
}
export function makeLayer(values: Partial<Decal>): Decal {
  return {
    id: uid(),
    kind: 'image',
    name: '图层',
    assetId: '',
    face: 'left',
    x: 0.5,
    y: 0.5,
    width: 0.25,
    ratio: 1,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    visible: true,
    locked: false,
    generated: false,
    ...values,
  }
}
export function imageDecal(asset: Asset, point: SurfacePoint, scale?: number) {
  const ratio = asset.width / asset.height
  const naturalSize =
    asset.type === 'sticker'
      ? 0.095
      : asset.type === 'pattern'
        ? 0.38
        : asset.type === 'hero'
          ? 0.245
          : 0.22
  const maxSize = (0.77 * ratio) / printRatios[point.face]
  return makeLayer({
    kind: asset.type === 'pattern' ? 'pattern' : 'image',
    name: asset.name,
    assetId: asset.id,
    ...point,
    // Keep even narrow imported stripes inside the editable project format.
    width: scale ?? Math.max(0.001, Math.min(maxSize, naturalSize * (isSide(point.face) ? 1 : 2))),
    ratio,
  })
}
export function textDecal(text: string, face: Face, params: Partial<Decal> = {}) {
  const units = Array.from(text).reduce((n, c) => n + (/[\u3000-\u9fff]/.test(c) ? 1 : 0.64), 0)
  return makeLayer({
    kind: 'text',
    name: text,
    text,
    face,
    x: 0.49,
    y: 0.54,
    ratio: clamp(units, 0.75, 32),
    width: Math.min(0.16 + 0.014 * units, 0.43),
    font: 'sans',
    color: '#ffffff',
    stroke: '#141023',
    outline: 0,
    spacing: 0,
    ...params,
  })
}
// Coordinates run left to right when viewed straight on. Never reverse the lettering on a mirrored side.
export function transfer(layer: Decal, face: Face, mirror = true, readable = true): Decal {
  return {
    ...layer,
    id: uid(),
    face,
    x: mirror ? 1 - layer.x : layer.x,
    rotation: mirror ? -layer.rotation : layer.rotation,
    flipX:
      mirror &&
      !(
        readable &&
        (layer.kind === 'text' || readableAtelier.has(layer.assetId) || readablePatterns.has(layer.assetId))
      )
        ? !layer.flipX
        : layer.flipX,
  }
}
export function layerBounds(l: Decal) {
  const ratio = printRatios[l.face],
    a = (l.rotation * Math.PI) / 180
  const w = l.width,
    h = w / l.ratio,
    cs = Math.abs(Math.cos(a)),
    sn = Math.abs(Math.sin(a))
  const dx = (w * cs + h * sn) / 2,
    dy = ((h * cs + w * sn) * ratio) / 2
  return { x0: l.x - dx, y0: l.y - dy, x1: l.x + dx, y1: l.y + dy }
}
function collision(a: Decal, b: Decal) {
  if (a.face !== b.face || !b.visible) return 0
  const A = layerBounds(a),
    B = layerBounds(b)
  const w = Math.max(0, Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) + 0.01)
  const h = Math.max(0, Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0) + 0.03)
  return w * h
}
export function placeFree(layer: Decal, obstacles: Decal[], options: number[][]) {
  const scores = options.map(([x, y]) => {
    const l = { ...layer, x, y }
    const overlap = obstacles.reduce((sum, b) => sum + collision(l, b), 0)
    return { l, overlap }
  })
  return scores.sort((a, b) => a.overlap - b.overlap)[0].l
}
// Car-relative safe zones avoid wheels and the window sill. The material mask in the
// renderer is authoritative for the exact vehicle, including lamps and plate recesses.
export function character(asset: Asset, mode: Layout, face: Face = 'left') {
  const close = asset.variant === 'illustration'
  const [fx, fy, fw] = asset.focus ?? [0.5, 0.5, 0.4]
  const eyePositions = { sprint: 0.589, flow: 0.485, clean: 0.549 }
  const side = isSide(face)
  const ratio = asset.width / asset.height
  let w: number
  if (close) w = ({ sprint: 0.935, flow: 0.91, clean: 0.67 }[mode] * ratio) / printRatios[face]
  else if (asset.type === 'custom' && !asset.focus) w = Math.min(0.48, (0.74 * ratio) / printRatios[face])
  else
    w =
      Math.min(0.58, Math.max(0.21, 0.116 / fw), (1.85 * ratio) / printRatios[face]) *
      (mode === 'clean' ? 0.7 : 1)
  if (!side) w = Math.min(w, 0.86)
  const dx = clamp((0.5 - fx) * w, -0.2, 0.2)
  const dy = clamp(((0.5 - fy) * w * printRatios[face]) / ratio, -0.35, 0.55)
  let x = (side ? eyePositions[mode] : 0.5) + dx
  const y = clamp((side ? (close ? 0.448 : 0.365) : 0.476) + dy, 0.12, 0.93)
  const right = face === 'right'
  if (right) x = 1 - x
  return { ...imageDecal(asset, { face, x, y }, w), flipX: right, generated: true, slot: 'main' }
}
// Optimize the focal area of an illustration, rather than treating transparent margins
// and wide decorative hair as a solid obstacle. Scores are sampled on the actual body.
export function focusBox(asset: Asset, d: Decal): Decal {
  const [fx, fy, fw] = asset.focus ?? [0.5, 0.5, 0.8]
  const at = layerPoint(d, d.flipX ? 1 - fx : fx, d.flipY ? 1 - fy : fy)
  const width = clamp(fw * d.width * (asset.variant === 'illustration' ? 0.75 : 0.8), 0.05, 0.155)
  return { ...d, ...at, width, ratio: 1.32 }
}
// For tall artwork (e.g. Si), the image centre can be below the door.
// Solve the image origin from a requested position of the portrait's eyes,
// accounting for the physical aspect ratio, mirrors and rotation.
export function pivotTransform(a: Asset, old: Decal, patch: Partial<Decal>) {
  if (old.kind !== 'image' || !a.focus) throw Error('请先给这张图片标记人物焦点')
  const current = focusBox(a, old)
  const offset = focusBox(a, { ...old, ...patch, x: 0, y: 0 })
  const x = (patch.x ?? current.x) - offset.x
  const y = (patch.y ?? current.y) - offset.y
  if (x < -1 || x > 2 || y < -2 || y > 3)
    throw Error('此变换会将图片中心移出可编辑范围，请减小宽度或旋转角度')
  return { ...patch, x, y }
}
// The eye line can be strongly tilted within an illustration. Sample both
// pupils after rotation and flipping, including the local depth curvature.
// A painted handle may not be a hole, yet still distort an eye in projection.
export function eyeRelief(g: Guide | undefined, a: Asset, d: Decal) {
  if (!a.eyes || !g || !isSide(d.face)) return 0
  const { w, h, data } = g
  const radius = clamp(Math.round((a.focus?.[2] ?? 0.3) * d.width * w * 0.093), 4, 20)
  let worst = 0
  for (const [u, v] of a.eyes) {
    const point = layerPoint(d, d.flipX ? 1 - u : u, d.flipY ? 1 - v : v)
    const x = Math.floor(point.x * w),
      y = Math.floor(point.y * h)
    if (x - radius < 4 || y - radius < 4 || x + radius >= w - 4 || y + radius >= h - 4) return 1
    let sum = 0
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const k = (y + Math.round(j * radius * 0.5)) * w + x + Math.round(i * radius * 0.5)
        if (!data[k]) return 1
        const bend = Math.max(
          Math.abs(data[k - 4] + data[k + 4] - 2 * data[k]),
          Math.abs(data[k - w * 4] + data[k + w * 4] - 2 * data[k]),
        )
        sum += Math.min(4, Math.max(0, bend - 1))
      }
    worst = Math.max(worst, Math.min(1, sum / 22))
  }
  return worst
}
function coverage(g: Guide | undefined, d: Decal) {
  if (!g) return 1
  const b = layerBounds(d)
  return rangeCoverage(g, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0)
}
function bestCandidate(
  g: Guide | undefined,
  original: Decal,
  obstacles: Decal[],
  candidates: Decal[],
  a?: Asset,
  linkedScore?: (candidate: Decal) => number,
) {
  let best = original,
    minimum = Infinity
  for (const d of candidates) {
    const f = a ? focusBox(a, d) : d
    const bounds = layerBounds(f)
    const seam = seamScore(g, bounds)
    const relief = a ? eyeRelief(g, a, d) : 0
    const trim = (!!a || d.kind === 'text') && blocksFocus(g, bounds, !!a)
    const paint = coverage(g, f)
    const score =
      (paint < 0.88 || seam > 0.14 || trim ? 3.8 : 0) +
      (trim ? 1.5 : 0) +
      relief * 1.8 +
      (a?.contain ? (1 - coverage(g, d)) * 6 : 0) +
      (linkedScore?.(d) ?? 0) +
      (1 - paint) * 17 +
      seam * (a ? 2.6 : 1.25) +
      Math.max(0, seam - 0.075) * 5.4 +
      obstacles.reduce((sum, l) => sum + collision(f, l) * 95, 0) +
      Math.abs(d.x - original.x) * 2.84 +
      Math.abs(d.y - original.y) * 0.9 +
      Math.abs(1 - d.width / original.width) * (a?.contain ? 0.8 : 0.4)
    if (score < minimum) {
      minimum = score
      best = d
    }
  }
  return best
}
export function fitCharacter(
  asset: Asset,
  original: Decal,
  carId: string,
  obstacles: Decal[] = [],
  zones?: Zone[],
  mode: 'normal' | 'mirror' | 'opposite' = 'normal',
) {
  const g = planningGuide(carId, original.face, zones, mode)
  if (!isSide(original.face) || (!g && !obstacles.length)) return original
  const variants: Decal[] = []
  const shifts = [0, -0.022, 0.022, -0.045, 0.045, -0.08, 0.08, -0.12, 0.12]
  for (const dx of shifts)
    for (const dy of [0, 0.035, -0.035, 0.075, -0.075]) {
      const d = { ...original, x: original.x + dx, y: original.y + dy }
      const pt = focusBox(asset, d)
      if (pt.x > 0.29 && pt.x < 0.71 && pt.y > 0.23 && pt.y < 0.72) variants.push(d)
    }
  if (asset.contain && g) {
    // Fast area queries reject cut-off silhouettes before checking the
    // detailed body seams, window masks, handles and face clearance.
    for (const k of [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44])
      for (const dx of shifts)
        for (let i = -6; i <= 5; i++) {
          const d = {
            ...original,
            width: original.width * k,
            x: original.x + dx,
            y: original.y + i * 0.028,
          }
          if (coverage(g, d) > 0.95) variants.push(d)
        }
  }
  // When the illustration is tall, its center can be far below the eyes.
  // Also solve from the desired eye position, allowing a little scale reduction.
  const best = bestCandidate(g, original, obstacles, variants, asset)
  const focus = focusBox(asset, best)
  if (
    (!asset.contain || coverage(g, best) > 0.94) &&
    coverage(g, focus) > 0.963 &&
    seamScore(g, layerBounds(focus)) < 0.06 &&
    !blocksFocus(g, layerBounds(focus), true) &&
    eyeRelief(g, asset, best) < 0.45 &&
    !obstacles.some((l) => collision(focus, l) > 0.00035)
  )
    return best
  for (const k of [1, 0.9, 0.78]) {
    const raw = { ...original, width: original.width * k }
    const f = focusBox(asset, raw)
    for (const x of [0.39, 0.43, 0.465, 0.504, 0.556, 0.585, 0.61, 0.65])
      for (const y of [0.34, 0.39, 0.44, 0.49, 0.54, 0.59]) {
        variants.push({ ...raw, x: raw.x + x - f.x, y: clamp(raw.y + y - f.y, 0.03, 0.994) })
      }
  }
  const fitted = bestCandidate(g, original, obstacles, variants, asset)
  const target = focusBox(asset, fitted)
  if (
    (!asset.contain || coverage(g, fitted) > 0.94) &&
    coverage(g, target) > 0.9 &&
    seamScore(g, layerBounds(target)) <= 0.135 &&
    !blocksFocus(g, layerBounds(target), true) &&
    eyeRelief(g, asset, fitted) < 0.65
  )
    return fitted
  // Narrow side trim or a divided truck door may require a smaller portrait
  // and a finer vertical step. Only pay for this search on a difficult panel.
  for (const k of [1, 0.88, 0.75, 0.65, 0.55, 0.46]) {
    const raw = { ...original, width: original.width * k }
    const f = focusBox(asset, raw)
    for (let i = 0; i <= 17; i++)
      for (let j = 0; j <= 17; j++) {
        variants.push({
          ...raw,
          x: raw.x + 0.32 + i * 0.021 - f.x,
          y: clamp(raw.y + 0.25 + j * 0.027 - f.y, 0.03, 0.994),
        })
      }
  }
  return bestCandidate(g, original, obstacles, variants, asset)
}
function followAnchor(layer: Decal, from: Decal, to: Decal): Decal {
  const scale = to.width / from.width
  return {
    ...layer,
    width: layer.width * scale,
    x: to.x + (layer.x - from.x) * scale,
    y: to.y + (layer.y - from.y) * scale,
  }
}

function fitWord(
  g: Guide | undefined,
  word: Decal,
  obstacles: Decal[],
  options: number[][],
  linked: Decal[] = [],
) {
  // Score the actual companions separately. Fitting one large bounding box
  // would treat the negative space around a badge as printable lettering.
  const linkedScore = !linked.length
    ? undefined
    : (next: Decal) => {
        let score = 0
        for (const source of linked) {
          const part = followAnchor(source, word, next)
          const bounds = layerBounds(part)
          const paint = coverage(g, part)
          const label = source.kind === 'text' || readablePatterns.has(source.assetId)
          const crease = label ? seamScore(g, bounds) : 0
          const obstruction = label && blocksFocus(g, bounds, false)
          if (paint < 0.88 || crease > 0.14 || obstruction) score += label ? 6 : 0.5
          score += (1 - paint) * (label ? 4 : 1) + crease
          if (label) score += obstacles.reduce((n, l) => n + collision(part, l) * 35, 0)
        }
        return score
      }
  // An ideograph can be narrower than the next scale step on a divided
  // door. Try the exact legibility limit before accepting smaller lettering.
  const legible = linkedScore ? Math.min(word.width, 0.064, Math.max(0.041, word.width * 0.64)) : 0
  const choose = (sample: Decal[]) => {
    const score = linkedScore && ((d: Decal) => linkedScore(d) + Math.max(0, legible - d.width) * 120)
    return bestCandidate(g, word, obstacles, sample, undefined, score)
  }
  const candidates = options.flatMap(([x, y]) =>
    [1, 0.88, 0.75].map((k) => ({ ...word, x, y, width: word.width * k })),
  )
  const best = choose(candidates)
  if (
    best.width >= legible &&
    (linkedScore?.(best) ?? 0) < 0.3 &&
    coverage(g, best) > 0.96 &&
    seamScore(g, layerBounds(best)) < 0.06 &&
    !blocksFocus(g, layerBounds(best), false) &&
    !obstacles.some((l) => collision(best, l) > 0.0003)
  )
    return best
  for (let x = 0.29; x < 0.725; x += 0.023)
    for (const y of [0.36, 0.425, 0.49, 0.565, 0.64, 0.705]) {
      for (const k of [1, 0.85, 0.73, 0.64, 0.56, 0.49])
        candidates.push({ ...word, x, y, width: word.width * k })
    }
  let fitted = choose(candidates)
  if (fitted.width < legible) {
    for (const dx of [0, -0.006, 0.006, -0.012, 0.012])
      for (const dy of [0, -0.01, 0.01, -0.02, 0.02])
        candidates.push({ ...fitted, x: fitted.x + dx, y: fitted.y + dy, width: legible })
    fitted = choose(candidates)
  }
  if (
    fitted.width >= legible &&
    (linkedScore?.(fitted) ?? 0) < 0.5 &&
    coverage(g, fitted) > 0.9 &&
    seamScore(g, layerBounds(fitted)) <= 0.135 &&
    !blocksFocus(g, layerBounds(fitted), false)
  )
    return fitted
  for (let x = 0.245; x < 0.772; x += 0.017)
    for (let y = 0.276; y < 0.797; y += 0.029)
      for (const k of [1, 0.82, 0.68, 0.56, 0.49]) candidates.push({ ...word, x, y, width: word.width * k })
  return choose(candidates)
}
// A plate recess, a vent, or an unpainted inset can change location across
// vehicles. Move the signature with its badge, and solve for a second
// portrait's eye position instead of the center of its transparent artwork.
function fitPanel(g: Guide | undefined, base: Decal, linked: Decal[], asset?: Asset) {
  if (!g) return base
  const focus = (l: Decal) => (asset ? focusBox(asset, l) : l)
  let best = base,
    min = Infinity
  function score(d: Decal) {
    const visible = coverage(g, focus(d))
    const cost =
      (visible < 0.88 ? 12 : 0) +
      (1 - visible) * 5 +
      Math.abs(d.x - base.x) * 4 +
      Math.abs(d.y - base.y) * 1.3 +
      (1 - d.width / base.width) * 0.85
    if (cost >= min) return
    let total = cost
    if (base.slot?.endsWith('-crest')) {
      // A thin horizontal recess can remove the race number even if the rest
      // of the team crest is visible. Weight its central glyph separately.
      const core = coverage(g, { ...d, width: d.width * 0.3, ratio: (d.ratio * 0.3) / 0.72 })
      total += (core < 0.92 ? 12 : 0) + (1 - core) * 4
    }
    for (const item of linked) {
      const ratio = coverage(g, followAnchor(item, base, d))
      total += (ratio < 0.86 ? 2 : 0) + (1 - ratio) * 1.8
    }
    if (total < min) {
      min = total
      best = d
    }
  }
  score(base)
  if (min < 0.08) return base
  for (const k of [1, 0.88, 0.73, 0.61, 0.49, 0.38, 0.32, 0.28, 0.24, 0.2, 0.16]) {
    if (k < 0.38 && (min < 12 || !base.slot?.endsWith('-crest'))) break
    const scaled = { ...base, width: base.width * k }
    const f = focus(scaled)
    for (let j = 1; j < 49; j++) {
      const y = j / 50
      for (let i = 0; i < 25; i++) {
        const x = i === 0 ? f.x : 0.5 + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.034
        score({ ...scaled, x: scaled.x + x - f.x, y: scaled.y + y - f.y })
      }
    }
  }
  return best
}

// Keep vehicle fitting independent of the route through the car picker. A
// narrow panel may force smaller type, but it must not redefine the template.
export function refitVehicle(p: Project, carId: string, force = false) {
  if (!p.settings.avoid || (!force && carId === p.carId)) return p.layers
  function fitFromOrigin(layer: Decal, fit: (base: Decal) => Decal): Decal {
    const { fitOrigin, ...current } = layer
    const { x, y, width } = fitOrigin ?? layer
    const originalCar = fitOrigin?.carId ?? p.carId
    const base = { ...current, x, y, width }
    if (originalCar === carId) return force ? fit(base) : base
    return { ...fit(base), fitOrigin: { carId: originalCar, x, y, width } }
  }
  const origin = (l: Decal) =>
    l.fitOrigin ? { ...l, x: l.fitOrigin.x, y: l.fitOrigin.y, width: l.fitOrigin.width } : l
  const home = (l: Decal) => l.fitOrigin?.carId ?? p.carId
  const movable = (l: Decal) => l.generated && !l.locked && !l.edited && !l.group
  const groups = new Map<string, Decal[]>()
  const anchors = new Map<string, Decal>()
  if (p.settings.edition || p.layers.some((l) => l.generated && l.slot?.startsWith('concept-'))) {
    for (const item of p.layers) {
      if (!movable(item) || !/^(main|title|signature)-/.test(item.slot ?? '')) continue
      const slot = item.slot!.split('-')[0]
      // A locked or independently repositioned element keeps its own origin.
      const anchor = p.layers.find((l) => l.slot === slot && l.face === item.face && movable(l))
      if (!anchor || home(anchor) !== home(item)) continue
      anchors.set(item.id, anchor)
      const group = groups.get(anchor.id) ?? []
      group.push(origin(item))
      groups.set(anchor.id, group)
    }
  }
  const fixed = p.layers.filter((l) => l.visible && !movable(l) && l.kind !== 'pattern')
  const layers = p.layers.map((l) => {
    if (!movable(l) || anchors.has(l.id)) return l
    if (!isSide(l.face)) {
      if (!p.settings.edition) return l
      const source = assetById(l.assetId, p)
      const portrait = source?.type === 'hero' ? source : undefined
      if (!portrait && l.kind !== 'text' && !l.slot?.endsWith('-crest')) return l
      const g = planningGuide(carId, l.face, p.zones)
      return fitFromOrigin(l, (base) => fitPanel(g, base, groups.get(l.id) ?? [], portrait))
    }
    if (!(l.assetId === p.hero || l.slot === 'main')) return l
    const a = assetById(l.assetId, p)
    return a ? fitFromOrigin(l, (base) => fitCharacter(a, base, carId, fixed, p.zones)) : l
  })
  const ready = layers.map((l) => {
    if (!movable(l) || !isSide(l.face) || l.kind !== 'text' || anchors.has(l.id)) return l
    const g = planningGuide(carId, l.face, p.zones)
    if (!g) return fitFromOrigin(l, (base) => base)
    const from = layers.find((h) => h.face === l.face && (h.slot === 'main' || h.assetId === p.hero))
    const a = from && assetById(from.assetId, p)
    const obstacles = from && a ? [...fixed, focusBox(a, from)] : fixed
    if (p.settings.edition && from && a?.variant === 'illustration') {
      const face = focusBox(a, from)
      const square = from.ratio <= 1.05
      const rim = groups
        .get(from.id)
        ?.find((part) => part.slot === 'main-rim' && part.ratio <= 1.25 && part.width < 0.38)
      if (rim) obstacles.push(followAnchor(rim, origin(from), from))
      else
        obstacles.push({
          ...face,
          x: square ? from.x : face.x,
          width: square ? from.width * 0.88 : face.width * 1.25,
          ratio: 1.18,
        })
    }
    return fitFromOrigin(l, (base) => {
      const options = [[base.x, base.y]]
      // Prefer a small translation to shrinking the word across a door seam.
      for (const dx of [-0.018, 0.018, -0.039, 0.039, -0.062, 0.062]) {
        for (const dy of [0, -0.042, 0.042, -0.085]) options.push([base.x + dx, base.y + dy])
      }
      return fitWord(g, base, obstacles, options, groups.get(l.id))
    })
  })
  if (!anchors.size) return ready
  return ready.map((l) => {
    const anchor = anchors.get(l.id)
    if (!anchor) return l
    const destination = ready.find((item) => item.id === anchor.id)!
    return fitFromOrigin(l, (base) => followAnchor(base, origin(anchor), destination))
  })
}
export function safeAnchor(
  carId: string,
  input: SurfacePoint,
  width = 0.076,
  ratio = 1,
  zones?: Zone[],
): SurfacePoint {
  const g = planningGuide(carId, input.face, zones)
  if (!g) return input
  const d = makeLayer({ ...input, width, ratio })
  const options: Decal[] = [d]
  for (let y = 0.1; y < 0.96; y += 0.045)
    for (let x = 0.08; x < 0.96; x += 0.045) options.push({ ...d, x, y })
  const { face, x, y } = bestCandidate(g, d, [], options)
  return { face, x, y }
}
// A manually positioned illustration is already the visual anchor. Reuse it
// and lay out the title and small motifs around its focus instead of stamping a
// second copy. Slot IDs also keep locked generated elements in their own stack.
function templateSlot(d: Decal, p: Project) {
  if (!d.generated) return undefined
  if (d.slot) return d.slot
  if (d.kind === 'text') return 'title'
  if (d.assetId === p.hero) return 'main'
  if (['shards', 'ribbon'].includes(d.assetId)) return 'background'
  if (d.assetId === 'bolt') return 'bolt'
  if (d.face === 'hood') return d.assetId === 'crown' ? 'crest' : 'hood-flower'
  if (d.face === 'rear') return d.x > 0.5 ? 'rear-right' : 'rear-left'
  const u = d.face === 'left' ? d.x : 1 - d.x
  return 'accent-' + (u < 0.2 ? 0 : u > 0.78 && d.y < 0.42 ? 1 : u > 0.57 ? 2 : 3)
}
export function suggestPlacement(p: Project, d: Decal) {
  const g = planningGuide(p.carId, d.face, p.zones)
  const obstacles = p.layers
    .filter((l) => l.visible && l.kind !== 'pattern' && l.face === d.face)
    .map((l) => {
      const a = assetById(l.assetId, p)
      return a?.type === 'hero' ? focusBox(a, l) : l
    })
  const choices = [d]
  for (let y = 0.15; y < 0.9; y += 0.07)
    for (let x = 0.1; x < 0.93; x += 0.037) choices.push({ ...d, x, y })
  return bestCandidate(g, d, obstacles, choices)
}
export function createLayout(
  asset: Asset,
  settings: Settings,
  existing: Decal[] = [],
  face: Face = 'left',
  carId = '',
  zones?: Zone[],
) {
  const { mode, avoid, decoration } = settings
  const kit = designKit(asset, settings)
  const result: Decal[] = []
  function add(d: Decal, slot: string) {
    result.push({ ...d, generated: true, slot })
  }
  function motif(id: string, surface: Face, x: number, y: number, width: number, rotation = 0) {
    return { ...imageDecal(assetById(id)!, { face: surface, x, y }, width), rotation }
  }
  const side = isSide(face)
  const start: Face = side ? 'left' : face
  const panel = atelierPanel(kit?.id, start)
  const manual = [...existing].reverse().find((l) => l.assetId === asset.id && l.face === face && l.visible)
  const anchor = manual && (manual.face === start ? manual : transfer(manual, start))
  const obstacles = existing
    .filter(
      (l) =>
        l !== manual &&
        l.kind !== 'pattern' &&
        l.visible &&
        (l.face === face || (settings.mirror && isSide(l.face))),
    )
    .map((l) => (l.face !== start ? transfer(l, start) : l))
  const sideMode = settings.mirror ? 'mirror' : face === 'right' ? 'opposite' : 'normal'
  const g = planningGuide(carId, start, zones, sideMode)
  const hero =
    anchor ??
    fitCharacter(asset, character(asset, mode, start), carId, avoid ? obstacles : [], zones, sideMode)
  const keyArea = focusBox(asset, hero)
  if (decoration && mode !== 'clean') {
    add(
      motif(panel ?? kit?.pattern ?? (mode === 'sprint' ? 'shards' : 'ribbon'), start, 0.5, 0.5, 1),
      'background',
    )
  }
  add(hero, 'main')
  if (decoration) {
    const offset = mode === 'flow' ? 0.666 : 0.37
    const title = asset.label ?? asset.name.split('.')[0].slice(0, 18)
    const word = textDecal(title, start, {
      x: offset,
      y: 0.64,
      font: 'race',
      width: clamp(title.length * 0.032, 0.132, 0.222),
      ratio: clamp(title.length * 0.56, 1.82, 4.1),
      rotation: -6,
      subtitle: gameLabels[asset.game] ?? 'ITA STUDIO',
      color: mode === 'clean' ? '#2a1b4b' : '#ffffff',
      outline: 2,
      stroke: '#261140',
    })
    const options = [
      [offset, 0.635],
      [0.369, 0.64],
      [0.661, 0.57],
      [0.397, 0.5],
      [0.69, 0.53],
      [0.355, 0.555],
      [0.364, 0.485],
      [0.647, 0.61],
      [0.535, 0.69],
    ]
    const line = avoid ? fitWord(g, word, [keyArea, ...obstacles], options) : word
    add(line, 'title')
    if (mode !== 'clean') {
      const flair = asset.id.startsWith('lily')
        ? 'flower'
        : asset.id.startsWith('yae') || asset.id.startsWith('raiden')
          ? 'sakura'
          : mode === 'flow'
            ? 'butterfly'
            : 'star'
      const choices = [
        [0.095, 0.678, 0.066, -18],
        [0.824, 0.198, 0.074, 15],
        [0.743, 0.765, 0.079, 21],
        [0.268, 0.247, 0.066, 18],
      ]
      const occupied = [...obstacles, line, keyArea]
      const accents = atelierAccents(kit?.id, start)
      for (const [index, [x, y, w, r]] of accents ?? choices.entries()) {
        if (!accents && index === 3 && mode === 'sprint') continue
        const element = kit?.stickers[index] ?? flair
        const emblem = assetById(element)
        const mark = element === asset.motif || element === numberPlate
        const size = emblem
          ? Math.min(
              w * Math.min(1.26, Math.sqrt(emblem.width / emblem.height)),
              Math.max(0.032, emblem.width / 4800),
            )
          : w
        let l = motif(element, start, x, y, kit ? size : w, mark ? 0 : r)
        if (avoid && g) {
          const offsets = [
            [0, 0],
            [-0.035, 0],
            [0.035, 0],
            [0, -0.106],
            [0, 0.097],
            [0.065, -0.084],
            [-0.065, -0.082],
            [0.048, 0.112],
            [-0.048, 0.11],
          ]
          // A missing stripe on the rim matters less than a gap across a digit.
          const numberRisk =
            element === numberPlate
              ? (d: Decal) => {
                  const core = { ...d, width: d.width * 0.69, ratio: 1.42 }
                  const bounds = layerBounds(core)
                  return coverage(g, core) < 0.9999 ||
                    seamScore(g, bounds) > 0.01 ||
                    blocksFocus(g, bounds, false)
                    ? 8
                    : 0
                }
              : undefined
          l = bestCandidate(
            g,
            l,
            occupied,
            accents ? atelierCandidates(l) : offsets.map(([dx, dy]) => ({ ...l, x: x + dx, y: y + dy })),
            undefined,
            numberRisk,
          )
          if (coverage(g, l) < (accents ? 0.9 : 0.47) || numberRisk?.(l)) continue
        }
        if (avoid && occupied.some((d) => collision(l, d) > 0.0005)) continue
        if (!kit && index === 2 && avoid && asset.id === 'lily') continue
        add(l, 'accent-' + index)
        occupied.push(l)
      }
      if (!kit && mode === 'sprint') add(motif('bolt', start, 0.793, 0.49, 0.303, -25), 'bolt')
      if (side && panel) {
        // Each print is authored for the actual panel aspect and can be
        // moved, hidden or locked independently after automatic placement.
        for (const surface of ['hood', 'roof', 'front', 'rear'] as const) {
          add(motif(atelierPanel(kit?.id, surface)!, surface, 0.5, 0.5, 1), 'atelier-' + surface)
        }
      } else if (side) {
        add(motif('crown', 'hood', 0.5, 0.52, 0.87), 'crest')
        const crest = kit?.stickers[1] ?? flair
        const badge = assetById(crest)!
        const crestWidth = kit ? clamp(badge.width / 1700, 0.085, 0.35) : 0.35
        add(motif(crest, 'hood', 0.5, 0.5, crestWidth, kit ? 0 : 15), 'hood-flower')
        add(motif('sprint', 'rear', 0.18, 0.35, 0.29, -12), 'rear-left')
        add({ ...motif('sprint', 'rear', 0.82, 0.35, 0.29, 12), flipX: true }, 'rear-right')
      }
    }
  }
  const sided = result.filter((l) => l.face === 'left')
  const flipped = sided.map((l) => transfer(l, 'right'))
  const layers = face === 'right' ? result.filter((l) => l.face !== 'left').concat(flipped) : result
  if (settings.mirror && side) layers.push(...(face === 'right' ? sided : flipped))
  return layers
}
export function applyLayout(
  p: Project,
  asset: Asset,
  settings: Settings,
  face: Face = 'left',
  colors?: string[],
) {
  settings = { ...settings, edition: undefined, kit: settings.kit ?? 'auto' }
  const existing = p.layers.filter(
    (l) => !l.generated || l.locked || (!settings.mirror && isSide(l.face) && l.face !== face),
  )
  const used = new Set<string>()
  const layers = createLayout(asset, settings, existing, face, p.carId, p.zones).map((next) => {
    let preserve = existing.find(
      (l) => l.face === next.face && l.locked && templateSlot(l, p) === next.slot,
    )
    if (!preserve && next.slot === 'main')
      preserve = [...existing]
        .reverse()
        .find((l) => l.visible && l.assetId === asset.id && l.face === next.face)
    if (!preserve) return next
    used.add(preserve.id)
    return preserve
  })
  const remaining = existing.filter((l) => !used.has(l.id))

  const customPalette =
    settings.kitColors &&
    settings.decoration &&
    settings.mode !== 'clean' &&
    designKit(asset, settings)?.palette
  const paint = customPalette
    ? { ...p.paint, primary: customPalette[0], accent: customPalette[1], line: customPalette[2] }
    : settings.recolor && colors?.length
      ? { ...p.paint, ...recommendations(colors[0], settings.scheme)[0] }
      : p.paint
  if (layers.length + remaining.length > 240) throw Error('自动排版后会超过 240 层，请先清理重复图层')
  return { ...p, settings, hero: asset.id, paint, layers: layers.concat(remaining) }
}
// A featured design is a stack of the same editable layers used elsewhere.
// Keep each part separate through fitting, undo, export and project reload.
export function applyEdition(p: Project, e: StudioEdition, full = false): Project {
  const character = assetById(e.hero)!
  const nextName = character.name + ' · ' + e.name
  const current = editionById(p.settings.edition)
  const standardName = current && p.name === assetById(current.hero)?.name + ' · ' + current.name
  const prior = full ? [] : p.layers.filter((l) => !l.generated || l.locked)
  const used = new Set<string>()
  const left: Decal[] = [],
    right: Decal[] = []
  let firstTitle = true,
    firstGround = true,
    ornaments = 0
  for (const [index, piece] of e.layers.entries()) {
    const { main, asset, part, text, face = 'left', readable, slot, ...geometry } = piece
    let d: Decal
    if (text) {
      d = textDecal(text, face, geometry)
    } else {
      const id = main ? e.artId : (asset ?? e.id + '-' + part)
      const src = assetById(id)
      if (!src) throw Error('缺少整车设计素材 ' + id)
      d = { ...imageDecal(src, { face, x: geometry.x, y: geometry.y }, geometry.width), ...geometry }
    }
    d.generated = true
    if (slot) d.slot = slot
    else if (main) d.slot = 'main'
    else if (text && face === 'left' && firstTitle) d.slot = 'title'
    else if (face === 'left' && part && firstGround && geometry.width >= 0.95) d.slot = 'background'
    else if (face === 'left' && (asset || part) && geometry.width < 0.25) d.slot = 'accent-' + ornaments++
    else d.slot = e.id + '-' + index
    if (d.slot === 'title') firstTitle = false
    if (d.slot === 'background') firstGround = false
    left.push(d)
    if (face === 'left') {
      const other = transfer(d, 'right')
      if (readable) other.flipX = d.flipX
      right.push(other)
    }
  }
  const layers = [...left, ...right].map((next) => {
    let keep = prior.find(
      (l) => l.face === next.face && l.locked && templateSlot(l, p) === next.slot && !used.has(l.id),
    )
    if (!keep && next.slot === 'main')
      keep = [...prior].reverse().find((l) => l.visible && l.assetId === e.artId && l.face === next.face)
    if (!keep) return next
    used.add(keep.id)
    return keep
  })
  layers.push(...prior.filter((l) => !used.has(l.id)))
  if (layers.length > 240) throw Error('套用后会超过 240 层，请先清理重复图层')
  const next: Project = {
    ...(full ? { ...projectTemplate(true), uploads: p.uploads, cars: p.cars, zones: p.zones } : p),
    hero: e.artId,
    name:
      full || standardName || p.name === '未命名设计' || p.name === '莉莉 · 白夜花信' ? nextName : p.name,
    paint: { ...e.paint },
    wheels: { ...e.wheels },
    settings: { ...defaults, kit: 'auto', edition: e.id, recolor: false, kitColors: true },
    layers,
  }
  if (p.cars.some((c) => c.id === next.carId && c.source)) next.wheels = p.wheels
  if (next.carId !== 'model3') next.layers = refitVehicle({ ...next, carId: 'model3' }, next.carId)
  else if (
    next.zones?.some((z) => z.carId === next.carId) ||
    next.focuses?.some((f) => f.assetId === e.artId)
  )
    next.layers = refitVehicle(next, next.carId, true)
  return next
}
export function projectTemplate(blank = false): Project {
  const p: Project = {
    version: 1,
    artRevision: 2,
    name: '未命名设计',
    carId: 'model3',
    hero: '',
    paint: { ...initialPaint },
    scene: newScene('studio'),
    layers: [],
    settings: { ...defaults },
    uploads: [],
    cars: [],
  }
  return blank ? p : applyEdition(p, editionById('ed-lily')!)
}
