import { Zlib } from 'fflate'
import { byteLimit, validTemplate, png, type Pixels, type Encoded } from './wrapFilePng'
import { exactPalette, quantize, type Indexed } from './wrapFilePalette'

// Worker code can run at full speed. When a browser blocks workers we also
// support cooperative encoding on the UI thread, including cancellation.
function checkpoint(signal?: AbortSignal) {
  let last = performance.now()
  return async () => {
    signal?.throwIfAborted()
    if (typeof window !== 'undefined' && performance.now() - last > 10) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      last = performance.now()
      signal?.throwIfAborted()
    }
  }
}

type Checkpoint = ReturnType<typeof checkpoint>

// Deflate in bands so an incompressible photo can be abandoned as soon as
// the already-written blocks exceed the budget. The next candidate always
// starts from the unmodified pixels, not from the last quantized image.
async function compress(
  width: number,
  height: number,
  channels: number,
  writeRow: (y: number, row: Uint8Array) => void,
  tick: Checkpoint,
) {
  const stride = 1 + width * channels
  const rows = Math.max(1, Math.floor(65536 / stride))
  const band = new Uint8Array(rows * stride)
  const data = new Uint8Array(byteLimit)
  let used = 0
  const zlib = new Zlib({ level: 8, mem: 6 }, (chunk) => {
    if (used + chunk.length <= byteLimit) data.set(chunk, used)
    used += chunk.length
  })
  for (let base = 0; base < height; base += rows) {
    const n = Math.min(rows, height - base)
    for (let j = 0; j < n; j++) writeRow(base + j, band.subarray(j * stride, (j + 1) * stride))
    zlib.push(band.subarray(0, n * stride), base + n === height)
    await tick()
    if (used > byteLimit) return
  }
  return data.subarray(0, used)
}

// PNG predictor selection by total absolute signed residual. Reusing the
// five scanlines also keeps working memory independent of the image height.
function trueColorRows({ rgba, width }: Pixels, channels: 3 | 4, step: number, adaptive: boolean) {
  const stride = width * channels
  const rows = Array.from({ length: 5 }, () => new Uint8Array(stride))
  let previous = new Uint8Array(stride)
  // Keep pure white at 255. Everywhere else round to a power-of-two grid
  // so PNG's spatial predictors can reuse the same small residual alphabet.
  const table = Uint8Array.from({ length: 256 }, (_, v) => Math.min(255, Math.round(v / step) * step))
  return (y: number, out: Uint8Array) => {
    const [current, sub, up, average, paeth] = rows
    for (let i = 0, p = y * width * 4; i < stride; p += 4) {
      current[i++] = table[rgba[p]]
      current[i++] = table[rgba[p + 1]]
      current[i++] = table[rgba[p + 2]]
      if (channels === 4) current[i++] = rgba[p + 3]
    }
    let best = 0
    if (adaptive) {
      const scores = [0, 0, 0, 0, 0]
      for (let i = 0; i < stride; i++) {
        const value = current[i]
        const a = i < channels ? 0 : current[i - channels],
          b = previous[i],
          c = i < channels ? 0 : previous[i - channels]
        const pa = Math.abs(b - c),
          pb = Math.abs(a - c),
          pc = Math.abs(a + b - 2 * c)
        const prediction = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
        sub[i] = value - a
        up[i] = value - b
        average[i] = value - ((a + b) >> 1)
        paeth[i] = value - prediction
        for (let f = 0; f < 5; f++) {
          const r = rows[f][i]
          scores[f] += r < 128 ? r : 256 - r
        }
      }
      for (let f = 1; f < 5; f++) if (scores[f] < scores[best]) best = f
    }
    out[0] = best
    out.set(rows[best], 1)
    rows[0] = previous
    previous = current
  }
}

// This guard is only reached if even a reduced indexed palette fails.
// At 992 squared the raw index stream fits below 1 MB including headers.
// Interpolate premultiplied colours to avoid dark fringes on transparent UVs.
function shrink({ width, height, rgba }: Pixels): Pixels {
  const size = 992
  if (width !== height || width <= size) throw Error('无法将 PNG 压缩到 1 MB 以内')
  const out = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const v = ((y + 0.5) * height) / size - 0.5
    const dy = v - Math.floor(v)
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) * width) / size - 0.5
      const dx = u - Math.floor(u)
      const offset = (Math.floor(v) * width + Math.floor(u)) * 4
      let a = 0,
        r = 0,
        g = 0,
        b = 0
      for (let j = 0; j < 4; j++) {
        const i = offset + ((j >> 1) * width + (j & 1)) * 4
        const weight = (j & 1 ? dx : 1 - dx) * (j & 2 ? dy : 1 - dy) * rgba[i + 3]
        a += weight
        r += rgba[i] * weight
        g += rgba[i + 1] * weight
        b += rgba[i + 2] * weight
      }
      const i = (y * size + x) * 4
      if (a > 0) {
        out[i] = Math.round(r / a)
        out[i + 1] = Math.round(g / a)
        out[i + 2] = Math.round(b / a)
        out[i + 3] = Math.round(a)
      }
    }
  }
  return { width: size, height: size, rgba: out }
}

export async function encodePixels(image: Pixels, signal?: AbortSignal): Promise<Encoded> {
  signal?.throwIfAborted()
  const { width, height, rgba } = image
  if (!validTemplate(width, height) || rgba.length !== width * height * 4)
    throw Error('车衣画布尺寸或像素数据不完整')
  const tick = checkpoint(signal)
  let channels: 3 | 4 = 3
  for (let i = 3; i < rgba.length; i += 4)
    if (rgba[i] !== 255) {
      channels = 4
      break
    }
  const truecolor = async (step: number, adaptive = true) => {
    const raw = await compress(
      width,
      height,
      channels,
      trueColorRows(image, channels, step, adaptive),
      tick,
    )
    if (!raw) return
    const bytes = png(width, height, channels === 4 ? 6 : 2, raw)
    if (bytes.length <= byteLimit)
      return { width, height, bytes, mode: step === 1 ? '优化无损' : '色阶量化 · ±' + step / 2 + '/255' }
  }
  const indexed = async (table: Indexed, lossless: boolean) => {
    const raw = await compress(
      width,
      height,
      1,
      (y, row) => {
        row[0] = 0
        row.set(table.indices.subarray(y * width, (y + 1) * width), 1)
      },
      tick,
    )
    if (!raw) return
    const bytes = png(width, height, 3, raw, table)
    if (bytes.length <= byteLimit)
      return {
        width,
        height,
        bytes,
        mode: (lossless ? '索引无损' : '调色板量化') + ' · ' + table.rgb.length / 3 + ' 色',
      }
  }
  const original = await truecolor(1)
  if (original) return original
  const exact = exactPalette(rgba)
  if (exact) {
    const result = await indexed(exact, true)
    if (result) return result
  }
  // Flat fills and repeating motifs sometimes beat spatial prediction.
  const direct = await truecolor(1, false)
  if (direct) return direct
  for (const step of [2, 4, 8]) {
    const result = await truecolor(step)
    if (result) return result
  }
  for (const colours of [256, 176]) {
    const result = await indexed(await quantize(rgba, colours, tick), false)
    if (result) return result
  }
  const reduced = await encodePixels(shrink(image), signal)
  return { ...reduced, mode: '已缩至 ' + reduced.width + '×' + reduced.height + ' · ' + reduced.mode }
}
