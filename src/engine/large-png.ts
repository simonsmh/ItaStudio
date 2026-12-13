// Encode one high-resolution RGBA PNG, without allocating a full-size canvas.
// A 32768 x 8192 surface would take a GiB even before encoding and readback.
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let n = i
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
function chunk(tag: string, bytes: Uint8Array) {
  const out = new Uint8Array(bytes.length + 12)
  const view = new DataView(out.buffer)
  view.setUint32(0, bytes.length)
  for (let i = 0; i < 4; i++) out[4 + i] = tag.charCodeAt(i)
  out.set(bytes, 8)
  let crc = -1
  for (let i = 4; i < out.length - 4; i++) crc = crcTable[(crc ^ out[i]) & 255] ^ (crc >>> 8)
  view.setUint32(out.length - 4, ~crc)
  return out
}

export type ReadTile = (x: number, y: number, width: number, height: number) => Uint8ClampedArray
export async function streamPng(
  width: number,
  height: number,
  read: ReadTile,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
) {
  if (
    ![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 32768) ||
    width * height > 32768 * 8192
  )
    throw Error('图像尺寸超出范围')
  if (typeof CompressionStream === 'undefined')
    throw Error('浏览器缺少大幅 PNG 编码能力，请选择 8192 或使用新版浏览器')
  signal?.throwIfAborted()
  const hdr = new Uint8Array(13)
  const info = new DataView(hdr.buffer)
  info.setUint32(0, width)
  info.setUint32(4, height)
  hdr.set([8, 6, 0, 0, 0], 8)
  const parts: BlobPart[] = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', hdr),
    chunk('sRGB', new Uint8Array([0])),
  ]
  const zip = new CompressionStream('deflate')
  const reader = zip.readable.getReader(),
    writer = zip.writable.getWriter()
  const drain = async () => {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      if (value.length) parts.push(chunk('IDAT', value))
    }
  }
  const pumping = drain()
  // Make the reader's cancellation observable even when a later tile throws.
  void pumping.catch(() => {})
  const stride = width * 4 + 1
  const bandHeight = Math.min(512, Math.floor((24 * 1024 * 1024) / stride))
  let lastYield = performance.now()
  try {
    for (let y = 0; y < height; y += bandHeight) {
      signal?.throwIfAborted()
      const h = Math.min(height - y, bandHeight)
      const rows = new Uint8Array(h * stride)
      for (let x = 0; x < width; x += 4096) {
        const w = Math.min(width - x, 4096)
        const copy = read(x, y, w, h)
        if (copy.length !== w * h * 4) throw Error('读取分块失败，请降低导出尺寸')
        for (let j = 0; j < h; j++) {
          const offset = w * j * 4
          rows.set(copy.subarray(offset, offset + w * 4), j * stride + 1 + 4 * x)
        }
        if (performance.now() - lastYield > 64) {
          onProgress(Math.floor((100 * (y + (h * (x + w)) / width)) / height))
          await new Promise<void>((resolve) => setTimeout(resolve, 0))
          lastYield = performance.now()
          signal?.throwIfAborted()
        }
      }
      // PNG Sub filter. Apply it across tile boundaries using the actual
      // preceding pixel. Running backwards keeps that pixel unmodified.
      for (let j = 0; j < h; j++) {
        const pos = j * stride
        rows[pos] = 1
        for (let k = pos + stride - 1; k >= pos + 5; k--) rows[k] -= rows[k - 4]
      }
      await writer.write(rows)
    }
    await writer.close()
    await pumping
    signal?.throwIfAborted()
    parts.push(chunk('IEND', new Uint8Array()))
    return new Blob(parts, { type: 'image/png' })
  } catch (e) {
    await writer.abort(e).catch(() => {})
    throw e
  } finally {
    reader.releaseLock()
    writer.releaseLock()
  }
}

export function tiledSurface() {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw Error('没有可用的平面画布')
  const margin = 4
  return {
    read(x: number, y: number, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
      if (canvas.width !== w + margin * 2) canvas.width = w + margin * 2
      if (canvas.height !== h + margin * 2) canvas.height = h + margin * 2
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      try {
        ctx.translate(margin - x, margin - y)
        paint(ctx)
      } finally {
        ctx.restore()
      }
      if (ctx.isContextLost?.()) throw Error('内存不足，请选择较小的分面尺寸')
      return ctx.getImageData(margin, margin, w, h).data
    },
    dispose() {
      canvas.width = canvas.height = 1
    },
  }
}
