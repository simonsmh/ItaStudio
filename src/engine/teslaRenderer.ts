import { assetById, carById } from '../data/library'
import { paintShopId, type ProjectedUnderlay } from './tesla'
import { atlasSide, projectedTexel } from './teslaLookup'
import { faces, skinOn, skinOpacityOn, type Face, type Project } from '../studio/types'
import { loadPrintAssets, loadImage, renderPrint } from './print'
import { atlasWidth, fetchMask, registerPanels, type Sample } from './teslaProjection'

const sourceWidths: Record<Face, number> = {
  left: 2048,
  right: 2048,
  front: 1024,
  rear: 1024,
  roof: 768,
  hood: 1024,
}

// Use the same draw order, sampled paint palette, vector paths, typefaces and
// exclusion masks as the editor. A knockout reveals the paint or optional
// Tesla atlas beneath the design. Filter premultiplied colors to avoid halos.
function facePixels(p: Project, face: Face, overAtlas: boolean) {
  const canvas = renderPrint(p, face, sourceWidths[face])
  const ctx = canvas.getContext('2d')!
  if (!overAtlas) {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = p.paint.base
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  canvas.width = canvas.height = 0
  if (overAtlas) {
    const data = image.data
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] / 255
      if (a !== 1) {
        data[i] *= a
        data[i + 1] *= a
        data[i + 2] *= a
      }
    }
  }
  return image
}

// Grow each painted edge into unused texels without writing across an island
// boundary. The vehicle's filtered UV lookup must not sample transparent black.
export function bleedEdges(data: Uint8ClampedArray, width: number, height: number, radius = 3) {
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height)
  const frontier = new Uint32Array(width * height)
  let end = 0
  for (let i = 0; i < pixels.length; i++) {
    if (!pixels[i]) continue
    const x = i % width
    if (
      (x && !pixels[i - 1]) ||
      (x < width - 1 && !pixels[i + 1]) ||
      (i >= width && !pixels[i - width]) ||
      (i < pixels.length - width && !pixels[i + width])
    )
      frontier[end++] = i
  }
  let start = 0
  for (let pass = 0; pass < radius; pass++) {
    const stop = end
    for (; start < stop; start++) {
      const i = frontier[start],
        x = i % width
      for (
        let y = Math.max(0, i - width - x);
        y <= Math.min(pixels.length - width, i + width - x);
        y += width
      ) {
        const last = y + Math.min(width - 1, x + 1)
        for (let n = y + Math.max(0, x - 1); n <= last; n++)
          if (!pixels[n]) {
            pixels[n] = pixels[i]
            frontier[end++] = n
          }
      }
    }
  }
}

// Preserve uploaded Paint Shop pixels at their original coordinates. Never
// round-trip through the approximate 3D preview. For all other layouts the
// sheet contains the visible paint surface with each side's opacity baked in.
// Extend its exposed edges to match the official panel outlines and avoid
// losing color when the user reimports an edited sheet.
async function projectUnderlay(
  p: Project,
  id: string,
  mask: Uint8Array,
  panels: ReturnType<typeof registerPanels>,
  signal?: AbortSignal,
  projected?: ProjectedUnderlay,
) {
  const skin = p.skin
  if (!skin || skin.carId !== p.carId || paintShopId(p.carId) !== id) return
  const car = carById(p)
  const paint = Number.parseInt(p.paint.base.slice(1), 16)
  const out = new Uint8ClampedArray(mask.length * 4)
  for (let j = 0; j < out.length; j += 4) {
    out[j] = paint >> 16
    out[j + 1] = (paint >> 8) & 255
    out[j + 2] = paint & 255
    out[j + 3] = 255
  }
  const point: Sample = { x: 0, y: 0, face: null }
  let used = false
  const left = skinOn(skin, 'left')
  const right = skinOn(skin, 'right')
  for (const key of new Set([left, right])) {
    if (!key) continue
    const asset = assetById(key, p)
    if (!asset?.image) continue
    const exact = asset.uvLayout === 'tesla'
    let mapped: ProjectedUnderlay
    if (!exact) {
      if (!projected) throw Error('三维视图尚未就绪')
      mapped = projected
    } else {
      const source = await loadImage(asset.image)
      signal?.throwIfAborted()
      const canvas = document.createElement('canvas')
      const w = (canvas.width = atlasWidth)
      const h = (canvas.height = mask.length / atlasWidth)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw Error('无法创建车衣画布')
      ctx.drawImage(source, 0, 0, w, h)
      mapped = ctx.getImageData(0, 0, w, h)
      canvas.width = canvas.height = 0
    }
    const { width: w, height: h, data: rgba } = mapped
    used = true
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue
      const x = i % atlasWidth,
        y = (i / atlasWidth) | 0
      const side = atlasSide(id, x, y)
      if ((side === 'left' ? left : right) !== key) continue
      let src = i * 4
      if (!exact) {
        panels[mask[i]](x + 0.5, y + 0.5, point)
        const texel = projectedTexel(car, point, side, w, h)
        if (texel < 0) continue
        src = texel * 4
      }
      const alpha = ((exact ? skinOpacityOn(skin, side) : 1) * rgba[src + 3]) / 255
      for (let k = 0; k < 3; k++) {
        const j = i * 4 + k
        out[j] += (rgba[src + k] - out[j]) * alpha
      }
    }
  }
  return used ? out : undefined
}

export async function renderAtlas(
  p: Project,
  id: string,
  signal?: AbortSignal,
  base?: HTMLCanvasElement,
  projected?: ProjectedUnderlay,
) {
  signal?.throwIfAborted()
  const expectedHeight = id === 'cybertruck' ? 768 : 1024
  if (base && (base.width !== atlasWidth || base.height !== expectedHeight))
    throw Error('车衣底图尺寸应为 1024 × ' + expectedHeight)
  // Raw GLB UVs are specific to an individual mesh, not Tesla Paint Shop UVs.
  const [mask] = await Promise.all([fetchMask(id, signal), loadPrintAssets({ ...p, skin: undefined })])
  signal?.throwIfAborted()
  const canvas = document.createElement('canvas')
  const width = (canvas.width = atlasWidth)
  const height = (canvas.height = mask.length / width)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw Error('无法创建车衣画布')
  // The base is already in the vehicle's UV space. Copy it 1:1, without
  // warping it as a side view or touching the caller's canvas.
  let underlay: Uint8ClampedArray | undefined
  if (base) {
    ctx.fillStyle = p.paint.base
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(base, 0, 0)
    underlay = ctx.getImageData(0, 0, width, height).data
  }
  const panels = registerPanels(id, mask)
  if (!base) underlay = await projectUnderlay(p, id, mask, panels, signal, projected)
  signal?.throwIfAborted()
  const textures: Partial<Record<Face, ImageData>> = {}
  for (const face of faces)
    if (p.layers.some((l) => l.visible && l.face === face)) {
      signal?.throwIfAborted()
      textures[face] = facePixels(p, face, !!underlay)
    }
  const frame = ctx.createImageData(width, height)
  const { data: out } = frame
  const paint = Number.parseInt(p.paint.base.slice(1), 16)
  const point: Sample = { x: 0, y: 0, face: 'left' }
  // A two-by-two rotated grid with bilinear filtering retains fine type and
  // art on sloping islands without amplifying single-pixel aliasing.
  const dx = [0.375, 0.875, 0.125, 0.625],
    dy = [0.125, 0.375, 0.625, 0.875]
  for (let y = 0; y < height; y++) {
    if (!(y % 96)) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      signal?.throwIfAborted()
    }
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!mask[i]) continue
      const dest = i * 4
      const red = underlay ? underlay[dest] : paint >> 16
      const green = underlay ? underlay[dest + 1] : (paint >> 8) & 255
      const blue = underlay ? underlay[dest + 2] : paint & 255
      const panel = panels[mask[i]]
      let r = 0,
        g = 0,
        b = 0
      for (let k = 0; k < 4; k++) {
        panel(x + dx[k], y + dy[k], point)
        const image = point.face && textures[point.face]
        if (!image || point.x < 0 || point.y < 0 || point.x > 1 || point.y > 1) {
          r += red
          g += green
          b += blue
          continue
        }
        const { width: w, height: h, data } = image
        const u = Math.max(0, Math.min(w - 1.001, point.x * w - 0.5)),
          v = Math.max(0, Math.min(h - 1.001, point.y * h - 0.5))
        const a = u | 0,
          c = v | 0,
          s = u - a,
          t = v - c
        const top = (c * w + a) * 4,
          bottom = top + w * 4
        const tl = (1 - s) * (1 - t),
          tr = s * (1 - t),
          bl = (1 - s) * t,
          br = s * t
        r += data[top] * tl + data[top + 4] * tr + data[bottom] * bl + data[bottom + 4] * br
        g += data[top + 1] * tl + data[top + 5] * tr + data[bottom + 1] * bl + data[bottom + 5] * br
        b += data[top + 2] * tl + data[top + 6] * tr + data[bottom + 2] * bl + data[bottom + 6] * br
        if (underlay) {
          const remaining =
            1 -
            (data[top + 3] * tl + data[top + 7] * tr + data[bottom + 3] * bl + data[bottom + 7] * br) / 255
          r += remaining * red
          g += remaining * green
          b += remaining * blue
        }
      }
      out[dest] = r * 0.25
      out[dest + 1] = g * 0.25
      out[dest + 2] = b * 0.25
      out[dest + 3] = 255
    }
  }
  signal?.throwIfAborted()
  bleedEdges(out, width, height)
  ctx.putImageData(frame, 0, 0)
  return canvas
}
