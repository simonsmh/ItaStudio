// Pure transport for the read-only showroom. No store, storage, networking,
// URL navigation, model loading, clipboard, document or WebMCP access.
import { unzlibSync, zlibSync } from 'fflate'
import { fitsCounts, fitsLink, maxPacketBytes, serialize, shareDictionary, unpack } from './sharePacket'
import {
  printedParts,
  shareDesign,
  shareLabels,
  shareLimits,
  type ShareMeta,
  type SharedDesign,
} from './shareProject'
import { maxFileBytes, type Project } from './types'

export { shareLimits, type ShareMeta, type SharedDesign }
const reasons = {
  model: '使用了导入的车型，请下载精简 .ita 文件分享',
  image: '使用了导入的图片或车身贴图，请下载精简 .ita 文件分享',
  font: '使用了导入的字体，请下载精简 .ita 文件分享',
  size: '分享链接过长，请下载精简 .ita 文件分享',
  complexity: '图层或素材超出链接预览上限，请下载精简 .ita 文件分享',
  origin: '请在网站中生成分享链接，或下载精简 .ita 文件',
} as const
export interface ShareReport {
  url?: string
  hash?: string
  reason?: keyof typeof reasons
  message?: string
  chars: number
  layers: number
  hidden: number
  uploads: number
  fonts: number
  cars: number
}

const prefix = '#ita='
const v1 = prefix + '1.'
// Route malformed and future versions here too. Never fall through to the
// editor or process other URL commands if a share preamble is present.
export const isShareHash = (hash: string) => hash.startsWith(prefix)
const web = (u: URL) => u.protocol === 'https:' || u.protocol === 'http:'
function directory(base?: string) {
  if (!base) return
  try {
    const u = new URL('.', base)
    if (!web(u)) return
    u.username = u.password = ''
    return u.href
  } catch {
    return
  }
}
function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}
function zip(bytes: Uint8Array) {
  return zlibSync(bytes, { level: 9, dictionary: shareDictionary })
}

export function createShareLink(
  p: Project,
  meta: ShareMeta = {},
  base = globalThis.location?.href,
): ShareReport {
  const parts = printedParts(p)
  const counts = {
    layers: parts.layers.length,
    hidden: p.layers.length - parts.layers.length,
    uploads: parts.uploads.length,
    fonts: parts.fonts.length,
    cars: Number(!!parts.car),
  }
  const blocked = (reason: keyof typeof reasons, chars = 0): ShareReport => ({
    ...counts,
    chars,
    reason,
    message: reasons[reason],
  })
  if (counts.cars || counts.uploads || counts.fonts) {
    shareLabels(meta)
    return blocked(counts.cars ? 'model' : counts.uploads ? 'image' : 'font')
  }
  const root = directory(base)
  if (!root) return blocked('origin')
  if (!fitsCounts(parts.layers)) return blocked('complexity')
  const share = shareDesign(p, meta, parts)
  if (!fitsLink(share.project, parts.art)) return blocked('complexity')
  const bytes = new TextEncoder().encode(serialize(share))
  if (bytes.length > maxPacketBytes) return blocked('size')
  const hash = v1 + base64url(zip(bytes))
  const url = root + hash
  if (url.length > shareLimits.url) return blocked('size', url.length)
  return { ...counts, chars: url.length, url, hash }
}

const damaged = () => Error('分享链接不完整或内容无效，请重新获取链接')
function unzip(data: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(data)) throw damaged()
  const bytes = Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  )
  // fflate can silently truncate at out.length and does not verify Adler-32.
  // One sentinel byte detects overflow. A v1 canonical re-encode verifies the
  // checksum, final stream boundary and padding, even for malformed inputs.
  const out = unzlibSync(bytes, { out: new Uint8Array(maxPacketBytes + 1), dictionary: shareDictionary })
  if (!out.length || out.length > maxPacketBytes || base64url(zip(out)) !== data) throw damaged()
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(out)
}

/** Non-share routes are ignored. Invalid shares always throw, never restore a
 * draft. Render the result as plain text and a detached, read-only project. */
export function decodeShareLink(hashOrURL: string): SharedDesign | undefined {
  const i = hashOrURL.indexOf('#')
  if (i < 0 || !hashOrURL.startsWith(prefix, i)) return
  if (hashOrURL.length > shareLimits.url) throw damaged()
  const hash = hashOrURL.slice(i)
  if (!hash.startsWith(v1)) throw Error('分享链接版本不受支持，请检查链接或更新 ItaStudio')
  try {
    if (i > 0) {
      const u = new URL(hashOrURL)
      if (!web(u) || u.username || u.password || u.search || u.hash !== hash) throw damaged()
    }
    return unpack(unzip(hash.slice(v1.length)))
  } catch {
    throw damaged()
  }
}

// The project schema has already checked MIME types and media budgets. Verify
// the envelope without decoding huge rasters or a vehicle on the UI thread.
function embedded(uri: string) {
  const value = uri.slice(uri.indexOf(',') + 1)
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value))
    throw Error('嵌入素材不完整，请重新导入原文件')
}

/** Opt-in editable handoff. Required embedded assets are kept intact; as
 * with a normal .ita, their original bytes may include internal metadata. */
export function createShareFile(p: Project, meta: ShareMeta = {}): Blob {
  const { project, author, description, camera } = shareDesign(p, meta, printedParts(p))
  for (const image of project.uploads) {
    embedded(image.image)
    embedded(image.thumb)
  }
  for (const car of project.cars) embedded(car.source!)
  const share = author || description ? { author, description } : undefined
  const file = new Blob([JSON.stringify({ ...project, camera, share })], { type: 'application/json' })
  if (file.size > maxFileBytes) throw Error('精简工程仍超过 280 MB，请先减少导入素材')
  return file
}
