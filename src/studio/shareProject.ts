import { assetById, cars } from '../data/library'
import { editionById, editions } from '../editions'
import { parseProject } from './projectCodec'
import { checkSize } from './texture'
import { uid, type Asset, type CameraState, type Decal, type Project, type Skin } from './types'
import { vectorNames } from './vector'

export const shareLimits = { title: 64, author: 40, description: 240, url: 4096 } as const

export type ShareMeta = { title?: string; author?: string; description?: string; camera?: CameraState }
export type SharedDesign = ShareMeta & { title: string; project: Project }

const invalid = () => Error('分享内容不完整，请检查车型、图层、贴图和字体')
const unsafeText = /[\p{Cs}\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u
function label(input: string | undefined, limit: number, multiline = false) {
  if (input === undefined) return
  if (multiline && typeof input === 'string') input = input.replace(/\r\n?/g, '\n')
  if (
    typeof input !== 'string' ||
    input.length > limit ||
    unsafeText.test(input) ||
    /[<>]/.test(input) ||
    (!multiline && /[\t\n\u2028\u2029]/.test(input))
  )
    throw Error('请检查分享标题、署名或说明的长度和特殊字符')
  return /[^\s\p{Cf}]/u.test(input) ? input.trim() : undefined
}

export function shareLabels(meta: ShareMeta) {
  const title = label(meta.title, shareLimits.title) ?? 'ItaStudio'
  const author = label(meta.author, shareLimits.author)
  const description = label(meta.description, shareLimits.description, true)
  return { title, ...(author && { author }), ...(description && { description }) }
}

// Only registry keys may arrive from a link. In particular, checking a filename
// extension alone would allow a payload to choose a URL or a different root.
const key = /^[a-zA-Z0-9_-]{1,100}$/
const localArt =
  /^\.\/(?:art\/(?:portraits\/|thumbs\/)?|stickers\/(?:thumbs\/)?)[a-zA-Z0-9_-]+\.(?:svg|webp)$/
export function builtIn(id: string) {
  const asset = typeof id === 'string' && key.test(id) ? assetById(id) : undefined
  if (!asset) throw invalid()
  if (asset.type === 'pattern') {
    if (asset.image || asset.thumb) throw invalid()
  } else {
    if (!localArt.test(asset.image) || !localArt.test(asset.thumb)) throw invalid()
    checkSize(asset.width, asset.height)
  }
  return asset
}

function visibleSkin(p: Project): Skin | undefined {
  const s = p.skin
  if (!s || s.carId !== p.carId) return
  if (s.oppositeId && !s.side) throw invalid()
  const opacity = s.oppositeOpacity ?? s.opacity
  if (s.opacity === 0) {
    if (!s.oppositeId || opacity === 0) return
    return {
      carId: p.carId,
      assetId: s.oppositeId,
      layout: s.oppositeLayout ?? s.layout,
      opacity,
      side: s.side === 'left' ? 'right' : 'left',
    }
  }
  if (s.oppositeId && opacity === 0)
    return { carId: p.carId, assetId: s.assetId, layout: s.layout, opacity: s.opacity, side: s.side }
  return s
}

// Inspect only references, never the contents of a local file. This path also
// runs while typing a title. Resolve just the dependencies of printable layers.
export function printedParts(p: Project) {
  const registered = cars.find((c) => c.id === p.carId)
  const car = registered ? undefined : p.cars.find((c) => c.id === p.carId)
  if (registered ? !key.test(registered.id) || registered.source : !car) throw invalid()
  const layers = p.layers.filter(
    (l) => l.visible && l.opacity !== 0 && (l.kind !== 'text' || l.text?.trim()),
  )
  const skin = visibleSkin(p)
  const images = new Set<string>()
  const fonts = new Set<string>()
  for (const l of layers) {
    if (l.kind === 'text') {
      if (l.fontId) fonts.add(l.fontId)
      if (unsafeText.test(l.text ?? '') || unsafeText.test(l.subtitle ?? '')) throw invalid()
    } else if (!l.vector) images.add(l.assetId)
  }
  if (skin) {
    images.add(skin.assetId)
    if (skin.oppositeId) images.add(skin.oppositeId)
  }
  const uploads: Asset[] = []
  const art: Asset[] = []
  for (const id of images) {
    const upload = p.uploads.find((a) => a.id === id)
    if (upload) {
      if (assetById(id)) throw invalid()
      uploads.push(upload)
    } else art.push(builtIn(id))
  }
  return {
    layers,
    car,
    skin,
    images,
    uploads,
    art,
    fonts: Array.from(fonts, (id) => {
      const f = p.fonts?.find((f) => f.id === id)
      if (!f) throw invalid()
      return f
    }),
  }
}

type Parts = ReturnType<typeof printedParts>

// These semantic slots keep anchor groups intact when refitting to a different
// car. Never serialize arbitrary labels, filenames, old fit origins or UUIDs.
const anchors = new Set([
  'background',
  'main',
  'title',
  'signature',
  'crest',
  'bolt',
  'hood-flower',
  'rear-left',
  'rear-right',
  'concept-arch-0',
  'concept-arch-1',
  'concept-number',
  'concept-crest',
  'concept-split',
  'concept-reverse',
  'concept-flash',
  'concept-duo',
  'concept-ribbon',
  'concept-piping',
  'main-orbit',
  'main-disc',
  'main-wing',
  'main-wash',
  'title-rule',
  'title-crest',
  'title-seal',
  'title-paper',
  ...editions.flatMap((e) => e.layers.map((l, i) => l.slot ?? e.id + '-' + i)),
])
function anchor(l: Decal) {
  const s = l.slot
  if (
    s &&
    l.generated &&
    (anchors.has(s) || /^(?:accent-\d{1,2}|atelier-(?:hood|roof|front|rear))$/.test(s))
  )
    return s
}

export function shareSettings(edition: string | undefined, avoid: boolean): Project['settings'] {
  return {
    mode: 'sprint',
    scheme: 'analogous',
    mirror: true,
    decoration: true,
    avoid,
    recolor: !edition,
    ...(edition && { edition, kit: 'auto', kitColors: true }),
  }
}

// Always rebuild an allowlisted project, even for downloads. Built-in IDs are
// stable. A local vehicle and images get fresh IDs so the recipient's caches
// cannot resolve them to another project. Font IDs are validated content keys.
export function shareDesign(p: Project, meta: ShareMeta, parts: Parts): SharedDesign {
  const labels = shareLabels(meta)
  const { car, uploads, skin, fonts, images } = parts
  const carId = car ? uid() : p.carId
  const ids = new Map(uploads.map((a) => [a.id, uid()]))
  const ref = (id: string) => ids.get(id) ?? id
  const groups = new Map<string, string>()
  const layers = parts.layers.map((l, i): Decal => {
    if (l.group && !groups.has(l.group)) groups.set(l.group, 'g' + (groups.size + 1))
    const { text, subtitle, font, fontId, color, stroke, outline, spacing, curve } = l
    const name =
      l.kind === 'text' ? text?.trim() : l.vector ? vectorNames[l.vector.shape] : assetById(l.assetId)?.name
    return {
      id: 'l' + (i + 1),
      name: name || 'Image ' + (i + 1),
      assetId: l.vector ? 'vector' : ref(l.assetId),
      kind: l.kind,
      face: l.face,
      group: l.group ? groups.get(l.group) : undefined,
      x: l.x,
      y: l.y,
      width: l.width,
      ratio: l.ratio,
      rotation: l.rotation,
      opacity: l.opacity,
      flipX: l.flipX,
      flipY: l.flipY,
      visible: true,
      locked: l.locked,
      generated: l.generated,
      edited: l.edited,
      slot: anchor(l),
      vector: l.vector,
      effects: l.effects,
      ...(l.kind === 'text' && { text, subtitle, font, fontId, color, stroke, outline, spacing, curve }),
    }
  })
  const faces = new Set(layers.map((l) => l.face))
  const zones = p.zones
    ?.filter((z) => z.carId === p.carId && (skin || faces.has(z.face)))
    .map((z, i) => ({ ...z, id: 'z' + (i + 1), carId }))
  const focuses = p.focuses
    ?.filter((f) => images.has(f.assetId))
    .map((f) => ({ ...f, assetId: ref(f.assetId) }))
  const edition = editionById(p.settings.edition)
  const activeEdition =
    edition && (images.has(edition.artId) || layers.some((l) => l.assetId.startsWith(edition.id + '-')))
  const design: Project & { camera?: CameraState } = {
    version: 1,
    artRevision: 2,
    name: labels.title,
    carId,
    hero: images.has(p.hero) ? ref(p.hero) : '',
    paint: p.paint,
    wheels: p.wheels,
    scene: p.scene,
    camera: meta.camera,
    layers,
    settings: shareSettings(activeEdition ? edition.id : undefined, p.settings.avoid),
    zones: zones?.length ? zones : undefined,
    focuses: focuses?.length ? focuses : undefined,
    uploads: uploads.map((a, i) => ({
      id: ref(a.id),
      type: a.type,
      name: (a.type === 'skin' ? 'UV ' : 'Image ') + (i + 1),
      game: a.width + ' × ' + a.height,
      width: a.width,
      height: a.height,
      image: a.image,
      thumb: a.thumb,
      colors: a.colors,
      ...(a.type === 'skin' && {
        uvLayout: a.uvLayout,
        uvCarId: a.uvCarId === p.carId ? carId : a.uvCarId,
      }),
    })),
    skin: skin && {
      ...skin,
      carId,
      assetId: ref(skin.assetId),
      oppositeId: skin.oppositeId && ref(skin.oppositeId),
    },
    cars: car
      ? [
          {
            ...car,
            id: carId,
            make: 'GLB',
            model: 'Custom',
            series: '',
            credit: { author: '本地导入', license: '请遵守原模型许可', source: '', title: 'GLB' },
          },
        ]
      : [],
    fonts: fonts.length
      ? fonts.map((f, i) => ({ id: f.id, name: 'Font ' + (i + 1), data: f.data }))
      : undefined,
  }
  // Only the schema's camera and project can reach the caller. In particular
  // never merge the original meta or raw wire object onto the validated result.
  const { camera, ...project } = parseProject(design)
  return { project, ...labels, ...(camera && { camera }) }
}
