import { renderTeslaWrap, teslaTemplates, paintShopId } from '../engine/tesla'
import { encodeTeslaWrap, wrapArchive, wrapFilename } from '../engine/wrapFile'
import type { Project } from './types'
import type { Stage } from '../engine/stage'

export type TeslaFile = Awaited<ReturnType<typeof encodeTeslaWrap>> & { templateId: string }
export type TeslaFormat = 'png' | 'usb'
export const wrapDimensions = (templateId: string) => ({
  width: 1024,
  height: templateId === 'cybertruck' ? 768 : 1024,
})

export function defaultWrapName(project: Project, templateId: string) {
  const fromName = wrapFilename(project.name)
  if (fromName !== 'ItaStudio.png' && /[a-z]/i.test(fromName.slice(0, -4))) return fromName.slice(0, -4)
  const id = project.layers.find((l) => l.visible && l.slot === 'main')?.assetId || project.hero
  const title = id && /^[a-z][a-z0-9_-]{1,18}$/i.test(id) ? id[0].toUpperCase() + id.slice(1) : 'ItaStudio'
  return wrapFilename(title + '-' + templateId).slice(0, -4)
}

// An existing vehicle wrap is in Tesla UV space. Decode it at template
// resolution in memory, without adding it to the project or the asset cache.
async function baseCanvas(file: Blob, templateId: string, signal?: AbortSignal) {
  if (file.size > 32 * 1024 * 1024) throw Error('车衣底图超过 32 MB，请先压缩 PNG')
  const head = new DataView(await file.slice(0, 24).arrayBuffer())
  signal?.throwIfAborted()
  if (
    head.byteLength < 24 ||
    head.getUint32(0) !== 0x89504e47 ||
    head.getUint32(4) !== 0x0d0a1a0a ||
    head.getUint32(12) !== 0x49484452
  )
    throw Error('请使用与所选车型匹配的 PNG 车衣底图')
  const w = head.getUint32(16),
    h = head.getUint32(20)
  const { width, height } = wrapDimensions(templateId)
  if (w < 1 || h < 1 || w > 8192 || h > 8192 || w * height !== h * width)
    throw Error(`底图需要与模板比例一致，推荐 ${width} × ${height} px`)
  const decoded = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw Error('无法解码这张 PNG 车衣底图')
  })
  try {
    signal?.throwIfAborted()
    if (decoded.width * height !== decoded.height * width) throw Error('请检查 PNG 底图的方向')
    const result = document.createElement('canvas')
    result.width = width
    result.height = height
    const ctx = result.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw Error('无法读取车衣底图')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(decoded, 0, 0, width, height)
    return result
  } finally {
    decoded.close()
  }
}

export async function composeTeslaFile(
  project: Project,
  templateId: string,
  signal?: AbortSignal,
  underlay?: Blob,
  stage?: Pick<Stage, 'projectedUnderlay'> | null,
): Promise<TeslaFile> {
  signal?.throwIfAborted()
  if (!teslaTemplates.some((t) => t.id === templateId)) throw Error('请选择受支持的 Tesla 模板')
  const base = underlay ? await baseCanvas(underlay, templateId, signal) : undefined
  let output: HTMLCanvasElement | undefined
  try {
    await document.fonts.ready
    signal?.throwIfAborted()
    const { skin, carId } = project
    const needProjection =
      !base &&
      templateId === paintShopId(carId) &&
      skin?.carId === carId &&
      (skin.layout !== 'tesla' || (skin.oppositeLayout !== undefined && skin.oppositeLayout !== 'tesla'))
    if (needProjection && !stage) throw Error('三维视图尚未就绪')
    const sheet = needProjection ? await stage!.projectedUnderlay(project, signal) : undefined
    output = await renderTeslaWrap(project, templateId, signal, base, sheet)
    const result = await encodeTeslaWrap(output, signal)
    signal?.throwIfAborted()
    return { ...result, templateId }
  } finally {
    if (base) base.width = base.height = 0
    if (output) output.width = output.height = 0
  }
}

export function describeTeslaFile(file: TeslaFile, name: string) {
  return {
    templateId: file.templateId,
    filename: wrapFilename(name),
    width: file.width,
    height: file.height,
    bytes: file.blob.size,
    mode: file.mode,
  }
}
export async function teslaDownload(
  file: TeslaFile,
  name: string,
  format: TeslaFormat,
  extras: File[] = [],
) {
  const filename = wrapFilename(name)
  if (format === 'png') return { blob: file.blob, filename }
  if (extras.length > 9) throw Error('每个车衣包最多可装 10 张 PNG')
  for (const extra of extras) {
    const info = new DataView(await extra.slice(0, 24).arrayBuffer())
    if (info.byteLength < 24 || info.getUint32(16) * file.height !== info.getUint32(20) * file.width)
      throw Error(`${extra.name} 与所选车型的模板比例不同`)
  }
  const blob = await wrapArchive([
    { name: filename, blob: file.blob },
    ...extras.map((file) => ({ name: file.name, blob: file })),
  ])
  return { blob, filename: filename.slice(0, -4) + '-Wraps.zip' }
}
