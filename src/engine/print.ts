import { loadProjectFonts } from '../studio/fonts'
import { Box2, CanvasTexture, SRGBColorSpace, Texture, type WebGLRenderer } from 'three'
import { maskZones, protectedAt, zonesOn } from '../studio/zones'
import { assetById, carById } from '../data/library'
import {
  faces,
  printRatios,
  isSide,
  type Project,
  type Face,
  type Decal,
  type SurfacePoint,
} from '../studio/types'
import { drawLetters, pattern } from './graphics'
import { compositeLayer, effectMargin } from './layerCompositor'
import { hasLayerEffects } from '../studio/layerEffects'
import { drawVector } from '../studio/vector'
import { labelContrast, textContrast } from '../studio/colors'
const images = new Map<string, Promise<HTMLImageElement>>()
const loaded = new Map<string, HTMLImageElement>()
type Preview = {
  carId: string
  ready: Promise<HTMLCanvasElement>
  canvas?: HTMLCanvasElement
}
const previews = new WeakMap<HTMLImageElement, Preview>()
async function loadTesla(project: Project, src: string) {
  const image = await loadImage(src)
  const cached = previews.get(image)
  if (cached?.carId === project.carId) return cached.ready
  const ready = import('./teslaUV').then(({ previewAtlas }) => previewAtlas(carById(project), image))
  const preview: Preview = { carId: project.carId, ready }
  previews.set(image, preview)
  try {
    preview.canvas = await ready
  } catch (error) {
    if (previews.get(image) === preview) previews.delete(image)
    throw error
  }
}
export function loadImage(src: string): Promise<HTMLImageElement> {
  if (!images.has(src)) {
    const image = new Image()
    image.decoding = 'async'
    image.src = src
    const p = image
      .decode()
      .then(() => {
        loaded.set(src, image)
        return image
      })
      .catch((e) => {
        images.delete(src)
        throw e
      })
    images.set(src, p)
  }
  return images.get(src)!
}
export function clearUnused(p: Project) {
  const urls = new Set(
    [...p.layers.map((l) => l.assetId), p.hero, p.skin?.assetId, p.skin?.oppositeId].map(
      (id) => assetById(id || '', p)?.image,
    ),
  )
  // Keep only a small pool of decoded, inactive artwork. Counting pixels also
  // bounds the cache for 8K imports where one decoded image can exceed 250 MiB.
  let idle = 0,
    px = 0
  for (const [url, img] of Array.from(loaded).reverse()) {
    if (urls.has(url)) continue
    const preview = previews.get(img)?.canvas
    const cost = img.naturalWidth * img.naturalHeight + (preview ? preview.width * preview.height : 0)
    if (idle >= 10 || px + cost > 16 * 1024 * 1024) {
      images.delete(url)
      loaded.delete(url)
    } else {
      idle++
      px += cost
    }
  }
}
let printFonts: Promise<unknown> | undefined
function loadFonts() {
  if (!printFonts)
    printFonts = Promise.allSettled(
      [
        'italic 900 136px "Playfair Display"',
        'italic 800 48px "Barlow Condensed"',
        '800 135px "Barlow Condensed"',
        '850 135px "Inter Variable"',
      ].map((font) => document.fonts.load(font, 'LILY 123')),
    )
  return printFonts
}
// Only fetch the five CJK glyphs used in the featured lettering. System
// fallback fonts differ widely (or may omit the characters entirely).
const titleFonts = [
  { name: 'Ita Brush', file: 'ma-shan-zheng-si', weight: '400', use: /祀/ },
  {
    name: 'Ita Mincho',
    file: 'noto-serif-sc-yae',
    weight: '700',
    use: /[八重神子]/,
  },
]
const fontJobs = new Map<string, Promise<void>>()
function loadTitles(p: Project) {
  return Promise.all(
    titleFonts
      .filter((font) =>
        p.layers.some((l) => l.visible && l.font === 'serif' && font.use.test(l.text ?? '')),
      )
      .map(({ name, file, weight }) => {
        if (!fontJobs.has(name)) {
          const font = new FontFace(name, 'url("./ui/type/' + file + '.ttf")', {
            weight,
          })
          fontJobs.set(
            name,
            font
              .load()
              .then((ready) => {
                document.fonts.add(ready)
              })
              .catch(() => {
                fontJobs.delete(name)
              }),
          )
        }
        return fontJobs.get(name)
      }),
  )
}
export function loadPrintAssets(project: Project) {
  const sources = new Set(project.layers.filter((l) => l.visible).map((l) => l.assetId))
  const prepared: Promise<unknown>[] = []
  if (project.skin && project.skin.carId === project.carId) {
    for (const id of [project.skin.assetId, project.skin.oppositeId]) {
      if (!id || sources.has(id)) continue
      const asset = assetById(id, project)
      if (asset?.uvLayout === 'tesla' && asset.image) prepared.push(loadTesla(project, asset.image))
      else sources.add(id)
    }
  }
  return Promise.all([
    loadFonts(),
    loadTitles(project),
    loadProjectFonts(project),
    ...prepared,
    ...[...sources]
      .map((id) => assetById(id, project)?.image)
      .filter((v): v is string => !!v)
      .map(loadImage),
  ])
}

function paintArtwork(
  ctx: CanvasRenderingContext2D,
  p: Project,
  l: Decal,
  w: number,
  h: number,
  source?: CanvasImageSource,
) {
  if (l.kind === 'pattern') {
    if (l.vector) drawVector(ctx, l.vector, w, h)
    else pattern(ctx, l.assetId, p.paint, w, h)
  }
  if (l.kind === 'text') drawLetters(ctx, l, w, h)
  if (l.kind === 'image') {
    const src = assetById(l.assetId, p)?.image
    const img = source ?? (src && loaded.get(src))
    if (img) ctx.drawImage(img, 0, 0, w, h)
  }
}

export function drawLayer(
  ctx: CanvasRenderingContext2D,
  p: Project,
  l: Decal,
  frame: { width: number; height: number } = ctx.canvas,
  source?: CanvasImageSource,
) {
  const W = frame.width,
    H = frame.height,
    w = W * l.width,
    h = w / l.ratio
  if (!Number.isFinite(h) || !(w > 0 && h > 0) || !l.opacity) return
  ctx.save()
  try {
    ctx.translate(W * l.x, H * l.y)
    ctx.rotate((l.rotation * Math.PI) / 180)
    ctx.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1)
    ctx.translate(-w * 0.5, -h * 0.5)
    const fx = l.effects
    if (l.vector?.erasers?.length || hasLayerEffects(fx)) {
      if (l.kind === 'image' && fx?.blend && !fx.gradient && !fx.mask && !fx.shadow && !fx.outline) {
        ctx.globalCompositeOperation = fx.blend === 'normal' ? 'source-over' : fx.blend
      } else {
        compositeLayer(
          ctx,
          w,
          h,
          fx ?? {},
          l.opacity,
          (src) => paintArtwork(src, p, l, w, h, source),
          l.kind,
        )
        return
      }
    }
    ctx.globalAlpha = l.opacity
    paintArtwork(ctx, p, l, w, h, source)
  } finally {
    ctx.restore()
  }
}

// Ink on a vehicle is composited into an independent, transparent texture.
// Flat proofs and lettering checks must blend against the same ink stack.
const blendsInk = (l: Decal) => l.effects?.blend && l.effects.blend !== 'normal'
function undercoat(ctx: CanvasRenderingContext2D, p: Project, w: number, h: number, behind: boolean) {
  ctx.save()
  if (behind) ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = p.paint.base
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

// Inspect the art directly under the title. A dark ribbon can cross white
// paint, and the two sides may have different artwork. Sample the rotated
// title rectangle at print aspect ratio, independent of camera and lighting.
function titleBackground(p: Project, title: Decal) {
  const samples: number[][] = []
  if (typeof document === 'undefined') return samples
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.round(c.width / printRatios[title.face])
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return samples
  const blend = p.layers.some((l) => l.face === title.face && l.visible && blendsInk(l))
  if (!blend) undercoat(ctx, p, c.width, c.height, false)
  for (const l of p.layers) {
    if (l.id === title.id) break
    if (l.visible && l.face === title.face) drawLayer(ctx, p, l)
  }
  if (blend) undercoat(ctx, p, c.width, c.height, true)
  const rgba = ctx.getImageData(0, 0, c.width, c.height).data
  const theta = (title.rotation * Math.PI) / 180
  const cos = Math.cos(theta),
    sin = Math.sin(theta)
  const w = title.width * c.width,
    h = w / title.ratio
  for (let row = 0; row < 10; row++) {
    for (let column = 0; column < 26; column++) {
      const dx = ((column + 0.5) / 26 - 0.5) * w
      const dy = ((row + 0.5) / 10 - 0.5) * h
      const x = Math.floor(c.width * title.x + dx * cos - dy * sin)
      const y = Math.floor(c.height * title.y + dx * sin + dy * cos)
      if (x < 0 || x >= c.width || y < 0 || y >= c.height) continue
      const offset = (y * c.width + x) * 4
      samples.push([rgba[offset], rgba[offset + 1], rgba[offset + 2]])
    }
  }
  return samples
}
export function titleInk(p: Project, title: Decal) {
  return labelContrast(p.paint, titleBackground(p, title))
}
// Work in the title's local space. The box around letters often contains
// more whitespace than ink. Sample only glyphs, retaining semitransparent
// overlays and holes in PNGs. This also works for rotated and flipped text.
function titleCover(p: Project, title: Decal) {
  const above = p.layers
    .slice(p.layers.indexOf(title) + 1)
    .filter((l) => l.face === title.face && l.visible && l.opacity > 0)
  if (!above.length) return 0
  if (typeof document === 'undefined') return
  const c = document.createElement('canvas')
  const w = (c.width = 256)
  const h = (c.height = Math.max(16, Math.min(512, Math.round(w / title.ratio))))
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  drawLetters(ctx, { ...title, color: '#ffffff', outline: 0 }, w, h)
  const glyph = ctx.getImageData(0, 0, w, h).data
  ctx.clearRect(0, 0, w, h)
  const width = w / title.width
  const frame = { width, height: width / printRatios[title.face] }
  ctx.translate(w / 2, h / 2)
  ctx.scale(title.flipX ? -1 : 1, ((title.flipY ? -1 : 1) * h * title.ratio) / w)
  ctx.rotate((-title.rotation * Math.PI) / 180)
  ctx.translate(-width * title.x, -frame.height * title.y)
  for (const layer of above) drawLayer(ctx, p, layer, frame)
  const cover = ctx.getImageData(0, 0, w, h).data
  let weight = 0,
    covered = 0
  for (let i = 3; i < glyph.length; i += 4) {
    weight += glyph[i]
    covered += glyph[i] * cover[i]
  }
  return weight ? covered / (weight * 255) : 0
}
export function inspectLettering(p: Project, title: Decal) {
  const covered = titleCover(p, title)
  return {
    contrast: textContrast(title.color ?? '#ffffff', title.opacity, titleBackground(p, title)),
    coveredFraction: covered == null ? undefined : +covered.toFixed(3),
    obscured: covered == null ? undefined : covered > 0.13,
  }
}

export function renderPrint(
  p: Project,
  face: Face,
  width: number,
  includePaint = false,
  canvas = document.createElement('canvas'),
) {
  const height = Math.round(width / printRatios[face])
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, width, height)
  paintRegion(ctx, p, face, includePaint, canvas)
  return canvas
}
export function paintRegion(
  ctx: CanvasRenderingContext2D,
  p: Project,
  face: Face,
  includePaint: boolean,
  frame: { width: number; height: number },
) {
  const blend = includePaint && p.layers.some((l) => l.face === face && l.visible && blendsInk(l))
  if (includePaint && !blend) undercoat(ctx, p, frame.width, frame.height, false)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  for (const l of p.layers) if (l.face === face && l.visible) drawLayer(ctx, p, l, frame)
  if (blend) undercoat(ctx, p, frame.width, frame.height, true)
  maskZones(ctx, p, face, frame)
}
export function locateLayer(p: Project, pt: SurfacePoint) {
  return hitLayers(p, pt).next().value
}
// Texture hits in compositing order. The normal pointer path exits at the
// first selectable layer. Inspection can also identify locked items below it.
export function* hitLayers(
  p: Project,
  pt: SurfacePoint,
  includeLocked = false,
): Generator<Decal, undefined> {
  if (protectedAt(p, pt)) return undefined
  const sample = document.createElement('canvas')
  sample.width = sample.height = 1
  const ctx = sample.getContext('2d', { willReadFrequently: true })!
  for (let i = p.layers.length - 1; i >= 0; i--) {
    const l = p.layers[i]
    if (l.face !== pt.face || !l.visible || (l.locked && !includeLocked) || l.opacity < 0.02) continue
    const a = (-l.rotation * Math.PI) / 180,
      dx = pt.x - l.x,
      dy = (pt.y - l.y) / printRatios[l.face]
    const u = ((dx * Math.cos(a) - dy * Math.sin(a)) / l.width) * (l.flipX ? -1 : 1) + 0.5
    const v = ((dx * Math.sin(a) + dy * Math.cos(a)) / l.width) * l.ratio * (l.flipY ? -1 : 1) + 0.5
    // A custom path can have no fill at all. Sample its outer stroke as
    // well. The alpha test below rejects all empty space beyond the ink.
    if (!l.vector && !l.curve && (u < 0 || u > 1 || v < 0 || v > 1)) continue
    if (l.effects?.mask || l.vector || l.curve) {
      // Sample only the visible artwork. Neither a soft shadow nor a
      // discarded piece of an image may steal hits from the layer below.
      const w = 512,
        h = w / l.ratio
      if (!Number.isFinite(h)) continue
      ctx.clearRect(0, 0, 1, 1)
      ctx.save()
      ctx.translate(0.5 - u * w, 0.5 - v * h)
      compositeLayer(
        ctx,
        w,
        h,
        { mask: l.effects?.mask },
        1,
        (local) => paintArtwork(local, p, l, w, h),
        l.kind,
      )
      ctx.restore()
      if (ctx.getImageData(0, 0, 1, 1).data[3] > 30) yield l
      continue
    }
    if (l.kind === 'text') {
      yield l
      continue
    }
    ctx.clearRect(0, 0, 1, 1)
    if (l.kind === 'image') {
      const img = loaded.get(assetById(l.assetId, p)?.image || '')
      if (!img) continue
      ctx.drawImage(img, Math.floor(u * img.width), Math.floor(v * img.height), 1, 1, 0, 0, 1, 1)
    } else {
      ctx.save()
      ctx.scale(512, 512 / l.ratio)
      ctx.translate(-u, -v)
      pattern(ctx, l.assetId, p.paint, 1, 1)
      ctx.restore()
    }
    if (ctx.getImageData(0, 0, 1, 1).data[3] > 30) yield l
  }
  return undefined
}

type InkBounds = [number, number, number, number]
export type InkRegion = {
  face: Face
  union: InkBounds
  original: InkBounds
  current: InkBounds
}
function footprint(l: Decal, width: number, height: number): InkBounds {
  const radians = (l.rotation * Math.PI) / 180
  const c = Math.abs(Math.cos(radians)),
    s = Math.abs(Math.sin(radians))
  const x = l.width * width * 0.5,
    y = x / l.ratio
  // Include filter taps and antialiased edges of a rotated source image.
  const margin =
    3 + (l.effects?.shadow || l.effects?.outline ? effectMargin(l.effects, 2 * Math.min(x, y)) : 0)
  const u = (x * c + y * s + margin) / width,
    v = (x * s + y * c + margin) / height
  return [l.x - u, l.y - v, l.x + u, l.y + v]
}

// Cache the layers both below and above the moving decal so stacking, alpha
// and local protection masks stay correct throughout a drag.
function makePreview(p: Project, layer: Decal, canvas: HTMLCanvasElement) {
  const { width, height } = canvas
  const buffer = (w = width, h = height) => {
    const surface = document.createElement('canvas')
    surface.width = w
    surface.height = h
    const ctx = surface.getContext('2d')!
    ctx.imageSmoothingQuality = 'medium'
    return ctx
  }
  let below: CanvasRenderingContext2D | undefined
  let above: CanvasRenderingContext2D | undefined
  // A blend above the moving layer depends on the pixels underneath it.
  // Cache ordinary overlays up to that point, then replay the dependent tail.
  const dependent: Decal[] = []
  let front = false
  for (const next of p.layers) {
    if (next.id === layer.id) front = true
    else if (next.visible && next.face === layer.face) {
      if (front && (dependent.length || blendsInk(next))) dependent.push(next)
      else drawLayer(front ? (above ??= buffer()) : (below ??= buffer()), p, next)
    }
  }
  let image: HTMLCanvasElement | undefined
  if (layer.kind === 'image') {
    const url = assetById(layer.assetId, p)?.image
    const el = url && loaded.get(url)
    if (el && Math.max(el.width, el.height) > 1536) {
      const scale = 1536 / Math.max(el.width, el.height)
      const reduced = buffer(
        Math.max(1, Math.round(el.width * scale)),
        Math.max(1, Math.round(el.height * scale)),
      )
      image = reduced.canvas
      reduced.drawImage(el, 0, 0, image.width, image.height)
    }
  }
  const original = footprint(p.layers.find((l) => l.id === layer.id) ?? layer, width, height)
  return {
    project: p,
    id: layer.id,
    face: layer.face,
    below: below?.canvas,
    above: above?.canvas,
    dependent,
    image,
    original,
    previous: original,
  }
}

export class Prints {
  private transient?: ReturnType<typeof makePreview>
  region?: InkRegion
  readonly textures = {} as Record<Face, CanvasTexture>
  readonly skin = new Texture()
  readonly oppositeSkin = new Texture()
  private keys = new Map<Face, string>()
  private uploads?: Project['uploads']
  private max: number
  private maxAniso: number
  private sharp = false
  constructor(quality: number, aniso: number, readPixels = false) {
    this.max = quality
    this.maxAniso = aniso
    for (const face of faces) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 2
      if (readPixels) canvas.getContext('2d', { willReadFrequently: true })
      const t = new CanvasTexture(canvas)
      t.flipY = false
      t.anisotropy = Math.min(8, aniso)
      t.colorSpace = SRGBColorSpace
      this.textures[face] = t
    }
    for (const texture of [this.skin, this.oppositeSkin]) {
      texture.flipY = false
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = Math.min(8, aniso)
    }
  }
  detail(sharp: boolean) {
    if (this.sharp === sharp) return
    this.sharp = sharp
    for (const texture of [...Object.values(this.textures), this.skin, this.oppositeSkin]) {
      const value = Math.min(this.maxAniso, sharp ? 16 : 8)
      if (value === texture.anisotropy) continue
      texture.anisotropy = value
      if (texture.image) texture.needsUpdate = true
    }
  }
  private readonly patch = new Texture()
  private readonly rect = new Box2()
  preview(p: Project, layer: Decal, renderer?: WebGLRenderer) {
    const face = layer.face
    const texture = this.textures[face]
    const canvas: HTMLCanvasElement = texture.image
    const first =
      !this.transient ||
      this.transient.id !== layer.id ||
      this.transient.project !== p ||
      this.transient.face !== face
    if (first) {
      const width = isSide(face) ? 1536 : 1024
      if (canvas.width !== width) {
        texture.dispose()
        canvas.width = width
        canvas.height = Math.round(width / printRatios[face])
      }
      this.keys.delete(face)
      this.transient = makePreview(p, layer, canvas)
    }
    const transient = this.transient!
    const { below, above, image, original, previous } = transient
    // Vector graphics may include glow or glyphs beyond the bounding box.
    // For raster layers only the old and new footprint can change.
    if (layer.kind === 'image') {
      const current = footprint(layer, canvas.width, canvas.height)
      const union: InkBounds = [
        Math.min(previous[0], current[0]),
        Math.min(previous[1], current[1]),
        Math.max(previous[2], current[2]),
        Math.max(previous[3], current[3]),
      ]
      this.region = { face, union, original, current }
      transient.previous = current
    } else this.region = undefined
    const ctx = canvas.getContext('2d')!
    // The first preview uses a smaller working texture. Subsequent moves
    // repaint the old/new footprints only, including any protected cutouts.
    let partial = false
    if (!first && this.region) {
      const { width: w, height: h } = canvas
      const [u, v, r, b] = this.region.union
      const x = Math.max(0, Math.floor(u * w)),
        y = Math.max(0, Math.floor(v * h))
      const right = Math.min(w, Math.ceil(r * w)),
        bottom = Math.min(h, Math.ceil(b * h))
      if (right <= x || bottom <= y) return
      if ((right - x) * (bottom - y) < w * h * 0.68) {
        partial = true
        this.rect.min.set(x, y)
        this.rect.max.set(right, bottom)
        ctx.save()
        ctx.beginPath()
        ctx.rect(x, y, right - x, bottom - y)
        ctx.clip()
      }
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'low'
    if (below) ctx.drawImage(below, 0, 0)
    drawLayer(ctx, p, layer, canvas, image)
    if (above) ctx.drawImage(above, 0, 0)
    for (const next of transient.dependent) drawLayer(ctx, p, next, canvas)
    maskZones(ctx, p, face, canvas)
    if (partial) ctx.restore()
    if (partial && renderer) {
      // WebGL 2 takes the clipped original Canvas directly, with no CPU
      // readback, and regenerates mips for perspective-correct lettering.
      this.patch.image = canvas
      renderer.copyTextureToTexture(this.patch, texture, this.rect, this.rect.min)
    } else texture.needsUpdate = true
  }
  // A multi-layer transform can contain non-contiguous layers, masks and
  // blend modes. Recompose only their face in paint order, never the atlas.
  previewBatch(p: Project, face: Face, moving: readonly Decal[]) {
    this.transient = undefined
    this.region = undefined
    this.keys.delete(face)
    const t = this.textures[face]
    const width = isSide(face) ? 1536 : 1024
    if (t.image.width !== width) t.dispose()
    const byId = new Map(moving.map((l) => [l.id, l]))
    renderPrint({ ...p, layers: p.layers.map((l) => byId.get(l.id) ?? l) }, face, width, false, t.image)
    t.needsUpdate = true
  }
  update(p: Project, draft = false, forceWidth?: number) {
    this.transient = undefined
    this.region = undefined
    if (p.uploads !== this.uploads) {
      // Two versions of the same portable project may reuse layer and asset IDs.
      this.keys.clear()
      this.uploads = p.uploads
    }
    for (const face of faces) {
      const layers = p.layers.filter((l) => l.face === face && l.visible)
      const k = JSON.stringify([layers, zonesOn(p, face), p.paint.primary, p.paint.accent, p.paint.line])
      const t = this.textures[face]
      const w = layers.length
        ? (isSide(face) ? 1 : face === 'roof' ? 0.25 : 0.5) * (forceWidth || this.max)
        : 8
      if (this.keys.get(face) === k && (draft || t.image.width === w)) continue
      this.keys.set(face, k)
      const width = draft ? Math.min(w, isSide(face) ? 1536 : 1024) : w
      if (t.image.width !== width) t.dispose()
      renderPrint(p, face, width, false, t.image)
      t.needsUpdate = true
    }
    const skin = p.skin?.carId === p.carId ? p.skin : undefined
    const ids = [skin?.assetId, skin?.oppositeId === skin?.assetId ? undefined : skin?.oppositeId]
    for (const [i, texture] of [this.skin, this.oppositeSkin].entries()) {
      const id = ids[i]
      const asset = id ? assetById(id, p) : undefined
      const source = asset?.image && loaded.get(asset.image)
      const img = source && asset?.uvLayout === 'tesla' ? previews.get(source)?.canvas : source
      if (texture.image === (img || null)) continue
      texture.dispose()
      texture.image = img || null
      if (img) texture.needsUpdate = true
    }
    clearUnused(p)
  }
  dispose() {
    this.transient = undefined
    this.region = undefined
    this.patch.image = null
    Object.values(this.textures).forEach((t) => t.dispose())
    this.skin.dispose()
    this.oppositeSkin.dispose()
  }
}
