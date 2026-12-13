import { z } from 'zod'
import { projectFontsSchema, fontIdSchema, loadProjectFonts, validateProjectFonts } from './fonts'
import { vectorSchema } from './vector'
import { layerEffectsSchema } from './layerEffects'
import { paintEffects } from '../engine/paintEffect'
import { restorePortraits } from '../data/portraits'
import { disposeObject, loader } from '../engine/surfaces'
import { inspectGeometry, dimensions, type InspectionFacts } from '../engine/modelInspection'
import { scanWheels, assessWheels, type WheelSource } from '../engine/wheelCalibration'
import { wheelCalibrationSchema, type WheelAdjustment } from './wheelCalibration'
import { checkTeslaUV } from '../engine/tesla'
import { loadImage } from '../engine/print'
import { assetById, cars } from '../data/library'
import { checkSourceUV } from './uvTools'
import { restoreScene, savedLocation } from './sceneMigration'
import { sample } from './colors'
import { decodeDds, decodeTga, checkSize } from './texture'
import {
  uid,
  uvLayouts,
  views,
  type CameraState,
  faces,
  layouts,
  schemes,
  finishes,
  wheelFinishes,
  wheelStyles,
  checkMediaSize,
  maxFileBytes,
  type Asset,
  type Car,
  type Project,
  type SurfacePoint,
} from './types'
import { studio } from './store'
import { validZone } from './zones'

const MB = 1024 * 1024
export const maxImageBytes = 95 * MB
const id = z.string().min(1).max(100)
const hex = z.string().regex(/^#[a-fA-F0-9]{6}$/)
const proportion = z.number().min(0).max(1)
const img = z
  .string()
  .startsWith('data:image/')
  .refine((s) => /^data:image\/(png|jpeg|webp|avif);base64,/.test(s))
const asset = z.object({
  id,
  name: z.string().max(150),
  game: z.string().max(50),
  type: z.enum(['custom', 'skin']),
  uvLayout: z.enum(uvLayouts).optional(),
  uvCarId: id.optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  image: img,
  thumb: img,
  colors: z.array(hex).max(5).optional(),
})
const decal = z.object({
  group: id.optional(),
  vector: vectorSchema.optional(),
  effects: layerEffectsSchema.optional(),
  curve: z.number().min(-180).max(180).optional(),
  fontId: fontIdSchema.optional(),
  id,
  name: z.string().max(200),
  kind: z.enum(['image', 'text', 'pattern']),
  face: z.enum(faces),
  assetId: z.string().max(100),
  x: z.number().min(-4).max(4),
  y: z.number().min(-4).max(4),
  width: z.number().min(0.001).max(3),
  ratio: z.number().positive().max(16384),
  rotation: z.number().min(-3600).max(3600),
  opacity: proportion,
  flipX: z.boolean(),
  flipY: z.boolean(),
  visible: z.boolean(),
  locked: z.boolean(),
  generated: z.boolean(),
  edited: z.literal(true).optional(),
  slot: z.string().max(32).optional(),
  fitOrigin: z
    .object({
      carId: id,
      x: z.number().min(-4).max(4),
      y: z.number().min(-4).max(4),
      width: z.number().min(0.001).max(3),
    })
    .optional(),
  text: z.string().max(96).optional(),
  subtitle: z.string().max(60).optional(),
  font: z.enum(['sans', 'serif', 'race', 'narrow']).optional(),
  color: hex.optional(),
  stroke: hex.optional(),
  outline: z.number().min(0).max(18).optional(),
  spacing: z.number().min(-6).max(24).optional(),
})
const car = z.object({
  wheelCalibration: wheelCalibrationSchema.optional(),
  id,
  make: z.string().max(60),
  model: z.string().max(90),
  series: z.string().max(60),
  length: z.number().min(1).max(20),
  width: z.number().positive().max(30),
  height: z.number().positive().max(30),
  triangles: z.number().int().positive(),
  source: z.string().startsWith('data:model/gltf-binary;base64,'),
  rotation: z.number().min(-360).max(360),
  nativeUV: z.boolean().optional(),
  body: z.array(z.string().max(240)).min(1).max(180),
  credit: z.object({ author: z.string(), license: z.string(), source: z.literal(''), title: z.string() }),
})
const projectSchema = z.object({
  // Optional framing was added to v1 without changing the editable project.
  camera: z
    .object({
      view: z.enum(views),
      angle: z.number().min(-1e7).max(1e7),
      pitch: z
        .number()
        .min(-0.07)
        .max(Math.PI / 2),
      zoom: z.number().min(0.42).max(5),
      panX: z.number().min(-2.5).max(2.5),
      panY: z.number().min(-2.5).max(2.5),
    })
    .optional(),
  version: z.literal(1),
  artRevision: z.literal(2).optional(),
  name: z.string().min(1).max(70),
  carId: id,
  hero: z.string().max(100),
  wheels: z
    .object({
      style: z.enum(wheelStyles),
      color: hex.optional(),
      finish: z.enum(wheelFinishes),
    })
    .optional(),
  paint: z.object({
    paintEffect: z.enum(paintEffects).optional(),
    base: hex,
    primary: hex,
    accent: hex,
    line: hex,
    coat: proportion,
    metal: proportion,
    finish: z.enum(finishes),
  }),
  ...savedLocation.shape,
  settings: z.object({
    edition: id.optional(),
    kit: id.optional(),
    kitColors: z.boolean().optional(),
    mode: z.enum(layouts),
    scheme: z.enum(schemes),
    mirror: z.boolean(),
    avoid: z.boolean(),
    recolor: z.boolean(),
    decoration: z.boolean(),
  }),
  focuses: z
    .array(z.object({ assetId: id, x: proportion, y: proportion, width: proportion.min(0.02) }))
    .max(600)
    .optional(),
  zones: z
    .array(
      z
        .object({
          id,
          carId: id,
          face: z.enum(faces),
          x: proportion,
          y: proportion,
          width: proportion.min(0.001),
          height: proportion.min(0.001),
          shape: z.enum(['rect', 'ellipse']),
        })
        .refine(validZone),
    )
    .max(240)
    .optional(),
  layers: z.array(decal).max(240),
  fonts: projectFontsSchema.optional(),
  uploads: z.array(asset).max(500),
  cars: z.array(car).max(50),
  skin: z
    .object({
      assetId: id,
      opacity: proportion,
      carId: id,
      layout: z.enum(uvLayouts).optional(),
      side: z.enum(['left', 'right']).optional(),
      oppositeId: id.optional(),
      oppositeLayout: z.enum(uvLayouts).optional(),
      oppositeOpacity: proportion.optional(),
    })
    .optional(),
})
export function parseProject(data: unknown): Project & { camera?: CameraState } {
  const parsed = projectSchema.safeParse(data)
  if (!parsed.success) throw Error('无法读取设计文件，请选择本工作室导出的 .ita 文件')
  const { worlds, scene, ...design } = parsed.data
  const p = restorePortraits({ ...design, scene: restoreScene({ scene, worlds }) })
  checkMediaSize(p)
  validateProjectFonts(p)
  for (const a of p.uploads) checkSize(a.width, a.height)
  const vehicles = [...cars, ...p.cars]
  if (!vehicles.some((c) => c.id === p.carId) || (p.skin && !vehicles.some((c) => c.id === p.skin?.carId)))
    throw Error('找不到这个车型')
  if (p.skin) {
    if (p.skin.oppositeId && !p.skin.side) throw Error('贴图与车型或 UV 模板不匹配')
    if (!p.skin.oppositeId && (p.skin.oppositeLayout || p.skin.oppositeOpacity !== undefined))
      throw Error('贴图与车型或 UV 模板不匹配')
    for (const [i, key] of [p.skin.assetId, p.skin.oppositeId].entries()) {
      if (!key) continue
      const uv = assetById(key, p)
      if (uv?.type !== 'skin') throw Error('缺少主图或车身贴图')
      const layout = (i && p.skin.oppositeLayout) || p.skin.layout || 'native'
      if (layout === 'source')
        checkSourceUV(
          vehicles.find((c) => c.id === p.skin?.carId),
          layout,
        )
      if (layout === 'tesla') checkTeslaUV(p.skin.carId, uv.width, uv.height)
      if ((uv.uvCarId && uv.uvCarId !== p.skin.carId) || (uv.uvLayout ?? 'native') !== layout)
        throw Error('贴图与车型或 UV 模板不匹配')
    }
  }
  if (p.hero && !['custom', 'hero'].includes(assetById(p.hero, p)?.type || ''))
    throw Error('缺少主图或车身贴图')
  const groupFaces = new Map<string, string>()
  for (const layer of p.layers) {
    if (layer.group) {
      const first = groupFaces.get(layer.group)
      if (first && first !== layer.face) throw Error('请在同一车面选择图层')
      groupFaces.set(layer.group, layer.face)
    }
    if (layer.curve !== undefined && layer.kind !== 'text') throw Error('只有文字层可以修改文本')
    if (Boolean(layer.vector) !== (layer.kind === 'pattern' && layer.assetId === 'vector'))
      throw Error('图层素材缺失')
  }
  if (
    p.layers.some((l) =>
      l.kind === 'text'
        ? l.assetId !== ''
        : l.kind === 'pattern'
          ? !l.vector && assetById(l.assetId, p)?.type !== 'pattern'
          : !['hero', 'custom', 'sticker'].includes(assetById(l.assetId, p)?.type || ''),
    )
  )
    throw Error('图层素材缺失')
  if (
    p.focuses &&
    (new Set(p.focuses.map((f) => f.assetId)).size !== p.focuses.length ||
      p.focuses.some((f) => !['hero', 'custom'].includes(assetById(f.assetId, p)?.type || '')))
  )
    throw Error('工程中的焦点素材有误')
  if (p.zones?.some((z) => !vehicles.some((c) => c.id === z.carId))) throw Error('保护区对应的车型不存在')
  for (const group of [p.uploads, p.layers, vehicles, p.zones || []]) {
    if (new Set(group.map((a) => a.id)).size !== group.length) throw Error('设计文件包含重复编号')
  }
  if (p.uploads.some((a) => assetById(a.id))) throw Error('文件素材编号与内置素材冲突')
  return p
}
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
