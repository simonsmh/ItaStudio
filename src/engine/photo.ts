import type { PerspectiveCamera, WebGLRenderer } from 'three'
import { maxPngBand, streamPng } from './large-png'
import { photoCamera, photoOffsets, type PhotoSamples } from './photoFrame'
import type { Tile } from './tiles'

export type { PhotoSamples }
export type PhotoProgress = (done: number, total: number, encoding: boolean) => void

export interface DrivePhotoOptions {
  samples?: PhotoSamples
  progress?: PhotoProgress
  signal?: AbortSignal
  longSide?: number
}

interface PhotoRequest {
  canvas: HTMLCanvasElement
  renderer?: WebGLRenderer
  camera: PerspectiveCamera
  width: number
  height: number
  format: string
  samples: PhotoSamples
  signal?: AbortSignal
  progress?: PhotoProgress
  validate?: () => void
  draw: (
    camera: PerspectiveCamera,
    tile: Tile,
    fullCamera: PerspectiveCamera,
    sample: number,
  ) => void | Promise<void>
}

export function photoDimensions(canvas: HTMLCanvasElement, longSide: number) {
  if (!Number.isInteger(longSide) || longSide < 1 || longSide > 16384) throw Error('图像尺寸超出范围')
  const aspect = Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight)
  return {
    width: Math.max(1, Math.round(longSide * Math.min(1, aspect))),
    height: Math.max(1, Math.round(longSide / Math.max(1, aspect))),
  }
}

// A uniform footprint avoids reallocation and keeps the mip chain aligned
// even on the shorter final row. PNG scanline storage is bounded separately.
export function photoGrid(width: number, height: number, gpuMax?: number) {
  const software = gpuMax === undefined
  const bleed = software ? 24 : 128
  const align = software ? 8 : 128
  const cap = software ? 1280 : Math.min(2048, gpuMax - 2 * bleed)
  const w = Math.floor(cap / align) * align
  const h = Math.floor(Math.min(w, maxPngBand(width), software ? 768 : 1280) / align) * align
  if (!(w > 0 && h > 0)) throw Error('图形设备的可用绘制区域不足')
  if (width <= w && height <= h) return { width, height, bleed: 0 }
  const step = (n: number, limit: number) => Math.ceil(n / Math.ceil(n / limit) / align) * align
  return { width: step(width, w), height: step(height, h), bleed }
}

// Output from both film pipelines is opaque sRGB. Average it in linear light.
// Thirteen bits per contribution fit eight samples in a 16-bit accumulator.
const linear = Uint16Array.from({ length: 256 }, (_, i) => {
  const v = i / 255
  return Math.round(8191 * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
})
const curves = new Map<PhotoSamples, Uint8Array>()
function srgb(samples: PhotoSamples) {
  let curve = curves.get(samples)
  if (!curve) {
    curve = Uint8Array.from({ length: 8191 * samples + 1 }, (_, i) => {
      const v = i / (8191 * samples)
      return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
    })
    curves.set(samples, curve)
  }
  return curve
}

function accumulate(
  input: Uint8Array | Uint8ClampedArray,
  sum: Uint16Array,
  width: number,
  height: number,
  bottomUp: boolean,
) {
  let at = 0
  for (let row = 0; row < height; row++) {
    const from = (bottomUp ? height - 1 - row : row) * width * 4
    const end = from + width * 4
    for (let i = from; i < end; i += 4) {
      sum[at++] += linear[input[i]]
      sum[at++] += linear[input[i + 1]]
      sum[at++] += linear[input[i + 2]]
    }
  }
}

function freezeView(canvas: HTMLCanvasElement) {
  if (!canvas.isConnected) return
  const overlay = document.createElement('canvas')
  overlay.width = canvas.width
  overlay.height = canvas.height
  overlay.setAttribute('aria-hidden', 'true')
  overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  overlay.getContext('2d', { alpha: false })?.drawImage(canvas, 0, 0)
  canvas.after(overlay)
  return overlay
}

const yieldUI = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// Avoid a long blocking readPixels on software-emulated WebGL. Both renderers
// preserve their drawing buffer until the next explicitly scheduled sample.
async function waitGpu(gl: WebGL2RenderingContext, check: () => void) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!fence) return
  try {
    gl.flush()
    for (;;) {
      const state = gl.clientWaitSync(fence, 0, 0)
      if (state === gl.WAIT_FAILED) throw Error('可用显存不足，请降低分辨率')
      if (state !== gl.TIMEOUT_EXPIRED) return
      await yieldUI(4)
      check()
    }
  } finally {
    gl.deleteSync(fence)
  }
}

export async function renderPhoto(request: PhotoRequest): Promise<Blob> {
  const { canvas, renderer, width, height, samples, format, progress, signal } = request
  const gl = renderer?.getContext() as WebGL2RenderingContext | undefined
  const check = () => {
    signal?.throwIfAborted()
    request.validate?.()
    if (gl?.isContextLost()) throw Error('可用显存不足，请降低分辨率')
  }
  check()
  if (
    ![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 16384) ||
    (format !== 'image/png' && (format !== 'image/jpeg' || Math.max(width, height) > 8192))
  )
    throw Error('图像尺寸超出范围')
  const offsets = photoOffsets(samples)
  const grid = photoGrid(
    width,
    height,
    gl &&
      Math.min(
        renderer!.capabilities.maxTextureSize,
        gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
      ),
  )
  const { bleed } = grid
  const drawWidth = grid.width + 2 * bleed,
    drawHeight = grid.height + 2 * bleed
  const total = Math.ceil(width / grid.width) * Math.ceil(height / grid.height) * samples
  let done = 0
  const full = request.camera.clone()
  progress?.(0, total, false)
  await yieldUI()
  check()
  const overlay = freezeView(canvas)
  let output: HTMLCanvasElement | undefined
  try {
    const cpu = !gl && canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    if (renderer && gl) {
      renderer.setSize(drawWidth, drawHeight, false)
      renderer.setRenderTarget(null)
      if (gl.drawingBufferWidth !== drawWidth || gl.drawingBufferHeight !== drawHeight)
        throw Error('显存不足，浏览器缩小了画布，请降低输出尺寸')
    } else {
      if (!cpu) throw Error('无法在此画布上启用软件渲染')
      canvas.width = drawWidth
      canvas.height = drawHeight
    }
    const pixels = grid.width * grid.height
    const sum = new Uint16Array(pixels * 3)
    const rgba = new Uint8ClampedArray(pixels * 4)
    const raw = new Uint8Array(rgba.buffer)
    const curve = srgb(samples)
    const read = async (x: number, y: number, w: number, h: number) => {
      const tile = {
        x: x - bleed,
        y: y - bleed,
        width: drawWidth,
        height: drawHeight,
        fullWidth: width,
        fullHeight: height,
        bleed,
      }
      sum.fill(0, 0, w * h * 3)
      for (const [sample, offset] of offsets.entries()) {
        if (done) await yieldUI()
        check()
        renderer?.clear()
        await request.draw(photoCamera(full, tile, offset), tile, full, sample)
        check()
        if (gl) {
          await waitGpu(gl, check)
          check()
          gl.readPixels(bleed, drawHeight - bleed - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw)
          if (gl.getError() !== gl.NO_ERROR) throw Error('读取分块失败，请降低导出尺寸')
          accumulate(raw, sum, w, h, true)
        } else if (cpu) {
          if (cpu.isContextLost?.()) throw Error('读取分块失败，请降低导出尺寸')
          accumulate(cpu.getImageData(bleed, bleed, w, h).data, sum, w, h, false)
        }
        progress?.(++done, total, false)
        check()
      }
      const result = rgba.subarray(0, w * h * 4)
      for (let i = 0, j = 0; i < result.length; i += 4) {
        result[i] = curve[sum[j++]]
        result[i + 1] = curve[sum[j++]]
        result[i + 2] = curve[sum[j++]]
        result[i + 3] = 255
      }
      if (done === total) {
        progress?.(done, total, true)
        await yieldUI()
        check()
      }
      return result
    }
    if (
      format === 'image/png' &&
      (typeof CompressionStream !== 'undefined' || Math.max(width, height) > 8192)
    ) {
      const blob = await streamPng(width, height, read, () => {}, signal, grid)
      check()
      return blob
    }
    // Canvas encoding for JPEG and older browsers is limited to 8K.
    output = document.createElement('canvas')
    output.width = width
    output.height = height
    const ctx = output.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!ctx || output.width !== width || output.height !== height)
      throw Error('当前浏览器不支持该画布尺寸，请降低导出尺寸')
    for (let y = 0; y < height; y += grid.height) {
      for (let x = 0; x < width; x += grid.width) {
        const w = Math.min(width - x, grid.width),
          h = Math.min(height - y, grid.height)
        ctx.putImageData(new ImageData(await read(x, y, w, h), w, h), x, y)
        if (ctx.isContextLost?.()) throw Error('导出失败，请检查设备内存')
      }
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      output!.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error('导出失败，请检查设备内存'))),
        format,
        0.98,
      ),
    )
    check()
    return blob
  } finally {
    if (overlay) {
      overlay.remove()
      overlay.width = overlay.height = 1
    }
    if (output) output.width = output.height = 1
  }
}
