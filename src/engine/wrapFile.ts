import { zipSync } from 'fflate'
import { byteLimit, checkPng, validTemplate, type Pixels, type Encoded } from './wrapFilePng'

const stemLimit = 26 // Reserve four of Tesla's 30 characters for ".png".
export function wrapFilename(name: string): string {
  let base = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .trim()
    .replace(/(?:\.png)+$/i, '')
    .replace(/[^a-z0-9 _-]+/gi, ' ')
    .replace(/ +/g, ' ')
    .trim()
    .slice(0, stemLimit)
    .trimEnd()
  if (!/[a-z0-9]/i.test(base)) base = 'ItaStudio'
  // These names cannot be extracted to a USB drive on Windows.
  if (/^(?:con|prn|aux|nul|com\d|lpt\d)$/i.test(base)) base = 'ItaStudio-' + base
  return base + '.png'
}

export async function wrapArchive(files: { name: string; blob: Blob }[]): Promise<Blob> {
  if (!files.length || files.length > 10) throw Error('每个 USB 车衣包需要 1 至 10 张 PNG')
  const entries: Record<string, Uint8Array> = {}
  const names = new Set<string>()
  for (const { name, blob } of files) {
    if (blob.size > byteLimit) throw Error('单张车衣 PNG 不能超过 1 MB')
    const data = new Uint8Array(await blob.arrayBuffer())
    if (!checkPng(data)) throw Error('请使用符合 Tesla 模板尺寸的完整 PNG 文件')
    let filename = wrapFilename(name)
    const base = filename.slice(0, -4)
    for (let n = 2; names.has(filename.toLowerCase()); n++) {
      const suffix = '-' + n
      filename = base.slice(0, stemLimit - suffix.length).trimEnd() + suffix + '.png'
    }
    names.add(filename.toLowerCase())
    entries['Wraps/' + filename] = data
  }
  // PNG is already compressed. Store it byte-for-byte.
  return new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' })
}

function nativePng(canvas: HTMLCanvasElement, signal?: AbortSignal) {
  return new Promise<Blob | null>((resolve, reject) => {
    const abort = () => reject(signal!.reason)
    signal?.addEventListener('abort', abort, { once: true })
    const done = (blob: Blob | null) => {
      signal?.removeEventListener('abort', abort)
      resolve(blob)
    }
    try {
      canvas.toBlob(done, 'image/png')
    } catch (err) {
      signal?.removeEventListener('abort', abort)
      reject(err)
    }
  })
}

// The preview canvas remains usable. Transfer the pixel buffer only after
// startup so a blocked worker can fall back without a second canvas read.
async function optimize(pixels: Pixels, signal?: AbortSignal): Promise<Encoded> {
  let worker: Worker | undefined
  if (typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./wrapFile.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      /* A restrictive browser may block module workers. */
    }
  }
  if (worker) {
    const task = worker
    let abort: (() => void) | undefined
    try {
      const result = await new Promise<Encoded | undefined>((resolve, reject) => {
        abort = () => reject(signal!.reason)
        signal?.addEventListener('abort', abort, { once: true })
        const fail = (event: Event) => {
          event.preventDefault()
          if (pixels.rgba.byteLength) resolve(undefined)
          else reject(Error('无法完成车衣 PNG 压缩'))
        }
        task.onmessage = (e: MessageEvent<Encoded | { error: string } | null>) => {
          if (e.data === null) {
            try {
              task.postMessage(pixels, [pixels.rgba.buffer as ArrayBuffer])
            } catch {
              resolve(undefined)
            }
          } else if ('error' in e.data) reject(Error(e.data.error))
          else resolve(e.data)
        }
        task.onmessageerror = fail
        task.onerror = fail
      })
      if (result) return result
    } finally {
      task.terminate()
      if (abort) signal?.removeEventListener('abort', abort)
    }
  }
  signal?.throwIfAborted()
  const { encodePixels } = await import('./wrapFileCodec')
  return encodePixels(pixels, signal)
}

export async function encodeTeslaWrap(
  canvas: HTMLCanvasElement,
  signal?: AbortSignal,
): Promise<{ blob: Blob; width: number; height: number; mode: string }> {
  signal?.throwIfAborted()
  const { width, height } = canvas
  if (!validTemplate(width, height)) throw Error('请使用 512 至 1024 像素的 Tesla 原比例模板')
  if (typeof canvas.toBlob === 'function') {
    const original = await nativePng(canvas, signal)
    signal?.throwIfAborted()
    if (original?.type === 'image/png' && original.size > 0 && original.size <= byteLimit) {
      const bytes = new Uint8Array(await original.arrayBuffer())
      signal?.throwIfAborted()
      if (checkPng(bytes, { width, height }))
        return { blob: original, width, height, mode: bytes[25] === 3 ? '索引无损' : '真彩无损' }
    }
  }
  const context = canvas.getContext('2d')
  if (!context || context.isContextLost?.()) throw Error('无法读取车衣画布，请重新生成')
  const { data } = context.getImageData(0, 0, width, height)
  const rgba = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  const result = await optimize({ width, height, rgba }, signal)
  signal?.throwIfAborted()
  const { bytes, mode } = result
  if (!validTemplate(result.width, result.height) || !bytes.length || bytes.length > byteLimit)
    throw Error('无法在保留模板比例的情况下把 PNG 压缩到 1 MB 以内')
  return {
    blob: new Blob([bytes], { type: 'image/png' }),
    width: result.width,
    height: result.height,
    mode,
  }
}
