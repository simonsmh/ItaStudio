import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import type { Panorama } from '../studio/types'

// The alpha and byte order below match HDRLoader. Keep linear radiance for
// lighting separate from the non-linear, tone-mapped photo seen by the camera.
export function checkPanorama(w: number, h: number, hdr = false) {
  if (
    w < 64 ||
    h < 32 ||
    w > 8192 ||
    h > 4096 ||
    Math.abs(w / h - 2) > 0.055 ||
    (hdr && w * h > 16 * 1024 * 1024)
  )
    throw Error(
      hdr
        ? '请选择 2∶1 的 Radiance HDR 全景，最多 1600 万像素'
        : '请选择横向 2∶1 等距柱状全景图，最大 8192 × 4096',
    )
}
export function readHDR(bytes: ArrayBuffer, time: Panorama['time'] = 'day') {
  const header = new TextDecoder().decode(new Uint8Array(bytes, 0, Math.min(4096, bytes.byteLength)))
  const match = header.match(/-Y\s+(\d+)\s+\+X\s+(\d+)/)
  if (!match || !header.includes('32-bit_rle_rgbe')) throw Error('需要 -Y +X 排列的 Radiance RGBE 全景')
  checkPanorama(Number(match[2]), Number(match[1]), true)
  const { data, width, height } = new HDRLoader().setDataType(T.FloatType).parse(bytes)
  if (!(data instanceof Float32Array) || data.length !== width * height * 4) throw Error('HDR 文件不完整')
  // Robust global exposure without clipping small high-energy sources.
  let log = 0,
    weight = 0
  for (let i = 0; i < data.length; i += 4 * 31) {
    log += Math.log(0.00005 + data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722)
    weight++
  }
  const reference = Math.exp(log / weight)
  const gain = Math.min(
    24,
    Math.max(0.005, (time === 'night' ? 0.031 : time === 'studio' ? 0.135 : 0.152) / reference),
  )
  const lightingGain = Math.min(32, Math.max(0.005, (time === 'night' ? 0.066 : 0.17) / reference))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const dest = ctx.createImageData(width, height)
  for (let i = 0; i < data.length; i += 4) {
    // Compress the peak, then scale RGB together so emissive signs retain hue.
    const peak = Math.max(data[i], data[i + 1], data[i + 2]) * gain
    const t = peak < 0.72 ? peak : 1 - 0.0784 / (peak - 0.44)
    const compress = peak > 0 ? t / peak : 1
    const keepColor = 1 / (1 + 0.17 * (peak - t))
    for (let c = 0; c < 3; c++) {
      const v = data[i + c] * gain * compress
      dest.data[i + c] = Math.pow(Math.max(0, t + (v - t) * keepColor), 1 / 2.2) * 255
    }
    dest.data[i + 3] = 255
  }
  ctx.putImageData(dest, 0, 0)
  return { canvas, probe: probeFor(data, width, height, lightingGain) }
}
function probeFor(data: Float32Array | Uint8ClampedArray, w: number, h: number, gain: number) {
  const W = 1024,
    H = 512
  const values = new Uint16Array(W * H * 4)
  const srgb = data instanceof Uint8ClampedArray
  const decode = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2))
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = 4 * (y * W + x)
      const x0 = Math.floor((x * w) / W),
        x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / W))
      const y0 = Math.floor((y * h) / H),
        y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / H))
      const scale = gain / ((x1 - x0) * (y1 - y0))
      for (let k = 0; k < 3; k++) {
        let radiance = 0
        for (let j = y0; j < y1; j++)
          for (let i = x0; i < x1; i++) {
            const p = data[4 * (i + j * w) + k]
            radiance += srgb ? decode[p] * (0.65 + 1.6 * decode[p] ** 4) : Math.min(p, 5000)
          }
        values[at + k] = T.DataUtils.toHalfFloat(Math.min(256, radiance * scale))
      }
      values[at + 3] = 15360
    }
  const map = new T.DataTexture(values, W, H, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.flipY = true
  map.needsUpdate = true
  return map
}
export async function loadPanorama(item: Panorama) {
  let photo: T.Texture, probe: T.DataTexture
  if (item.hdr) {
    if (!item.src.startsWith('data:application/octet-stream;base64,')) throw Error('无效的全景数据')
    const data = await (await fetch(item.src)).arrayBuffer()
    const result = readHDR(data, item.time)
    probe = result.probe
    photo = new T.CanvasTexture(result.canvas)
  } else {
    if (!/^data:image\/(jpeg|png|webp|avif);base64,/.test(item.src)) throw Error('无效的全景图片')
    photo = await new T.TextureLoader().loadAsync(item.src)
    const img = photo.image as HTMLImageElement
    checkPanorama(img.width, img.height)
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 512
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, 1024, 512)
    probe = probeFor(ctx.getImageData(0, 0, 1024, 512).data, 1024, 512, 1)
    canvas.width = canvas.height = 1
  }
  photo.colorSpace = T.SRGBColorSpace
  photo.wrapS = T.RepeatWrapping
  photo.needsUpdate = true
  return { photo, probe }
}
