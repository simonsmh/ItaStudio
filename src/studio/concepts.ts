import { assetById, carById, gameLabels } from '../data/library'
import { matchMotifs, motifKits, type MotifKit } from '../data/motifs'
import { hsl, mix, toHsl } from './colors'
import { Panel, portraitWidth, type Point } from './conceptFit'
import { focusBox } from './layout'
import {
  clamp,
  isSide,
  opposite,
  printRatios,
  type Asset,
  type Decal,
  type Face,
  type Paint,
  type Project,
  type UVSide,
  type WheelSpec,
} from './types'
import type { VectorSpec } from './vector'

export const conceptIds = ['circuit', 'gallery', 'asymmetric'] as const
export type ConceptId = (typeof conceptIds)[number]
export const conceptNames = { circuit: '赛道疾线', gallery: '留白画廊', asymmetric: '双面叙事' } as const

// The art director's palette is useful even for unlabelled uploads. Estimate a
// second hue from the costume, before trying a split complement or line accent.
function artDirection(a: Asset, id: ConceptId) {
  const theme = matchMotifs(a)
  const [P, A, L] = theme.palette
  const tones = (a.colors ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map(toHsl)
  const [h, s] =
    tones.find(([h, s, l]) => s > 0.21 && l > 0.16 && l < 0.76 && !(h < 44 && l > 0.58)) ?? toHsl(P)
  const [p] = toHsl(P)
  const family = Math.cos(((h - p) * Math.PI) / 180)
  const hue = family > 0.2 ? p : h
  const ink = mix('#10121d', hsl(hue, 0.58, 0.135), 0.58)
  const paper = mix('#fffaf0', hsl(hue, 0.43, 0.945), 0.35)
  const vivid = hsl(hue, clamp(s * 1.25, 0.58, 0.94), 0.54)
  const near = hsl(hue - 24, 0.49, 0.55)
  const bright = mix(hsl(hue + 161, 0.94, 0.57), L, 0.16)
  let paint: Paint, wheels: WheelSpec, key: string
  if (id === 'circuit') {
    key = 'at-vitesse'
    paint = {
      base: paper,
      primary: mix(ink, vivid, 0.27),
      accent: bright,
      line: mix(paper, L, 0.42),
      coat: 0.94,
      metal: 0.38,
      paintEffect: 'metallic',
      finish: 'gloss',
    }
    wheels = { style: 'split', color: mix(ink, '#a6a7ac', 0.33), finish: 'polished' }
  } else if (id === 'gallery') {
    key = ['opera', 'velvet', 'alloy'].includes(theme.id)
      ? 'at-metropolis'
      : ['abyss', 'maple', 'jade', 'tide', 'dawn', 'gilded'].includes(theme.id)
        ? 'at-estuary'
        : ['mint', 'garden', 'frost', 'alpine', 'lab'].includes(theme.id)
          ? 'at-herbarium'
          : 'at-iris'
    paint = {
      base: paper,
      primary: mix(ink, vivid, 0.34),
      accent: mix(near, P, 0.32),
      line: mix('#dca565', paper, 0.19),
      coat: 0.7,
      metal: 0.21,
      paintEffect: 'pearl',
      finish: 'satin',
    }
    wheels = { style: 'mesh', color: mix('#d2bb9f', paper, 0.25), finish: 'satin' }
  } else {
    key = ['pulse', 'rush', 'club', 'blaze', 'redline', 'flame'].includes(theme.id)
      ? 'at-aerosol'
      : ['atlas', 'mirage', 'eclipse', 'dusk', 'bloom'].includes(theme.id)
        ? 'at-transit'
        : 'at-vectoring'
    paint = {
      base: mix(ink, vivid, 0.095),
      primary: mix(vivid, P, 0.29),
      accent: mix(bright, A, 0.15),
      line: mix(paper, vivid, 0.23),
      coat: 0.89,
      metal: 0.59,
      paintEffect: 'chameleon',
      finish: 'gloss',
    }
    wheels = { style: 'five', color: mix('#bbbfd2', vivid, 0.26), finish: 'polished' }
  }
  const kit = motifKits.find((k) => k.id === key) ?? theme
  return { theme, kit, paint, wheels, ink, paper, vivid }
}

function layer(face: Face, values: Partial<Decal>): Decal {
  return {
    id: '',
    name: '图层',
    kind: 'image',
    assetId: '',
    face,
    x: 0.5,
    y: 0.5,
    width: 1,
    ratio: 1,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    visible: true,
    locked: false,
    generated: true,
    ...values,
  }
}
function image(a: Asset, face: Face, width: number) {
  return layer(face, {
    kind: a.type === 'pattern' ? 'pattern' : 'image',
    assetId: a.id,
    name: a.name,
    width,
    ratio: a.width / a.height,
  })
}
function polygon(fill: string, points: Point[], to?: string): VectorSpec {
  return {
    shape: 'path',
    nodes: points.map(([x, y]) => ({ x, y })),
    fill,
    closed: true,
    ...(to ? { gradient: { to, angle: 12 } } : {}),
  }
}

function lettering(asset: Asset) {
  const base = asset.name
    .split(' · ')[0]
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .trim()
  const label = (asset.label || base).trim()
  // Omit machine-generated filenames rather than printing a file hash.
  if (
    asset.type === 'custom' &&
    (/^[\da-f-]{12,}$/i.test(label) || /^((img|dsc|image|screenshot)[- _]?)?\d{5,}/i.test(label))
  )
    return ''
  return (label.length > 22 && base.length < 22 ? base : label).slice(0, 32)
}
function hasEdit(d: Decal) {
  return 'edited' in d && d.edited === true
}

type Direction = ReturnType<typeof artDirection>
type Mark = (slot: string, name: string, vector: VectorSpec, patch: Partial<Decal>) => void

// Title companion pieces are placed in physical units, so a rotated title
// keeps its side rule and backing aligned at every resolution and aspect ratio.
function caption(d: Decal, id: ConceptId, art: Direction, mark: Mark) {
  const { paint, ink, paper } = art
  const g = id === 'gallery',
    c = id === 'circuit'
  const w = d.width,
    h = w / d.ratio
  function part(dx: number, dy: number, width: number, height: number) {
    const angle = (d.rotation * Math.PI) / 180,
      cs = Math.cos(angle),
      sn = Math.sin(angle)
    return {
      x: d.x + dx * w * cs - dy * h * sn,
      y: d.y + (dx * w * sn + dy * h * cs) * printRatios[d.face],
      width: width * w,
      ratio: (width * w) / (height * h),
      rotation: d.rotation,
    }
  }
  if (c) {
    mark(
      'title-paper',
      '竞速字牌',
      polygon(
        ink,
        [
          [0.08, 0],
          [1, 0],
          [0.92, 1],
          [0, 1],
        ],
        paint.primary,
      ),
      part(0, 0, 1.18, 1.14),
    )
    mark(
      'title-rule',
      '赛道标线',
      polygon(paint.accent, [
        [0.06, 0],
        [1, 0],
        [0.94, 1],
        [0, 1],
      ]),
      part(-0.04, 0.56, 1.09, 0.057),
    )
  } else if (g) {
    mark(
      'title-paper',
      '题签底纸',
      polygon(paper, [
        [0, 0.5],
        [0.05, 0],
        [0.95, 0],
        [1, 0.5],
        [0.95, 1],
        [0.05, 1],
      ]),
      { ...part(0, 0, 1.16, 1.2), opacity: 0.9 },
    )
    mark('title-rule', '烫金细线', { shape: 'rect', fill: paint.line }, part(0, 0.56, 0.67, 0.019))
    mark(
      'title-seal',
      '题签印记',
      polygon(paint.accent, [
        [0, 0.5],
        [0.5, 0],
        [1, 0.5],
        [0.5, 1],
      ]),
      part(0, 0.56, 0.088 / d.ratio, 0.088),
    )
  } else {
    mark(
      'title-paper',
      '分色字牌',
      polygon(d.stroke!, [
        [0, 0],
        [1, 0],
        [1, 0.84],
        [0.965, 1],
        [0, 1],
      ]),
      part(0, 0, 1.13, 1.15),
    )
    mark(
      'title-rule',
      '分色标记',
      { shape: 'rect', fill: paint.accent },
      part(-0.565, 0, 0.073 / d.ratio, 1.15),
    )
  }
}

// Follow the actual upper tyre opening. Reject a broken arc on a squared
// fender or a partly hidden wheel rather than drawing a disconnected crescent.
function pinstripes(panel: Panel, art: Direction, mark: Mark) {
  for (const [n, { x, y, r }] of panel.arches.entries()) {
    for (const margin of [0.006, 0.009, 0.012, 0.015, 0.018]) {
      const radius = r + margin
      let count = 0
      for (let i = -10; i <= 10; i++) {
        const a = (i * Math.PI) / 21
        if (panel.coverage(x + radius * Math.sin(a), y - 4 * radius * Math.cos(a), 0.003, 0.012) > 0.94)
          count++
      }
      if (count < 17) continue
      mark(
        'concept-arch-' + n,
        '轮拱描边',
        {
          shape: 'path',
          stroke: art.paper,
          strokeWidth: 0.013,
          gradient: { to: art.paint.line, angle: 24 },
          nodes: [
            { x: 0, y: 1, out: { x: 0, y: 0.448 } },
            { x: 0.5, y: 0, in: { x: 0.224, y: 0 }, out: { x: 0.776, y: 0 } },
            { x: 1, y: 1, in: { x: 1, y: 0.448 } },
          ],
        },
        { x, y: y - radius * 2, width: radius * 2, ratio: 2, flipX: panel.flip, opacity: 0.91 },
      )
      break
    }
  }
}

function sideField(panel: Panel, id: ConceptId, alternate: boolean, art: Direction, mark: Mark) {
  const { paint, ink, paper, vivid } = art
  const patch = { x: 0.5, y: 0.5, width: 1, ratio: 4, flipX: panel.flip }
  if (id === 'asymmetric') {
    if (alternate)
      mark(
        'concept-reverse',
        '反面浅色底',
        { shape: 'rect', fill: paper, gradient: { to: mix(paper, vivid, 0.29), angle: -14 } },
        patch,
      )
    const wedge = alternate
      ? [
          [0, 0],
          [0.49, 0],
          [0.247, 0.82],
          [0.36, 0.62],
          [0.21, 1],
          [0, 1],
        ]
      : [
          [0.785, 0],
          [1, 0],
          [1, 1],
          [0.375, 1],
          [0.608, 0.419],
          [0.54, 0.509],
        ]
    mark(
      'concept-split',
      '双面切线',
      polygon(alternate ? paint.primary : vivid, wedge as Point[], ink),
      patch,
    )
    const flash: Point[] = alternate
      ? [
          [0.51, 0],
          [0.54, 0],
          [0.288, 0.733],
        ]
      : [
          [0.8, 0],
          [0.83, 0],
          [0.478, 0.77],
        ]
    mark('concept-flash', '斜切高光', polygon(paint.accent, flash, paper), patch)
  }
}

function halo(panel: Panel, id: ConceptId, alternate: boolean, art: Direction, mark: Mark, focus: Decal) {
  const { paint, paper, vivid } = art
  const width = clamp(focus.width * 2.25, 0.143, 0.262)
  const disk = { x: focus.x, y: focus.y, width, ratio: 1 }
  if (id === 'gallery') {
    mark(
      'main-wash',
      '珠光晕染',
      { shape: 'ellipse', fill: mix(paper, paint.accent, 0.52), gradient: { to: paper, angle: 130 } },
      disk,
    )
    mark(
      'main-orbit',
      '金线圆环',
      { shape: 'ellipse', stroke: paint.line, strokeWidth: 0.0045 },
      { ...disk, width: width * 1.08 },
    )
  } else if (id === 'asymmetric') {
    mark(
      'main-disc',
      '反差圆盘',
      {
        shape: 'ellipse',
        fill: alternate ? paint.primary : paint.accent,
        gradient: { to: alternate ? paint.accent : paper, angle: 68 },
      },
      disk,
    )
    mark(
      'main-orbit',
      '断续光圈',
      { shape: 'ellipse', stroke: alternate ? vivid : paper, strokeWidth: 0.006, dash: 'dashed' },
      { ...disk, width: width * 1.07 },
    )
  } else {
    const wing = polygon(
      paint.accent,
      [
        [0, 0.68],
        [0.65, 0.23],
        [0.36, 0.37],
        [1, 0],
        [0.54, 0.84],
        [0.18, 1],
        [0.47, 0.57],
      ],
      vivid,
    )
    mark('main-wing', '飞驰翼片', wing, {
      ...disk,
      x: disk.x + (panel.flip ? -0.036 : 0.036),
      width: width * 1.65,
      ratio: 1.99,
      flipX: panel.flip,
    })
  }
}

function findPanel(kit: MotifKit, face: Face) {
  return assetById(isSide(face) ? kit.pattern : 'ita-' + kit.id + '-' + face)
}

export function makeConcept(p: Project, asset: Asset, id: ConceptId, from: UVSide = 'left'): Project {
  const a = p.focuses?.some((f) => f.assetId === asset.id) ? (assetById(asset.id, p) ?? asset) : asset
  const art = artDirection(a, id)
  const { paint, theme, kit, ink, paper } = art
  const race = id === 'circuit',
    gallery = id === 'gallery',
    split = id === 'asymmetric'
  const fixed = p.layers.filter((d) => !d.generated || d.locked || hasEdit(d) || d.group)
  // A locked underprint is still an underprint. Insert the new composition
  // immediately above it, keeping every fixed layer in its original order.
  const backing = new Map<Face, Decal>()
  const visited = new Set<Face>()
  for (const d of fixed) {
    if (!visited.has(d.face) && d.generated && d.slot === 'background' && d.kind === 'pattern' && !d.group)
      backing.set(d.face, d)
    visited.add(d.face)
  }
  const obstacles = fixed.filter((d) => backing.get(d.face) !== d)
  const ids = new Set(fixed.map((d) => d.id))
  const drawn: Decal[] = []
  const faceAnchor = (face: Face) =>
    fixed.findLast(
      (d) => d.face === face && d.assetId === a.id && d.kind === 'image' && d.visible && d.opacity > 0,
    )

  function compose(face: Face) {
    const side = isSide(face),
      alternate = split && side && face !== from
    const own = fixed.filter((d) => d.face === face)
    const held = new Set(own.map((d) => d.slot).filter(Boolean))
    const normal = new Panel(p, face, obstacles)
    if (normal.coverage() < 0.003) return
    if (face === 'roof' && (normal.coverage() < 0.15 || normal.coverage(0.5, 0.5, 0.44, 0.5) < 0.36)) return
    const anchor = faceAnchor(face)
    const other = side && !split ? faceAnchor(opposite(face)) : undefined
    const pair = side && !split && !anchor && !other ? new Panel(p, face, obstacles, true) : undefined
    const panel = pair && pair.coverage() > 0.1 ? pair : normal
    function put(slot: string, d: Decal) {
      if (held.has(slot)) return
      const base = 'concept-' + id + '-' + face + '-' + slot
      let key = base,
        n = 0
      while (ids.has(key)) key = base + '-' + ++n
      ids.add(key)
      drawn.push({ ...d, id: key, slot })
    }
    const mark: Mark = (slot, name, vector, patch) => {
      // Very narrow strokes can be sub-millimetre after fitting a vent.
      // Keep their height and bring the width up to the project minimum.
      const k = patch.width && patch.width < 0.001 ? 0.001 / patch.width : 1
      put(
        slot,
        layer(face, {
          kind: 'pattern',
          assetId: 'vector',
          name,
          vector,
          ...patch,
          width: Math.max(0.001, patch.width ?? 1),
          ratio: k * (patch.ratio ?? 1),
        }),
      )
    }
    const pattern = findPanel(kit, face)
    function reflect(slot: string, raw: Decal, subject?: Asset) {
      if (split || !side || face === from) return
      const master = drawn.find((l) => l.face === from && l.slot === slot)
      if (!master) return
      const copy = { ...raw, x: 1 - master.x, y: master.y, width: master.width, rotation: -master.rotation }
      // An upload may carry lettering. Reflect its chosen eye or emblem
      // centre while keeping the uploaded pixels the right way round.
      if (subject?.type === 'custom' && subject.focus) {
        const at = focusBox(subject, master)
        const offset = focusBox(subject, { ...copy, x: 0, y: 0 })
        copy.x = 1 - at.x - offset.x
        copy.y = at.y - offset.y
      }
      return panel.accepts(copy, subject) ? copy : undefined
    }
    const ground = (opacity = 1, y = 0.5, width = 1) => {
      if (!pattern) return
      put('background', {
        ...image(pattern, face, width),
        y,
        opacity,
        ratio: printRatios[face],
        flipX: panel.flip,
      })
    }

    // A shallow rear deck, a split hood or a protected centre can make the
    // standard roundel unprintable. Fit the emblem independently in that case.
    function badge(number = false, word?: Decal) {
      const slot = number ? 'concept-number' : 'concept-crest'
      if (held.has(slot) || held.has('title-crest')) return
      const emblem = gallery ? theme.stickers[0] : (a.motif ?? theme.stickers[1])
      const source = assetById(number ? 'ita-at-vitesse-2' : emblem) ?? assetById(theme.stickers[0])
      if (!source || own.some((d) => d.assetId === source.id)) return
      const targets: Point[] = side
        ? [
            [panel.x(number ? 0.838 : 0.067), number ? 0.314 : 0.698],
            [panel.x(number ? 0.065 : 0.891), 0.681],
            [panel.x(0.83), 0.272],
          ]
        : [
            [0.5, 0.54],
            [0.29, 0.54],
            [0.71, 0.54],
          ]
      if (side && gallery && word) {
        // The small, character-specific emblem crowns the title where a
        // handle-free gap is available. Never force it into the window.
        const width = Math.min(0.046, (0.043 * source.width) / source.height)
        const emblem = image(source, face, width)
        emblem.x = word.x
        emblem.y = word.y - (word.width / word.ratio + width / emblem.ratio) * 2 - 0.032
        if (panel.accepts(emblem)) {
          put('title-crest', emblem)
          return
        }
      }
      const d = image(
        source,
        face,
        (side ? (number ? 0.072 : 0.052) : 0.315) * Math.min(1, source.width / source.height),
      )
      const placed = reflect(slot, d) ?? panel.fit(d, targets, side ? 0.54 : 0.36)
      if (placed) {
        put(slot, placed)
        panel.reserve(placed)
      }
    }

    function portrait() {
      if (anchor) return anchor
      if (held.has('main') || own.some((d) => d.assetId === a.id && d.kind === 'image')) return
      const close = a.variant === 'illustration'
      const width = portraitWidth(
        a,
        face,
        side ? (gallery ? 0.092 : race ? 0.136 : alternate ? 0.108 : 0.152) : 0.232,
        side
          ? close
            ? gallery
              ? 0.72
              : alternate
                ? 0.926
                : race
                  ? 1.06
                  : 1.205
            : gallery
              ? 1.59
              : alternate
                ? 1.83
                : race
                  ? 2.24
                  : 2.55
          : close
            ? 0.86
            : 1.72,
      )
      const d = image(a, face, width)
      d.flipX = panel.flip && a.type !== 'custom' && !alternate
      d.rotation =
        a.focus && !a.contain && side
          ? (panel.flip ? -1 : 1) * (gallery ? 0 : race ? -5 : alternate ? 6 : -8)
          : 0
      const front = gallery || (split && !alternate)
      const target: Point[] = side
        ? [
            [panel.door(front ? 0.32 : 0.747), gallery ? 0.458 : alternate ? 0.448 : 0.421],
            [panel.door(front ? 0.712 : 0.306), 0.447],
          ]
        : [
            [from === 'left' ? 0.55 : 0.45, 0.51],
            [0.5, 0.576],
          ]
      if (other) {
        const f = focusBox(a, other)
        d.width = other.width
        d.flipX = a.type === 'custom' ? other.flipX : !other.flipX
        d.flipY = other.flipY
        d.rotation = -other.rotation
        target.unshift([1 - f.x, f.y])
      }
      const placed =
        reflect('main', d, a) ??
        panel.fit(d, target, side ? 0.275 : 0.455, a) ??
        (panel !== normal ? normal.fit(d, target, 0.275, a) : undefined)
      if (!placed) return
      // A few bust illustrations end at the source edge. Feather that seam
      // only where the lower edge is on the paint. Never alter a user upload.
      if (
        close &&
        !a.contain &&
        a.type === 'hero' &&
        a.focus &&
        a.focus[1] < 0.64 &&
        (!side || placed.y + (0.5 * placed.width * panel.ratio) / placed.ratio < 0.946)
      ) {
        placed.effects = { mask: { shape: 'fade', angle: 90, y: 0.906, height: 0.188 } }
      }
      return placed
    }

    function title(focus?: Decal) {
      const text = lettering(a)
      if (
        !text ||
        held.has('title') ||
        own.some((d) => d.kind === 'text' && d.text?.trim().toLowerCase() === text.toLowerCase())
      )
        return
      const front = focus ? panel.x(focus.x) > 0.5 : race || alternate
      const n = Array.from(text).reduce((sum, c) => sum + (/[\u3000-\u9fff]/.test(c) ? 1.7 : 1), 0)
      const width = clamp(n * (gallery ? 0.017 : 0.021), n < 4 ? 0.092 : 0.128, gallery ? 0.172 : 0.205)
      const dark = race || (split && alternate)
      const color = dark ? paper : ink,
        stroke = dark ? ink : paper
      const d = layer(face, {
        kind: 'text',
        text,
        name: text,
        width,
        ratio: clamp(n * (race ? 0.525 : gallery ? 0.68 : 0.515), 1.77, race ? 5.85 : 7.8),
        font: race ? 'race' : gallery ? 'serif' : alternate ? 'sans' : 'narrow',
        color,
        stroke,
        outline: 0,
        spacing: gallery ? 7 : alternate ? 5 : 0,
        rotation: (panel.flip ? -1 : 1) * (race ? -6 : gallery ? 0 : alternate ? 5 : -7),
        ...((race || alternate) && Object.hasOwn(gameLabels, a.game)
          ? { subtitle: gameLabels[a.game] }
          : {}),
      })
      const targets: Point[] = [
        [panel.door(front ? 0.288 : 0.752), gallery ? 0.546 : race ? 0.538 : 0.509],
        [panel.door(front ? 0.72 : 0.28), 0.591],
      ]
      const word =
        reflect('title', d) ??
        panel.fit(d, targets, 0.45) ??
        (panel !== normal ? normal.fit(d, targets, 0.45) : undefined)
      if (!word) return
      caption(word, id, art, mark)
      put('title', word)
      panel.reserve(word)
      return word
    }

    if (side) {
      if (!backing.has(face)) sideField(panel, id, alternate, art, mark)
      ground()
      if (race) pinstripes(panel, art, mark)
      const main = portrait()
      const focus = main && focusBox(a, main)
      if (main && focus) {
        if (a.focus && !a.contain) halo(panel, id, alternate, art, mark, focus)
        if (main !== anchor) put('main', main)
        panel.reserve(main, a)
        if (normal !== panel) normal.reserve(main, a)
      }
      const word = title(focus)
      badge(race, word)
      return
    }

    const leading = (from === 'left') !== (face === 'rear')
    const stripe = (color: string, x: number, width: number, slot: string) => {
      mark(
        slot,
        '贯穿色带',
        polygon(color, [
          [0.2, 0],
          [1, 0],
          [0.8, 1],
          [0, 1],
        ]),
        {
          x: leading ? x : 1 - x,
          y: 0.5,
          width,
          ratio: width * panel.ratio,
          flipX: !leading,
        },
      )
    }
    const bumper = face === 'front' || face === 'rear'
    if (split && !backing.has(face)) {
      // Continue the split across the nose, reverse the physical lateral
      // coordinate at the tail, and avoid flipping any emblems.
      const cut = face === 'front' ? 0.6 : face === 'rear' ? 0.4 : undefined
      mark(
        'concept-duo',
        '双面分色',
        polygon(
          paper,
          [
            [0, 0],
            [cut ?? 0.4, 0],
            [cut ?? 0.6, 1],
            [0, 1],
          ],
          mix(paper, paint.primary, 0.32),
        ),
        { x: 0.5, y: 0.5, width: 1, ratio: panel.ratio, flipX: !leading },
      )
      stripe(paint.accent, face === 'front' ? 0.391 : 0.405, 0.076, 'concept-ribbon')
      stripe(paint.line, 0.347, 0.016, 'concept-piping')
    }
    if (bumper) {
      ground(1, beltline(panel))
      if (!split && !pattern) stripe(paint.accent, 0.665, 0.078, 'concept-ribbon')
      if (gallery && !pattern) stripe(paint.line, 0.61, 0.015, 'concept-piping')
      return
    }
    if (face === 'hood' && split) {
      const main = portrait()
      if (main) {
        if (a.focus && !a.contain) {
          const { x, y, width } = focusBox(a, main)
          const size = clamp(width * 3.12, 0.28, 0.514)
          mark(
            'main-disc',
            '反差圆盘',
            { shape: 'ellipse', fill: paint.accent, gradient: { to: paint.primary, angle: 118 } },
            { x, y, width: size, ratio: 1 },
          )
          mark(
            'main-orbit',
            '断续光圈',
            { shape: 'ellipse', stroke: paint.accent, strokeWidth: 0.005, dash: 'dashed' },
            { x, y, width: size * 1.09, ratio: 1 },
          )
        }
        if (main !== anchor) put('main', main)
      } else badge()
    } else if (pattern && (face === 'roof' || panel.coverage(0.5, 0.567, 0.33, 0.433) > 0.974)) {
      ground()
    } else {
      if (!split) {
        stripe(paint.primary, 0.66, race ? 0.147 : 0.065, 'concept-ribbon')
        stripe(race ? paint.accent : paint.line, 0.56, 0.033, 'concept-piping')
      }
      badge(race)
    }
  }

  for (const face of [from, opposite(from), 'hood', 'front', 'rear', 'roof'] as const) compose(face)
  if (fixed.length >= 240 || fixed.length + drawn.length > 240)
    throw Error('保留手动和锁定图层后会超过 240 层，请先精简图层')
  const layers = drawn.filter((d) => !backing.has(d.face))
  for (const d of fixed) {
    layers.push(d)
    if (backing.get(d.face) === d) layers.push(...drawn.filter((l) => l.face === d.face))
  }
  return {
    ...p,
    hero: a.id,
    paint,
    wheels: carById(p).source ? p.wheels : art.wheels,
    settings: {
      ...p.settings,
      edition: undefined,
      mode: race ? 'sprint' : gallery ? 'clean' : 'flow',
      kit: kit.id,
      kitColors: false,
      scheme: gallery ? 'analogous' : 'contrast',
      mirror: !split,
      decoration: true,
      avoid: true,
      recolor: false,
    },
    layers,
  }
}

// Find the strip of actual bumper with the most continuous printable area.
// Centre the panel's visual weight there instead of around the number plate.
function beltline(panel: Panel) {
  if (!panel.map) return 0.5
  let best = 0.5,
    score = -1
  for (let i = 4; i <= 46; i++) {
    const y = i / 50
    const span = panel.coverage(0.5, y, 0.81, 0.121)
    const wings = panel.coverage(0.264, y, 0.186, 0.074) + panel.coverage(0.736, y, 0.186, 0.074)
    const merit = span + 0.32 * wings - 0.3 * Math.abs(y - 0.5)
    if (merit > score) {
      best = y
      score = merit
    }
  }
  return best
}
