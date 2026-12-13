import { z } from 'zod'
import { maxImageBytes } from './files'
import { checkSize } from './texture'

const mimeTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/avif'] as const
type ImageMime = (typeof mimeTypes)[number]
const maxBase64 = 4 * Math.ceil(maxImageBytes / 3)
const maxURL = 2048
export const sourceFields = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .describe('素材名称 / Display name. Defaults to 导入图片.'),
  dataUrl: z
    .string()
    .min(1)
    .max(maxBase64 + 32)
    .optional()
    .describe('含 MIME 的 Base64 图片 / A data:image/png;base64,… URL, or JPEG, WebP or AVIF.'),
  base64: z
    .string()
    .min(1)
    .max(maxBase64)
    .optional()
    .describe('仅 Base64 内容 / Raw Base64 without a data URL prefix. Requires mimeType.'),
  mimeType: z.enum(mimeTypes).optional().describe('仅与 base64 同用 / Only used with base64.'),
  url: z
    .string()
    .min(1)
    .max(maxURL)
    .optional()
    .describe(
      '公开 HTTPS 图片直链 / Direct public HTTPS image URL with CORS, no redirects or credentials.',
    ),
})
type Source = z.infer<typeof sourceFields>
export function oneSource({ dataUrl, base64, mimeType, url }: Source) {
  return (
    [dataUrl, base64, url].filter((v) => v !== undefined).length === 1 &&
    (base64 === undefined) === (mimeType === undefined)
  )
}
export const sourceError = '请仅传 dataUrl、base64 与 mimeType 组合、或 url 三者中的一种'

const badType = '请使用真实的 PNG、JPEG、WebP 或 AVIF 图片，文件内容与 MIME 类型必须一致'
const tooLarge = '图片过大，单张上限为 95 MiB'
const invalidBase64 = '图片的 Base64 编码不正确，请使用标准 Base64'
const badAddress = '只支持允许跨域读取的公开 HTTPS 图片直链，不能使用本地地址、IP、账号密码或自定义端口'
const downloadError = '无法读取图片，请检查 HTTPS 直链、跨域许可与重定向，或改传 dataUrl 或 base64'
const privateNames =
  /(?:^|\.)(?:localhost|local|localdomain|lan|internal|intranet|private|home|corp|arpa|onion|test|invalid|example|localtest\.me|lvh\.me|nip\.io|xip\.io|sslip\.io)$/
function publicURL(raw: string) {
  if (raw.length > maxURL || !/^https:\/\//i.test(raw) || /[\s\\\p{Cc}]/u.test(raw)) throw Error(badAddress)
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw Error(badAddress)
  }
  // Validate the browser's normalized host, including IDNA, IPv6 and numeric
  // IPv4 forms. Only fully qualified DNS names are accepted, never IP literals.
  const { hostname } = url
  const labels = hostname.split('.')
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > maxURL ||
    hostname.length > 253 ||
    labels.length < 2 ||
    privateNames.test(hostname) ||
    !/^[a-z]{2}/.test(labels.at(-1)!) ||
    labels.some((s) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s))
  )
    throw Error(badAddress)
  url.hash = ''
  return url.href
}

function decode(data: string) {
  if (data.length > maxBase64) throw Error(tooLarge)
  if (!data || data.length % 4 === 1 || /[^a-zA-Z0-9+/=]/.test(data)) throw Error(invalidBase64)
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0
  if ((padding && data.length % 4) || data.indexOf('=') !== (padding ? data.length - padding : -1)) {
    throw Error(invalidBase64)
  }
  const size = Math.floor((data.length * 3) / 4) - padding
  if (size > maxImageBytes) throw Error(tooLarge)
  // Bound temporary binary strings even for multi-megabyte source images.
  const bytes = new Uint8Array(size)
  const block = 64 * 1024
  let offset = 0
  try {
    for (let i = 0; i < data.length; i += block) {
      const binary = atob(data.slice(i, i + block))
      for (let j = 0; j < binary.length; j++) bytes[offset++] = binary.charCodeAt(j)
    }
  } catch {
    throw Error(invalidBase64)
  }
  if (offset !== size) throw Error(invalidBase64)
  return bytes
}

function inlineImage({ dataUrl, base64, mimeType }: Source) {
  if (dataUrl) {
    const match = /^data:(image\/(?:png|jpeg|webp|avif));base64,/i.exec(dataUrl)
    if (!match) throw Error(badType)
    base64 = dataUrl.slice(match[0].length)
    mimeType = match[1].toLowerCase() as ImageMime
  }
  if (!mimeType || !base64) throw Error(sourceError)
  return new Blob([decode(base64)], { type: mimeType })
}

class ImportError extends Error {}
async function download(raw: string, signal?: AbortSignal) {
  const address = publicURL(raw)
  const controller = new AbortController()
  const cancel = () => controller.abort()
  const timer = setTimeout(cancel, 30000)
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    // The document's Permissions-Policy denies local and loopback access.
    // Do not pin targetAddressSpace here: browsers can only classify a
    // public HTTPS resource behind a corporate proxy as "unknown".
    const request: RequestInit = {
      mode: 'cors',
      credentials: 'omit',
      referrer: '',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
    }
    const response = await fetch(address, request)
    if (!response.ok || response.redirected || !response.body) throw new ImportError(downloadError)
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    if (!mimeTypes.some((mime) => mime === type)) throw new ImportError(badType)
    if (Number(response.headers.get('content-length')) > maxImageBytes) throw new ImportError(tooLarge)
    const reader = response.body.getReader()
    const parts: BlobPart[] = []
    let size = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxImageBytes) throw new ImportError(tooLarge)
        parts.push(value)
      }
    } finally {
      reader.releaseLock()
    }
    if (!size) throw new ImportError('图片为空')
    return new Blob(parts, { type })
  } catch (error) {
    signal?.throwIfAborted()
    if (controller.signal.aborted) throw Error('下载图片超时，请改用 dataUrl 或 base64')
    if (error instanceof ImportError) throw error
    // Error messages from fetch may contain the source URL, including query data.
    throw Error(downloadError)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
    controller.abort()
  }
}

// Check the file signature before letting an image decoder sniff untrusted
// bytes. In particular, XML and SVG cannot be passed off as a raster file.
async function validateFormat(file: Blob) {
  const header = await file.slice(0, 256).arrayBuffer()
  const bytes = new Uint8Array(header)
  const text = (from: number) => String.fromCharCode(...bytes.subarray(from, from + 4))
  if (
    file.type === 'image/png' &&
    bytes.length >= 24 &&
    text(0) === '\x89PNG' &&
    text(4) === '\r\n\x1a\n' &&
    text(12) === 'IHDR'
  ) {
    const view = new DataView(header)
    checkSize(view.getUint32(16), view.getUint32(20))
    return
  }
  if (file.type === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return
  if (
    file.type === 'image/webp' &&
    text(0) === 'RIFF' &&
    text(8) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(text(12))
  )
    return
  if (file.type === 'image/avif' && text(4) === 'ftyp') {
    const end = Math.min(bytes.length, new DataView(header).getUint32(0))
    for (let offset = 8; offset + 4 <= end; offset += 4) {
      if (offset !== 12 && ['avif', 'avis'].includes(text(offset))) return
    }
  }
  throw Error(badType)
}

export async function assetFile(input: Source, signal?: AbortSignal) {
  signal?.throwIfAborted()
  if (!oneSource(input)) throw Error(sourceError)
  const source = input.url ? await download(input.url, signal) : inlineImage(input)
  signal?.throwIfAborted()
  await validateFormat(source)
  signal?.throwIfAborted()
  const name = input.name?.replace(/\.(png|jpe?g|webp|avif)$/i, '').trim() || '导入图片'
  return new File([source], name + '.' + source.type.slice(6), { type: source.type })
}
