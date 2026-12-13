import { supportsSkin } from '../data/library'
import type { UVLayout } from '../studio/types'
import { captureBlob } from './stage'
import type { Vehicle } from './surfaces'
import { checkTeslaUV, teslaHeight, paintShopId } from './tesla'
import { streamPng } from './large-png'
import { templateCharts, traceUV, uvMask } from './uvRaster'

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
    const mask = await fetchMask(paintShopId(id), signal)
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
  signal?.throwIfAborted()
  const charts = await templateCharts(vehicle, layout)
  signal?.throwIfAborted()
  const mask = wire ? null : await uvMask(charts, size, signal)
  if (mask && typeof CompressionStream !== 'undefined') {
    let drawn = false
    const png = await streamPng(
      size,
      size,
      (x, y, w, h) => {
        const tile = mask(x, y, w, h)
        if (!drawn) drawn = new Uint32Array(tile.buffer).some((n) => n !== 0)
        return tile
      },
      () => {},
      signal,
    )
    if (!drawn) throw Error('此模型没有可用的原始 UV')
    return png
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('当前设备无法导出这个分辨率，请降低尺寸再试')
    if (mask) {
      // Older browsers without streaming deflate can still encode a canvas.
      let drawn = false
      for (let y = 0; y < size; y += 512) {
        const h = Math.min(512, size - y)
        const tile = mask(0, y, size, h)
        if (!drawn) drawn = new Uint32Array(tile.buffer).some((n) => n !== 0)
        const image = ctx.createImageData(size, h)
        image.data.set(tile)
        ctx.putImageData(image, 0, y)
      }
      if (!drawn) throw Error('此模型没有可用的原始 UV')
    } else {
      ctx.strokeStyle = '#77a8ff'
      ctx.lineWidth = Math.max(0.7, size / 4096)
      ctx.lineJoin = 'round'
      await traceUV(
        charts,
        size,
        (ax, ay, bx, by, cx, cy) => {
          ctx.moveTo(ax, ay)
          ctx.lineTo(bx, by)
          ctx.lineTo(cx, cy)
          ctx.closePath()
        },
        () => {
          ctx.stroke()
          ctx.beginPath()
        },
        signal,
      )
    }
    const result = await captureBlob(canvas)
    signal?.throwIfAborted()
    return result
  } finally {
    canvas.width = canvas.height = 0
  }
}
