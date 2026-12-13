import { loadProjectFonts } from './fonts'
import { disposeObject, loader } from '../engine/surfaces'
import { inspectGeometry, dimensions, type InspectionFacts } from '../engine/modelInspection'
import { scanWheels, assessWheels, type WheelSource } from '../engine/wheelCalibration'
import { type WheelAdjustment } from './wheelCalibration'
import { loadImage } from '../engine/print'
import { sample } from './colors'
import { decodeDds, decodeTga, checkSize } from './texture'
import { uid, maxFileBytes, type Asset, type Car, type Project, type SurfacePoint } from './types'
import { studio } from './store'
import { parseProject } from './projectCodec'

export { parseProject }

const MB = 1024 * 1024
export const maxImageBytes = 95 * MB
export async function readProject(file: File) {
  if (file.size > maxFileBytes) throw Error('设计文件过大，请选择 280 MB 以内的文件')
  let json
  try {
    json = JSON.parse(await file.text())
  } catch {
    throw Error('设计文件损坏或格式不符')
  }
  const project = parseProject(json)
  await loadProjectFonts(project, true)
  let migrationNotice: string | undefined
  if (json.worlds?.length) {
    migrationNotice =
      json.scene.scene !== project.scene.scene
        ? '已切换至三维摄影棚。请保留原 .ita 文件备份旧背景'
        : '已打开三维工程。请保留原 .ita 文件备份旧背景'
  } else if (json.scene.setting !== 'model') {
    migrationNotice = '已将原场景转换为三维场景'
  }
  return { ...project, migrationNotice }
}
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name.replace(/[\\/:*?"<>|]/g, '-')
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function saveProject(p: Project) {
  const file = { ...p, camera: studio.cameraProvider?.() }
  saveBlob(new Blob([JSON.stringify(file)], { type: 'application/json' }), p.name + '.ita')
}
export function readData(blob: Blob, signal?: AbortSignal): Promise<string> {
  signal?.throwIfAborted()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    const cancel = () => reader.abort()
    signal?.addEventListener('abort', cancel, { once: true })
    reader.onloadend = () => signal?.removeEventListener('abort', cancel)
    reader.onabort = () => reject(signal?.reason)
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('文件无法读取'))
    reader.readAsDataURL(blob)
  })
}
const textureRE = /\.(dds|tga)$/i
export const acceptImages = 'image/png,image/jpeg,image/webp,image/avif,.tga,.dds'
export async function fromFile(
  file: File,
  nativeUV = false,
  { signal, requireVisible }: { signal?: AbortSignal; requireVisible?: boolean } = {},
): Promise<Asset> {
  signal?.throwIfAborted()
  if (file.size > maxImageBytes) throw Error('单个素材最大支持 95 MB')
  let image: string
  const name = (file.name.replace(/\.[^.]+$/, '') || '我的图片').slice(0, 80)
  if (textureRE.test(file.name)) {
    const bytes = await file.arrayBuffer()
    const { width, height, data } = (/\.dds$/i.test(file.name) ? decodeDds : decodeTga)(bytes)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.putImageData(new ImageData(data, width, height), 0, 0)
    image = canvas.toDataURL('image/png')
    canvas.width = 1
  } else {
    const mime =
      file.type ||
      (
        {
          png: 'image/png',
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          webp: 'image/webp',
          avif: 'image/avif',
        } as Record<string, string>
      )[file.name.split('.').pop()?.toLowerCase() || '']
    if (!/^image\/(png|jpeg|webp|avif)$/.test(mime)) throw Error('支持 PNG、JPG、WebP、AVIF、TGA 或 DDS')
    image = await readData(new Blob([file], { type: mime }), signal)
  }
  signal?.throwIfAborted()
  const el = await loadImage(image).catch(() => {
    throw Error('图片无法解码，请检查文件是否完整')
  })
  signal?.throwIfAborted()
  const width = el.naturalWidth,
    height = el.naturalHeight
  checkSize(width, height)
  const ratio = Math.min(1, 432 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * ratio))
  canvas.height = Math.max(1, Math.round(height * ratio))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
  if (requireVisible) {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    if (!pixels.some((v, i) => i % 4 === 3 && v > 0)) throw Error('图片预览完全透明，请检查源图片')
  }
  const thumb = canvas.toDataURL('image/webp', 0.92)
  if (!thumb.startsWith('data:image/')) throw Error('无法生成图片预览，请检查图片格式或尺寸')
  return {
    id: uid(),
    name,
    game: nativeUV ? '原车 UV' : width + ' × ' + height,
    type: nativeUV ? 'skin' : 'custom',
    image,
    width,
    height,
    thumb,
    colors: sample(el),
  }
}
export async function importImages(list: FileList | File[], point?: SurfacePoint, nativeUV = false) {
  const files = Array.from(list)
  if (!files.length) return
  if (files.length > 24 || files.reduce((sum, f) => sum + f.size, 0) > 150 * MB)
    throw Error('单次最多导入 24 张图片，合计不超过 150 MB')
  studio.checkUpload(files.length, !!point)
  if (nativeUV && files.length !== 1) throw Error('请选择一张对应当前车型的 UV 贴图')
  const assets: Asset[] = []
  const vehicle = studio.project.carId
  for (const f of files) assets.push(await fromFile(f, nativeUV))
  if ((point || nativeUV) && vehicle !== studio.project.carId) throw Error('车型已切换，请重新选择放置位置')
  studio.upload(assets, point, nativeUV)
}
export type ModelInspection = InspectionFacts & {
  source: string
  name: string
  bytes: number
  wheelSource: WheelSource
}
export async function inspectCar(file: File): Promise<ModelInspection> {
  if (file.size > 110 * MB) throw Error('建议先将模型优化到 110 MB 以内')
  const signature = new DataView(await file.slice(0, 20).arrayBuffer())
  if (file.size < 20 || signature.getUint32(0, true) !== 0x46546c67 || signature.getUint32(4, true) !== 2)
    throw Error('请选择 GLB 2.0 二进制模型')
  if (
    signature.getUint32(8, true) !== file.size ||
    signature.getUint32(16, true) !== 0x4e4f534a ||
    signature.getUint32(12, true) > file.size - 20
  )
    throw Error('GLB 文件不完整或格式错误，请重新导出模型')
  // Parse the original bytes directly, retaining one data URL only for the
  // portable project. The local manager rejects external textures and buffers.
  const g = await loader(true)
    .parseAsync(await file.arrayBuffer(), '')
    .catch(() => {
      throw Error('模型读取失败，请内嵌纹理，使用无压缩或 Meshopt 压缩的 GLB')
    })
  try {
    const analysis = await inspectGeometry(g.scene)
    const wheelSource = scanWheels(g.scene)
    const source = await readData(new Blob([file], { type: 'model/gltf-binary' }))
    return {
      ...analysis,
      source,
      bytes: file.size,
      name: file.name.replace(/\.glb$/i, '').slice(0, 80),
      wheelSource,
    }
  } finally {
    disposeObject(g.scene)
  }
}
export function carFromModel(
  info: ModelInspection,
  model: string,
  length: number,
  rotation: number,
  body: string[],
  make = '自定义',
  adjustment?: WheelAdjustment,
): Car {
  if (![0, -90, 90, 180].includes(rotation)) throw Error('请选择原模型车头朝向')
  if (length < 1 || length > 20 || !Number.isFinite(length)) throw Error('车长范围为 1 到 20 米')
  if (!model.trim() || !body.length) throw Error('请填写车型并指定车身材质')
  if (body.length > 180 || body.some((v) => v.length > 240))
    throw Error('请将可贴材质合并到 180 项以内，材质名最长 240 个字符')
  const { width, height } = dimensions(info.size, rotation, length)
  if (Math.max(width, height) > 30 || !(width > 0 && height > 0))
    throw Error('车身宽度或高度异常，请检查车头朝向和实际车长')
  if (make.length > 60 || model.trim().length > 90) throw Error('品牌或车型名称过长')
  const selected = new Set(body)
  const checked = info.materials.filter((m) => selected.has(m.name))
  if (checked.length !== selected.size || checked.some((m) => m.blocked)) throw Error('请选择车身钣金材质')
  const keys = [...selected]
  return {
    id: uid(),
    make,
    model: model.trim(),
    series: '本地模型',
    length,
    width,
    height,
    triangles: info.triangles,
    source: info.source,
    rotation,
    body: keys,
    nativeUV: checked.every((m) => m.uv),
    wheelCalibration: assessWheels(info.wheelSource, rotation, length, keys, adjustment),
    credit: { author: '本地导入', license: '请遵守原模型许可', source: '', title: model },
  }
}
