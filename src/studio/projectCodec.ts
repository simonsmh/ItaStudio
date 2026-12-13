// Pure project validation is shared by files and read-only links. Importing
// this module must not initialize the active studio, storage or a renderer.
import { z } from 'zod'
import { projectFontsSchema, fontIdSchema, validateProjectFonts } from './fonts'
import { vectorSchema } from './vector'
import { layerEffectsSchema } from './layerEffects'
import { paintEffects } from '../engine/paintEffect'
import { restorePortraits } from '../data/portraits'
import { wheelCalibrationSchema } from './wheelCalibration'
import { checkTeslaUV } from '../engine/tesla'
import { assetById, cars } from '../data/library'
import { checkSourceUV } from './uvTools'
import { restoreScene, savedLocation } from './sceneMigration'
import { checkSize } from './texture'
import {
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
  type Project,
} from './types'
import { validZone } from './zones'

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
