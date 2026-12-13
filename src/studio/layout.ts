import { planningGuide, seamScore, rangeCoverage, layerPoint, type Guide } from '../engine/guides'
import { assetById, gameLabels, heroes } from '../data/library'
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
    flipX: mirror && !(readable && layer.kind === 'text') ? !layer.flipX : layer.flipX,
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
) {
  let best = original,
    minimum = Infinity
  for (const d of candidates) {
    const f = a ? focusBox(a, d) : d
    const seam = seamScore(g, layerBounds(f))
    const paint = coverage(g, f)
    const score =
      (paint < 0.88 || seam > 0.14 ? 3.8 : 0) +
      (1 - paint) * 17 +
      seam * (a ? 2.6 : 1.25) +
      Math.max(0, seam - 0.075) * 5.4 +
      obstacles.reduce((sum, l) => sum + collision(f, l) * 95, 0) +
      Math.abs(d.x - original.x) * 2.84 +
      Math.abs(d.y - original.y) * 0.9 +
      Math.abs(1 - d.width / original.width) * 0.4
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
  for (const dx of [0, -0.022, 0.022, -0.045, 0.045, -0.08, 0.08, -0.12, 0.12])
    for (const dy of [0, 0.035, -0.035, 0.075, -0.075]) {
      const d = { ...original, x: original.x + dx, y: original.y + dy }
      const pt = focusBox(asset, d)
      if (pt.x > 0.29 && pt.x < 0.71 && pt.y > 0.23 && pt.y < 0.72) variants.push(d)
    }
  // When the illustration is tall, its center can be far below the eyes.
  // Also solve from the desired eye position, allowing a little scale reduction.
  const best = bestCandidate(g, original, obstacles, variants, asset)
  const focus = focusBox(asset, best)
  if (
    coverage(g, focus) > 0.963 &&
    seamScore(g, layerBounds(focus)) < 0.06 &&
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
  if (coverage(g, target) > 0.9 && seamScore(g, layerBounds(target)) <= 0.135) return fitted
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
function fitWord(g: Guide | undefined, word: Decal, obstacles: Decal[], options: number[][]) {
  const candidates = options.flatMap(([x, y]) =>
    [1, 0.88, 0.75].map((k) => ({ ...word, x, y, width: word.width * k })),
  )
  const best = bestCandidate(g, word, obstacles, candidates)
  if (
    coverage(g, best) > 0.96 &&
    seamScore(g, layerBounds(best)) < 0.06 &&
    !obstacles.some((l) => collision(best, l) > 0.0003)
  )
    return best
  for (let x = 0.29; x < 0.725; x += 0.023)
    for (const y of [0.36, 0.425, 0.49, 0.565, 0.64, 0.705]) {
      for (const k of [1, 0.85, 0.73, 0.64, 0.56, 0.49])
        candidates.push({ ...word, x, y, width: word.width * k })
    }
  const fitted = bestCandidate(g, word, obstacles, candidates)
  if (coverage(g, fitted) > 0.9 && seamScore(g, layerBounds(fitted)) <= 0.135) return fitted
  for (let x = 0.245; x < 0.772; x += 0.017)
    for (let y = 0.276; y < 0.797; y += 0.029)
      for (const k of [1, 0.82, 0.68, 0.56, 0.49]) candidates.push({ ...word, x, y, width: word.width * k })
  return bestCandidate(g, word, obstacles, candidates)
}
// Keep vehicle fitting independent of the route through the car picker. A
// narrow panel may force smaller type, but it must not redefine the template.
export function refitVehicle(p: Project, carId: string) {
  if (!p.settings.avoid || carId === p.carId) return p.layers
  function fitFromOrigin(layer: Decal, fit: (base: Decal) => Decal): Decal {
    const { fitOrigin, ...current } = layer
    const { x, y, width } = fitOrigin ?? layer
    const originalCar = fitOrigin?.carId ?? p.carId
    const base = { ...current, x, y, width }
    if (originalCar === carId) return base
    return { ...fit(base), fitOrigin: { carId: originalCar, x, y, width } }
  }
  const fixed = p.layers.filter((l) => l.visible && (l.locked || !l.generated) && l.kind !== 'pattern')
  const layers = p.layers.map((l) => {
    if (!l.generated || l.locked || !isSide(l.face) || !(l.assetId === p.hero || l.slot === 'main'))
      return l
    const a = assetById(l.assetId, p)
    return a ? fitFromOrigin(l, (base) => fitCharacter(a, base, carId, fixed, p.zones)) : l
  })
  return layers.map((l) => {
    if (!l.generated || l.locked || !isSide(l.face) || l.kind !== 'text') return l
    const g = planningGuide(carId, l.face, p.zones)
    if (!g) return fitFromOrigin(l, (base) => base)
    const from = layers.find((h) => h.face === l.face && (h.slot === 'main' || h.assetId === p.hero))
    const a = from && assetById(from.assetId, p)
    const obstacles = from && a ? [...fixed, focusBox(a, from)] : fixed
    return fitFromOrigin(l, (base) => {
      const options = [[base.x, base.y]]
      // Prefer a small translation to shrinking the word across a door seam.
      for (const dx of [-0.018, 0.018, -0.039, 0.039, -0.062, 0.062]) {
        for (const dy of [0, -0.042, 0.042, -0.085]) options.push([base.x + dx, base.y + dy])
      }
      return fitWord(g, base, obstacles, options)
    })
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
    add(motif(kit?.pattern ?? (mode === 'sprint' ? 'shards' : 'ribbon'), start, 0.5, 0.5, 1), 'background')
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
      for (const [index, [x, y, w, r]] of choices.entries()) {
        if (index === 3 && mode === 'sprint') continue
        const element = kit?.stickers[index] ?? flair
        const emblem = assetById(element)
        const mark = element === asset.motif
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
          l = bestCandidate(
            g,
            l,
            occupied,
            offsets.map(([dx, dy]) => ({ ...l, x: x + dx, y: y + dy })),
          )
          if (coverage(g, l) < 0.47) continue
        }
        if (avoid && occupied.some((d) => collision(l, d) > 0.0005)) continue
        if (!kit && index === 2 && avoid && asset.id === 'lily') continue
        add(l, 'accent-' + index)
        occupied.push(l)
      }
      if (!kit && mode === 'sprint') add(motif('bolt', start, 0.793, 0.49, 0.303, -25), 'bolt')
      if (side) {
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
  settings = { ...settings, kit: settings.kit ?? 'auto' }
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
export function projectTemplate(blank = false): Project {
  return {
    version: 1,
    name: blank ? '未命名设计' : '莉莉 · 白夜花信',
    carId: 'model3',
    hero: blank ? '' : heroes[0].id,
    paint: { ...initialPaint },
    scene: newScene('studio'),
    layers: blank ? [] : createLayout(heroes[0], defaults),
    settings: { ...defaults },
    uploads: [],
    cars: [],
  }
}
