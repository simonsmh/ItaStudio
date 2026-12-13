import { supportsSkin } from '../data/library'
import type { UVLayout } from '../studio/types'
import { captureBlob } from './stage'
import type { Vehicle } from './surfaces'
import { checkTeslaUV, teslaHeight } from './tesla'
import { unwrapPaint } from './bodyUV'

function coordinates(vehicle: Vehicle, mesh: Vehicle['nodes'][number], layout: UVLayout) {
  const g = mesh.geometry
  if (layout === 'studio' && !vehicle.studioUV) return unwrapPaint(g, mesh.matrixWorld, vehicle.car)
  const a = g.attributes[layout === 'native' && vehicle.studioUV ? '_nativeuv' : 'uv']
  if (!a) return
  const uv = new Float32Array(a.count * 2)
  for (let i = 0; i < a.count; i++) {
    uv[2 * i] = a.getX(i)
    uv[2 * i + 1] = a.getY(i)
  }
  return { uv, index: g.index?.array ?? Uint32Array.from({ length: a.count }, (_, i) => i) }
}

// Rasterize filled triangles into a single-channel union first. Antialiasing
// each triangle separately would leave cracks along every shared edge.
function fill(
  data: Uint32Array,
  side: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
) {
  if (ay > by) {
    ;[ax, bx] = [bx, ax]
    ;[ay, by] = [by, ay]
  }
  if (by > cy) {
    ;[bx, cx] = [cx, bx]
    ;[by, cy] = [cy, by]
  }
  if (ay > by) {
    ;[ax, bx] = [bx, ax]
    ;[ay, by] = [by, ay]
  }
  if (ay === cy) return
  const last = Math.min(side, Math.ceil(cy - 0.5)),
    step = (cx - ax) / (cy - ay)
  for (let y = Math.max(0, Math.ceil(ay - 0.5)); y < last; y++) {
    const t = y + 0.5
    const a = ax + (t - ay) * step
    const b = t < by ? ax + ((t - ay) * (bx - ax)) / (by - ay) : bx + ((t - by) * (cx - bx)) / (cy - by)
    const lo = Math.max(0, Math.ceil(Math.min(a, b) - 0.5)),
      hi = Math.min(side, Math.ceil(Math.max(a, b) - 0.5))
    if (hi > lo) data.fill(0xffffffff, y * side + lo, y * side + hi)
  }
}

export async function drawUVTemplate(
  vehicle: Vehicle,
  layout: UVLayout,
  size: number,
  wire: boolean,
  signal?: AbortSignal,
) {
  if (layout === 'tesla') {
    const id = vehicle.car.id
    checkTeslaUV(id, size, teslaHeight(id))
    if (wire) throw Error('Tesla 车衣仅提供原尺寸蒙版')
    const { fetchMask, atlasWidth } = await import('./teslaProjection')
    const mask = await fetchMask(id, signal)
    const canvas = document.createElement('canvas')
    canvas.width = atlasWidth
    canvas.height = teslaHeight(id)
    try {
      const ctx = canvas.getContext('2d')!
      const image = ctx.createImageData(canvas.width, canvas.height)
      const pixels = new Uint32Array(image.data.buffer)
      for (let i = 0; i < mask.length; i++) if (mask[i]) pixels[i] = 0xffffffff
      ctx.putImageData(image, 0, 0)
      const result = await captureBlob(canvas)
      signal?.throwIfAborted()
      return result
    } finally {
      canvas.width = canvas.height = 0
    }
  }
  if (layout === 'native' && !supportsSkin(vehicle.car)) throw Error('此模型没有可用的原始 UV')
  if (![384, 2048, 4096, 8192].includes(size)) throw Error('不支持的模板尺寸')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('当前设备无法导出这个分辨率，请降低尺寸再试')
  const image = wire ? null : ctx.createImageData(size, size)
  const mask = image && new Uint32Array(image.data.buffer)
  ctx.strokeStyle = '#77a8ff'
  ctx.lineWidth = Math.max(0.7, size / 4096)
  ctx.lineJoin = 'round'
  let drawn = false,
    last = performance.now()
  try {
    for (const mesh of vehicle.nodes) {
      signal?.throwIfAborted()
      const data = coordinates(vehicle, mesh, layout)
      if (!data) continue
      const { index, uv } = data
      for (let i = 0; i < index.length; i += 3) {
        if (i % 12288 === 0) {
          if (wire) {
            ctx.stroke()
            ctx.beginPath()
          }
          if (performance.now() - last > 16) {
            await new Promise<void>((resolve) => setTimeout(resolve, 0))
            signal?.throwIfAborted()
            last = performance.now()
          }
        }
        const a = index[i] * 2,
          b = index[i + 1] * 2,
          c = index[i + 2] * 2
        const ax = uv[a],
          ay = uv[a + 1],
          bx = uv[b],
          by = uv[b + 1],
          cx = uv[c],
          cy = uv[c + 1]
        if (
          !Number.isFinite(ax + ay + bx + by + cx + cy) ||
          Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) < 1e-12
        )
          continue
        // Account for native atlases using negative or neighbouring UV tiles.
        const x0 = Math.floor(Math.min(ax, bx, cx)),
          x1 = Math.ceil(Math.max(ax, bx, cx))
        const y0 = Math.floor(Math.min(ay, by, cy)),
          y1 = Math.ceil(Math.max(ay, by, cy))
        if (x1 - x0 > 3 || y1 - y0 > 3) continue
        for (let x = x0; x < x1; x++)
          for (let y = y0; y < y1; y++) {
            const xA = (ax - x) * size,
              yA = (ay - y) * size,
              xB = (bx - x) * size,
              yB = (by - y) * size,
              xC = (cx - x) * size,
              yC = (cy - y) * size
            if (mask) fill(mask, size, xA, yA, xB, yB, xC, yC)
            else {
              ctx.moveTo(xA, yA)
              ctx.lineTo(xB, yB)
              ctx.lineTo(xC, yC)
              ctx.closePath()
            }
            drawn = true
          }
      }
    }
    if (!drawn) throw Error('此模型没有可用的原始 UV')
    if (image) ctx.putImageData(image, 0, 0)
    else ctx.stroke()
    const result = await captureBlob(canvas)
    signal?.throwIfAborted()
    return result
  } finally {
    canvas.width = canvas.height = 0
  }
}
