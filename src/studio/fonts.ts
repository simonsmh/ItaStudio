import { z } from 'zod'
import type { Project } from './types'
import { inspectFont, maxFontBytes, maxSfntBytes } from './fontData'

export const acceptFonts = '.ttf,.otf,.woff,.woff2'
export const maxProjectFonts = 8
export const fontIdSchema = z.string().regex(/^font-[0-9a-f]{32}$/)
const invalid = () => Error('工程字体数据无效，请重新导入字体')
const hidden = /[\p{Cc}\p{Cf}\\/]/u
const fontSchema = z.object({
  id: fontIdSchema,
  name: z
    .string()
    .trim()
    .min(1)
    .max(96)
    .refine((name) => !hidden.test(name)),
  data: z
    .string()
    .max(Math.ceil(maxFontBytes / 3) * 4 + 32)
    .regex(/^data:font\/(?:ttf|otf|woff2?);base64,/),
})
export const projectFontsSchema = z.array(fontSchema).max(maxProjectFonts)
export type ProjectFont = z.infer<typeof fontSchema>
type Source = Pick<Project, 'fonts' | 'layers'>

// Never use an untrusted font family, file path, or URL inside CSS.
export function projectFontFamily(id: string) {
  return /^font-[0-9a-f]{32}$/.test(id) ? 'Ita_' + id : ''
}

async function fontId(buffer: ArrayBuffer) {
  if (!globalThis.crypto?.subtle) throw Error('字体导入需要 HTTPS 或本机地址')
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return (
    'font-' + Array.from(new Uint8Array(digest, 0, 16), (n) => n.toString(16).padStart(2, '0')).join('')
  )
}

// Work in whole groups of three bytes to avoid argument limits and a large
// binary-string allocation when importing a full CJK font.
function encode(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  const blocks: string[] = []
  for (let i = 0; i < bytes.length; i += 24576)
    blocks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))))
  return blocks.join('')
}

function decode(data: string) {
  const start = data.indexOf(',') + 1
  const n = data.length - start
  const length = (n / 4) * 3 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0)
  if (!start || n % 4 || length < 48 || length > maxFontBytes) throw invalid()
  const out = new Uint8Array(length)
  try {
    let offset = 0
    for (let i = start; i < data.length; i += 32768) {
      const part = atob(data.slice(i, i + 32768))
      for (let j = 0; j < part.length; j++) out[offset++] = part.charCodeAt(j)
    }
    if (offset !== length) throw invalid()
  } catch {
    throw invalid()
  }
  return out.buffer
}

// The file checker and the async loader normally run back to back. Avoid
// decoding embedded data twice without pinning binary copies in undo history.
type Checked = { data: string; size: number; expanded: number; bytes: WeakRef<ArrayBuffer> }
const checked = new WeakMap<ProjectFont, Checked>()
function inspect(font: ProjectFont, buffer = decode(font.data)) {
  const { format, expanded } = inspectFont(buffer)
  if (!font.data.startsWith('data:font/' + format + ';base64,')) throw invalid()
  const info = { data: font.data, size: buffer.byteLength, expanded, bytes: new WeakRef(buffer) }
  checked.set(font, info)
  return info
}
function infoOf(font: ProjectFont) {
  const info = checked.get(font)
  return info?.data === font.data ? info : inspect(font)
}

export function validateProjectFonts(project: Source) {
  const fonts = project.fonts ?? []
  if (fonts.length > maxProjectFonts) throw Error('一个工程最多使用 8 款导入字体')
  if (!projectFontsSchema.safeParse(fonts).success) throw invalid()
  const ids = new Set<string>()
  let bytes = 0,
    expanded = 0
  for (const font of fonts) {
    if (ids.has(font.id)) throw invalid()
    ids.add(font.id)
    const info = infoOf(font)
    bytes += info.size
    expanded += info.expanded
    if (bytes > 2 * maxFontBytes || expanded > 2 * maxSfntBytes)
      throw Error('工程字体合计不能超过 48 MB，解压后不能超过 96 MB')
  }
  for (const layer of project.layers) {
    if (layer.fontId !== undefined && (layer.kind !== 'text' || !ids.has(layer.fontId)))
      throw Error('文字图层引用了不存在的工程字体')
    if (
      layer.curve !== undefined &&
      (layer.kind !== 'text' || !Number.isFinite(layer.curve) || Math.abs(layer.curve) > 180)
    )
      throw Error('文字弧度应在 -180° 到 180° 之间')
  }
}

type Job = { data: string; expanded: number; ready: Promise<FontFace> }
const jobs = new Map<string, Job>()
function prune(active: Set<string>) {
  // Keep some headroom for undoing removals and a second project loading.
  let bytes = 0
  for (const job of jobs.values()) bytes += job.expanded
  for (const [id, job] of jobs) {
    if (bytes <= 3 * maxSfntBytes && jobs.size <= maxProjectFonts + 4) break
    if (active.has(id)) continue
    jobs.delete(id)
    bytes -= job.expanded
    void job.ready.then(
      (face) => document.fonts.delete(face),
      () => {},
    )
  }
}

async function install(font: ProjectFont, verified?: ArrayBuffer) {
  const { id, data } = font
  const existing = jobs.get(id)
  if (existing) {
    if (existing.data !== data) throw invalid()
    return existing.ready
  }
  const family = projectFontFamily(id)
  if (!family) throw invalid()
  const info = infoOf(font)
  const ready = (async () => {
    const bytes = verified ?? info.bytes.deref() ?? decode(data)
    if (!verified && (await fontId(bytes)) !== id) throw invalid()
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts)
      throw Error('当前浏览器不支持加载本地字体')
    try {
      const face = await new FontFace(family, bytes).load()
      document.fonts.add(face)
      return face
    } catch {
      throw Error('浏览器无法读取这款字体，请换用其他字体文件')
    }
  })()
  jobs.set(id, { data, ready, expanded: info.expanded })
  try {
    return await ready
  } catch (error) {
    if (jobs.get(id)?.ready === ready) jobs.delete(id)
    throw error
  }
}

export async function readProjectFont(file: File): Promise<ProjectFont> {
  if (file.size > maxFontBytes) throw Error('单个字体不能超过 24 MB，解压后不能超过 48 MB')
  const bytes = await file.arrayBuffer()
  const { format } = inspectFont(bytes)
  const id = await fontId(bytes)
  const name =
    Array.from(file.name.replace(/\.(ttf|otf|woff2?)$/i, ''))
      .filter((c) => !hidden.test(c))
      .join('')
      .trim()
      .slice(0, 96) || 'Font'
  const font = { id, name, data: 'data:font/' + format + ';base64,' + encode(bytes) }
  inspect(font, bytes)
  await install(font, bytes)
  prune(new Set([id]))
  return font
}

export async function loadProjectFonts(project: Source, all = false): Promise<void> {
  const fonts = project.fonts ?? []
  if (all) validateProjectFonts(project)
  const ids = new Set<string>()
  for (const layer of project.layers) {
    if (layer.visible && layer.fontId && layer.kind === 'text') ids.add(layer.fontId)
  }
  if (all) for (const font of fonts) ids.add(font.id)
  if (!ids.size) return
  for (const id of ids) {
    const font = fonts.find((item) => item.id === id)
    if (!font) throw Error('文字图层引用了不存在的工程字体')
    await install(font)
  }
  prune(ids)
}
