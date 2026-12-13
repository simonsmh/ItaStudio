// Transfer the current GLB/studio underlay to a single, independently editable
// studio sheet. Work in mesh space, so no camera, decal, lighting or canvas
// resolution can enter the file. This module is only loaded during export.
import { Vector3 } from 'three'
import { skinLayoutOn, skinOn, skinOpacityOn, type Skin, type UVSide } from '../studio/types'
import { unwrapPaint } from './bodyUV'
import type { Vehicle } from './surfaces'
import type { Prints } from './print'
import { streamPng } from './large-png'

type Body = Pick<Vehicle, 'car' | 'nodes' | 'studioUV'>
type Source = HTMLImageElement | HTMLCanvasElement
type Pixels = Pick<ImageData, 'width' | 'height' | 'data'>
type Indices = ArrayLike<number>
type Patch = { points: Float32Array; index: Indices }
type Sampler = (u: number, v: number, out: Uint8ClampedArray, i: number, strength: number) => void
type Layer = { sample: Sampler; native: boolean; strength: number }
const stride = 6

// Preserve the original per-corner UV even when the model uses the same
// texels for both doors. Keep signed Z for triangles crossing the centreline.
export function preparePatches(body: Body, size: number) {
  const patches: Patch[] = []
  const p = new Vector3()
  for (const mesh of body.nodes) {
    const g = mesh.geometry
    const pos = g.attributes.position
    const raw = g.attributes[body.studioUV ? '_nativeuv' : 'uv']
    const atlas = body.studioUV ? null : unwrapPaint(g, mesh.matrixWorld, body.car)
    const count = atlas ? atlas.source.length : pos.count
    const points = new Float32Array(count * stride)
    for (let i = 0; i < count; i++) {
      const j = atlas ? atlas.source[i] : i
      const u = atlas ? atlas.uv[2 * i] : g.attributes.uv.getX(i)
      const v = atlas ? atlas.uv[2 * i + 1] : g.attributes.uv.getY(i)
      p.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld)
      const k = i * stride
      points[k] = u * size - 0.5
      points[k + 1] = v * size - 0.5
      points[k + 2] = raw?.getX(j) ?? 0
      points[k + 3] = raw?.getY(j) ?? 0
      points[k + 4] = p.z
      // Depth from the outside of this chart. Select the outermost panel
      // where a handle, return lip or body crease projects over another face.
      points[k + 5] = v < 0.235 ? p.z : v < 0.47 ? -p.z : v < 0.75 ? p.y : u < 0.5 ? -p.x : p.x
    }
    const index = atlas?.index ?? g.index?.array ?? Uint32Array.from({ length: count }, (_, i) => i)
    patches.push({ points, index })
  }
  return patches
}

// Bilinear filtering in premultiplied space avoids dark fringes at cutouts.
// All input textures have flipY=false, with the PNG origin at the top left.
function bilinear(
  image: Pixels,
  x: number,
  y: number,
  out: Uint8ClampedArray,
  i: number,
  strength: number,
) {
  const { width, height, data } = image
  const x0 = Math.floor(x),
    y0 = Math.floor(y)
  const dx = x - x0,
    dy = y - y0
  const a = 4 * (y0 * width + x0)
  const b = x0 + 1 < width ? a + 4 : a
  const c = y0 + 1 < height ? a + 4 * width : a
  const d = c + b - a
  const wa = (1 - dx) * (1 - dy) * data[a + 3],
    wb = dx * (1 - dy) * data[b + 3]
  const wc = (1 - dx) * dy * data[c + 3],
    wd = dx * dy * data[d + 3]
  const alpha = wa + wb + wc + wd
  if (alpha === 0) return
  for (let j = 0; j < 3; j++)
    out[i + j] = (data[a + j] * wa + data[b + j] * wb + data[c + j] * wc + data[d + j] * wd) / alpha
  out[i + 3] = alpha * strength
}

// Read large sources on demand. Two 8K inputs would otherwise require a
// second 512 MiB copy just to read samples, before the output PNG is built.
function sampler(source: Source): Sampler {
  const width = 'naturalWidth' in source ? source.naturalWidth : source.width
  const height = 'naturalHeight' in source ? source.naturalHeight : source.height
  const tile = width * height <= 4096 * 2048 ? Math.max(width, height) : 512
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(tile + 1, width)
  canvas.height = Math.min(tile + 1, height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw Error('没有可用的平面画布')
  const pages = new Map<number, ImageData>()
  let last = -1,
    image: ImageData
  return (u, v, out, i, strength) => {
    const x = Math.min(width - 1, Math.max(0, u * width - 0.5)),
      y = Math.min(height - 1, Math.max(0, v * height - 0.5))
    const sx = Math.floor(x / tile) * tile,
      sy = Math.floor(y / tile) * tile
    const key = sy * width + sx
    if (last !== key) {
      let page = pages.get(key)
      if (!page) {
        const w = Math.min(tile + 1, width - sx),
          h = Math.min(tile + 1, height - sy)
        ctx.clearRect(0, 0, w, h)
        ctx.drawImage(source, sx, sy, w, h, 0, 0, w, h)
        page = ctx.getImageData(0, 0, w, h)
        if (ctx.isContextLost?.()) throw Error('内存不足，请选择较小的分面尺寸')
        if (pages.size >= 24) pages.delete(pages.keys().next().value!)
        pages.set(key, page)
      }
      image = page
      last = key
    }
    bilinear(image, x - sx, y - sy, out, i, strength)
  }
}

// Only expand into uncovered mesh edges. A deliberately transparent area or
// an empty half is still covered, so its neighbour cannot bleed across it.
function extend(data: Uint32Array, depth: Float32Array, width: number, margin: number) {
  for (let pass = 0; pass < margin; pass++) {
    const next = -1e5 - pass
    for (let i = width + 1; i < data.length - width - 1; i++) {
      if (depth[i] !== -Infinity || i % width === 0 || i % width === width - 1) continue
      const from =
        depth[i - 1] > next
          ? i - 1
          : depth[i + 1] > next
            ? i + 1
            : depth[i - width] > next
              ? i - width
              : depth[i + width] > next
                ? i + width
                : -1
      if (from >= 0) {
        data[i] = data[from]
        depth[i] = next
      }
    }
  }
}

export function rasterizeUnderlay(patches: Patch[], size: number, left?: Layer, right?: Layer) {
  return (x: number, y: number, w: number, h: number, margin = 2, coverage?: Uint16Array) => {
    const width = w + margin * 2,
      height = h + margin * 2,
      x0 = x - margin,
      y0 = y - margin
    const pixels = new Uint8ClampedArray(width * height * 4)
    const packed = new Uint32Array(pixels.buffer)
    const depth = new Float32Array(width * height).fill(-Infinity)
    for (const { points: p, index } of patches) {
      for (let k = 0; k < index.length; k += 3) {
        const a = index[k] * stride,
          b = index[k + 1] * stride,
          c = index[k + 2] * stride
        const ax = p[a],
          ay = p[a + 1],
          bx = p[b],
          by = p[b + 1],
          cx = p[c],
          cy = p[c + 1]
        const minY = Math.max(y0, Math.ceil(Math.min(ay, by, cy))),
          maxY = Math.min(y0 + height - 1, Math.floor(Math.max(ay, by, cy)))
        if (minY > maxY) continue
        const minX = Math.max(x0, Math.ceil(Math.min(ax, bx, cx))),
          maxX = Math.min(x0 + width - 1, Math.floor(Math.max(ax, bx, cx)))
        if (minX > maxX) continue
        const du = bx - ax,
          dv = by - ay,
          eu = cx - ax,
          ev = cy - ay
        const det = du * ev - dv * eu
        if (Math.abs(det) < 1e-9) continue
        for (let py = minY; py <= maxY; py++) {
          const row = (py - y0) * width - x0
          for (let px = minX; px <= maxX; px++) {
            const t = ((px - ax) * ev - (py - ay) * eu) / det,
              r = ((py - ay) * du - (px - ax) * dv) / det
            const s = 1 - t - r
            if (s < -1e-7 || t < -1e-7 || r < -1e-7) continue
            const i = row + px
            const z = p[a + 5] * s + p[b + 5] * t + p[c + 5] * r
            if (z < depth[i]) continue
            depth[i] = z
            if (coverage) coverage[i] = 0
            packed[i] = 0
            const za = p[a + 4]
            const layer = za + (p[b + 4] - za) * t + (p[c + 4] - za) * r >= 0 ? left : right
            if (!layer || layer.strength <= 0) continue
            let u = (px + 0.5) / size,
              v = (py + 0.5) / size
            if (layer.native) {
              u = p[a + 2] * s + p[b + 2] * t + p[c + 2] * r
              v = p[a + 3] * s + p[b + 3] * t + p[c + 3] * r
              if ((u === 0 && v === 0) || !Number.isFinite(u + v)) continue
              u -= Math.floor(u)
              v -= Math.floor(v)
            }
            layer.sample(u, v, pixels, i * 4, layer.strength)
          }
        }
      }
    }
    if (!margin) return pixels
    extend(packed, depth, width, margin)
    const result = new Uint8ClampedArray(w * h * 4)
    for (let row = 0; row < h; row++) {
      const start = ((row + margin) * width + margin) * 4
      result.set(pixels.subarray(start, start + w * 4), row * w * 4)
    }
    return result
  }
}

function bake(body: Body, prints: Prints, skin: Skin, size: number) {
  const sources = new Map<string, Sampler>()
  const side = (half: UVSide) => {
    const id = skinOn(skin, half)
    if (!id) return
    if (!sources.has(id)) {
      const tex = id === skin.assetId ? prints.skin : prints.oppositeSkin
      if (!tex.image) throw Error('画布正在更新，请稍后重试')
      sources.set(id, sampler(tex.image as Source))
    }
    return {
      sample: sources.get(id)!,
      native: skinLayoutOn(skin, half) === 'native',
      strength: skinOpacityOn(skin, half),
    }
  }
  return rasterizeUnderlay(preparePatches(body, size), size, side('left'), side('right'))
}

export function downloadUnderlay(
  body: Body,
  prints: Prints,
  skin: Skin,
  size: number,
  signal?: AbortSignal,
  progress?: (n: number) => void,
) {
  if (![384, 2048, 4096, 8192].includes(size)) throw Error('不支持的模板尺寸')
  signal?.throwIfAborted()
  const draw = bake(body, prints, skin, size)
  return streamPng(
    size,
    size,
    (x, y, w, h) => draw(x, y, w, h, Math.max(2, size / 2048)),
    progress ?? (() => {}),
    signal,
  )
}

export async function reprojectForTesla(body: Body, prints: Prints, skin: Skin, signal?: AbortSignal) {
  const { lookupSize: size, fillChartGaps } = await import('./teslaLookup')
  signal?.throwIfAborted()
  const coverage = new Uint16Array(size * size).fill(65535)
  const draw = bake(body, prints, skin, size)
  const data = draw(0, 0, size, size, 0, coverage)
  // Unlike a PNG for hand editing, the registered Tesla panels can extend
  // beyond a visible chart. Extend the last texel within each half only.
  fillChartGaps(new Uint32Array(data.buffer), coverage)
  signal?.throwIfAborted()
  return { width: size, height: size, data }
}
