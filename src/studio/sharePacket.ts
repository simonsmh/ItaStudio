import {
  builtIn,
  printedParts,
  shareDesign,
  shareLimits,
  shareSettings,
  type SharedDesign,
} from './shareProject'
import { faces, type Asset, type Decal, type Project, type Zone } from './types'
import { closedShape, vectorInk, vectorNodes, type VectorPoint } from './vector'

// Fixed v1 zlib preset dictionary. These are literal format examples, never
// a previous user's data. Keep these bytes stable across builds and upgrades.
// A different dictionary requires a new version and a matching decoder.
export const shareDictionary = new TextEncoder().encode(
  [
    '{"a":"ItaStudio","c":"model3","d":"","e":"ed-","h":"","l":[[0,"",0.5,0.5,0.3,1,0,1,0,{}]],',
    '"m":{"angle":0,"panX":0,"panY":0,"pitch":0.1,"view":"free","zoom":1},',
    '"p":{"accent":"#000000","base":"#ffffff","coat":0.86,"finish":"gloss","line":"#ffffff","metal":0.17,',
    '"paintEffect":"metallic","primary":"#ffffff"},"s":{"backgroundBlur":0.24,"exposure":0.08,',
    '"intensity":1,"lights":false,"roadLane":0,"roadPosition":0,"scene":"studio",',
    '"setting":"model","time":"day","weather":"cloud","wetness":0},"t":"","w":{"color":"#ffffff",',
    '"finish":"satin","style":"stock"}}',
    '{"color":"#ffffff","curve":0,"font":"serif","outline":0,"s":"title","spacing":0,',
    '"stroke":"#000000","subtitle":"","text":""}],[0,"vector",0.5,0.5,1,4,0,1,8,',
    '{"s":"background","v":{"closed":true,"fill":"#ffffff","gradient":{"angle":0,"kind":"linear",',
    '"to":"#ffffff"},"nodes":[{"in":{"x":0.5,"y":0.5},"out":{"x":0.5,"y":0.5},"x":1,"y":1}],',
    '"shape":"path","stroke":"#000000","strokeWidth":0.01}}]',
    '{"s":"main"}],[1,"",0.5,0.5,0.5,1,0,1,9,{"s":"accent-0"}],[2,"",0.5,0.5,1,',
    '1.3333333333333333,0,1,8,{"s":"concept-"}],[3,"",0.5,0.5,1,2,0,1,8,{"s":"title-"}],[4,"",',
    '0.5,0.5,1,2,0,1,8,{"s":"main-"}],[5,"",0.5,0.5,1,0.6666666666666666,0,1,8,{}]',
    '"grade":{"grain":0,"look":"neutral","shoulder":0,"strength":1,"temperature":6500,"tint":0,',
    '"vignette":0},"lens":{"aperture":2.8,"focalLength":50,"shutter":125},"studio":{"angle":0,',
    '"fill":0.5,"floor":0.5,"preset":"neutral","width":0.6},',
    '"scene":"neon","setting":"model","time":"night","weather":"rain","wetness":0.87},',
    '"w":{"color":"#777777","finish":"polished","style":"five"}',
    '{"s":"main-disc","v":{"fill":"#ffffff","shape":"ellipse"}}],[1,"ita-wrap-at-",0.5,0.5,1,4,0,1,9,',
    '{"s":"background"}],[2,"ita-at-","s":"concept-crest",',
    '{"x":0,"y":0},{"x":1,"y":0},{"x":1,"y":1},{"x":0,"y":1}],"shape":"path"}}],[1,"vector",0.5,0.5,1,4,',
    '0,1,9,{"s":"concept-',
  ].join(''),
)

export const maxPacketBytes = 48 * 1024
const maxLayers = 96
const maxZones = 80

// A tiny dash interval on a long curve can generate millions of segments
// even in a packet with only two nodes. Bound work using the length of the
// Bézier control polygon, in the same width units as drawVector.
function dashes(l: Decal) {
  const v = l.vector
  if (!v || v.shape === 'brush' || !v.dash || v.dash === 'solid') return 0
  const { width } = vectorInk(v)
  if (!width) return 0
  const nodes = vectorNodes(v, l.ratio)
  const length = (a: VectorPoint, b: VectorPoint) => Math.hypot(a.x - b.x, (a.y - b.y) / l.ratio)
  let upper = 0
  for (let i = closedShape(v) ? 0 : 1; i < nodes.length; i++) {
    const a = nodes[(i + nodes.length - 1) % nodes.length],
      b = nodes[i]
    upper += length(a, a.out ?? a) + length(a.out ?? a, b.in ?? b) + length(b.in ?? b, b)
  }
  return upper / (width * (v.dash === 'dots' ? 2.18 : 5.6))
}

// The dialog may update on every keystroke. Check array lengths before
// cloning or validating the point coordinates in a large editable design.
export function fitsCounts(layers: readonly Decal[]) {
  if (layers.length > maxLayers) return false
  let points = 0
  for (const l of layers) {
    const mask = l.effects?.mask
    points += (l.vector?.nodes?.length ?? 0) + (mask?.points?.length ?? 0)
    for (const s of mask?.strokes ?? []) points += s.points.length
    for (const s of l.vector?.erasers ?? []) points += s.points.length
    if (points > 2048) return false
  }
  return true
}

// Perform geometry-dependent checks only after the project schema bounds
// shape parameters. Each artwork ID counts once against the pixel budget.
export function fitsLink(p: Project, art: readonly Asset[]) {
  const images = art.filter((a) => a.type !== 'pattern')
  if (
    images.length > 24 ||
    images.reduce((n, a) => n + a.width * a.height, 0) > 64 * 1024 * 1024 ||
    (p.zones?.length ?? 0) > maxZones
  )
    return false
  let segments = 0,
    isolated = 0
  for (const l of p.layers) {
    if (l.ratio < 1 / 4096 || l.ratio > 4096 || l.width / l.ratio > 6) return false
    const mask = l.effects?.mask
    if (
      mask ||
      l.effects?.outline ||
      l.effects?.gradient ||
      l.effects?.shadow ||
      l.vector?.erasers?.length ||
      (l.kind !== 'image' && l.effects?.blend && l.effects.blend !== 'normal')
    )
      isolated++
    segments += dashes(l)
    if (segments > 16384 || isolated > 16) return false
  }
  return true
}

// The v1 wire format stores exact geometry. Layer IDs are implicit in paint
// order. Low bits describe two flips, lock, auto placement and hand edits,
// followed by a small, newly assigned group number. No store data or URLs.
function layerTuple(l: Decal) {
  const flags =
    Number(l.flipX) +
    2 * Number(l.flipY) +
    4 * Number(l.locked) +
    8 * Number(l.generated) +
    16 * Number(!!l.edited) +
    32 * (l.group ? Number(l.group.slice(1)) : 0)
  const { text, subtitle, font, color, stroke, outline, spacing, curve } = l
  const extra = {
    s: l.slot,
    v: l.vector,
    f: l.effects,
    text,
    subtitle,
    font,
    color,
    stroke,
    outline,
    spacing,
    curve,
  }
  return [
    faces.indexOf(l.face),
    l.assetId,
    l.x,
    l.y,
    l.width,
    l.ratio,
    l.rotation,
    l.opacity,
    flags,
    extra,
  ] as const
}
function zoneTuple(z: Zone) {
  return [faces.indexOf(z.face), z.x, z.y, z.width, z.height, z.shape] as const
}
function pack({ project: p, title, author, description, camera }: SharedDesign) {
  return {
    t: title === 'ItaStudio' ? undefined : title,
    a: author,
    d: description,
    m: camera,
    c: p.carId,
    p: p.paint,
    w: p.wheels,
    s: p.scene,
    h: p.hero || undefined,
    e: p.settings.edition,
    n: p.settings.avoid ? undefined : true,
    l: p.layers.map(layerTuple),
    z: p.zones?.map(zoneTuple),
    f: p.focuses,
  }
}
type Packet = ReturnType<typeof pack>

// A schema or a new scene preset may construct the same keys in a different
// order. Sort keys so that an otherwise identical design retains its link.
export function serialize(design: SharedDesign) {
  return JSON.stringify(pack(design), (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  )
}

const invalid = () => Error('Invalid share packet')

// Limit object fan-out and nesting before validation. Link keys never become
// property assignments, paths, HTML, or names of commands to execute.
function inspect(value: unknown, depth = 0, budget = { remaining: 12000 }) {
  if (--budget.remaining < 0 || depth > 14 || value === null) throw invalid()
  if (Array.isArray(value)) {
    if (value.length > 1536) throw invalid()
    for (const v of value) inspect(v, depth + 1, budget)
  } else if (typeof value === 'object') {
    const keys = Object.keys(value)
    if (keys.length > 24) throw invalid()
    for (const k of keys) {
      if (!/^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(k) || Object.hasOwn(Object.prototype, k) || k === 'prototype')
        throw invalid()
      inspect((value as Record<string, unknown>)[k], depth + 1, budget)
    }
  } else if (
    (typeof value === 'number' && !Number.isFinite(value)) ||
    (typeof value === 'string' && value.length > shareLimits.description)
  )
    throw invalid()
}
function readLayer(t: ReturnType<typeof layerTuple>): Decal {
  if (!Array.isArray(t) || t.length !== 10) throw invalid()
  const [face, assetId, x, y, width, ratio, rotation, opacity, flags, extra] = t
  if (
    !Number.isInteger(face) ||
    !faces[face] ||
    !Number.isInteger(flags) ||
    flags < 0 ||
    flags >= 32 * (maxLayers + 1) ||
    typeof extra !== 'object' ||
    Array.isArray(extra)
  )
    throw invalid()
  const group = flags >> 5
  const kind =
    assetId === ''
      ? 'text'
      : assetId === 'vector' || builtIn(assetId).type === 'pattern'
        ? 'pattern'
        : 'image'
  const {
    s: slot,
    v: vector,
    f: effects,
    text,
    subtitle,
    font,
    color,
    stroke,
    outline,
    spacing,
    curve,
  } = extra
  return {
    id: '',
    name: '',
    kind,
    assetId,
    face: faces[face],
    x,
    y,
    width,
    ratio,
    rotation,
    opacity,
    flipX: !!(flags & 1),
    flipY: !!(flags & 2),
    locked: !!(flags & 4),
    generated: !!(flags & 8),
    edited: flags & 16 ? true : undefined,
    group: group ? 'g' + group : undefined,
    visible: true,
    slot,
    vector,
    effects,
    text,
    subtitle,
    font,
    color,
    stroke,
    outline,
    spacing,
    curve,
  }
}
export function unpack(raw: string): SharedDesign {
  const wire: Packet = JSON.parse(raw)
  inspect(wire)
  if (
    !Array.isArray(wire.l) ||
    wire.l.length > maxLayers ||
    (wire.z && (!Array.isArray(wire.z) || wire.z.length > maxZones)) ||
    (wire.f && (!Array.isArray(wire.f) || wire.f.length > maxLayers))
  )
    throw invalid()
  const p: Project = {
    version: 1,
    artRevision: 2,
    name: '',
    carId: wire.c,
    paint: wire.p,
    wheels: wire.w,
    scene: wire.s,
    hero: wire.h ?? '',
    settings: shareSettings(wire.e, !wire.n),
    layers: wire.l.map(readLayer),
    zones: wire.z?.map((t) => {
      if (!Array.isArray(t) || t.length !== 6 || !Number.isInteger(t[0]) || !faces[t[0]]) throw invalid()
      const [index, x, y, width, height, shape] = t
      return { id: '', carId: wire.c, face: faces[index], x, y, width, height, shape }
    }),
    focuses: wire.f,
    uploads: [],
    cars: [],
  }
  const parts = printedParts(p)
  if (!fitsCounts(parts.layers)) throw invalid()
  const result = shareDesign(
    p,
    { title: wire.t, author: wire.a, description: wire.d, camera: wire.m },
    parts,
  )
  // Rebuild from the validated schema and compare with the exact canonical
  // JSON. This rejects duplicate keys and any shadow data the schema stripped.
  if (!fitsLink(result.project, parts.art) || serialize(result) !== raw) throw invalid()
  return result
}
